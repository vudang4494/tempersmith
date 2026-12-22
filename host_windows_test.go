//go:build windows

package main

import (
	"runtime"
	"sync/atomic"
	"testing"
	"time"
	"unicode/utf16"
	"unsafe"

	"golang.org/x/sys/windows"
)

var ( // chỉ dùng trong kiểm thử, chương trình không bao giờ ghi clipboard
	pEmptyClip = user32.NewProc("EmptyClipboard")
	pSetClip   = user32.NewProc("SetClipboardData")
	pAlloc     = kernel32.NewProc("GlobalAlloc")
)

func setClipboard(t *testing.T, s string) {
	t.Helper()
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	buf := append(utf16.Encode([]rune(s)), 0)
	size := uintptr(len(buf) * 2)
	for i := 0; i < 50; i++ {
		if ok, _, _ := pOpenClip.Call(0); ok == 0 {
			time.Sleep(10 * time.Millisecond)
			continue
		}
		defer pCloseClip.Call()
		pEmptyClip.Call()
		h, _, _ := pAlloc.Call(2, size)
		p, _, _ := pLock.Call(h)
		if err := windows.WriteProcessMemory(windows.CurrentProcess(), p, (*byte)(unsafe.Pointer(&buf[0])), size, nil); err != nil {
			t.Fatal(err)
		}
		pUnlock.Call(h)
		if r, _, err := pSetClip.Call(cfUnicode, h); r == 0 {
			t.Fatal(err)
		}
		return
	}
	t.Fatal("không mở được clipboard")
}

const ring = "Item Class: Rings\r\nRarity: Rare\r\nDoom Loop\r\nPrismatic Ring"

// Đúng luật GGG: chỉ đọc khi người chơi tự bấm Ctrl+C, chỉ khi đã cho phép, và chỉ nhận văn bản món đồ.
// Trạng thái phím là giả: phím thật sẽ rơi vào cửa sổ console đang chạy kiểm thử.
func TestClipboardIsReadOnlyAfterCtrlC(t *testing.T) {
	a := &app{subs: map[chan event]struct{}{}}
	c := make(chan event, 8)
	a.subs[c] = struct{}{}
	var held atomic.Bool
	go watchCopies(a, held.Load, func(point) {})
	time.Sleep(200 * time.Millisecond)
	expect := func(name string, want bool) {
		t.Helper()
		select {
		case e := <-c:
			if !want {
				t.Fatalf("%s: không được đọc nhưng đã đọc %q", name, e.data)
			}
		case <-time.After(1200 * time.Millisecond):
			if want {
				t.Fatalf("%s: phải đọc nhưng không đọc", name)
			}
		}
	}
	copyWithKeys := func(s string) {
		held.Store(true)
		time.Sleep(100 * time.Millisecond)
		setClipboard(t, s)
		time.Sleep(100 * time.Millisecond)
		held.Store(false)
	}
	copyWithKeys(ring + " 1")
	expect("chưa cho phép", false)
	a.watch.Store(true)
	setClipboard(t, ring+" 2")
	expect("clipboard đổi mà không bấm phím", false)
	copyWithKeys("mật khẩu của tôi")
	expect("không phải món đồ", false)
	copyWithKeys(ring + " 3")
	expect("bấm Ctrl+C lên món đồ", true)
	expect("mỗi lần bấm chỉ đọc một lần", false)
	copyWithKeys("Rarity: Gem\r\nDemon Magus\r\n--------\r\nMeta\r\nLevel: 14")
	expect("Meta gem không có dòng Item Class", true)
}
