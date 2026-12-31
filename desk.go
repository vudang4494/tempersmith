package main

// File của giao diện Path of Building chạy trong app (web/desk-worker.js). Nó chỉ thấy đường dẫn ảo /pob/..., phần này đổi sang ba chỗ thật:
//   /pob/Builds/...        thư mục build của Path of Building trên máy nếu có, để hai chương trình dùng chung một kho build
//   /pob/BuildPlanner/...  thư mục Build Planner của Path of Exile 2, chỉ file .build
//   còn lại                thư mục riêng của app (cài đặt, món đồ dùng chung)

import (
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"net/http"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"
)

const (
	maxDeskFile = 4 << 20
	maxPlan     = 1 << 20
	maxDeskAll  = 60 << 20
)

var (
	deskGames = map[string]string{"poe1": "Path of Building", "poe2": "Path of Building (PoE2)"}
	documents = func() string { return "" } // bản Windows thay bằng thư mục Documents thật, kể cả khi nằm trong OneDrive
	badName   = regexp.MustCompile(`[<>:"|?*\x00-\x1f]|[. ]$`)
)

type deskFile struct {
	Path string `json:"path"`
	Data string `json:"data"`
	At   int64  `json:"at"`
}

// deskRoot trả thư mục thật ứng với phần đầu của đường dẫn ảo, và phần còn lại.
func (a *app) deskRoot(game, p string) (root, rest string, err error) {
	name, ok := deskGames[game]
	bad := fail2("đường dẫn không hợp lệ", "invalid path")
	if !ok || !strings.HasPrefix(p, "/pob/") || path.Clean(p) != p {
		return "", "", bad
	}
	rest = strings.TrimPrefix(p, "/pob/")
	for _, s := range strings.Split(rest, "/") {
		if s == "" || badName.MatchString(s) || strings.Contains(s, `\`) {
			return "", "", bad
		}
	}
	docs := documents()
	head, tail, _ := strings.Cut(rest, "/")
	switch head {
	case "Builds":
		if real := filepath.Join(docs, name, "Builds"); docs != "" && isDir(real) {
			return real, tail, nil
		}
	case "BuildPlanner":
		if game != "poe2" || docs == "" || tail == "" || strings.Contains(tail, "/") || !strings.HasSuffix(tail, ".build") {
			return "", "", fail2("chỉ ghi được file .build của Path of Exile 2 trên Windows", "only .build files of Path of Exile 2 can be written, on Windows")
		}
		return filepath.Join(docs, "My Games", "Path of Exile 2", "BuildPlanner"), tail, nil
	}
	return filepath.Join(a.dir, "desk", game), rest, nil
}

func (a *app) deskPath(game, p string) (string, error) {
	root, rest, err := a.deskRoot(game, p)
	if err != nil {
		return "", err
	}
	return filepath.Join(root, filepath.FromSlash(rest)), nil
}

// deskRead gom mọi file giao diện cần lúc mở: cài đặt, mọi build và các file .build đang có.
func (a *app) deskRead(game string) ([]deskFile, []string, error) {
	if _, ok := deskGames[game]; !ok {
		return nil, nil, fail2("không có game này", "no such game")
	}
	files, dirs, sum := []deskFile{}, []string{}, 0
	walk := func(root, at string, keep func(string) bool) {
		_ = filepath.WalkDir(root, func(p string, d fs.DirEntry, err error) error {
			if err != nil {
				return nil // không đọc được thì bỏ qua đúng chỗ đó
			}
			rel, _ := filepath.Rel(root, p)
			name := path.Join(at, filepath.ToSlash(rel))
			if d.IsDir() {
				dirs = append(dirs, name)
				return nil
			}
			info, err := d.Info()
			if err != nil || !d.Type().IsRegular() || !keep(d.Name()) || info.Size() > maxDeskFile || sum+int(info.Size()) > maxDeskAll {
				return nil
			}
			b, err := os.ReadFile(p)
			if err == nil {
				sum += len(b)
				files = append(files, deskFile{name, string(b), info.ModTime().UnixMilli()})
			}
			return nil
		})
	}
	xml := func(n string) bool { return strings.EqualFold(filepath.Ext(n), ".xml") }
	own := filepath.Join(a.dir, "desk", game)
	walk(own, "/pob", xml)
	if root, _, err := a.deskRoot(game, "/pob/Builds/x"); err == nil && root != own {
		walk(root, "/pob/Builds", xml)
	}
	if docs := documents(); game == "poe2" && docs != "" {
		walk(filepath.Join(docs, "My Games", "Path of Exile 2", "BuildPlanner"), "/pob/BuildPlanner", func(n string) bool { return strings.HasSuffix(n, ".build") })
	}
	return files, dirs, nil
}

func (a *app) deskWrite(game, op, p, to string, body io.Reader) error {
	real, err := a.deskPath(game, p)
	if err != nil {
		return err
	}
	switch op {
	case "write":
		b, err := io.ReadAll(io.LimitReader(body, maxDeskFile+1))
		if err != nil {
			return err
		}
		if len(b) > maxDeskFile {
			return fail2("file quá lớn", "the file is too large")
		}
		if err := os.MkdirAll(filepath.Dir(real), 0o755); err != nil {
			return err
		}
		tmp := real + ".tmp" // ghi xong mới đổi tên, để mất điện giữa chừng không hỏng build cũ
		if err := os.WriteFile(tmp, b, 0o644); err != nil {
			return err
		}
		return errors.Join(move(tmp, real))
	case "plan": // file dẫn đường của app cho Build Planner trong game: chỉ ghi khi máy này có PoE2
		b, err := io.ReadAll(io.LimitReader(body, maxPlan+1))
		if err != nil {
			return err
		}
		if home := filepath.Dir(filepath.Dir(real)); path.Dir(p) != "/pob/BuildPlanner" || !isDir(home) {
			return fail2("chưa thấy thư mục của Path of Exile 2 trên máy này. Mở game một lần rồi thử lại", "no Path of Exile 2 folder on this computer yet. Start the game once, then try again")
		}
		if len(b) > maxPlan || !json.Valid(b) {
			return fail2("file không hợp lệ", "invalid file")
		}
		if err := os.MkdirAll(filepath.Dir(real), 0o755); err != nil {
			return err
		}
		return os.WriteFile(real, b, 0o644) // ghi thẳng như Path of Building: đổi tên file thì chưa chắc game nhận ra
	case "mkdir":
		return os.MkdirAll(real, 0o755)
	case "remove":
		return os.Remove(real)
	case "rmdir": // chỉ thư mục con trong Builds, không bao giờ là chính nó
		if _, rest, _ := a.deskRoot(game, p); rest == "" || !strings.HasPrefix(p, "/pob/Builds/") {
			return fail2("không xoá thư mục này", "this folder cannot be deleted")
		}
		return os.RemoveAll(real)
	case "rename":
		next, err := a.deskPath(game, to)
		if err != nil {
			return err
		}
		return os.Rename(real, next)
	}
	return fail2("không có việc này", "no such action")
}

func (a *app) deskRoutes(m *http.ServeMux) {
	m.HandleFunc("GET /api/desk/{game}", func(w http.ResponseWriter, r *http.Request) {
		files, dirs, err := a.deskRead(r.PathValue("game"))
		if err != nil {
			fail(w, err)
			return
		}
		real := documents() != "" && isDir(filepath.Join(documents(), deskGames[r.PathValue("game")], "Builds"))
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"files": files, "dirs": dirs, "shared": real})
	})
	m.HandleFunc("POST /api/desk/{game}", func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		if err := a.deskWrite(r.PathValue("game"), q.Get("op"), q.Get("path"), q.Get("to"), r.Body); err != nil {
			fail(w, err)
		}
	})
}

// refLink: các trang tra cứu mà giao diện Path of Building có nút mở. Mọi địa chỉ khác trả về chuỗi rỗng.
func refLink(s string) string {
	u, err := url.Parse(s)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Port() != "" {
		return ""
	}
	switch u.Host {
	case "www.poe2wiki.net", "www.poewiki.net", "poe2db.tw", "poedb.tw", "pobb.in":
		return u.String()
	case "poe.ninja": // trang nối account, phải đăng nhập nên chỉ mở bằng trình duyệt của người chơi
		if u.Path == "/account" || ninjaPath.MatchString(u.Path) {
			return u.String()
		}
	case "github.com":
		if strings.HasPrefix(u.Path, "/PathOfBuildingCommunity/") {
			return u.String()
		}
	}
	return ""
}
