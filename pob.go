package main

// Bám theo Path of Building: nhánh "pob" của kho giữ gói bộ máy và dữ liệu mới nhất đã qua kiểm (ci/follow.mjs, .github/workflows/pob.yml).
// App tải gói đó về, kiểm sha256 rồi dùng thay bản đi kèm, không cần cài lại.

import (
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
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"
)

type pobFile struct {
	Size int64  `json:"size"`
	Sum  string `json:"sha256"`
}

type pobGame struct {
	Version string             `json:"version"`
	Commit  string             `json:"commit"`
	Date    string             `json:"date"`
	Files   map[string]pobFile `json:"files"`
}

var (
	pobBase  = "https://raw.githubusercontent.com/vudang4494/tempersmith/pob/"
	pobFetch = &http.Client{Timeout: 10 * time.Minute} // mỗi gói gần 5 MB, mạng chậm vẫn kịp
)

const maxPack = 64 << 20

var treePage = regexp.MustCompile(`^(?:tree/tree-(poe[12])-\d\.webp|(?:maps|uniques)/(poe[12])\.json)$`)

// pobNames là các file của một game trong gói. Số tấm hình của cây passive thay đổi theo mùa, và gói cũ chưa có mod map hay sổ Unique, nên các loại đó lấy theo mục lục.
func pobNames(g string, x *pobGame) []string {
	out := []string{"engine/" + g + ".pack", "data/" + g + ".json", "gems/" + g + ".json", "areas/" + g + ".json", "tree/tree-" + g + ".json", "tree/tree-" + g + "-0.webp"}
	for n := range x.Files {
		if m := treePage.FindStringSubmatch(n); m != nil && m[1]+m[2] == g && !slices.Contains(out, n) {
			out = append(out, n)
		}
	}
	return out
}

type engineInfo struct {
	Size    int64  `json:"size"`
	Version string `json:"version"`
}

// builtIn đọc phiên bản đi kèm chương trình. api tăng khi app và gói cũ không còn hiểu nhau.
func builtIn() (api int, games map[string]engineInfo, err error) {
	b, err := webFS.ReadFile("web/engine/info.json")
	if err != nil {
		return 0, nil, err
	}
	var x struct {
		API  int        `json:"api"`
		Poe1 engineInfo `json:"poe1"`
		Poe2 engineInfo `json:"poe2"`
	}
	if err := json.Unmarshal(b, &x); err != nil {
		return 0, nil, err
	}
	return x.API, map[string]engineInfo{"poe1": x.Poe1, "poe2": x.Poe2}, nil
}

func (a *app) pobDir() string { return filepath.Join(a.dir, "pob") }

// pobLocal trả gói đã tải nếu nó mới hơn bản đi kèm và còn đủ file.
func (a *app) pobLocal(g string) (*pobGame, string) {
	b, err := os.ReadFile(filepath.Join(a.pobDir(), g+".json"))
	if err != nil {
		return nil, ""
	}
	var x struct {
		API int `json:"api"`
		pobGame
	}
	api, have, err := builtIn()
	if json.Unmarshal(b, &x) != nil || err != nil || x.API != api || !newer(x.Version, have[g].Version) {
		return nil, ""
	}
	dir := filepath.Join(a.pobDir(), g+"-"+x.Version)
	for _, n := range pobNames(g, &x.pobGame) {
		if s, err := os.Stat(filepath.Join(dir, filepath.FromSlash(n))); err != nil || s.Size() != x.Files[n].Size {
			return nil, ""
		}
	}
	return &x.pobGame, dir
}

var gameIn = regexp.MustCompile(`poe[12]`)

// asset trả nội dung một file của bộ máy hay dữ liệu: gói đã tải trước, bản đi kèm sau.
func (a *app) asset(name string) ([]byte, error) {
	if g := gameIn.FindString(name); g != "" {
		if _, dir := a.pobLocal(g); dir != "" {
			if b, err := os.ReadFile(filepath.Join(dir, filepath.FromSlash(name))); err == nil {
				return b, nil
			}
		}
	}
	return webFS.ReadFile("web/" + name)
}

// info gộp phiên bản đang thật sự dùng, để giao diện biết cỡ file và số phiên bản.
func (a *app) info() ([]byte, error) {
	api, have, err := builtIn()
	if err != nil {
		return nil, err
	}
	out := map[string]any{"api": api}
	for g, v := range have {
		if x, _ := a.pobLocal(g); x != nil {
			v = engineInfo{x.Files["engine/"+g+".pack"].Size, x.Version}
		}
		out[g] = v
	}
	return json.Marshal(out)
}

func pobGet(ctx context.Context, name string, limit int64) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, pobBase+name, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Tempersmith/"+version+" (+https://github.com/"+repo+")")
	res, err := patient(pobFetch, req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fail2("GitHub trả mã "+res.Status+" cho "+name, "GitHub answered "+res.Status+" for "+name)
	}
	return io.ReadAll(io.LimitReader(res.Body, limit))
}

// pobUpdate tải bản mới hơn của từng game nếu có. Trả tên game và phiên bản vừa nhận.
func (a *app) pobUpdate(ctx context.Context) (map[string]string, error) {
	a.pobLock.Lock()
	defer a.pobLock.Unlock()
	got := map[string]string{}
	b, err := pobGet(ctx, "index.json", 1<<20)
	if err != nil {
		return got, err
	}
	var idx struct {
		API  int      `json:"api"`
		Poe1 *pobGame `json:"poe1"`
		Poe2 *pobGame `json:"poe2"`
	}
	if err := json.Unmarshal(b, &idx); err != nil {
		return got, err
	}
	api, have, err := builtIn()
	if err != nil {
		return got, err
	}
	if idx.API != api { // gói dành cho bản app khác: chờ cập nhật app
		return got, nil
	}
	for g, x := range map[string]*pobGame{"poe1": idx.Poe1, "poe2": idx.Poe2} {
		cur := have[g].Version
		if l, _ := a.pobLocal(g); l != nil {
			cur = l.Version
		}
		bad, _ := os.ReadFile(filepath.Join(a.pobDir(), g+".bad"))
		if x == nil || !newer(x.Version, cur) || string(bad) == x.Version {
			continue
		}
		if err := a.pobTake(ctx, g, api, x); err != nil {
			return got, fmt.Errorf("%s %s: %w", g, x.Version, err)
		}
		got[g] = x.Version
	}
	return got, nil
}

// pobTake tải đủ các file vào thư mục tạm, kiểm từng file, rồi mới đổi tên và ghi mục lục. Hỏng giữa chừng thì bản cũ vẫn dùng.
func (a *app) pobTake(ctx context.Context, g string, api int, x *pobGame) error {
	dir := filepath.Join(a.pobDir(), g+"-"+x.Version) // x.Version đã qua newer() nên chỉ gồm ba số
	tmp := dir + ".tmp"
	if err := os.RemoveAll(tmp); err != nil {
		return err
	}
	defer os.RemoveAll(tmp)
	for _, n := range pobNames(g, x) {
		want, ok := x.Files[n]
		if !ok || want.Size <= 0 || want.Size > maxPack {
			return fail2("mục lục thiếu "+n, "the index is missing "+n)
		}
		b, err := pobGet(ctx, n, want.Size+1)
		if err != nil {
			return err
		}
		sum := sha256.Sum256(b)
		if int64(len(b)) != want.Size || hex.EncodeToString(sum[:]) != want.Sum {
			return fail2(n+" không khớp sha256", n+" does not match its sha256")
		}
		if strings.HasPrefix(n, "data/") {
			if err := checkData(g)(b); err != nil {
				return err
			}
		}
		p := filepath.Join(tmp, filepath.FromSlash(n))
		if err := os.MkdirAll(filepath.Dir(p), 0o700); err != nil {
			return err
		}
		if err := os.WriteFile(p, b, 0o600); err != nil {
			return err
		}
	}
	if err := errors.Join(os.RemoveAll(dir), os.Rename(tmp, dir)); err != nil {
		return err
	}
	b, err := json.Marshal(struct {
		API int `json:"api"`
		*pobGame
	}{api, x})
	if err != nil {
		return err
	}
	file := filepath.Join(a.pobDir(), g+".json")
	if err := errors.Join(os.WriteFile(file+".tmp", b, 0o600), os.Rename(file+".tmp", file)); err != nil {
		return err
	}
	old, _ := filepath.Glob(filepath.Join(a.pobDir(), g+"-*"))
	for _, d := range old {
		if d != dir {
			_ = os.RemoveAll(d)
		}
	}
	return nil
}

// pobDrop bỏ gói đã tải của một game khi nó không khởi động được, và không tải lại đúng bản đó nữa.
func (a *app) pobDrop(g string) error {
	a.pobLock.Lock()
	defer a.pobLock.Unlock()
	x, dir := a.pobLocal(g)
	if x == nil {
		return fail2("đang dùng bản đi kèm chương trình", "the copy shipped with the app is in use")
	}
	return errors.Join(os.WriteFile(filepath.Join(a.pobDir(), g+".bad"), []byte(x.Version), 0o600), os.Remove(filepath.Join(a.pobDir(), g+".json")), os.RemoveAll(dir))
}

// followPob kiểm bản mới lúc mở app rồi 6 giờ một lần.
func (a *app) followPob(ctx context.Context) {
	t := time.NewTimer(15 * time.Second)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
		}
		got, err := a.pobUpdate(ctx)
		if err != nil && ctx.Err() == nil {
			log.Print("chưa lấy được bản Path of Building mới: ", err)
		}
		if len(got) > 0 {
			a.emit("pob", got)
		}
		t.Reset(6 * time.Hour)
	}
}
