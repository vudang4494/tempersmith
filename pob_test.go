package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

// shelf giả nhánh "pob" trên GitHub.
type shelf struct {
	api   int
	games map[string]*pobGame
	files map[string][]byte
	hits  int
}

func (s *shelf) put(t *testing.T, g, v string) {
	t.Helper()
	x := &pobGame{Version: v, Date: "2099-01-01", Files: map[string]pobFile{}}
	x.Files["tree/tree-"+g+"-1.webp"], x.Files["maps/"+g+".json"], x.Files["uniques/"+g+".json"] = pobFile{}, pobFile{}, pobFile{}
	for _, n := range pobNames(g, x) {
		b := []byte("gói " + v + " " + n)
		if strings.HasPrefix(n, "data/") {
			var err error
			if b, err = webFS.ReadFile("web/" + n); err != nil {
				t.Fatal(err)
			}
			b = append(b, ' ')
		}
		sum := sha256.Sum256(b)
		s.files[n], x.Files[n] = b, pobFile{int64(len(b)), hex.EncodeToString(sum[:])}
	}
	s.games[g] = x
}

func newShelf(t *testing.T) *shelf {
	t.Helper()
	api, _, err := builtIn()
	if err != nil || api < 1 {
		t.Fatal(api, err)
	}
	s := &shelf{api: api, games: map[string]*pobGame{}, files: map[string][]byte{}}
	f := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		n := strings.TrimPrefix(r.URL.Path, "/")
		if n == "index.json" {
			_ = json.NewEncoder(w).Encode(map[string]any{"api": s.api, "poe1": s.games["poe1"], "poe2": s.games["poe2"]})
			return
		}
		s.hits++
		b, ok := s.files[n]
		if !ok {
			http.NotFound(w, r)
			return
		}
		_, _ = w.Write(b)
	}))
	old := pobBase
	pobBase = f.URL + "/"
	t.Cleanup(func() { f.Close(); pobBase = old })
	return s
}

func TestNewPathOfBuildingIsTakenAndServed(t *testing.T) {
	s := newShelf(t)
	a, link := start(t)
	_, built := get(t, link+"engine/info.json")
	s.put(t, "poe2", "99.0.0")
	got, err := a.pobUpdate(context.Background())
	if err != nil || got["poe2"] != "99.0.0" || len(got) != 1 {
		t.Fatal(got, err)
	}
	names := pobNames("poe2", s.games["poe2"])
	if !slices.Contains(names, "maps/poe2.json") || !slices.Contains(names, "uniques/poe2.json") {
		t.Fatal("thiếu mod map hoặc sổ Unique", names)
	}
	for _, n := range names {
		if c, b := get(t, link+n); c != 200 || b != string(s.files[n]) {
			t.Fatalf("%s phải là bản mới: %d", n, c)
		}
	}
	if c, b := get(t, link+"engine/poe1.pack"); c != 200 || len(b) < 1<<20 {
		t.Fatalf("poe1 vẫn là bản đi kèm: %d %d", c, len(b))
	}
	if _, b := get(t, link+"engine/info.json"); b == built || !strings.Contains(b, `"99.0.0"`) {
		t.Fatal(b)
	}
	n := s.hits
	if got, err := a.pobUpdate(context.Background()); err != nil || len(got) != 0 || s.hits != n {
		t.Fatal("đã có rồi thì không tải lại", got, err)
	}
	s.put(t, "poe2", "99.1.0")
	if _, err := a.pobUpdate(context.Background()); err != nil {
		t.Fatal(err)
	}
	if d, _ := filepath.Glob(filepath.Join(a.pobDir(), "poe2-*")); len(d) != 1 {
		t.Fatal("bản cũ phải được dọn", d)
	}
}

func TestBadBundleNeverReplacesTheWorkingOne(t *testing.T) {
	s := newShelf(t)
	a, link := start(t)
	check := func(why string) {
		t.Helper()
		if x, _ := a.pobLocal("poe2"); x != nil {
			t.Fatal(why)
		}
		if c, b := get(t, link+"data/poe2.json"); c != 200 || strings.HasSuffix(b, " ") {
			t.Fatal(why, c)
		}
	}
	s.put(t, "poe2", "99.0.0")
	s.files["engine/poe2.pack"] = []byte("bị sửa")
	if _, err := a.pobUpdate(context.Background()); err == nil {
		t.Fatal("sha256 sai phải báo lỗi")
	}
	check("sha256 sai")
	s.put(t, "poe2", "99.0.0")
	s.api++
	if got, err := a.pobUpdate(context.Background()); err != nil || len(got) != 0 {
		t.Fatal(got, err)
	}
	check("gói của bản app khác")
	s.api--
	s.put(t, "poe2", "0.1.0")
	if got, err := a.pobUpdate(context.Background()); err != nil || len(got) != 0 {
		t.Fatal(got, err)
	}
	check("gói cũ hơn bản đi kèm")
	// Gói tải về không khởi động được: bỏ, và không tải lại đúng bản đó
	s.put(t, "poe2", "99.0.0")
	if c := post(t, link+"api/pob", ""); c != 200 {
		t.Fatal(c)
	}
	if x, _ := a.pobLocal("poe2"); x == nil {
		t.Fatal("chưa nhận gói")
	}
	if c := post(t, link+"api/pob", "drop poe2"); c != 200 {
		t.Fatal(c)
	}
	check("đã bỏ gói")
	if got, _ := a.pobUpdate(context.Background()); len(got) != 0 {
		t.Fatal("không được tải lại bản hỏng", got)
	}
	s.put(t, "poe2", "99.0.1")
	if got, _ := a.pobUpdate(context.Background()); got["poe2"] != "99.0.1" {
		t.Fatal(got)
	}
	// File bị xoá mất một phần thì quay về bản đi kèm
	_, dir := a.pobLocal("poe2")
	if err := os.Remove(filepath.Join(dir, "gems", "poe2.json")); err != nil {
		t.Fatal(err)
	}
	check("thiếu file")
	if c := post(t, link+"api/pob", "drop ../x"); c != 404 {
		t.Fatal(c)
	}
}
