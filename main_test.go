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

func TestPanelCommands(t *testing.T) {
	a, link := start(t)
	type call struct {
		cmd    string
		height int
	}
	c := make(chan call, 4)
	a.panel = func(m string, h int) { c <- call{m, h} }
	for body, want := range map[string]call{"show 512": {"show", 512}, "show 99999": {"show", 1400}, "size 600": {"size", 600}, "note 200": {"note", 200}, "hide": {"hide", 480}, "pin": {"pin", 480}} {
		post(t, link+"api/window", body)
		if got := <-c; got != want {
			t.Fatalf("%q: %v", body, got)
		}
	}
	post(t, link+"api/window", "xoá hết")
	if len(c) != 0 {
		t.Fatal("lệnh lạ phải bị bỏ qua")
	}
	if code, b := get(t, link+"panel.html"); code != 200 || !strings.Contains(b, "window.TEMPERSMITH=1") {
		t.Fatalf("bảng cạnh chuột: %d", code)
	}
}

func TestSavingTellsTheOtherWindow(t *testing.T) {
	a, link := start(t)
	c := make(chan event, 2)
	a.mu.Lock()
	a.subs[c] = struct{}{}
	a.mu.Unlock()
	req, _ := http.NewRequest(http.MethodPost, link+"api/state", strings.NewReader(`{"lang":"vi"}`))
	req.Header.Set("X-Client", "abc")
	r, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	_ = r.Body.Close()
	if e := <-c; e.name != "state" || e.data != `"abc"` {
		t.Fatalf("%v", e)
	}
}

func TestNewerVersionIsAnnounced(t *testing.T) {
	for _, q := range []struct {
		tag, have string
		want      bool
	}{{"v0.2.0", "0.1.0", true}, {"v0.10.0", "0.9.9", true}, {"v0.2.0", "0.2.0", false}, {"v0.1.9", "0.2.0", false}, {"v1.0.0", "dev-abc1234", false}, {"rác", "0.1.0", false}} {
		if got := newer(q.tag, q.have); got != q.want {
			t.Errorf("%s so với %s: %v", q.tag, q.have, got)
		}
	}
}

func TestTradeLink(t *testing.T) {
	ok := []string{"https://www.pathofexile.com/trade2/search/poe2/HC%20Conquerors%20of%20Wraeclast?q=%7B%22query%22%3A%7B%7D%7D", "https://www.pathofexile.com/trade/search/Hardcore%20Covens?q=%7B%7D"}
	for _, u := range ok {
		if got := tradeLink(u); got != u {
			t.Errorf("phải mở được %s, nhận %q", u, got)
		}
	}
	for _, u := range []string{"", "release2", "http://www.pathofexile.com/trade/search/x", "https://www.pathofexile.com.evil.com/trade/search/x", "https://www.pathofexile.com/trade/search/../../login", "https://www.pathofexile.com/trade/search/%2e%2e/%2e%2e/login", "https://a@www.pathofexile.com/trade/search/x", "https://www.pathofexile.com/login", "file:///C:/Windows/System32/calc.exe", "calc.exe"} {
		if got := tradeLink(u); got != "" {
			t.Errorf("không được mở %q, nhận %q", u, got)
		}
	}
}
