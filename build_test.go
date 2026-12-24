package main

import (
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestBuildLinks(t *testing.T) {
	for in, want := range map[string]string{
		"https://pobb.in/AbC_1-2":            "https://pobb.in/pob/AbC_1-2",
		" https://maxroll.gg/poe2/pob/x1y2 ": "https://maxroll.gg/poe2/api/pob/x1y2",
		"https://pob.codes/b/abc":            "https://api.pob.codes/abc/raw",
		"https://poe2db.tw/pob/zz9":          "https://poe2db.tw/pob/zz9/raw",
		"https://pastebin.com/Qwe123":        "https://pastebin.com/raw/Qwe123",
		"https://rentry.co/abc":              "https://rentry.co/paste/abc/raw",
		"https://pobb.in.evil.com/a":         "",
		"https://pobb.in/../x":               "",
		"http://127.0.0.1/pob":               "",
		"https://poe.ninja/pob/abc":          "",
		"file:///etc/passwd":                 "",
	} {
		if got := rawBuild(in); got != want {
			t.Errorf("%s: %q, cần %q", in, got, want)
		}
	}
}

func TestBuildIsFetchedForTheUI(t *testing.T) {
	old := buildGet
	defer func() { buildGet = old }()
	code := http.StatusOK
	buildGet = func(r *http.Request) (*http.Response, error) {
		return &http.Response{StatusCode: code, Status: http.StatusText(code), Body: io.NopCloser(strings.NewReader("eNmã của " + r.URL.String()))}, nil
	}
	_, link := start(t)
	r, err := http.Post(link+"api/build", "text/plain", strings.NewReader("https://pobb.in/abc"))
	if err != nil {
		t.Fatal(err)
	}
	b, _ := io.ReadAll(r.Body)
	_ = r.Body.Close()
	if r.StatusCode != 200 || string(b) != "eNmã của https://pobb.in/pob/abc" {
		t.Fatal(r.StatusCode, string(b))
	}
	if c := post(t, link+"api/build", "https://example.com/x"); c != 400 {
		t.Fatal(c)
	}
	code = http.StatusNotFound
	if c := post(t, link+"api/build", "https://pobb.in/mat"); c != 502 {
		t.Fatal(c)
	}
}

func TestExportGoesToDownloads(t *testing.T) {
	home := t.TempDir()
	t.Setenv("HOME", home)
	t.Setenv("USERPROFILE", home)
	if err := os.Mkdir(filepath.Join(home, "Downloads"), 0o700); err != nil {
		t.Fatal(err)
	}
	_, link := start(t)
	if c := post(t, link+"api/export", `{"tempersmith":1,"chars":[]}`); c != 200 {
		t.Fatal(c)
	}
	if f, _ := filepath.Glob(filepath.Join(home, "Downloads", "tempersmith-characters-*.json")); len(f) != 1 {
		t.Fatal(f)
	}
	if c := post(t, link+"api/export", "hỏng"); c != 400 {
		t.Fatal(c)
	}
}
