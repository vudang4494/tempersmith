package main

// Giá loot trên màn hình: phần không phụ thuộc Windows. Ảnh chụp chỉ nằm trong bộ nhớ, giao diện lấy đúng một lần rồi xoá; không ghi ra đĩa, không gửi đi đâu.

import (
	"io"
	"net/http"
	"strconv"
	"sync"
	"time"
)

// frame là một lần chụp cửa sổ game, do đúng một lần bấm phím của người chơi.
type frame struct {
	ID    int64  `json:"id"`
	W     int    `json:"w"`
	H     int    `json:"h"`
	Game  string `json:"game"`
	Blank bool   `json:"blank"` // game chạy toàn màn hình độc quyền thì Windows chỉ đưa ra ảnh trống
	pix   []byte // BGRA, từ trên xuống
}

type shots struct {
	mu   sync.Mutex
	last *frame
}

const (
	shotLife = 5 * time.Second
	maxSheet = 3840 * 2160 * 4 * 2
)

// put giữ ảnh cho giao diện tới lấy; không ai lấy thì tự xoá.
func (s *shots) put(f *frame) {
	s.mu.Lock()
	s.last = f
	s.mu.Unlock()
	time.AfterFunc(shotLife, func() { s.take(f.ID) })
}

// take đưa ảnh ra và quên luôn.
func (s *shots) take(id int64) *frame {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.last == nil || s.last.ID != id {
		return nil
	}
	f := s.last
	s.last = nil
	return f
}

// sheet là hình trong suốt đặt đè lên game. X, Y tính từ góc trên trái của vùng game.
type sheet struct {
	ID         int64
	X, Y, W, H int
	Life       time.Duration
	Free       bool // không gắn với nhãn nào nên người chơi đi chỗ khác vẫn hiện
	Pix        []byte
}

// sheetOf đọc số đo trong đường dẫn, bỏ mọi thứ vô lý.
func sheetOf(r *http.Request) (sheet, bool) {
	n := func(k string) int { v, _ := strconv.Atoi(r.URL.Query().Get(k)); return v }
	id, _ := strconv.ParseInt(r.URL.Query().Get("id"), 10, 64)
	s := sheet{ID: id, X: n("x"), Y: n("y"), W: n("w"), H: n("h"), Life: time.Duration(min(max(n("ms"), 500), 15000)) * time.Millisecond, Free: n("free") == 1}
	return s, s.X >= 0 && s.Y >= 0 && s.W > 0 && s.H > 0 && s.W <= 8192 && s.H <= 8192 && s.W*s.H*4 <= maxSheet
}

// layered đổi RGBA của canvas sang kiểu Windows cần cho cửa sổ trong suốt: BGRA, màu đã nhân sẵn với độ đục.
func layered(p []byte) {
	for i := 0; i+3 < len(p); i += 4 {
		a := uint32(p[i+3])
		if a == 255 {
			p[i], p[i+2] = p[i+2], p[i]
			continue
		}
		r, g, b := uint32(p[i])*a/255, uint32(p[i+1])*a/255, uint32(p[i+2])*a/255
		p[i], p[i+1], p[i+2] = byte(b), byte(g), byte(r)
	}
}

// blank: ảnh chỉ có một màu, tức là Windows không chụp được game.
func blank(p []byte) bool {
	if len(p) < 4 {
		return true
	}
	step := max(len(p)/4/4000, 1) * 4
	for i := 0; i+2 < len(p); i += step {
		for c := range 3 {
			if d := int(p[i+c]) - int(p[c]); d > 6 || d < -6 {
				return false
			}
		}
	}
	return true
}

// hideArea tô đen một vùng của ảnh, dùng để bảng của chính app không bị đọc nhầm là loot.
func hideArea(p []byte, w, h int, a area) {
	for y := max(a.T, 0); y < min(a.B, h); y++ {
		l, r := max(a.L, 0), min(a.R, w)
		if l < r {
			clear(p[(y*w+l)*4 : (y*w+r)*4])
		}
	}
}

func (a *app) shotRoutes(m *http.ServeMux) {
	m.HandleFunc("GET /api/shot", func(w http.ResponseWriter, r *http.Request) {
		id, _ := strconv.ParseInt(r.URL.Query().Get("id"), 10, 64)
		f := a.shots.take(id)
		if f == nil {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "application/octet-stream")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Length", strconv.Itoa(len(f.pix)))
		_, _ = w.Write(f.pix)
	})
	m.HandleFunc("POST /api/tags", func(w http.ResponseWriter, r *http.Request) {
		s, ok := sheetOf(r)
		if !ok || a.tags == nil {
			http.Error(w, two("số đo không hợp lệ", "not a valid size"), http.StatusBadRequest)
			return
		}
		s.Pix = make([]byte, s.W*s.H*4)
		if _, err := io.ReadFull(r.Body, s.Pix); err != nil {
			http.Error(w, two("thiếu dữ liệu hình", "image data is incomplete"), http.StatusBadRequest)
			return
		}
		layered(s.Pix)
		if !a.tags(s) { // người chơi đã di chuyển: thẻ giá sẽ nằm sai chỗ
			w.WriteHeader(http.StatusAccepted)
		}
	})
}
