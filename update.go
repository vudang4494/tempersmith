package main

// Tự cập nhật: tải Tempersmith.exe của bản mới nhất trên GitHub, kiểm sha256, chạy thử, rồi đổi chỗ với file đang dùng.
// Windows cho đổi tên một file .exe đang chạy, nên app không phải đóng: lần mở sau, hoặc khi người chơi bấm nút, là bản mới.
// Dữ liệu của người chơi nằm ở thư mục khác (app.dir), bước này không đụng tới.

import (
	"bufio"
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

var ( // đổi được lúc build để chạy thử với một máy chủ giả: -ldflags "-X main.releaseAPI=..."
	releaseAPI   = "https://api.github.com/repos/" + repo + "/releases/latest"
	releaseFiles = "https://github.com/" + repo + "/releases/download/"
)

const (
	exeName = "Tempersmith.exe"
	maxExe  = 400 << 20
)

var (
	big   = &http.Client{}   // file lớn: không đặt giờ tổng, more() tự ngắt khi mạng đứng
	stall = 45 * time.Second // không nhận thêm byte nào trong chừng này thì coi là đứt
)

type upgrade struct {
	exe   string   // file chương trình; rỗng: bản này không tự thay được
	args  []string // tham số giữ lại khi mở lại
	quit  func()
	probe func(ctx context.Context, path string) (string, error) // chạy thử file mới, trả phiên bản nó tự khai

	one   sync.Mutex // mỗi lúc một lần tải
	mu    sync.Mutex
	ready string // bản đã nằm sẵn ở chỗ file chương trình, chờ mở lại
}

func (u *upgrade) waiting() string { u.mu.Lock(); defer u.mu.Unlock(); return u.ready }

// newest hỏi GitHub số hiệu bản phát hành mới nhất.
func newest(ctx context.Context) (string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, releaseAPI, nil)
	if err != nil {
		return "", err
	}
	req.Header.Set("User-Agent", "Tempersmith/"+version)
	res, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer res.Body.Close()
	var rel struct {
		Tag string `json:"tag_name"`
	}
	if res.StatusCode != http.StatusOK || json.NewDecoder(io.LimitReader(res.Body, 1<<20)).Decode(&rel) != nil {
		return "", fail2("GitHub trả mã "+res.Status, "GitHub answered "+res.Status)
	}
	return rel.Tag, nil
}

// latest cho giao diện biết: đang chạy bản nào, có bản nào mới hơn, bản nào đã tải xong, và app có tự thay được không.
func (a *app) latest(w http.ResponseWriter, r *http.Request) {
	tag, err := newest(r.Context())
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadGateway)
		return
	}
	out := map[string]any{"version": version, "newer": "", "ready": a.up.waiting(), "self": a.up.exe != ""}
	if newer(tag, version) {
		out["newer"] = tag
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(out)
}

func (a *app) updateRoutes(m *http.ServeMux) {
	m.HandleFunc("GET /api/version", a.latest)
	m.HandleFunc("POST /api/update", func(w http.ResponseWriter, r *http.Request) {
		tag, err := newest(r.Context())
		if err == nil {
			err = a.upgrade(r.Context(), tag)
		}
		if err != nil {
			fail(w, err)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]string{"ready": a.up.waiting()})
	})
	m.HandleFunc("POST /api/restart", func(w http.ResponseWriter, _ *http.Request) {
		if a.up.waiting() == "" || a.up.quit == nil {
			fail(w, fail2("chưa có bản mới nào sẵn sàng", "no new version is ready yet"))
			return
		}
		c := exec.Command(a.up.exe, append([]string{"-after", strconv.Itoa(os.Getpid())}, a.up.args...)...)
		c.Dir = filepath.Dir(a.up.exe)
		if err := c.Start(); err != nil {
			fail(w, err)
			return
		}
		_ = c.Process.Release()
		time.AfterFunc(200*time.Millisecond, a.up.quit) // để câu trả lời kịp về tới giao diện
	})
}

// upgrade đưa bản tag vào chỗ file chương trình. Hỏng ở bước nào thì file đang dùng vẫn còn nguyên.
func (a *app) upgrade(ctx context.Context, tag string) error {
	u := &a.up
	if u.exe == "" {
		return fail2("bản này không tự cập nhật được", "this build cannot update itself")
	}
	if !u.one.TryLock() {
		return fail2("đang tải rồi", "already downloading")
	}
	defer u.one.Unlock()
	if !newer(tag, version) || tag == u.waiting() { // newer cũng bảo đảm tag chỉ gồm ba số
		return nil
	}
	if err := writable(filepath.Dir(u.exe)); err != nil { // thử trước, khỏi tải 70 MB rồi mới biết
		return errors.New(wrap("thư mục chứa app không cho ghi", "the folder of the app is read-only", err))
	}
	sums, err := small(ctx, releaseFiles+tag+"/SHA256SUMS.txt")
	if err != nil {
		return err
	}
	want := sumOf(sums, exeName)
	if want == "" {
		return fail2("bản phát hành thiếu mã sha256", "the release has no sha256")
	}
	store := filepath.Join(a.dir, "update")
	if err := os.MkdirAll(store, 0o700); err != nil {
		return err
	}
	part := filepath.Join(store, tag+".part")
	var told time.Time
	if err := fetch(ctx, releaseFiles+tag+"/"+exeName, part, func(got, all int64) {
		if time.Since(told) > 400*time.Millisecond {
			told = time.Now()
			a.emit("update", map[string]any{"v": tag, "got": got, "all": all})
		}
	}); err != nil {
		return err
	}
	fresh := u.exe + ".new"
	defer os.Remove(fresh)
	if err := copyChecked(part, fresh, want); err != nil {
		return errors.Join(err, os.Remove(part)) // lần sau tải lại từ đầu
	}
	try, cancel := context.WithTimeout(ctx, 90*time.Second) // phần mềm diệt virus có thể soi file khá lâu
	defer cancel()
	if v, err := u.probe(try, fresh); err != nil {
		return errors.New(wrap("bản mới không chạy được trên máy này", "the new version does not run on this computer", err))
	} else if v != strings.TrimPrefix(tag, "v") {
		return fail2("file tải về tự khai là bản "+v, "the downloaded file says it is version "+v)
	}
	if err := u.swap(fresh); err != nil {
		return errors.New(wrap("không thay được file chương trình", "could not replace the program file", err))
	}
	u.mu.Lock()
	u.ready = tag
	u.mu.Unlock()
	_ = os.RemoveAll(store)
	return nil
}

// swap đổi chỗ hai file. File đang chạy không ghi đè được nên phải đổi tên nó trước; lỗi giữa chừng thì trả tên cũ lại.
func (u *upgrade) swap(fresh string) error {
	if u.waiting() != "" { // chỗ đó là bản đã tải lần trước, chưa ai chạy
		return move(fresh, u.exe)
	}
	old := u.exe + ".old"
	if err := os.Remove(old); err != nil && !errors.Is(err, os.ErrNotExist) {
		old += strconv.FormatInt(time.Now().Unix(), 10)
	}
	if err := move(u.exe, old); err != nil {
		return err
	}
	if err := move(fresh, u.exe); err != nil {
		return errors.Join(err, move(old, u.exe))
	}
	return nil
}

// move thử lại vài lần: phần mềm diệt virus hay giữ một file vừa ghi trong chốc lát.
func move(from, to string) (err error) {
	for i := range 8 {
		if err = os.Rename(from, to); err == nil || errors.Is(err, os.ErrNotExist) {
			return err
		}
		time.Sleep(time.Duration(i+1) * 120 * time.Millisecond)
	}
	return err
}

// sweep dọn file của bản trước. Gọi khi bản đang chạy đã chắc là bản duy nhất.
func (u *upgrade) sweep(store string) {
	dir, base := filepath.Split(u.exe)
	L, _ := os.ReadDir(dir)
	for _, f := range L {
		if n := f.Name(); !f.IsDir() && (n == base+".new" || strings.HasPrefix(n, base+".old")) {
			err := os.Remove(filepath.Join(dir, n))
			for i := 0; err != nil && i < 5; i++ { // bản cũ vừa thoát, Windows có thể chưa nhả file
				time.Sleep(time.Second)
				err = os.Remove(filepath.Join(dir, n))
			}
			if err != nil {
				log.Print("chưa xoá được file bản cũ: ", err)
			}
		}
	}
	L, _ = os.ReadDir(store)
	for _, f := range L {
		if !newer(strings.TrimSuffix(f.Name(), ".part"), version) {
			_ = os.Remove(filepath.Join(store, f.Name()))
		}
	}
}

func askVersion(ctx context.Context, path string) (string, error) {
	b, err := exec.CommandContext(ctx, path, "-version").Output()
	if err != nil {
		return "", err
	}
	f := strings.Fields(string(b))
	if len(f) != 2 || f[0] != "Tempersmith" {
		return "", fmt.Errorf("%.80q", b)
	}
	return f[1], nil
}

func writable(dir string) error {
	f, err := os.CreateTemp(dir, ".tempersmith-*")
	if err != nil {
		return err
	}
	return errors.Join(f.Close(), os.Remove(f.Name()))
}

func sumOf(sums []byte, name string) string {
	for s := bufio.NewScanner(bytes.NewReader(sums)); s.Scan(); {
		if f := strings.Fields(s.Text()); len(f) == 2 && strings.TrimPrefix(f[1], "*") == name && len(f[0]) == 64 {
			return strings.ToLower(f[0])
		}
	}
	return ""
}

func ask(ctx context.Context, link string) (*http.Request, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, link, nil)
	if err == nil {
		req.Header.Set("User-Agent", "Tempersmith/"+version+" (+https://github.com/"+repo+")")
	}
	return req, err
}

func small(ctx context.Context, link string) ([]byte, error) {
	req, err := ask(ctx, link)
	if err != nil {
		return nil, err
	}
	res, err := patient(client, req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fail2("GitHub trả mã "+res.Status, "GitHub answered "+res.Status)
	}
	return io.ReadAll(io.LimitReader(res.Body, 64<<10))
}

// fetch tải tới khi đủ file. Mạng đứt thì nối tiếp từ chỗ đang dở, kể cả khi app đã đóng rồi mở lại.
func fetch(ctx context.Context, link, part string, tick func(got, all int64)) error {
	for i := 0; ; i++ {
		err := more(ctx, link, part, tick)
		if err == nil || ctx.Err() != nil || i == 4 {
			return errors.Join(err, ctx.Err())
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(time.Duration(i+1) * pause):
		}
	}
}

var pause = 2 * time.Second

func more(ctx context.Context, link, part string, tick func(got, all int64)) (err error) {
	f, err := os.OpenFile(part, os.O_CREATE|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, f.Close()) }()
	have, err := f.Seek(0, io.SeekEnd)
	if err != nil {
		return err
	}
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	dog := time.AfterFunc(stall, cancel)
	defer dog.Stop()
	req, err := ask(ctx, link)
	if err != nil {
		return err
	}
	if have > 0 {
		req.Header.Set("Range", fmt.Sprintf("bytes=%d-", have))
	}
	res, err := big.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	switch {
	case res.StatusCode == http.StatusRequestedRangeNotSatisfiable && have > 0: // đã đủ từ lần trước; sha256 sẽ nói đúng hay sai
		return nil
	case res.StatusCode == http.StatusPartialContent && have > 0:
	case res.StatusCode == http.StatusOK: // máy chủ gửi lại từ đầu
		if have, err = 0, f.Truncate(0); err != nil {
			return err
		}
		if _, err = f.Seek(0, io.SeekStart); err != nil {
			return err
		}
	default:
		return fail2("GitHub trả mã "+res.Status, "GitHub answered "+res.Status)
	}
	all := have + max(res.ContentLength, 0)
	if all > maxExe {
		return fail2("file quá lớn", "the file is too large")
	}
	buf := make([]byte, 256<<10)
	for {
		n, err := res.Body.Read(buf)
		if n > 0 {
			dog.Reset(stall)
			if _, err := f.Write(buf[:n]); err != nil {
				return err
			}
			if have += int64(n); have > maxExe {
				return fail2("file quá lớn", "the file is too large")
			}
			tick(have, all)
		}
		if err == io.EOF {
			return nil
		}
		if err != nil {
			return err
		}
	}
}

// copyChecked chép sang cạnh file chương trình (đổi tên chỉ làm được trong cùng một ổ) và kiểm sha256 của đúng những byte vừa ghi.
func copyChecked(from, to, want string) error {
	in, err := os.Open(from)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.OpenFile(to, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o755)
	if err != nil {
		return err
	}
	sum := sha256.New()
	_, err = io.Copy(io.MultiWriter(out, sum), in)
	if err = errors.Join(err, out.Sync(), out.Close()); err != nil {
		return err
	}
	if hex.EncodeToString(sum.Sum(nil)) != want {
		return fail2("file tải về không khớp sha256", "the downloaded file does not match its sha256")
	}
	return nil
}
