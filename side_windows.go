//go:build windows

package main

import (
	"path/filepath"
	"runtime"
	"sync"
	"time"
	"unsafe"

	"github.com/jchv/go-webview2"
	"golang.org/x/sys/windows"
)

const (
	tradeTitle = "Tempersmith trade"
	ninjaTitle = "Tempersmith poe.ninja"
)

// sideView mở một trang web thật trong cửa sổ nổi, để người chơi tự xem mà không phải Alt+Tab.
// Trang trade của GGG: app chỉ mở đường link, không đọc, không bấm, không lấy dữ liệu gì từ trang đó.
// Trang poe.ninja: script đọc bảng nhân vật đang hiện rồi báo về qua hear.
type sideView struct {
	title  string
	w, h0  int
	script string
	hear   func(string)
	closed func()

	mu   sync.Mutex
	h    uintptr
	goTo func(string)
	shut func()
	name func(string)
}

func (t *sideView) is(h uintptr) bool {
	t.mu.Lock()
	defer t.mu.Unlock()
	return h != 0 && h == t.h
}

func (t *sideView) close() {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.shut != nil {
		t.shut()
	}
}

// call đổi chữ trên thanh tiêu đề: chỗ duy nhất app nhắc người chơi, trang web giữ nguyên.
func (t *sideView) call(s string) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.name != nil {
		t.name(s)
	}
}

// show mở link. Cửa sổ đang mở thì đổi trang ngay trong đó. Trả về false khi không dựng được cửa sổ, để nơi gọi mở bằng trình duyệt.
func (t *sideView) show(a *app, link string) bool {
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
		back := game
		if gameOf(game) == "" {
			game, _ = findGame()
			if t.script != "" { // mở từ cửa sổ chính thì nằm cạnh cửa sổ chính, không nhảy sang game
				game = 0
			} else {
				back = game
			}
		}
		v := webview2.NewWithOptions(webview2.WebViewOptions{DataPath: filepath.Join(a.dir, "webview"), AutoFocus: true, WindowOptions: webview2.WindowOptions{Title: t.title, Width: uint(t.w), Height: uint(t.h0), IconId: 2}})
		if v == nil {
			ready <- false
			return
		}
		h := uintptr(v.Window())
		if t.script != "" {
			_ = v.Bind("tempersmithSeen", t.hear)
			v.Init(t.script)
		}
		t.mu.Lock()
		t.h, t.goTo = h, func(s string) {
			v.Dispatch(func() {
				v.Navigate(s)
				pForeground.Call(h)
			})
		}
		t.shut = v.Destroy // gửi lệnh đóng, vòng lặp bên dưới tự dừng
		t.name = func(s string) { v.Dispatch(func() { v.SetTitle(s) }) }
		t.mu.Unlock()
		t.place(h, game)
		v.Navigate(link)
		pForeground.Call(h)
		ready <- true
		v.Run()
		t.mu.Lock()
		t.h, t.goTo, t.shut, t.name = 0, nil, nil, nil
		t.mu.Unlock()
		if back != 0 {
			pForeground.Call(back) // đóng xong thì quay lại game hoặc cửa sổ chính ngay
		}
		if t.closed != nil {
			t.closed()
		}
	}()
	return <-ready
}

// place đặt cửa sổ ở nửa phải của game, hoặc của màn hình đang dùng, luôn nằm trên cùng.
func (t *sideView) place(h, game uintptr) {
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

// ninjaView: cửa sổ poe.ninja và việc chờ người chơi bấm nút "Copy PoB code" trên trang đó.
func ninjaView(a *app) (func(link, hint string) bool, func()) {
	var mu sync.Mutex
	var page *ninjaPage
	hint := ninjaTitle
	t := &sideView{title: ninjaTitle, w: 1120, h0: 860, script: ninjaScript()}
	t.hear = func(s string) {
		p, ok := ninjaRead(s)
		if !ok {
			return
		}
		mu.Lock()
		page = p
		say := hint
		mu.Unlock()
		if p.Name != "" {
			t.call(say)
		} else {
			t.call(ninjaTitle)
		}
		a.emit("ninja", p)
	}
	t.closed = func() { a.emit("ninja", map[string]bool{"closed": true}) }
	go func() { // chỉ đọc clipboard khi chính cửa sổ này đang ở trước mặt và clipboard vừa đổi, tức là lúc người chơi vừa bấm nút chép trên trang
		last, _, _ := pSeq.Call()
		for range time.Tick(120 * time.Millisecond) {
			seq, _, _ := pSeq.Call()
			if seq == last {
				continue
			}
			last = seq
			if front, _, _ := pFront.Call(); !t.is(front) {
				continue
			}
			s := readClipboard()
			if !looksLikeCode(s) {
				continue
			}
			mu.Lock()
			p := page
			mu.Unlock()
			a.emit("code", map[string]any{"text": s, "page": p})
			t.close()
		}
	}()
	return func(link, h string) bool {
		if h != "" {
			mu.Lock()
			hint = h
			mu.Unlock()
		}
		return t.show(a, link)
	}, t.close
}
