// Tempersmith: vỏ ứng dụng. Phục vụ giao diện trên máy người dùng và làm cầu nối tới clipboard, cửa sổ, bảng giá.
// Không gửi phím, không đọc bộ nhớ hay file của game.
package main

import (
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
	"os"
	"path/filepath"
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
	dir   string // thư mục lưu cài đặt và dữ liệu cập nhật
	token string
	host  string
	watch atomic.Bool
	mode  func(string, int) // đổi cửa sổ: "main", hoặc "overlay" kèm chiều cao nội dung

	mu   sync.Mutex
	subs map[chan event]struct{}
}

func (a *app) emit(name string, v any) {
	b, err := json.Marshal(v)
	if err != nil {
		return
	}
	data := string(b)
	if s, ok := v.(string); ok && name == "mode" {
		data = s
	}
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
		return errors.New("dữ liệu quá lớn")
	}
	if !json.Valid(b) {
		return errors.New("không phải JSON hợp lệ")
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
			return errors.New("dữ liệu game không đầy đủ")
		}
		return nil
	}
}

// data trả bản đã cập nhật nếu nó mới hơn bản đi kèm chương trình.
func (a *app) data(game string) ([]byte, error) {
	built, err := webFS.ReadFile("web/data/" + game + ".json")
	if err != nil {
		return nil, err
	}
	local, err := os.ReadFile(filepath.Join(a.dir, game+".json"))
	if err != nil || checkData(game)(local) != nil {
		return built, nil
	}
	var x, y meta
	if json.Unmarshal(built, &x) != nil || json.Unmarshal(local, &y) != nil || y.Meta.Date < x.Meta.Date {
		return built, nil
	}
	return local, nil
}

var client = &http.Client{Timeout: 20 * time.Second}

// priceFile do .github/workflows/prices.yml cập nhật mỗi giờ. poe.ninja yêu cầu app desktop không gọi API của họ từ máy người dùng.
var priceFile = "https://raw.githubusercontent.com/vudang4494/tempersmith/prices/prices.json"

func (a *app) prices(w http.ResponseWriter, r *http.Request) {
	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, priceFile, nil)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	req.Header.Set("User-Agent", "Tempersmith/"+version+" (+https://github.com/vudang4494/tempersmith)")
	res, err := client.Do(req)
	if err != nil {
		http.Error(w, "không tải được bảng giá: "+err.Error(), http.StatusBadGateway)
		return
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		http.Error(w, "GitHub trả mã "+res.Status, http.StatusBadGateway)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_, _ = io.Copy(w, io.LimitReader(res.Body, maxBody))
}

func (a *app) events(w http.ResponseWriter, r *http.Request) {
	f, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "không hỗ trợ", http.StatusInternalServerError)
		return
	}
	c := make(chan event, 8)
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
	m.HandleFunc("GET /{$}", func(w http.ResponseWriter, _ *http.Request) {
		b, _ := webFS.ReadFile("web/index.html")
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = w.Write([]byte(strings.Replace(string(b), "<script", "<script>window.TEMPERSMITH=1</script>\n<script", 1)))
	})
	m.HandleFunc("GET /data/{file}", func(w http.ResponseWriter, r *http.Request) {
		g := strings.TrimSuffix(r.PathValue("file"), ".json")
		if !games(g) {
			http.NotFound(w, r)
			return
		}
		b, err := a.data(g)
		if err != nil {
			fail(w, err)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write(b)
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
		}
	})
	m.HandleFunc("POST /api/data/{game}", func(w http.ResponseWriter, r *http.Request) {
		g := r.PathValue("game")
		if !games(g) {
			http.NotFound(w, r)
			return
		}
		if err := a.save(g+".json", r.Body, checkData(g)); err != nil {
			fail(w, err)
		}
	})
	m.HandleFunc("GET /api/prices", a.prices)
	m.HandleFunc("GET /api/events", a.events)
	m.HandleFunc("POST /api/watch", func(_ http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(io.LimitReader(r.Body, 8))
		a.watch.Store(string(b) == "true")
	})
	m.HandleFunc("POST /api/window", func(_ http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(io.LimitReader(r.Body, 16))
		name, size, _ := strings.Cut(string(b), " ")
		if a.mode == nil || (name != "main" && name != "overlay") {
			return
		}
		height, err := strconv.Atoi(size)
		if err != nil {
			height = 470
		}
		a.mode(name, min(max(height, 200), 900))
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
	browser := flag.Bool("browser", false, "mở bằng trình duyệt thay vì cửa sổ riêng")
	show := flag.Bool("version", false, "in phiên bản rồi thoát")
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
	runHost(a, link, *browser)
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	_ = srv.Shutdown(ctx) // kết nối sự kiện luôn mở, hết giờ là bình thường
}
