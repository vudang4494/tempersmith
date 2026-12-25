//go:build windows

package main

import (
	"sync/atomic"
	"testing"
	"time"
)

func setClipboard(t *testing.T, s string) {
	t.Helper()
	if err := writeClipboard(s); err != nil {
		t.Fatal(err)
	}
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
