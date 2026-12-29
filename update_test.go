package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

// shop giả làm GitHub: một bản phát hành v9.0.0. breaks: số lần đứt giữa chừng trước khi chịu gửi hết.
type shop struct {
	mu     sync.Mutex
	tag    string
	body   []byte
	sum    string
	breaks int
	ranges []string
	hits   int
}

func (s *shop) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()
	switch r.URL.Path {
	case "/latest":
		fmt.Fprintf(w, `{"tag_name":%q}`, s.tag)
	case "/" + s.tag + "/SHA256SUMS.txt":
		fmt.Fprintf(w, "%s  Tempersmith.exe\n", s.sum)
	case "/" + s.tag + "/Tempersmith.exe":
		s.hits++
		s.ranges = append(s.ranges, r.Header.Get("Range"))
		if s.breaks > 0 {
			s.breaks--
			w.Header().Set("Content-Length", fmt.Sprint(len(s.body)))
			_, _ = w.Write(s.body[:len(s.body)/3])
			w.(http.Flusher).Flush()
			panic(http.ErrAbortHandler)
		}
		http.ServeContent(w, r, "x", time.Time{}, bytes.NewReader(s.body))
	default:
		http.NotFound(w, r)
	}
}

func upgrading(t *testing.T) (*app, string, *shop, string) {
	t.Helper()
	body := bytes.Repeat([]byte("new version "), 60000)
	sum := sha256.Sum256(body)
	s := &shop{tag: "v9.0.0", body: body, sum: hex.EncodeToString(sum[:])}
	f := httptest.NewServer(s)
	t.Cleanup(f.Close)
	a, link := start(t)
	oldAPI, oldFiles, oldVersion, oldPause := releaseAPI, releaseFiles, version, pause
	releaseAPI, releaseFiles, version, pause = f.URL+"/latest", f.URL+"/", "1.0.0", time.Millisecond
	t.Cleanup(func() { releaseAPI, releaseFiles, version, pause = oldAPI, oldFiles, oldVersion, oldPause })
	a.up.exe = filepath.Join(t.TempDir(), "Tempersmith (1).exe") // tên trình duyệt hay đặt khi tải lần hai
	if err := os.WriteFile(a.up.exe, []byte("old"), 0o755); err != nil {
		t.Fatal(err)
	}
	a.up.probe = func(_ context.Context, p string) (string, error) {
		b, err := os.ReadFile(p)
		if !bytes.HasPrefix(b, []byte("new version")) {
			return "", errors.New("không phải bản mới")
		}
		return "9.0.0", err
	}
	return a, link, s, a.up.exe
}

func read(t *testing.T, p string) string {
	t.Helper()
	b, err := os.ReadFile(p)
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

func names(t *testing.T, dir string) string {
	t.Helper()
	L, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	out := []string{}
	for _, f := range L {
		out = append(out, f.Name())
	}
	return strings.Join(out, "|")
}

func TestUpdateTakesTheNewVersion(t *testing.T) {
	a, link, s, exe := upgrading(t)
	if _, b := get(t, link+"api/version"); !strings.Contains(b, `"newer":"v9.0.0"`) || !strings.Contains(b, `"self":true`) || !strings.Contains(b, `"ready":""`) {
		t.Fatal(b)
	}
	if c := post(t, link+"api/restart", ""); c != 400 {
		t.Fatalf("chưa có bản mới mà vẫn cho mở lại: %d", c)
	}
	if c := post(t, link+"api/update", ""); c != 200 {
		t.Fatal(c)
	}
	if read(t, exe) != string(s.body) || read(t, exe+".old") != "old" {
		t.Fatal("chưa đổi chỗ hai file: ", names(t, filepath.Dir(exe)))
	}
	if _, b := get(t, link+"api/version"); !strings.Contains(b, `"ready":"v9.0.0"`) {
		t.Fatal(b)
	}
	if err := a.upgrade(t.Context(), s.tag); err != nil || s.hits != 1 { // đã có rồi thì không tải lại
		t.Fatal(err, s.hits)
	}
	// Có thêm bản mới hơn khi app vẫn đang mở: thay tiếp, file của bản đang chạy phải còn
	s.mu.Lock()
	s.tag = "v9.1.0"
	s.mu.Unlock()
	a.up.probe = func(context.Context, string) (string, error) { return "9.1.0", nil }
	if err := a.upgrade(t.Context(), "v9.1.0"); err != nil || a.up.waiting() != "v9.1.0" || read(t, exe+".old") != "old" {
		t.Fatal(err, a.up.waiting())
	}
	// Mở lại: bản mới dọn file cũ, không đụng file khác trong thư mục
	other := filepath.Join(filepath.Dir(exe), "Tempersmith.exe.old")
	if err := os.WriteFile(other, nil, 0o600); err != nil {
		t.Fatal(err)
	}
	a.up.sweep(filepath.Join(a.dir, "update"))
	if n := names(t, filepath.Dir(exe)); n != "Tempersmith (1).exe|Tempersmith.exe.old" {
		t.Fatal(n)
	}
}

func TestUpdateResumesAfterABreak(t *testing.T) {
	a, _, s, exe := upgrading(t)
	s.breaks = 2
	if err := a.upgrade(t.Context(), s.tag); err != nil {
		t.Fatal(err)
	}
	if read(t, exe) != string(s.body) {
		t.Fatal("file ghép lại sai")
	}
	if len(s.ranges) != 3 || !strings.HasPrefix(s.ranges[2], "bytes=") {
		t.Fatalf("phải nối tiếp chứ không tải lại từ đầu: %q", s.ranges)
	}
}

func TestBadUpdateLeavesTheOldProgram(t *testing.T) {
	for name, spoil := range map[string]func(a *app, s *shop){
		"sai sha256":   func(_ *app, s *shop) { s.sum = strings.Repeat("0", 64) },
		"thiếu sha256": func(_ *app, s *shop) { s.sum = "" },
		"không chạy được": func(a *app, _ *shop) {
			a.up.probe = func(context.Context, string) (string, error) { return "", errors.New("hỏng") }
		},
		"khai sai bản": func(a *app, _ *shop) {
			a.up.probe = func(context.Context, string) (string, error) { return "8.0.0", nil }
		},
		"mạng đứt mãi": func(_ *app, s *shop) { s.breaks = 99 },
	} {
		t.Run(name, func(t *testing.T) {
			a, link, s, exe := upgrading(t)
			spoil(a, s)
			if c := post(t, link+"api/update", ""); c != 400 {
				t.Fatalf("phải báo lỗi: %d", c)
			}
			if read(t, exe) != "old" || a.up.waiting() != "" || names(t, filepath.Dir(exe)) != filepath.Base(exe) {
				t.Fatal("file cũ phải còn nguyên: ", names(t, filepath.Dir(exe)))
			}
		})
	}
}

func TestUpdateRefusals(t *testing.T) {
	a, _, s, exe := upgrading(t)
	for _, tag := range []string{"v1.0.0", "v0.9.0", "../../x", ""} {
		if err := a.upgrade(t.Context(), tag); err != nil || s.hits != 0 || read(t, exe) != "old" {
			t.Fatal(tag, err)
		}
	}
	a.up.exe = ""
	if err := a.upgrade(t.Context(), s.tag); err == nil {
		t.Fatal("bản không có file chương trình vẫn nhận cập nhật")
	}
}

func TestStalledDownloadGivesUp(t *testing.T) {
	old := stall
	stall = 50 * time.Millisecond
	t.Cleanup(func() { stall = old })
	free := make(chan struct{})
	f := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = io.WriteString(w, "nửa chừng")
		w.(http.Flusher).Flush()
		<-free
	}))
	defer f.Close()
	defer close(free)
	if err := more(t.Context(), f.URL, filepath.Join(t.TempDir(), "x"), func(int64, int64) {}); err == nil {
		t.Fatal("mạng đứng mà vẫn chờ")
	}
}

// Thử với chương trình thật: file mới phải tự khai đúng phiên bản.
func TestAskVersion(t *testing.T) {
	if testing.Short() {
		t.Skip()
	}
	exe := filepath.Join(t.TempDir(), "x.exe")
	src := filepath.Join(t.TempDir(), "x.go")
	if err := os.WriteFile(src, []byte("package main\nimport \"fmt\"\nfunc main() { fmt.Println(\"Tempersmith\", \"7.8.9\") }"), 0o600); err != nil {
		t.Fatal(err)
	}
	if b, err := exec.Command("go", "build", "-o", exe, src).CombinedOutput(); err != nil {
		t.Skipf("không có go: %s", b)
	}
	if v, err := askVersion(t.Context(), exe); err != nil || v != "7.8.9" {
		t.Fatal(v, err)
	}
}
