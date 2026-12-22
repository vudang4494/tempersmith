package main

import (
	"bufio"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func start(t *testing.T) (*app, string) {
	t.Helper()
	a, ln, link, err := newApp(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	srv := &http.Server{Handler: a.routes(), ReadHeaderTimeout: time.Second}
	go func() { _ = srv.Serve(ln) }()
	t.Cleanup(func() { _ = srv.Close() })
	return a, link
}

func get(t *testing.T, link string) (int, string) {
	t.Helper()
	r, err := http.Get(link)
	if err != nil {
		t.Fatal(err)
	}
	defer r.Body.Close()
	b, err := io.ReadAll(r.Body)
	if err != nil {
		t.Fatal(err)
	}
	return r.StatusCode, string(b)
}

func post(t *testing.T, link, body string) int {
	t.Helper()
	r, err := http.Post(link, "text/plain", strings.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	_ = r.Body.Close()
	return r.StatusCode
}

func TestOnlyTheAppCanReachTheServer(t *testing.T) {
	a, link := start(t)
	if c, b := get(t, link); c != 200 || !strings.Contains(b, "window.TEMPERSMITH=1") {
		t.Fatalf("trang chính: %d", c)
	}
	if c, _ := get(t, "http://"+a.host+"/api/state"); c != 404 {
		t.Fatalf("không có mã vẫn vào được: %d", c)
	}
	req, _ := http.NewRequest(http.MethodGet, link, nil)
	req.Host = "evil.example"
	r, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	_ = r.Body.Close()
	if r.StatusCode != 404 {
		t.Fatalf("Host lạ vẫn vào được: %d", r.StatusCode)
	}
}

func TestStateRoundTripAndBadInput(t *testing.T) {
	_, link := start(t)
	if _, b := get(t, link+"api/state"); b != "null" {
		t.Fatalf("lần đầu phải rỗng: %q", b)
	}
	if c := post(t, link+"api/state", `{"lang":"vi"}`); c != 200 {
		t.Fatal(c)
	}
	if c := post(t, link+"api/state", `{hỏng`); c != 400 {
		t.Fatalf("JSON hỏng phải bị từ chối: %d", c)
	}
	if _, b := get(t, link+"api/state"); b != `{"lang":"vi"}` {
		t.Fatalf("dữ liệu tốt phải còn nguyên: %q", b)
	}
}

func TestBrokenGameDataIsRejected(t *testing.T) {
	_, link := start(t)
	if c := post(t, link+"api/data/poe2", `{"meta":{"game":"poe2","date":"2099-01-01"},"mods":[],"bases":[]}`); c != 400 {
		t.Fatalf("dữ liệu thiếu phải bị từ chối: %d", c)
	}
	if c := post(t, link+"api/data/other", `{}`); c != 404 {
		t.Fatal(c)
	}
	if c, b := get(t, link+"data/poe2.json"); c != 200 || !strings.Contains(b[:200], `"game":"poe2"`) {
		t.Fatalf("phải trả bản đi kèm: %d", c)
	}
}

func TestItemEventsReachTheUI(t *testing.T) {
	a, link := start(t)
	r, err := http.Get(link + "api/events")
	if err != nil {
		t.Fatal(err)
	}
	defer r.Body.Close()
	s := bufio.NewScanner(r.Body)
	s.Scan() // ": ok"
	a.emit("item", "Item Class: Rings\nRarity: Rare")
	got := ""
	for s.Scan() && !strings.HasPrefix(s.Text(), "data:") {
		got += s.Text()
	}
	if got != "event: item" || s.Text() != `data: "Item Class: Rings\nRarity: Rare"` {
		t.Fatalf("%q %q", got, s.Text())
	}
}

func TestPricesComeFromTheRepositoryFile(t *testing.T) {
	code := http.StatusOK
	f := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !strings.HasPrefix(r.UserAgent(), "Tempersmith/") {
			t.Errorf("User-Agent: %q", r.UserAgent())
		}
		w.WriteHeader(code)
		_, _ = io.WriteString(w, `{"poe1":{}}`)
	}))
	defer f.Close()
	defer func(old string) { priceFile = old }(priceFile)
	priceFile = f.URL
	_, link := start(t)
	if c, b := get(t, link+"api/prices"); c != 200 || b != `{"poe1":{}}` {
		t.Fatalf("%d %s", c, b)
	}
	code = http.StatusNotFound
	if c, _ := get(t, link+"api/prices"); c != http.StatusBadGateway {
		t.Fatalf("lỗi nguồn giá phải thành 502, nhận %d", c)
	}
}

func TestWindowModeCarriesThePanelHeight(t *testing.T) {
	a, link := start(t)
	type call struct {
		mode   string
		height int
	}
	c := make(chan call, 4)
	a.mode = func(m string, h int) { c <- call{m, h} }
	for body, want := range map[string]call{"overlay 512": {"overlay", 512}, "overlay 99999": {"overlay", 900}, "main": {"main", 470}} {
		post(t, link+"api/window", body)
		if got := <-c; got != want {
			t.Fatalf("%q: %v", body, got)
		}
	}
	post(t, link+"api/window", "xoá hết")
	if len(c) != 0 {
		t.Fatal("chế độ lạ phải bị bỏ qua")
	}
}
