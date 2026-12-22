//go:build windows

package main

import (
	"log"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"
	"unicode/utf16"
	"unsafe"

	"github.com/jchv/go-webview2"
	"golang.org/x/sys/windows"
)

var (
	user32   = windows.NewLazySystemDLL("user32.dll")
	kernel32 = windows.NewLazySystemDLL("kernel32.dll")

	pSeq         = user32.NewProc("GetClipboardSequenceNumber")
	pOpenClip    = user32.NewProc("OpenClipboard")
	pCloseClip   = user32.NewProc("CloseClipboard")
	pGetClip     = user32.NewProc("GetClipboardData")
	pKey         = user32.NewProc("GetAsyncKeyState")
	pCursor      = user32.NewProc("GetCursorPos")
	pSetPos      = user32.NewProc("SetWindowPos")
	pGetRect     = user32.NewProc("GetWindowRect")
	pGetLong     = user32.NewProc("GetWindowLongPtrW")
	pSetLong     = user32.NewProc("SetWindowLongPtrW")
	pGetPlace    = user32.NewProc("GetWindowPlacement")
	pSetPlace    = user32.NewProc("SetWindowPlacement")
	pForeground  = user32.NewProc("SetForegroundWindow")
	pFindWindow  = user32.NewProc("FindWindowW")
	pMonitorAt   = user32.NewProc("MonitorFromPoint")
	pMonitorInfo = user32.NewProc("GetMonitorInfoW")
	pDpi         = user32.NewProc("GetDpiForWindow")
	pLock        = kernel32.NewProc("GlobalLock")
	pUnlock      = kernel32.NewProc("GlobalUnlock")
	pSize        = kernel32.NewProc("GlobalSize")
)

const (
	title          = "Tempersmith"
	vkControl      = 0x11
	cfUnicode      = 13
	wsOverlapped   = 0x00CF0000
	wsPopup        = 0x80000000
	exNoActivate   = 0x08000000
	exToolWindow   = 0x00000080
	swpNoActivate  = 0x0010
	swpFrame       = 0x0020
	swpShow        = 0x0040
	swShowMinNoAct = 7
)

var ( // chỉ số âm phải đi qua biến để đổi kiểu
	gwlStyle   = -16
	gwlExStyle = -20
	topMost    = -1
	noTopMost  = -2
	hwndBottom = 1
)

type point struct{ X, Y int32 }
type rect struct{ L, T, R, B int32 }
type placement struct {
	Len, Flags, Show uint32
	Min, Max         point
	Normal           rect
}
type monitorInfo struct {
	Size          uint32
	Monitor, Work rect
	Flags         uint32
}

func fatal(err error) {
	t, _ := windows.UTF16PtrFromString(title)
	m, _ := windows.UTF16PtrFromString("Không mở được Tempersmith:\n" + err.Error())
	_, _ = windows.MessageBox(0, m, t, windows.MB_ICONERROR)
	log.Fatal(err)
}

func down(vk uintptr) bool { r, _, _ := pKey.Call(vk); return r&0x8000 != 0 }

// ctrlC: người chơi đang giữ Ctrl+C (hoặc Ctrl+Alt+C).
func ctrlC() bool { return down(vkControl) && down('C') }

func cursor() point { var p point; pCursor.Call(uintptr(unsafe.Pointer(&p))); return p }

// readClipboard đọc đúng một lần. Game có thể đang giữ clipboard nên thử mở lại vài lần.
func readClipboard() string {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	for i := 0; i < 10; i++ {
		if ok, _, _ := pOpenClip.Call(0); ok != 0 {
			defer pCloseClip.Call()
			h, _, _ := pGetClip.Call(cfUnicode)
			if h == 0 {
				return ""
			}
			size, _, _ := pSize.Call(h)
			p, _, _ := pLock.Call(h)
			if p == 0 || size < 2 || size > 1<<20 {
				return ""
			}
			defer pUnlock.Call(h)
			buf := make([]uint16, size/2)
			_ = windows.ReadProcessMemory(windows.CurrentProcess(), p, (*byte)(unsafe.Pointer(&buf[0])), size/2*2, nil)
			for i, c := range buf {
				if c == 0 {
					buf = buf[:i]
					break
				}
			}
			return string(utf16.Decode(buf))
		}
		time.Sleep(15 * time.Millisecond)
	}
	return ""
}

func isItem(s string) bool {
	return strings.HasPrefix(s, "Item Class:") && strings.Contains(s, "\nRarity:")
}

// watchCopies: khi clipboard đổi NGAY SAU lúc người chơi tự bấm Ctrl+C thì đọc một lần.
// Luật GGG: chỉ đọc clipboard một lần cho mỗi lần bấm phím. Clipboard đổi vì lý do khác thì không đọc.
func watchCopies(a *app, copying func() bool, onItem func(point)) {
	last, _, _ := pSeq.Call()
	var pressed time.Time
	var at point // vị trí chuột lúc bấm, tức là món đồ đang được soi
	for range time.Tick(30 * time.Millisecond) {
		if copying() {
			pressed, at = time.Now(), cursor()
		}
		seq, _, _ := pSeq.Call()
		if seq == last {
			continue
		}
		last = seq
		if !a.watch.Load() || time.Since(pressed) > 700*time.Millisecond {
			continue
		}
		pressed = time.Time{}
		if s := readClipboard(); isItem(s) {
			onItem(at)
			a.emit("item", s)
		}
	}
}

type window struct {
	h       uintptr
	mu      sync.Mutex
	overlay bool
	asked   point // chỗ bấm Ctrl+C gần nhất
	origin  point
	style   uintptr
	ex      uintptr
	place   placement
}

func (w *window) long(i int) uintptr       { r, _, _ := pGetLong.Call(w.h, uintptr(i)); return r }
func (w *window) setLong(i int, v uintptr) { pSetLong.Call(w.h, uintptr(i), v) }

// workArea là phần màn hình chứa điểm p, trừ taskbar.
func workArea(p point) rect {
	mi := monitorInfo{Size: uint32(unsafe.Sizeof(monitorInfo{}))}
	mon, _, _ := pMonitorAt.Call(uintptr(*(*uint64)(unsafe.Pointer(&p))), 2)
	pMonitorInfo.Call(mon, uintptr(unsafe.Pointer(&mi)))
	return mi.Work
}

// fit thu cửa sổ lại nếu màn hình nhỏ, để thanh tiêu đề không bị tràn ra ngoài.
func (w *window) fit() {
	var r rect
	pGetRect.Call(w.h, uintptr(unsafe.Pointer(&r)))
	a := workArea(point{(r.L + r.R) / 2, (r.T + r.B) / 2})
	width, height := min(r.R-r.L, a.R-a.L), min(r.B-r.T, a.B-a.T)
	x, y := a.L+(a.R-a.L-width)/2, a.T+(a.B-a.T-height)/2
	pSetPos.Call(w.h, 0, uintptr(x), uintptr(y), uintptr(width), uintptr(height), 4)
}

// showOverlay đưa cửa sổ thành bảng nổi cạnh chuột, không cướp quyền điều khiển của game.
func (w *window) showOverlay(tall int) {
	w.mu.Lock()
	defer w.mu.Unlock()
	c := w.asked
	if !w.overlay {
		w.style, w.ex = w.long(gwlStyle), w.long(gwlExStyle)
		w.place.Len = uint32(unsafe.Sizeof(w.place))
		pGetPlace.Call(w.h, uintptr(unsafe.Pointer(&w.place)))
	}
	w.overlay, w.origin = true, c
	scale := 1.0
	if pDpi.Find() == nil {
		if d, _, _ := pDpi.Call(w.h); d > 0 {
			scale = float64(d) / 96
		}
	}
	area := workArea(c)
	width, height := int32(640*scale), min(int32(float64(tall)*scale), area.B-area.T)
	x, y := c.X+int32(28*scale), c.Y-height/3
	if x+width > area.R { // không đủ chỗ bên phải thì sang trái
		x = c.X - width - int32(28*scale)
	}
	x, y = max(x, area.L), min(max(y, area.T), area.B-height)
	w.setLong(gwlStyle, w.style&^wsOverlapped&^0x21000000|wsPopup)
	w.setLong(gwlExStyle, w.ex|exNoActivate|exToolWindow)
	pSetPos.Call(w.h, uintptr(topMost), uintptr(x), uintptr(y), uintptr(width), uintptr(height), swpNoActivate|swpFrame|swpShow)
}

// restore trả cửa sổ về như trước. front: người chơi muốn xem đầy đủ.
func (w *window) restore(front bool) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if !w.overlay {
		return
	}
	w.overlay = false
	w.setLong(gwlStyle, w.style&^wsPopup|wsOverlapped)
	w.setLong(gwlExStyle, w.ex)
	z, flags := uintptr(hwndBottom), uintptr(swpNoActivate)
	if front {
		z, flags = 0, 0
		w.place.Show = 1
	} else if w.place.Show == 2 {
		w.place.Show = swShowMinNoAct
	} else {
		w.place.Show = 4 // hiện nhưng không cướp quyền điều khiển
	}
	pSetPos.Call(w.h, uintptr(noTopMost), 0, 0, 0, 0, 3|swpNoActivate|swpFrame)
	pSetPlace.Call(w.h, uintptr(unsafe.Pointer(&w.place)))
	pSetPos.Call(w.h, z, 0, 0, 0, 0, 3|flags)
	if front {
		pForeground.Call(w.h)
	}
}

// leaving: chuột đã rời món đồ và không nằm trên bảng.
func (w *window) leaving() bool {
	w.mu.Lock()
	defer w.mu.Unlock()
	if !w.overlay {
		return false
	}
	var r rect
	pGetRect.Call(w.h, uintptr(unsafe.Pointer(&r)))
	c := cursor()
	const pad, far = 30, 140
	if c.X > r.L-pad && c.X < r.R+pad && c.Y > r.T-pad && c.Y < r.B+pad {
		w.origin = c // đã vào bảng: từ đây tính khoảng cách theo bảng
		return false
	}
	dx, dy := int64(c.X-w.origin.X), int64(c.Y-w.origin.Y)
	return dx*dx+dy*dy > far*far
}

func openBrowser(link string) error {
	return exec.Command("rundll32", "url.dll,FileProtocolHandler", link).Start()
}

func runHost(a *app, link string, browser bool) {
	name, _ := windows.UTF16PtrFromString("Local\\Tempersmith")
	if _, err := windows.CreateMutex(nil, false, name); err == windows.ERROR_ALREADY_EXISTS && !browser {
		t, _ := windows.UTF16PtrFromString(title)
		if h, _, _ := pFindWindow.Call(0, uintptr(unsafe.Pointer(t))); h != 0 {
			pForeground.Call(h)
		}
		return
	}
	if !browser {
		if v := webview2.NewWithOptions(webview2.WebViewOptions{DataPath: filepath.Join(a.dir, "webview"), AutoFocus: true, WindowOptions: webview2.WindowOptions{Title: title, Width: 1200, Height: 900, Center: true, IconId: 2}}); v != nil {
			defer v.Destroy()
			w := &window{h: uintptr(v.Window())}
			w.fit()
			a.mode = func(m string, height int) {
				if m == "overlay" { // giao diện đã tính xong và vẽ xong
					v.Dispatch(func() { w.showOverlay(height) })
					return
				}
				v.Dispatch(func() { w.restore(true) })
				a.emit("mode", "main")
			}
			go watchCopies(a, ctrlC, func(p point) { w.mu.Lock(); w.asked = p; w.mu.Unlock() })
			go func() {
				for range time.Tick(120 * time.Millisecond) {
					if w.leaving() {
						v.Dispatch(func() { w.restore(false) })
						a.emit("mode", "main")
					}
				}
			}()
			v.Navigate(link)
			v.Run()
			return
		}
		log.Print("không có WebView2, chuyển sang trình duyệt")
	}
	if err := openBrowser(link); err != nil {
		fatal(err)
	}
	log.Print("Đang chạy tại ", link)
	watchCopies(a, ctrlC, func(point) {}) // chạy tới khi người dùng đóng tiến trình
}
