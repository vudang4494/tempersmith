package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestLibrary(t *testing.T) {
	up := true
	f := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !up || r.URL.Path != "/index.json" && r.URL.Path != "/poe1/hard/SkillGemCyclone.json" {
			http.NotFound(w, r)
			return
		}
		_, _ = w.Write([]byte(`{"ok":"` + r.URL.Path + `"}`))
	}))
	defer f.Close()
	defer func(old string) { buildBase = old }(buildBase)
	buildBase = f.URL + "/"
	_, link := start(t)
	for _, n := range []string{"index.json", "poe1/hard/SkillGemCyclone.json"} {
		if c, b := get(t, link+"api/builds/"+n); c != 200 || b != `{"ok":"/`+n+`"}` {
			t.Fatalf("%s: %d %s", n, c, b)
		}
	}
	if c, _ := get(t, link+"api/builds/poe1/hard/Missing.json"); c != http.StatusBadGateway {
		t.Fatalf("build không có mà trả %d", c)
	}
	for _, n := range []string{"poe3/hard/X.json", "poe1/hard/..%2f..%2fstate.json", "state.json"} {
		if c, _ := get(t, link+"api/builds/"+n); c != http.StatusNotFound {
			t.Fatalf("%s phải bị từ chối, trả %d", n, c)
		}
	}
	up = false // mất mạng thì dùng bản đã tải
	if c, b := get(t, link+"api/builds/poe1/hard/SkillGemCyclone.json"); c != 200 || b != `{"ok":"/poe1/hard/SkillGemCyclone.json"}` {
		t.Fatalf("mất mạng: %d %s", c, b)
	}
}
