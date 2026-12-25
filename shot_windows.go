//go:build windows

package main

import (
	"sync"
	"sync/atomic"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	gdi32  = windows.NewLazySystemDLL("gdi32.dll")
	dwmapi = windows.NewLazySystemDLL("dwmapi.dll")

	pGetDC     = user32.NewProc("GetDC")
	pReleaseDC = user32.NewProc("ReleaseDC")
	pCreateWin = user32.NewProc("CreateWindowExW")
	pLayered   = user32.NewProc("UpdateLayeredWindow")
	pMemDC     = gdi32.NewProc("CreateCompatibleDC")
	pDropDC    = gdi32.NewProc("DeleteDC")
	pDIB       = gdi32.NewProc("CreateDIBSection")
	pSelect    = gdi32.NewProc("SelectObject")
	pDrop      = gdi32.NewProc("DeleteObject")
	pBitBlt    = gdi32.NewProc("BitBlt")
	pFlush     = dwmapi.NewProc("DwmFlush")
)

const (
	tagsTitle     = "Tempersmith loot prices"
	exLayered     = 0x00080000
	exTransparent = 0x00000020 // chuột đi xuyên qua, xuống thẳng game
	exTopmost     = 0x00000008
	srcCopy       = 0x00CC0020
)

type bitmapInfo struct {
	Size                   uint32
	W, H                   int32
	Planes, Bits           uint16
	Compression, SizeImage uint32
	XPer, YPer             int32
	Used, Important        uint32
	_                      uint32
}

// canvas là một ảnh 32 bit của Windows mà Go ghi đọc thẳng được. Dùng xong phải gọi free.
func canvas(w, h int) (dc uintptr, pix []byte, free func()) {
	screen, _, _ := pGetDC.Call(0)
	defer pReleaseDC.Call(0, screen)
	if dc, _, _ = pMemDC.Call(screen); dc == 0 {
		return 0, nil, func() {}
	}
	bi := bitmapInfo{W: int32(w), H: int32(-h), Planes: 1, Bits: 32}
	bi.Size = 40
	var bits unsafe.Pointer
	bmp, _, _ := pDIB.Call(dc, uintptr(unsafe.Pointer(&bi)), 0, uintptr(unsafe.Pointer(&bits)), 0, 0)
	if bmp == 0 || bits == nil {
		pDropDC.Call(dc)
		return 0, nil, func() {}
	}
	old, _, _ := pSelect.Call(dc, bmp)
	return dc, unsafe.Slice((*byte)(bits), w*h*4), func() {
		pSelect.Call(dc, old)
		pDrop.Call(bmp)
		pDropDC.Call(dc)
	}
}

// capture chép đúng một lần phần màn hình đang hiện cửa sổ game. Chỉ được gọi khi người chơi vừa bấm phím.
func capture(in area) []byte {
	w, h := in.R-in.L, in.B-in.T
	dc, pix, free := canvas(w, h)
	defer free()
	if dc == 0 {
		return nil
	}
	screen, _, _ := pGetDC.Call(0)
	defer pReleaseDC.Call(0, screen)
	if ok, _, _ := pBitBlt.Call(dc, 0, 0, uintptr(w), uintptr(h), screen, uintptr(in.L), uintptr(in.T), srcCopy); ok == 0 {
		return nil
	}
	return append([]byte(nil), pix...)
}

// lens là lớp thẻ giá trong suốt nằm trên game. Chuột và phím đi xuyên qua nó.
type lens struct {
	h    uintptr
	busy atomic.Bool

	mu       sync.Mutex
	id       int64
	in       area // vùng game lúc chụp
	moved    bool // người chơi đã di chuyển kể từ lúc chụp
	on, free bool
	until    time.Time
}

// newLens phải chạy trên luồng của cửa sổ chính.
func newLens() *lens {
	class, _ := windows.UTF16PtrFromString("STATIC")
	name, _ := windows.UTF16PtrFromString(tagsTitle)
	h, _, _ := pCreateWin.Call(exLayered|exTransparent|exTopmost|exToolWindow|exNoActivate, uintptr(unsafe.Pointer(class)), uintptr(unsafe.Pointer(name)), wsPopup, 0, 0, 1, 1, 0, 0, 0, 0)
	return &lens{h: h}
}

// moving: những phím và nút làm nhân vật đi chỗ khác, tức là nhãn loot trên màn hình đổi chỗ.
func moving() bool {
	for _, k := range []uintptr{vkLButton, 0x02, 'W', 'A', 'S', 'D', 0x25, 0x26, 0x27, 0x28} {
		if down(k) {
			return true
		}
	}
	return false
}

// tick chạy đều trong lúc theo dõi game: hết giờ, rời game hoặc di chuyển thì cất thẻ giá.
func (l *lens) tick(near bool, do func(func())) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if moving() {
		l.moved = true
	}
	if l.on && (!near || time.Now().After(l.until) || l.moved && !l.free) {
		l.on = false
		do(func() { pShow.Call(l.h, 0) })
	}
}

// shoot làm việc sau một lần bấm phím: cất thẻ giá cũ, chụp cửa sổ game một lần, che bảng của app rồi báo cho giao diện tới lấy.
func (l *lens) shoot(a *app, game uintptr, name string, board area, do func(func())) {
	if !l.busy.CompareAndSwap(false, true) {
		return
	}
	defer l.busy.Store(false)
	in, ok := inside(game)
	if !ok {
		return
	}
	gone := make(chan struct{})
	l.mu.Lock()
	l.on = false
	l.id++
	id := l.id
	l.in, l.moved = in, false
	l.mu.Unlock()
	do(func() { pShow.Call(l.h, 0); close(gone) })
	select {
	case <-gone:
	case <-time.After(500 * time.Millisecond):
		return
	}
	pFlush.Call() // đợi Windows vẽ xong khung hình không còn thẻ giá cũ
	pix := capture(in)
	f := &frame{ID: id, W: in.R - in.L, H: in.B - in.T, Game: name, Blank: pix == nil || blank(pix), pix: pix}
	if f.Blank {
		f.pix = nil
	} else {
		hideArea(pix, f.W, f.H, area{board.L - in.L, board.T - in.T, board.R - in.L, board.B - in.T})
		a.shots.put(f)
	}
	a.emit("shot", f)
}

// lay đặt hình lên game. Trả về false nếu hình gắn với nhãn loot mà người chơi đã đi chỗ khác.
func (l *lens) lay(s sheet, do func(func())) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	if s.ID != l.id {
		return true // đã bấm phím lần nữa: hình này cũ rồi
	}
	if l.moved && !s.Free {
		return false
	}
	at := area{l.in.L + s.X, l.in.T + s.Y, l.in.L + s.X + s.W, l.in.T + s.Y + s.H}
	l.on, l.free, l.until = true, s.Free, time.Now().Add(s.Life)
	do(func() {
		dc, pix, free := canvas(s.W, s.H)
		defer free()
		if dc == 0 {
			return
		}
		copy(pix, s.Pix)
		pos, size, from, blend := point{int32(at.L), int32(at.T)}, point{int32(s.W), int32(s.H)}, point{}, [4]byte{0, 0, 255, 1} // AC_SRC_OVER, độ đục theo từng điểm
		pLayered.Call(l.h, 0, uintptr(unsafe.Pointer(&pos)), uintptr(unsafe.Pointer(&size)), dc, uintptr(unsafe.Pointer(&from)), 0, uintptr(unsafe.Pointer(&blend)), 2)
		pSetPos.Call(l.h, uintptr(topMost), 0, 0, 0, 0, swpNoActivate|swpShow|1|2)
	})
	return true
}
