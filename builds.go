package main

// Kho build: nhánh "builds" của kho mã giữ các nhân vật do máy chủ tự dựng từ số 0 (ci/forge.py, .github/workflows/builds.yml).
// App tải mục lục và từng build khi người dùng mở, giữ một bản trên máy để lúc mất mạng vẫn xem được.

import (
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"time"
)

var (
	buildBase = "https://raw.githubusercontent.com/vudang4494/tempersmith/builds/"
	buildName = regexp.MustCompile(`^(?:index|poe[12]/(?:hard|start|max)/[A-Za-z0-9]{1,80})\.json$`)
)

func (a *app) library(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if !buildName.MatchString(name) {
		http.NotFound(w, r)
		return
	}
	keep := filepath.Join(a.dir, "builds", filepath.FromSlash(name))
	b, err := libraryGet(r, name)
	if err == nil {
		if os.MkdirAll(filepath.Dir(keep), 0o700) == nil {
			_ = os.WriteFile(keep, b, 0o600) // không ghi được thì lần sau tải lại
		}
	} else if b, _ = os.ReadFile(keep); !json.Valid(b) {
		http.Error(w, wrap("không tải được kho build", "could not download the build library", err), http.StatusBadGateway)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_, _ = w.Write(b)
}

// lull là các lần nghỉ trước khi thử tải lại.
var lull = []time.Duration{600 * time.Millisecond, 2 * time.Second}

// patient gọi một địa chỉ GET, GitHub trả 429 hay 5xx hoặc mạng đứt giữa chừng thì nghỉ một chút rồi thử lại. Các mã khác trả về ngay.
func patient(c *http.Client, req *http.Request) (*http.Response, error) {
	for i := 0; ; i++ {
		res, err := c.Do(req)
		if i == len(lull) || req.Context().Err() != nil || err == nil && res.StatusCode != http.StatusTooManyRequests && res.StatusCode < 500 {
			return res, err
		}
		if err == nil {
			res.Body.Close()
		}
		select {
		case <-req.Context().Done():
			return nil, req.Context().Err()
		case <-time.After(lull[i]):
		}
	}
}

func libraryGet(r *http.Request, name string) ([]byte, error) {
	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, buildBase+name, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Tempersmith/"+version+" (+https://github.com/"+repo+")")
	res, err := patient(client, req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fail2("GitHub trả mã "+res.Status, "GitHub answered "+res.Status)
	}
	b, err := io.ReadAll(io.LimitReader(res.Body, maxBody))
	if err == nil && !json.Valid(b) {
		err = fail2("file tải về bị hỏng", "the downloaded file is damaged")
	}
	return b, err
}
