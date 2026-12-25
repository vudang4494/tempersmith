//go:build windows

package main

import (
	"path/filepath"
	"runtime"
	"sync"
	"unsafe"

	"github.com/jchv/go-webview2"
	"golang.org/x/sys/windows"
)

const tradeTitle = "Tempersmith trade"

// tradeView mở trang trade thật của GGG trong một cửa sổ nổi cạnh game, để người chơi tự xem mà không phải Alt+Tab.
// App chỉ mở đường link: không đọc, không bấm, không lấy dữ liệu gì từ trang đó.
type tradeView struct {
	mu   sync.Mutex
	h    uintptr
	goTo func(string)
}

func (t *tradeView) is(h uintptr) bool {
	t.mu.Lock()
	defer t.mu.Unlock()
	return h != 0 && h == t.h
}

// show mở link. Cửa sổ đang mở thì đổi trang ngay trong đó. Trả về false khi không dựng được cửa sổ, để nơi gọi mở bằng trình duyệt.
func (t *tradeView) show(a *app, link string) bool {
	t.mu.Lock()
	if t.h != 0 {
		defer t.mu.Unlock()
		t.goTo(link)
		return true
	}
	t.mu.Unlock()
	ready := make(chan bool, 1)
	go func() { // luồng riêng: đóng cửa sổ này thì chỉ vòng lặp của nó dừng, app vẫn chạy
		runtime.LockOSThread()
		defer runtime.UnlockOSThread()
		if err := windows.CoInitializeEx(0, windows.COINIT_APARTMENTTHREADED); err != nil && err != windows.Errno(1) {
			ready <- false
			return
		}
		defer windows.CoUninitialize()
		game, _, _ := pFront.Call()
		if gameOf(game) == "" {
			game, _ = findGame()
		}
		v := webview2.NewWithOptions(webview2.WebViewOptions{DataPath: filepath.Join(a.dir, "webview"), AutoFocus: true, WindowOptions: webview2.WindowOptions{Title: tradeTitle, Width: 940, Height: 820, IconId: 2}})
		if v == nil {
			ready <- false
			return
		}
		h := uintptr(v.Window())
		t.mu.Lock()
		t.h, t.goTo = h, func(s string) {
			v.Dispatch(func() {
				v.Navigate(s)
				pForeground.Call(h)
			})
		}
		t.mu.Unlock()
		t.place(h, game)
		v.Navigate(link)
		pForeground.Call(h)
		ready <- true
		v.Run()
		t.mu.Lock()
		t.h, t.goTo = 0, nil
		t.mu.Unlock()
		if game != 0 {
			pForeground.Call(game) // đóng xong thì quay lại game ngay
		}
	}()
	return <-ready
}

// place đặt cửa sổ ở nửa phải của game, luôn nằm trên game.
func (t *tradeView) place(h, game uintptr) {
	in, ok := area{}, false
	if game != 0 {
		in, ok = inside(game)
	}
	if !ok {
		w := workArea(cursor())
		in = area{int(w.L), int(w.T), int(w.R), int(w.B)}
	}
	var r rect
	pGetRect.Call(h, uintptr(unsafe.Pointer(&r)))
	w, tall := min(int(r.R-r.L), (in.R-in.L)*2/3), min(int(r.B-r.T), (in.B-in.T)*9/10)
	x, y := in.R-w-(in.R-in.L)/60, in.T+(in.B-in.T-tall)/2
	pSetPos.Call(h, uintptr(topMost), uintptr(x), uintptr(y), uintptr(w), uintptr(tall), swpShow)
}
