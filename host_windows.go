//go:build windows

package main

import (
	"log"
	"os"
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
	pSetLong     = user32.NewProc("SetWindowLongPtrW")
	pForeground  = user32.NewProc("SetForegroundWindow")
	pShow        = user32.NewProc("ShowWindow")
	pIconic      = user32.NewProc("IsIconic")
	pFindWindow  = user32.NewProc("FindWindowW")
	pMonitorAt   = user32.NewProc("MonitorFromPoint")
	pMonitorInfo = user32.NewProc("GetMonitorInfoW")
	pDpi         = user32.NewProc("GetDpiForWindow")
	pLock        = kernel32.NewProc("GlobalLock")
	pUnlock      = kernel32.NewProc("GlobalUnlock")
	pSize        = kernel32.NewProc("GlobalSize")
)

const (
	title         = "Tempersmith"
	panelTitle    = "Tempersmith panel"
	vkControl     = 0x11
	vkMenu        = 0x12 // Alt
	cfUnicode     = 13
	wsPopup       = 0x80000000
	exNoActivate  = 0x08000000
	exToolWindow  = 0x00000080
	swpNoActivate = 0x0010
	swpFrame      = 0x0020
	swpShow       = 0x0040
)

var ( // chỉ số âm phải đi qua biến để đổi kiểu
	gwlStyle   = -16
	gwlExStyle = -20
	topMost    = -1
)

type point struct{ X, Y int32 }
type rect struct{ L, T, R, B int32 }
type monitorInfo struct {
	Size          uint32
	Monitor, Work rect
	Flags         uint32
}

func fatal(err error) {
	t, _ := windows.UTF16PtrFromString(title)
	m, _ := windows.UTF16PtrFromString("Tempersmith could not start / Không mở được Tempersmith:\n" + plain(err))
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

// isItem nhận món đồ và gem. Riêng Meta gem của PoE2 được game copy ra mà thiếu dòng "Item Class:".
func isItem(s string) bool {
	return strings.HasPrefix(s, "Item Class:") && strings.Contains(s, "\nRarity:") || strings.HasPrefix(s, "Rarity: Gem")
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

// Bảng cạnh chuột là một cửa sổ riêng, dựng sẵn và để ngoài màn hình nên hiện ra ngay.
type panel struct {
	h      uintptr
	mu     sync.Mutex
	shown  bool
	pinned bool
	asked  point // chỗ bấm Ctrl+C gần nhất
	anchor point // chỗ bảng đang bám vào
	origin point
	until  time.Time // khác 0: đang hiện cảnh báo, tự ẩn vào lúc này
}

// workArea là phần màn hình chứa điểm p, trừ taskbar.
func workArea(p point) rect {
	mi := monitorInfo{Size: uint32(unsafe.Sizeof(monitorInfo{}))}
	mon, _, _ := pMonitorAt.Call(uintptr(*(*uint64)(unsafe.Pointer(&p))), 2)
	pMonitorInfo.Call(mon, uintptr(unsafe.Pointer(&mi)))
	return mi.Work
}

// fit thu cửa sổ chính lại nếu màn hình nhỏ, để thanh tiêu đề không bị tràn ra ngoài.
func fit(h uintptr) {
	var r rect
	pGetRect.Call(h, uintptr(unsafe.Pointer(&r)))
	a := workArea(point{(r.L + r.R) / 2, (r.T + r.B) / 2})
	width, height := min(r.R-r.L, a.R-a.L), min(r.B-r.T, a.B-a.T)
	x, y := a.L+(a.R-a.L-width)/2, a.T+(a.B-a.T-height)/2
	pSetPos.Call(h, 0, uintptr(x), uintptr(y), uintptr(width), uintptr(height), 4)
}

const away = -32000 // toạ độ ngoài mọi màn hình

// prepare biến cửa sổ thường thành bảng nổi: không viền, không hiện ở taskbar, không cướp quyền điều khiển của game.
func prepare(h uintptr, width, height int) {
	set := func(i int, v uintptr) { pSetLong.Call(h, uintptr(i), v) }
	pShow.Call(h, 0)
	set(gwlStyle, wsPopup)
	set(gwlExStyle, exNoActivate|exToolWindow)
	pos := away
	pSetPos.Call(h, uintptr(topMost), uintptr(pos), uintptr(pos), uintptr(width), uintptr(height), swpNoActivate|swpFrame|swpShow)
}

func (p *panel) show(tall int) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if !p.pinned || !p.shown {
		p.origin, p.anchor = p.asked, p.asked
	}
	p.shown, p.until = true, time.Time{}
	p.place(tall)
}

// note hiện bảng ở mép trái màn hình trong ít giây, dùng khi vừa vào một khu nguy hiểm. Bảng đang ghim thì để yên.
func (p *panel) note(tall int) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.pinned && p.shown {
		return
	}
	p.anchor = cursor() // chỉ để biết đang chơi ở màn hình nào
	p.shown, p.until = true, time.Now().Add(9*time.Second)
	p.place(tall)
}

// resize đổi chiều cao của bảng đang hiện mà không đổi chỗ bám. Bảng đã ẩn thì không hiện lại.
func (p *panel) resize(tall int) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.shown {
		p.place(tall)
	}
}

func (p *panel) place(tall int) {
	c, scale := p.anchor, 1.0
	if pDpi.Find() == nil {
		if d, _, _ := pDpi.Call(p.h); d > 0 {
			scale = float64(d) / 96
		}
	}
	area := workArea(c)
	width, height := int32(460*scale), min(int32(float64(tall)*scale), area.B-area.T)
	x, y := c.X+int32(28*scale), c.Y-height/3
	if x+width > area.R { // không đủ chỗ bên phải thì sang trái
		x = c.X - width - int32(28*scale)
	}
	if !p.until.IsZero() {
		x, y = area.L+int32(20*scale), area.T+(area.B-area.T)/4
	}
	x, y = max(x, area.L), min(max(y, area.T), area.B-height)
	pSetPos.Call(p.h, uintptr(topMost), uintptr(x), uintptr(y), uintptr(width), uintptr(height), swpNoActivate|swpShow)
}

func (p *panel) hide() {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.shown, p.pinned = false, false
	pos := away
	pSetPos.Call(p.h, uintptr(topMost), uintptr(pos), uintptr(pos), 0, 0, swpNoActivate|1)
}

// leaving: chuột đã rời món đồ và không nằm trên bảng.
func (p *panel) leaving() bool {
	p.mu.Lock()
	defer p.mu.Unlock()
	if !p.shown || p.pinned {
		return false
	}
	if !p.until.IsZero() {
		return time.Now().After(p.until)
	}
	var r rect
	pGetRect.Call(p.h, uintptr(unsafe.Pointer(&r)))
	c := cursor()
	const pad, far = 30, 140
	if c.X > r.L-pad && c.X < r.R+pad && c.Y > r.T-pad && c.Y < r.B+pad {
		p.origin = c // đã vào bảng: từ đây tính khoảng cách theo bảng
		return false
	}
	dx, dy := int64(c.X-p.origin.X), int64(c.Y-p.origin.Y)
	return dx*dx+dy*dy > far*far
}

// float dựng một cửa sổ nổi. Thư viện luôn cho cửa sổ hiện ra ngay khi tạo, nên một luồng khác đẩy nó ra ngoài màn hình tức thì.
func float(a *app, name, link string, width, height uint) uintptr {
	done := make(chan struct{})
	go func() {
		t, _ := windows.UTF16PtrFromString(name)
		pos := away
		for {
			select {
			case <-done:
				return
			case <-time.After(time.Millisecond):
				if h, _, _ := pFindWindow.Call(0, uintptr(unsafe.Pointer(t))); h != 0 {
					pSetPos.Call(h, 0, uintptr(pos), uintptr(pos), 0, 0, swpNoActivate|1|4)
					return
				}
			}
		}
	}()
	v := webview2.NewWithOptions(webview2.WebViewOptions{DataPath: filepath.Join(a.dir, "webview"), WindowOptions: webview2.WindowOptions{Title: name, Width: width, Height: height, IconId: 2}})
	close(done)
	if v == nil {
		return 0
	}
	h := uintptr(v.Window())
	prepare(h, int(width), int(height))
	v.Navigate(link)
	return h
}

// installRoots liệt kê các thư mục thường chứa game: bản cài thẳng, bản Steam (kể cả thư viện ở ổ khác) và Epic.
func installRoots() []string {
	out := []string{}
	mask, _ := windows.GetLogicalDrives()
	for i := range 26 {
		if mask&(1<<i) == 0 {
			continue
		}
		d := string(rune('A'+i)) + `:\`
		if p, _ := windows.UTF16PtrFromString(d); windows.GetDriveType(p) != windows.DRIVE_FIXED {
			continue // ổ mạng, ổ đĩa rời: hỏi tới có thể treo lâu
		}
		for _, r := range []string{`Program Files (x86)\Grinding Gear Games`, `Program Files\Grinding Gear Games`, `Grinding Gear Games`, `Games\Grinding Gear Games`, `Games`, ``, `Program Files\Epic Games`, `Epic Games`, `Program Files (x86)\Steam\steamapps\common`, `Program Files\Steam\steamapps\common`, `Steam\steamapps\common`, `SteamLibrary\steamapps\common`, `Games\SteamLibrary\steamapps\common`, `Games\Steam\steamapps\common`} {
			out = append(out, filepath.Join(d, r))
		}
		for _, r := range []string{`Program Files (x86)\Steam`, `Program Files\Steam`, `Steam`} {
			if b, err := os.ReadFile(filepath.Join(d, r, "steamapps", "libraryfolders.vdf")); err == nil {
				out = append(out, steamLibraries(b)...)
			}
		}
	}
	return out
}

func openBrowser(link string) error {
	return exec.Command("rundll32", "url.dll,FileProtocolHandler", link).Start()
}

// outlive chờ bản cũ thoát hẳn rồi bản mới mới mở, để không tranh nhau khoá và thư mục WebView2.
func outlive(pid int) {
	h, err := windows.OpenProcess(windows.SYNCHRONIZE, false, uint32(pid))
	if err != nil {
		return // đã thoát rồi
	}
	defer windows.CloseHandle(h)
	_, _ = windows.WaitForSingleObject(h, 20_000)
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
	a.open, a.clip = openBrowser, writeClipboard
	if exe, err := os.Executable(); err == nil {
		a.up.exe, a.up.quit = exe, func() { os.Exit(0) }
		go a.up.sweep(filepath.Join(a.dir, "update"))
	}
	documents = func() string {
		p, err := windows.KnownFolderPath(windows.FOLDERID_Documents, 0)
		if err != nil {
			return ""
		}
		return p
	}
	awake()
	if !browser {
		if v := webview2.NewWithOptions(webview2.WebViewOptions{DataPath: filepath.Join(a.dir, "webview"), AutoFocus: true, WindowOptions: webview2.WindowOptions{Title: title, Width: 1360, Height: 900, Center: true, IconId: 2}}); v != nil {
			defer v.Destroy()
			main := uintptr(v.Window())
			fit(main)
			v.Navigate(link)
			front := func() {
				if m, _, _ := pIconic.Call(main); m != 0 {
					pShow.Call(main, 9)
				}
				pForeground.Call(main)
			}
			shop := &sideView{title: tradeTitle, w: 940, h0: 820}
			a.beside = func(link string) bool { return shop.show(a, link) }
			a.ninja, a.ninjaShut = ninjaView(a)
			p := &panel{h: float(a, panelTitle, link+"panel.html", 460, 480)}
			if d := (&dock{h: float(a, dockTitle, link+"dock.html", 400, 480), w: 38, t: 150, lens: newLens()}); d.h != 0 {
				a.dock = d.want
				a.tags = func(s sheet) bool { return d.lens.lay(s, v.Dispatch) }
				go d.watch(a, func(h uintptr) bool { return h != 0 && h == p.h || shop.is(h) }, v.Dispatch)
			}
			if p.h != 0 {
				a.panel = func(cmd string, height int) {
					v.Dispatch(func() {
						switch cmd {
						case "show":
							p.show(height)
						case "note":
							p.note(height)
						case "size":
							p.resize(height)
						case "pin", "unpin":
							p.mu.Lock()
							p.pinned = cmd == "pin"
							p.mu.Unlock()
						case "main":
							p.hide()
							front()
						default:
							p.hide()
						}
					})
				}
				go func() {
					for range time.Tick(120 * time.Millisecond) {
						if p.leaving() {
							v.Dispatch(p.hide)
						}
					}
				}()
				go watchCopies(a, ctrlC, func(at point) { p.mu.Lock(); p.asked = at; p.mu.Unlock() })
			} else {
				go watchCopies(a, ctrlC, func(point) {})
			}
			a.up.quit = func() { v.Dispatch(v.Terminate) }
			front()
			v.Run()
			return
		}
		log.Print("WebView2 is missing, opening in the browser (không có WebView2)")
	}
	if err := openBrowser(link); err != nil {
		fatal(err)
	}
	log.Print("Running at (đang chạy tại) ", link)
	watchCopies(a, ctrlC, func(point) {}) // chạy tới khi người dùng đóng tiến trình
}
