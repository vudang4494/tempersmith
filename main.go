// Tempersmith: vỏ ứng dụng. Phục vụ giao diện trên máy người dùng và làm cầu nối tới clipboard, cửa sổ, bảng giá.
// Không gửi phím, không đọc bộ nhớ game. File duy nhất của game mà app có thể đọc là log Client.txt, và chỉ khi người chơi bật (gamelog.go).
package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

//go:embed web
var webFS embed.FS

var version = "dev" // gán lúc build: -ldflags "-X main.version=..."

const maxBody = 32 << 20

type event struct{ name, data string }

type app struct {
	dir    string // thư mục lưu cài đặt và dữ liệu cập nhật
	token  string
	host   string
	watch  atomic.Bool
	panel  func(cmd string, height int) // bảng cạnh chuột: show (kèm chiều cao nội dung), note (cảnh báo ở mép trái, tự ẩn), hide, pin, unpin; main: mở cửa sổ chính
	open   func(link string) error      // mở trang phát hành bằng trình duyệt mặc định
	dock   func(q dockWish)             // bảng cạnh game
	beside func(link string) bool       // mở trang trade trong cửa sổ nổi cạnh game; false: không mở được
	clip   func(s string) error         // ghi clipboard khi người chơi bấm nút Chép trên bảng
	tags   func(s sheet) bool           // đặt thẻ giá trong suốt lên trên game; false: người chơi đã đi chỗ khác
	shots  shots                        // ảnh vừa chụp theo phím bấm, giữ tối đa vài giây trong bộ nhớ

	mu   sync.Mutex
	subs map[chan event]struct{}

	pobLock sync.Mutex // mỗi lúc chỉ một lần cập nhật Path of Building

	logMu   sync.Mutex
	logStop chan struct{}
	logPace time.Duration   // nhịp đọc log, 0 là 1 giây
	roots   func() []string // nơi tìm game, nil là các chỗ cài thường gặp
}

func (a *app) emit(name string, v any) {
	b, err := json.Marshal(v)
	if err != nil {
		return
	}
	data := string(b)
	a.mu.Lock()
	defer a.mu.Unlock()
	for c := range a.subs {
		select {
		case c <- event{name, data}:
		default: // giao diện chưa kịp đọc: bỏ, không chặn vòng đọc clipboard
		}
	}
}

func games(g string) bool { return g == "poe1" || g == "poe2" }

// save ghi qua file tạm rồi đổi tên, để mất điện giữa chừng không làm hỏng file cũ.
func (a *app) save(name string, r io.Reader, check func([]byte) error) error {
	b, err := io.ReadAll(io.LimitReader(r, maxBody+1))
	if err != nil {
		return err
	}
	if len(b) > maxBody {
		return fail2("dữ liệu quá lớn", "the data is too large")
	}
	if !json.Valid(b) {
		return fail2("không phải JSON hợp lệ", "this is not valid JSON")
	}
	if check != nil {
		if err := check(b); err != nil {
			return err
		}
	}
	tmp := filepath.Join(a.dir, name+".tmp")
	if err := os.WriteFile(tmp, b, 0o600); err != nil {
		return err
	}
	return os.Rename(tmp, filepath.Join(a.dir, name))
}

type meta struct {
	Meta struct {
		Game string `json:"game"`
		Date string `json:"date"`
	} `json:"meta"`
	Mods  []json.RawMessage `json:"mods"`
	Bases []json.RawMessage `json:"bases"`
}

func checkData(game string) func([]byte) error {
	return func(b []byte) error {
		var m meta
		if err := json.Unmarshal(b, &m); err != nil {
			return err
		}
		if m.Meta.Game != game || len(m.Mods) < 500 || len(m.Bases) < 300 {
			return fail2("dữ liệu game không đầy đủ", "the game data is incomplete")
		}
		return nil
	}
}

var client = &http.Client{Timeout: 20 * time.Second}

// priceFile do .github/workflows/prices.yml cập nhật, nhanh nhất mỗi giờ một lần. poe.ninja yêu cầu app desktop không gọi API của họ từ máy người dùng.
var priceFile = "https://raw.githubusercontent.com/vudang4494/tempersmith/prices/prices.json"

func (a *app) prices(w http.ResponseWriter, r *http.Request) {
	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, priceFile, nil)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	req.Header.Set("User-Agent", "Tempersmith/"+version+" (+https://github.com/vudang4494/tempersmith)")
	res, err := patient(client, req)
	if err != nil {
		http.Error(w, wrap("không tải được bảng giá", "could not download prices", err), http.StatusBadGateway)
		return
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		http.Error(w, two("GitHub trả mã "+res.Status, "GitHub answered "+res.Status), http.StatusBadGateway)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_, _ = io.Copy(w, io.LimitReader(res.Body, maxBody))
}

const repo = "vudang4494/tempersmith"

// tradeLink chỉ nhận trang tìm đồ của GGG. Mọi địa chỉ khác trả về chuỗi rỗng.
func tradeLink(s string) string {
	u, err := url.Parse(s)
	if err != nil || u.Scheme != "https" || u.Host != "www.pathofexile.com" || u.User != nil || strings.Contains(u.Path, "..") || !(strings.HasPrefix(u.Path, "/trade/search/") || strings.HasPrefix(u.Path, "/trade2/search/poe2/")) {
		return ""
	}
	return u.String()
}

var releaseAPI = "https://api.github.com/repos/" + repo + "/releases/latest"

// latest cho biết có bản mới hơn bản đang chạy không. Không có mạng thì trả lỗi, giao diện bỏ qua.
func (a *app) latest(w http.ResponseWriter, r *http.Request) {
	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, releaseAPI, nil)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	req.Header.Set("User-Agent", "Tempersmith/"+version)
	res, err := client.Do(req)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadGateway)
		return
	}
	defer res.Body.Close()
	var rel struct {
		Tag string `json:"tag_name"`
	}
	if res.StatusCode != http.StatusOK || json.NewDecoder(io.LimitReader(res.Body, 1<<20)).Decode(&rel) != nil {
		http.Error(w, two("GitHub trả mã "+res.Status, "GitHub answered "+res.Status), http.StatusBadGateway)
		return
	}
	out := map[string]string{"version": version, "newer": ""}
	if newer(rel.Tag, version) {
		out["newer"] = rel.Tag
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(out)
}

// newer so hai số phiên bản dạng 1.2.3. Bản tự build (dev) không bị nhắc.
func newer(tag, have string) bool {
	parse := func(s string) (v [3]int, ok bool) {
		p := strings.Split(strings.TrimPrefix(s, "v"), ".")
		if len(p) != 3 {
			return v, false
		}
		for i, x := range p {
			n, err := strconv.Atoi(x)
			if err != nil {
				return v, false
			}
			v[i] = n
		}
		return v, true
	}
	x, ok1 := parse(tag)
	y, ok2 := parse(have)
	return ok1 && ok2 && slices.Compare(x[:], y[:]) > 0
}

func (a *app) events(w http.ResponseWriter, r *http.Request) {
	f, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, two("không hỗ trợ", "not supported"), http.StatusInternalServerError)
		return
	}
	c := make(chan event, 32)
	a.mu.Lock()
	a.subs[c] = struct{}{}
	a.mu.Unlock()
	defer func() { a.mu.Lock(); delete(a.subs, c); a.mu.Unlock() }()
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-store")
	fmt.Fprint(w, ": ok\n\n")
	f.Flush()
	tick := time.NewTicker(25 * time.Second)
	defer tick.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
		case <-tick.C:
			fmt.Fprint(w, ": \n\n")
		case e := <-c:
			fmt.Fprintf(w, "event: %s\ndata: %s\n\n", e.name, e.data)
		}
		f.Flush()
	}
}

func (a *app) routes() http.Handler {
	sub, err := fs.Sub(webFS, "web")
	if err != nil {
		panic(err) // lỗi lúc build, không thể xảy ra khi chạy
	}
	fail := func(w http.ResponseWriter, err error) { http.Error(w, err.Error(), http.StatusBadRequest) }
	m := http.NewServeMux()
	m.Handle("/", http.FileServerFS(sub))
	for path, file := range map[string]string{"GET /{$}": "web/index.html", "GET /panel.html": "web/panel.html", "GET /dock.html": "web/dock.html"} {
		m.HandleFunc(path, func(w http.ResponseWriter, _ *http.Request) {
			b, _ := webFS.ReadFile(file)
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			_, _ = w.Write([]byte(strings.Replace(string(b), "<script", "<script>window.TEMPERSMITH=1</script>\n<script", 1)))
		})
	}
	for _, d := range []string{"data", "gems", "areas", "engine", "tree", "maps", "uniques"} { // bản đã tải về thay cho bản đi kèm
		m.HandleFunc("GET /"+d+"/{file}", func(w http.ResponseWriter, r *http.Request) {
			name := d + "/" + r.PathValue("file")
			b, err := a.asset(name)
			if name == "engine/info.json" {
				b, err = a.info()
			}
			if err != nil {
				http.NotFound(w, r)
				return
			}
			w.Header().Set("Cache-Control", "no-cache")
			http.ServeContent(w, r, name, time.Time{}, bytes.NewReader(b))
		})
	}
	m.HandleFunc("POST /api/pob", func(w http.ResponseWriter, r *http.Request) { // rỗng: kiểm bản mới ngay. "drop poe2": bỏ gói hỏng
		b, _ := io.ReadAll(io.LimitReader(r.Body, 32))
		got := map[string]string{}
		var err error
		if g, ok := strings.CutPrefix(string(b), "drop "); ok {
			if !games(g) {
				http.NotFound(w, r)
				return
			}
			err = a.pobDrop(g)
		} else {
			got, err = a.pobUpdate(r.Context())
		}
		if err != nil {
			http.Error(w, err.Error(), http.StatusBadGateway)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(got)
	})
	m.HandleFunc("GET /api/state", func(w http.ResponseWriter, _ *http.Request) {
		b, err := os.ReadFile(filepath.Join(a.dir, "state.json"))
		if err != nil || !json.Valid(b) {
			b = []byte("null")
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write(b)
	})
	m.HandleFunc("POST /api/state", func(w http.ResponseWriter, r *http.Request) {
		if err := a.save("state.json", r.Body, nil); err != nil {
			fail(w, err)
			return
		}
		a.emit("state", r.Header.Get("X-Client")) // cửa sổ kia đọc lại nhân vật, giá
	})
	m.HandleFunc("GET /api/prices", a.prices)
	m.HandleFunc("GET /api/market", a.marketRead)
	m.HandleFunc("POST /api/market", a.marketWrite)
	m.HandleFunc("GET /api/exchange", a.marketHour)
	m.HandleFunc("GET /api/builds/{name...}", a.library)
	m.HandleFunc("GET /api/snap/{name}", a.snapRead)
	m.HandleFunc("POST /api/snap/{name}", a.snapWrite)
	m.HandleFunc("GET /api/memo/{name}", a.memoRead)
	m.HandleFunc("POST /api/memo/{name}", a.memoWrite)
	m.HandleFunc("POST /api/build", a.build)
	m.HandleFunc("POST /api/export", func(w http.ResponseWriter, r *http.Request) { // danh sách nhân vật, ghi vào thư mục Downloads
		b, err := io.ReadAll(io.LimitReader(r.Body, maxBody))
		if err != nil || !json.Valid(b) {
			fail(w, fail2("danh sách không hợp lệ", "the list is not valid"))
			return
		}
		dir := a.dir
		if home, err := os.UserHomeDir(); err == nil {
			if d := filepath.Join(home, "Downloads"); isDir(d) {
				dir = d
			}
		}
		file := filepath.Join(dir, "tempersmith-characters-"+time.Now().Format("2006-01-02-150405")+".json")
		if err := os.WriteFile(file, b, 0o600); err != nil {
			fail(w, err)
			return
		}
		_, _ = io.WriteString(w, file)
	})
	m.HandleFunc("GET /api/events", a.events)
	m.HandleFunc("POST /api/watch", func(_ http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(io.LimitReader(r.Body, 8))
		a.watch.Store(string(b) == "true")
	})
	m.HandleFunc("POST /api/log", func(w http.ResponseWriter, r *http.Request) {
		var q logWish
		if err := json.NewDecoder(io.LimitReader(r.Body, 8<<10)).Decode(&q); err != nil {
			fail(w, err)
			return
		}
		a.followLogs(q)
	})
	m.HandleFunc("POST /api/window", func(_ http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(io.LimitReader(r.Body, 16))
		cmd, size, _ := strings.Cut(string(b), " ")
		if a.panel == nil || !slices.Contains([]string{"show", "note", "size", "hide", "pin", "unpin", "main"}, cmd) {
			return
		}
		height, err := strconv.Atoi(size)
		if err != nil {
			height = 480
		}
		a.panel(cmd, min(max(height, 80), 1400))
	})
	a.dockRoutes(m)
	a.shotRoutes(m)
	m.HandleFunc("GET /api/version", a.latest)
	m.HandleFunc("POST /api/open", func(w http.ResponseWriter, r *http.Request) { // chỉ mở trang tải bản mới hoặc trang tìm đồ của GGG
		b, err := io.ReadAll(io.LimitReader(r.Body, 8192))
		link := "https://github.com/" + repo + "/releases/latest"
		if err == nil && string(b) != "release" {
			if link = tradeLink(string(b)); link == "" {
				http.Error(w, two("link không được phép", "this link is not allowed"), http.StatusBadRequest)
				return
			}
		}
		if r.URL.Query().Get("in") == "game" && string(b) != "release" && a.beside != nil && a.beside(link) {
			return
		}
		if a.open == nil {
			return
		}
		if err := a.open(link); err != nil {
			fail(w, err)
		}
	})
	// Đường dẫn có mã ngẫu nhiên và kiểm tra Host: trang web khác trong trình duyệt không gọi vào được.
	inner := http.StripPrefix("/"+a.token, m)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != a.host || !strings.HasPrefix(r.URL.Path, "/"+a.token+"/") {
			http.NotFound(w, r)
			return
		}
		inner.ServeHTTP(w, r)
	})
}

func newApp(dir string) (*app, net.Listener, string, error) {
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return nil, nil, "", err
	}
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return nil, nil, "", err
	}
	key := make([]byte, 16)
	if _, err := rand.Read(key); err != nil {
		return nil, nil, "", errors.Join(err, ln.Close())
	}
	a := &app{dir: dir, token: hex.EncodeToString(key), host: ln.Addr().String(), subs: map[chan event]struct{}{}}
	return a, ln, "http://" + a.host + "/" + a.token + "/", nil
}

func main() {
	browser := flag.Bool("browser", false, "open in the browser instead of its own window (mở bằng trình duyệt)")
	show := flag.Bool("version", false, "print the version and exit (in phiên bản rồi thoát)")
	flag.Parse()
	if *show {
		fmt.Println("Tempersmith", version)
		return
	}
	cfg, err := os.UserConfigDir()
	if err != nil {
		fatal(err)
	}
	a, ln, link, err := newApp(filepath.Join(cfg, "Tempersmith"))
	if err != nil {
		fatal(err)
	}
	srv := &http.Server{Handler: a.routes(), ReadHeaderTimeout: 10 * time.Second}
	go func() {
		if err := srv.Serve(ln); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Print(err)
		}
	}()
	bg, stop := context.WithCancel(context.Background())
	go a.followPob(bg)
	runHost(a, link, *browser)
	stop()
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	_ = srv.Shutdown(ctx) // kết nối sự kiện luôn mở, hết giờ là bình thường
}
