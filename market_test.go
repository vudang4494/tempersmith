package main

import (
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestMarketHoursComeFromTheOfficialFeed(t *testing.T) {
	var asked []string
	f := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		asked = append(asked, r.URL.Path)
		if ua := r.UserAgent(); !strings.HasPrefix(ua, "Tempersmith/") || !strings.Contains(ua, "contact:") {
			t.Errorf("User-Agent: %q", ua)
		}
		if strings.Contains(r.URL.Path, "gone") {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		_, _ = io.WriteString(w, `{"markets":[]}`)
	}))
	defer f.Close()
	defer func(x, y string) { marketFile, marketFeed = x, y }(marketFile, marketFeed)
	marketFile, marketFeed = f.URL+"/file", f.URL+"/feed"
	_, link := start(t)
	hour := time.Now().Unix()/3600*3600 - 3600
	if c, b := get(t, fmt.Sprintf("%sapi/exchange?game=poe2&hour=%d", link, hour)); c != 200 || b != `{"markets":[]}` {
		t.Fatalf("%d %s", c, b)
	}
	if c, _ := get(t, fmt.Sprintf("%sapi/exchange?game=poe1&hour=%d", link, hour)); c != 200 {
		t.Fatal(c)
	}
	if want := []string{fmt.Sprintf("/feed/poe2/%d", hour), fmt.Sprintf("/feed/%d", hour)}; len(asked) != 2 || asked[0] != want[0] || asked[1] != want[1] {
		t.Fatalf("%v", asked)
	}
	for _, q := range []string{"game=poe2&hour=1", fmt.Sprintf("game=poe2&hour=%d", hour+7200), fmt.Sprintf("game=poe2&hour=%d", hour+1), "game=poe2&hour=x", fmt.Sprintf("game=../x&hour=%d", hour)} {
		if c, _ := get(t, link+"api/exchange?"+q); c != 400 && c != 404 {
			t.Errorf("%s: %d", q, c)
		}
	}
	if len(asked) != 2 {
		t.Fatalf("giờ sai vẫn gọi ra ngoài: %v", asked)
	}
	marketFeed = f.URL + "/gone"
	if c, _ := get(t, fmt.Sprintf("%sapi/exchange?game=poe2&hour=%d", link, hour)); c != http.StatusNotFound {
		t.Fatalf("giờ chưa công bố phải là 404, nhận %d", c)
	}
}

func TestMarketCopyIsKept(t *testing.T) {
	_, link := start(t)
	if c, b := get(t, link+"api/market"); c != 200 || b != "null" {
		t.Fatalf("%d %s", c, b)
	}
	post(t, link+"api/market", `{"poe2":{"league":"x"}}`)
	if c, b := get(t, link+"api/market"); c != 200 || !strings.Contains(b, `"league"`) {
		t.Fatalf("%d %s", c, b)
	}
}
