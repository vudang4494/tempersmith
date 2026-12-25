//go:build windows

package main

import (
	"os"
	"runtime"
	"sync"
	"time"
	"unicode/utf16"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	pFront      = user32.NewProc("GetForegroundWindow")
	pRootOf     = user32.NewProc("GetAncestor")
	pTextOf     = user32.NewProc("GetWindowTextW")
	pClassOf    = user32.NewProc("GetClassNameW")
	pIsWindow   = user32.NewProc("IsWindow")
	pClientRect = user32.NewProc("GetClientRect")
	pToScreen   = user32.NewProc("ClientToScreen")
	pNextWindow = user32.NewProc("FindWindowExW")
	pEmptyClip  = user32.NewProc("EmptyClipboard")
	pSetClip    = user32.NewProc("SetClipboardData")
	pAlloc      = kernel32.NewProc("GlobalAlloc")
)

const (
	dockTitle = "Tempersmith board"
	vkLButton = 0x01
)

// awake giữ cho cửa sổ chính vẫn tính toán khi bị game che hoặc đã thu nhỏ. Trình duyệt mặc định cho cửa sổ khuất ngủ.
func awake() {
	const key, want = "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "--disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding"
	if old := os.Getenv(key); old != "" {
		_ = os.Setenv(key, old+" "+want)
	} else {
		_ = os.Setenv(key, want)
	}
}

func text(p *windows.LazyProc, h uintptr) string {
	var b [128]uint16
	n, _, _ := p.Call(h, uintptr(unsafe.Pointer(&b[0])), uintptr(len(b)))
	return windows.UTF16ToString(b[:min(int(n), len(b))])
}

func gameOf(h uintptr) string {
	if h == 0 {
		return ""
	}
	return gameTitle(text(pClassOf, h), text(pTextOf, h))
}

// findGame tìm cửa sổ game đang mở, kể cả khi nó không ở trước mặt.
func findGame() (uintptr, string) {
	for _, n := range []string{"Path of Exile 2", "Path of Exile"} {
		t, _ := windows.UTF16PtrFromString(n)
		for h, i := uintptr(0), 0; i < 20; i++ {
			if h, _, _ = pNextWindow.Call(0, h, 0, uintptr(unsafe.Pointer(t))); h == 0 {
				break
			}
			if g := gameOf(h); g != "" {
				return h, g
			}
		}
	}
	return 0, ""
}

// inside là phần bên trong cửa sổ game, theo toạ độ màn hình.
func inside(h uintptr) (area, bool) {
	var r rect
	var p point
	if ok, _, _ := pClientRect.Call(h, uintptr(unsafe.Pointer(&r))); ok == 0 {
		return area{}, false
	}
	pToScreen.Call(h, uintptr(unsafe.Pointer(&p)))
	a := area{int(p.X), int(p.Y), int(p.X + r.R), int(p.Y + r.B)}
	return a, a.R-a.L > 300 && a.B-a.T > 200
}

type dock struct {
	h    uintptr
	mu   sync.Mutex
	set  dockWish // cài đặt của người chơi
	w, t int      // cỡ nội dung, đơn vị CSS

	drag, moved bool
	from        point

	lens *lens
}

// want nhận lệnh từ giao diện.
func (d *dock) want(q dockWish) {
	d.mu.Lock()
	defer d.mu.Unlock()
	switch q.Cmd {
	case "set":
		d.set = q
	case "mode":
		d.w, d.t = q.W, q.H
	case "grab":
		d.drag, d.moved, d.from = true, false, cursor()
	}
}

// watch theo dõi game đang ở trước mặt hay không và đặt bảng đúng chỗ. do chạy một việc trên luồng của cửa sổ; ours: các cửa sổ nổi khác của app.
// Không gửi phím hay chuột cho game: chỉ xem phím mở bảng có đang được bấm, và trả quyền điều khiển lại cho game sau khi người chơi bấm vào bảng.
func (d *dock) watch(a *app, ours func(uintptr) bool, do func(func())) {
	type state struct {
		On    bool   `json:"on"`
		Game  string `json:"game"`
		Front bool   `json:"front"`
	}
	var told state
	var game uintptr
	var name string
	var at area
	var shown, held, shot, near bool
	for n := 0; ; n++ {
		time.Sleep(20 * time.Millisecond)
		fg, _, _ := pFront.Call()
		root, _, _ := pRootOf.Call(fg, 2)
		if g := gameOf(fg); g != "" {
			game, name = fg, g
		} else if ok, _, _ := pIsWindow.Call(game); ok == 0 {
			game, name = 0, ""
			if n%50 == 0 {
				game, name = findGame()
			}
		}
		mine := root == d.h || ours(root)
		near = game != 0 && (fg == game || mine && near)
		if now := (state{game != 0, name, near}); now != told || n%150 == 0 { // báo lại đều đặn vì cửa sổ chính có thể mở sau
			told = now
			a.emit("game", now)
		}
		click := down(vkLButton)
		if near && root == d.h && !click { // người chơi vừa bấm vào bảng: trả quyền điều khiển lại cho game ngay
			pForeground.Call(game)
		}

		d.mu.Lock()
		key := near && d.set.On && down(uintptr(d.set.Key)) && !down(vkMenu) // Alt+F4 là phím tắt game, không phải gọi bảng
		if key && !held {
			a.emit("dock", map[string]any{"toggle": true})
		}
		held = key
		snap := near && d.set.Loot && down(uintptr(d.set.LootKey)) && !(d.set.LootKey == 0x73 && down(vkMenu)) // nhiều người giữ Alt để hiện loot nên Alt không chặn, trừ Alt+F4
		if snap && !shot {                                                                                     // đúng lúc phím vừa xuống: một lần bấm, một lần chụp
			board := area{}
			if shown {
				board = at
			}
			go d.lens.shoot(a, game, name, board, do)
		}
		shot = snap
		in, ok := area{}, false
		if near && d.set.On {
			if m, _, _ := pIconic.Call(game); m == 0 {
				in, ok = inside(game)
			}
		}
		scale := 1.0
		if pDpi.Find() == nil {
			if v, _, _ := pDpi.Call(d.h); v > 0 {
				scale = float64(v) / 96
			}
		}
		w, h := int(float64(d.w)*scale+0.5), int(float64(d.t)*scale+0.5)
		to := dockAt(in, d.set.Side, d.set.Y, w, h)
		if d.drag {
			c := cursor()
			if dx, dy := int(c.X-d.from.X), int(c.Y-d.from.Y); dx*dx+dy*dy > 64 {
				d.moved = true
			}
			if !click || !ok {
				d.drag = false
				if d.moved && ok {
					d.set.Side, d.set.Y = dockDrop(in, int(c.X), int(c.Y), h)
					a.emit("dock", map[string]any{"side": d.set.Side, "y": d.set.Y})
					to = dockAt(in, d.set.Side, d.set.Y, w, h)
				}
			} else if d.moved {
				x, y := int(c.X)-w/2, int(c.Y)-h/2
				to = area{x, y, x + w, y + h}
			}
		}
		d.mu.Unlock()
		d.lens.tick(near, do)

		switch {
		case !ok:
			if shown {
				shown = false
				do(func() {
					pos := away
					pSetPos.Call(d.h, uintptr(topMost), uintptr(pos), uintptr(pos), 0, 0, swpNoActivate|1)
				})
			}
		case !shown || to != at || n%50 == 0:
			shown, at = true, to
			do(func() {
				pSetPos.Call(d.h, uintptr(topMost), uintptr(to.L), uintptr(to.T), uintptr(to.R-to.L), uintptr(to.B-to.T), swpNoActivate|swpShow)
			})
		}
	}
}

// writeClipboard ghi chuỗi mà người chơi vừa bấm nút Chép.
func writeClipboard(s string) error {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	buf := append(utf16.Encode([]rune(s)), 0)
	size := uintptr(len(buf) * 2)
	for range 30 {
		if ok, _, _ := pOpenClip.Call(0); ok == 0 {
			time.Sleep(10 * time.Millisecond)
			continue
		}
		defer pCloseClip.Call()
		pEmptyClip.Call()
		h, _, _ := pAlloc.Call(2, size)
		p, _, _ := pLock.Call(h)
		if p == 0 {
			break
		}
		err := windows.WriteProcessMemory(windows.CurrentProcess(), p, (*byte)(unsafe.Pointer(&buf[0])), size, nil)
		pUnlock.Call(h)
		if err != nil {
			return err
		}
		if r, _, err := pSetClip.Call(cfUnicode, h); r == 0 {
			return err
		}
		return nil
	}
	return fail2("chương trình khác đang giữ clipboard", "another program is holding the clipboard")
}
