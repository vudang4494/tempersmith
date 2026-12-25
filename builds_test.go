package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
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

func TestBusyServerIsAskedAgain(t *testing.T) {
	old := lull
	lull = []time.Duration{time.Millisecond, time.Millisecond}
	t.Cleanup(func() { lull = old })
	hits, busy, code := 0, 2, http.StatusServiceUnavailable
	f := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		hits++
		if hits <= busy {
			w.WriteHeader(code)
			return
		}
		_, _ = w.Write([]byte("ok"))
	}))
	defer f.Close()
	ask := func() int {
		req, _ := http.NewRequest(http.MethodGet, f.URL, nil)
		res, err := patient(f.Client(), req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		return res.StatusCode
	}
	if c := ask(); c != 200 || hits != 3 {
		t.Fatal("bận hai lần thì lần thứ ba phải được", c, hits)
	}
	hits, busy = 0, 9
	if c := ask(); c != 503 || hits != 3 {
		t.Fatal("bận mãi thì trả lỗi thật, không hỏi hoài", c, hits)
	}
	hits, code = 0, http.StatusNotFound
	if c := ask(); c != 404 || hits != 1 {
		t.Fatal("không có file thì đừng hỏi lại", c, hits)
	}
}
