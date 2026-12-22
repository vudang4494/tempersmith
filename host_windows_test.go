//go:build windows

package main

import (
	"os/exec"
	"testing"
	"time"
)

var pKeybd = user32.NewProc("keybd_event") // chỉ dùng trong kiểm thử, chương trình không bao giờ gửi phím

func setClipboard(t *testing.T, s string) {
	t.Helper()
	c := exec.Command("powershell", "-NoProfile", "-Command", "Set-Clipboard -Value $env:TS_TEXT")
	c.Env = append(c.Environ(), "TS_TEXT="+s)
	if out, err := c.CombinedOutput(); err != nil {
		t.Fatalf("%v: %s", err, out)
	}
}

func hold(down bool) {
	var up uintptr
	if !down {
		up = 2
	}
	pKeybd.Call(vkControl, 0, up, 0)
	pKeybd.Call('C', 0, up, 0)
}

const ring = "Item Class: Rings\r\nRarity: Rare\r\nDoom Loop\r\nPrismatic Ring"

// Đúng luật GGG: chỉ đọc khi người chơi tự bấm Ctrl+C, chỉ khi đã cho phép, và chỉ nhận văn bản món đồ.
func TestClipboardIsReadOnlyAfterCtrlC(t *testing.T) {
	a := &app{subs: map[chan event]struct{}{}}
	c := make(chan event, 8)
	a.subs[c] = struct{}{}
	go watchCopies(a, func(point) {})
	time.Sleep(200 * time.Millisecond)
	expect := func(name string, want bool) {
		t.Helper()
		select {
		case e := <-c:
			if !want {
				t.Fatalf("%s: không được đọc nhưng đã đọc %q", name, e.data)
			}
		case <-time.After(1500 * time.Millisecond):
			if want {
				t.Fatalf("%s: phải đọc nhưng không đọc", name)
			}
		}
	}
	copyWithKeys := func(s string) {
		hold(true)
		setClipboard(t, s)
		time.Sleep(100 * time.Millisecond)
		hold(false)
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
}
