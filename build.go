package main

import (
	"io"
	"net/http"
	"os"
	"regexp"
	"strings"
)

// Các trang chia sẻ build mà Path of Building cũng mở được (src/Modules/BuildSiteTools.lua). Chỉ tải khi người chơi dán link.
// Không có poe.ninja: họ đề nghị ứng dụng không gọi từ máy người dùng, nên ở đó người chơi bấm nút copy mã.
var buildSites = []struct {
	link *regexp.Regexp
	raw  string
	back *regexp.Regexp
}{
	{regexp.MustCompile(`^https?://(?:www\.)?pobb\.in/([\w-]+)/?$`), "https://pobb.in/pob/$1", regexp.MustCompile(`^https://pobb\.in/pob/[\w-]+$`)},
	{regexp.MustCompile(`^https?://(?:www\.)?maxroll\.gg/(poe2?)/pob/([\w-]+)/?$`), "https://maxroll.gg/$1/api/pob/$2", regexp.MustCompile(`^https://maxroll\.gg/poe2?/api/pob/[\w-]+$`)},
	{regexp.MustCompile(`^https?://(?:www\.)?pob\.codes/b/([\w-]+)/?$`), "https://api.pob.codes/$1/raw", regexp.MustCompile(`^https://api\.pob\.codes/[\w-]+/raw$`)},
	{regexp.MustCompile(`^https?://(?:www\.)?(poedb|poe2db)\.tw/pob/([\w-]+)/?$`), "https://$1.tw/pob/$2/raw", regexp.MustCompile(`^https://(?:poedb|poe2db)\.tw/pob/[\w-]+/raw$`)},
	{regexp.MustCompile(`^https?://(?:www\.)?pastebin\.com/(?:raw/)?(\w+)/?$`), "https://pastebin.com/raw/$1", regexp.MustCompile(`^https://pastebin\.com/raw/\w+$`)},
	{regexp.MustCompile(`^https?://(?:www\.)?rentry\.co/([\w-]+)/?$`), "https://rentry.co/paste/$1/raw", regexp.MustCompile(`^https://rentry\.co/paste/[\w-]+/raw$`)},
}

// rawBuild đổi link chia sẻ thành link nội dung. Link lạ trả về chuỗi rỗng, để app không thành công cụ tải trang bất kỳ.
func rawBuild(s string) string {
	s = strings.TrimSpace(s)
	for _, b := range buildSites {
		if b.link.MatchString(s) {
			return b.link.ReplaceAllString(s, b.raw)
		}
		if b.back.MatchString(s) {
			return s // đã là link nội dung, do giao diện Path of Building tự đổi
		}
	}
	return ""
}

var buildGet = client.Do

func (a *app) build(w http.ResponseWriter, r *http.Request) {
	b, _ := io.ReadAll(io.LimitReader(r.Body, 500))
	link := rawBuild(string(b))
	if link == "" {
		http.Error(w, two("app không mở được link này", "the app cannot open this link"), http.StatusBadRequest)
		return
	}
	code, err := func() ([]byte, error) {
		req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, link, nil)
		if err != nil {
			return nil, err
		}
		req.Header.Set("User-Agent", "Tempersmith/"+version+" (+https://github.com/"+repo+")")
		res, err := buildGet(req)
		if err != nil {
			return nil, err
		}
		defer res.Body.Close()
		if res.StatusCode != http.StatusOK {
			return nil, fail2("trang đó trả mã "+res.Status, "that site answered "+res.Status)
		}
		return io.ReadAll(io.LimitReader(res.Body, 4<<20))
	}()
	if err != nil {
		http.Error(w, wrap("không tải được link", "could not open the link", err), http.StatusBadGateway)
		return
	}
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	_, _ = w.Write(code)
}

func isDir(p string) bool { s, err := os.Stat(p); return err == nil && s.IsDir() }
