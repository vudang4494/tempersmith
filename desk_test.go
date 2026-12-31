package main

import (
	"encoding/json"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func deskPost(t *testing.T, link, game, op, p, to, body string) int {
	t.Helper()
	q := url.Values{"op": {op}, "path": {p}, "to": {to}}
	res, err := http.Post(link+"api/desk/"+game+"?"+q.Encode(), "text/plain", strings.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	return res.StatusCode
}

func deskList(t *testing.T, link, game string) (map[string]string, bool) {
	t.Helper()
	_, b := get(t, link+"api/desk/"+game)
	var d struct {
		Files  []deskFile
		Shared bool
	}
	if err := json.Unmarshal([]byte(b), &d); err != nil {
		t.Fatal(b, err)
	}
	out := map[string]string{}
	for _, f := range d.Files {
		out[f.Path] = f.Data
	}
	return out, d.Shared
}

func TestDeskFiles(t *testing.T) {
	a, link := start(t)
	docs := t.TempDir()
	old := documents
	documents = func() string { return docs }
	t.Cleanup(func() { documents = old })

	// Chưa cài Path of Building: build nằm trong thư mục của app
	if c := deskPost(t, link, "poe2", "write", "/pob/Builds/a.xml", "", "<A/>"); c != 200 {
		t.Fatal(c)
	}
	if b, err := os.ReadFile(filepath.Join(a.dir, "desk", "poe2", "Builds", "a.xml")); err != nil || string(b) != "<A/>" {
		t.Fatal(string(b), err)
	}
	// Có Path of Building: dùng đúng kho build của nó, cài đặt vẫn để riêng
	real := filepath.Join(docs, "Path of Building (PoE2)", "Builds")
	if err := os.MkdirAll(filepath.Join(real, "Hardcore"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(real, "Hardcore", "Búa.xml"), []byte("<B/>"), 0o600); err != nil {
		t.Fatal(err)
	}
	for p, body := range map[string]string{"/pob/Builds/moi.xml": "<C/>", "/pob/Settings.xml": "<S/>", "/pob/BuildPlanner/Plan 85.build": "{}"} {
		if c := deskPost(t, link, "poe2", "write", p, "", body); c != 200 {
			t.Fatal(p, c)
		}
	}
	got, shared := deskList(t, link, "poe2")
	if !shared || got["/pob/Builds/Hardcore/Búa.xml"] != "<B/>" || got["/pob/Builds/moi.xml"] != "<C/>" || got["/pob/Settings.xml"] != "<S/>" || got["/pob/BuildPlanner/Plan 85.build"] != "{}" {
		t.Fatal(got, shared)
	}
	if _, err := os.Stat(filepath.Join(docs, "Path of Building (PoE2)", "Settings.xml")); err == nil {
		t.Fatal("không được ghi đè cài đặt của Path of Building thật")
	}
	if _, err := os.Stat(filepath.Join(docs, "My Games", "Path of Exile 2", "BuildPlanner", "Plan 85.build")); err != nil {
		t.Fatal(err)
	}
	if other, _ := deskList(t, link, "poe1"); len(other) != 0 {
		t.Fatal("hai game phải tách nhau: ", other)
	}
	if deskPost(t, link, "poe2", "rename", "/pob/Builds/moi.xml", "/pob/Builds/Hardcore/moi 2.xml", "") != 200 || deskPost(t, link, "poe2", "remove", "/pob/Builds/Hardcore/moi 2.xml", "", "") != 200 || deskPost(t, link, "poe2", "rmdir", "/pob/Builds/Hardcore", "", "") != 200 {
		t.Fatal("đổi tên hoặc xoá hỏng")
	}
	if isDir(filepath.Join(real, "Hardcore")) {
		t.Fatal("chưa xoá thư mục")
	}
}

// File dẫn đường của app: chỉ ghi khi máy có PoE2, chỉ nhận JSON, ghi đè đúng một file.
func TestDeskPlan(t *testing.T) {
	_, link := start(t)
	docs := t.TempDir()
	old := documents
	documents = func() string { return docs }
	t.Cleanup(func() { documents = old })
	const p = "/pob/BuildPlanner/Tempersmith.build"
	if c := deskPost(t, link, "poe2", "plan", p, "", "{}"); c != 400 {
		t.Fatal("chưa cài game thì không được tạo thư mục của game, trả ", c)
	}
	home := filepath.Join(docs, "My Games", "Path of Exile 2")
	if err := os.MkdirAll(home, 0o755); err != nil {
		t.Fatal(err)
	}
	for body, want := range map[string]int{"{": 400, `{"name":"a"}`: 200} {
		if c := deskPost(t, link, "poe2", "plan", p, "", body); c != want {
			t.Fatal(body, c)
		}
	}
	if c := deskPost(t, link, "poe2", "plan", p, "", `{"name":"b"}`); c != 200 {
		t.Fatal(c)
	}
	if b, err := os.ReadFile(filepath.Join(home, "BuildPlanner", "Tempersmith.build")); err != nil || string(b) != `{"name":"b"}` {
		t.Fatal(string(b), err)
	}
	if c := deskPost(t, link, "poe2", "plan", "/pob/Builds/x.xml", "", "{}"); c != 400 {
		t.Fatal("chỉ ghi trong BuildPlanner, trả ", c)
	}
	if c := deskPost(t, link, "poe2", "remove", p, "", ""); c != 200 {
		t.Fatal(c)
	}
}

func TestDeskStaysInside(t *testing.T) {
	a, link := start(t)
	docs := t.TempDir()
	old := documents
	documents = func() string { return docs }
	t.Cleanup(func() { documents = old })
	for _, x := range [][3]string{
		{"poe2", "write", "/pob/../state.json"}, {"poe2", "write", "/etc/x"}, {"poe2", "write", "/pob//x"}, {"poe2", "write", `/pob/Builds/..\..\x`}, {"poe2", "write", "/pob/Builds/a:b"}, {"poe2", "write", "/pob/Builds/x. "},
		{"poe2", "write", "/pob/BuildPlanner/x.exe"}, {"poe2", "write", "/pob/BuildPlanner/a/x.build"}, {"poe1", "write", "/pob/BuildPlanner/x.build"}, {"poe3", "write", "/pob/x.xml"},
		{"poe2", "rmdir", "/pob/Builds"}, {"poe2", "rmdir", "/pob/Settings.xml"}, {"poe2", "bay", "/pob/x.xml"},
	} {
		if c := deskPost(t, link, x[0], x[1], x[2], "", "x"); c != 400 {
			t.Errorf("%v phải bị từ chối, trả %d", x, c)
		}
	}
	if L, _ := os.ReadDir(docs); len(L) != 0 {
		t.Fatal("đã ghi ra ngoài: ", L)
	}
	_ = a
}

func TestRefLink(t *testing.T) {
	for in, ok := range map[string]bool{"https://www.poe2wiki.net/wiki/Sunder": true, "https://poe2db.tw/us/Sunder": true, "https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2": true, "http://poe2db.tw/us/x": false, "https://poe2db.tw.evil.com/": false, "https://github.com/khac/x": false, "file:///c:/x": false, "https://a@poedb.tw/": false} {
		if got := refLink(in) != ""; got != ok {
			t.Errorf("%s: %v", in, got)
		}
	}
}
