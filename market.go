package main

// Chợ Currency Exchange: GGG công bố mỗi giờ một file, không cần xin quyền (pathofexile.com/developer/docs/reference#currencyexchange).
// App đọc bản gom sẵn 48 giờ ở nhánh "prices", rồi tự lấy thêm những giờ còn thiếu thẳng từ GGG. Bản đã ghép cất trên máy để mọi cửa sổ dùng chung.

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"time"
)

var (
	marketFile = "https://raw.githubusercontent.com/vudang4494/tempersmith/prices/market.json"
	marketFeed = "https://web.poecdn.com/api/currency-exchange"
)

func (a *app) relay(w http.ResponseWriter, r *http.Request, url string) {
	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, url, nil)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	req.Header.Set("User-Agent", "Tempersmith/"+version+" (contact: https://github.com/"+repo+"/issues)") // GGG yêu cầu ghi rõ app nào gọi và cách liên hệ
	res, err := patient(client, req)
	if err != nil {
		http.Error(w, wrap("không tải được giá Currency Exchange", "could not download Currency Exchange prices", err), http.StatusBadGateway)
		return
	}
	defer res.Body.Close()
	if res.StatusCode == http.StatusNotFound { // giờ này GGG chưa công bố
		http.NotFound(w, r)
		return
	}
	b, err := io.ReadAll(io.LimitReader(res.Body, maxBody))
	if err == nil && (res.StatusCode != http.StatusOK || !json.Valid(b)) {
		err = fail2("máy chủ trả mã "+res.Status, "the server answered "+res.Status)
	}
	if err != nil {
		http.Error(w, wrap("không tải được giá Currency Exchange", "could not download Currency Exchange prices", err), http.StatusBadGateway)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_, _ = w.Write(b)
}

// marketRead trả bản đang cất trên máy. ?new=1: tải bản gom sẵn trên GitHub.
func (a *app) marketRead(w http.ResponseWriter, r *http.Request) {
	if r.URL.Query().Get("new") != "" {
		a.relay(w, r, marketFile)
		return
	}
	b, err := os.ReadFile(filepath.Join(a.dir, "market.json"))
	if err != nil || !json.Valid(b) {
		b = []byte("null")
	}
	w.Header().Set("Content-Type", "application/json")
	_, _ = w.Write(b)
}

func (a *app) marketWrite(w http.ResponseWriter, r *http.Request) {
	if err := a.save("market.json", r.Body, nil); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	a.emit("market", r.Header.Get("X-Client"))
}

// marketHour tải đúng một giờ từ GGG: chỉ giờ tròn, đã qua, trong 3 ngày gần nhất.
func (a *app) marketHour(w http.ResponseWriter, r *http.Request) {
	t, err := strconv.ParseInt(r.URL.Query().Get("hour"), 10, 64)
	now := time.Now().Unix()
	if err != nil || t%3600 != 0 || t+3600 > now+60 || t < now-72*3600 {
		http.Error(w, two("giờ không hợp lệ", "that hour is not valid"), http.StatusBadRequest)
		return
	}
	realm := map[string]string{"poe1": "", "poe2": "/poe2"}
	path, ok := realm[r.URL.Query().Get("game")]
	if !ok {
		http.NotFound(w, r)
		return
	}
	a.relay(w, r, fmt.Sprintf("%s%s/%d", marketFeed, path, t))
}
