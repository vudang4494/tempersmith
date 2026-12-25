package main

// Bảng cạnh game: phần không phụ thuộc Windows. Bảng chỉ hiện khi game đang ở trước mặt, và chỉ nhận lệnh từ chính người chơi bấm.

import (
	"encoding/json"
	"io"
	"math"
	"net/http"
	"strings"
	"unicode/utf8"
)

// dockWish là một lệnh cho cửa sổ bảng. set: cài đặt của người chơi; mode: bảng vừa vẽ xong, xin đổi cỡ (đơn vị CSS); grab: người chơi đang giữ chuột trên thẻ để kéo.
type dockWish struct {
	Cmd  string  `json:"cmd"`
	On   bool    `json:"on"`
	Key  int     `json:"key"`  // mã phím ảo của Windows, F2 đến F10
	Side string  `json:"side"` // left, right
	Y    float64 `json:"y"`    // 0 là sát trên, 1 là sát dưới
	W    int     `json:"w"`
	H    int     `json:"h"`

	Loot    bool `json:"loot"`    // xem giá loot trên màn hình; tắt cho tới khi người chơi tự bật
	LootKey int  `json:"lootKey"` // phím chụp, khác phím mở bảng
}

const (
	firstKey, lastKey = 0x71, 0x79 // F2 đến F10; F1 là phím của game
	maxClip           = 4 << 10
)

// tidy bỏ lệnh lạ và kéo mọi con số về khoảng dùng được.
func (q *dockWish) tidy() bool {
	if q.Side != "right" {
		q.Side = "left"
	}
	if !(q.Y >= 0 && q.Y <= 1) {
		q.Y = 0.34
	}
	if q.Key < firstKey || q.Key > lastKey {
		q.Key = 0x73
	}
	if q.LootKey < firstKey || q.LootKey > lastKey || q.LootKey == q.Key {
		q.Loot = false
	}
	q.W, q.H = min(max(q.W, 24), 700), min(max(q.H, 40), 1600)
	return q.Cmd == "set" || q.Cmd == "mode" || q.Cmd == "grab"
}

// gameTitle: tên cửa sổ đúng của hai game. Cửa sổ khác có tên gần giống (trình duyệt, thư mục) không được nhận nhầm.
func gameTitle(class, title string) string {
	if strings.HasPrefix(class, "Cabinet") || strings.HasPrefix(class, "Chrome") || strings.HasPrefix(class, "Mozilla") {
		return ""
	}
	switch strings.TrimSpace(title) {
	case "Path of Exile":
		return "poe1"
	case "Path of Exile 2":
		return "poe2"
	}
	return ""
}

// area là một hình chữ nhật trên màn hình, đơn vị pixel thật.
type area struct{ L, T, R, B int }

// dockAt tính chỗ đặt bảng rộng w cao h ở mép của vùng game.
func dockAt(g area, side string, y float64, w, h int) area {
	h = min(h, g.B-g.T)
	w = min(w, g.R-g.L)
	x, top := g.L, g.T+int(math.Round(y*float64(g.B-g.T-h)))
	if side == "right" {
		x = g.R - w
	}
	return area{x, top, x + w, top + h}
}

// dockDrop: thả thẻ ở điểm x, y thì nó thuộc mép nào và cao bao nhiêu.
func dockDrop(g area, x, y, h int) (string, float64) {
	side := "left"
	if x > (g.L+g.R)/2 {
		side = "right"
	}
	room := g.B - g.T - h
	if room <= 0 {
		return side, 0
	}
	return side, math.Round(min(max(float64(y-h/2-g.T)/float64(room), 0), 1)*1000) / 1000
}

func (a *app) dockRoutes(m *http.ServeMux) {
	m.HandleFunc("POST /api/dock", func(w http.ResponseWriter, r *http.Request) {
		var q dockWish
		if err := json.NewDecoder(io.LimitReader(r.Body, 1<<10)).Decode(&q); err != nil || !q.tidy() {
			http.Error(w, two("lệnh không hợp lệ", "not a valid command"), http.StatusBadRequest)
			return
		}
		if a.dock != nil {
			a.dock(q)
		}
	})
	// Nút Chép trên bảng: bảng cố ý không giành quyền điều khiển của game nên trình duyệt không cho nó tự ghi clipboard.
	m.HandleFunc("POST /api/clip", func(w http.ResponseWriter, r *http.Request) {
		b, err := io.ReadAll(io.LimitReader(r.Body, maxClip+1))
		if err != nil || len(b) == 0 || len(b) > maxClip || !utf8.Valid(b) || a.clip == nil {
			http.Error(w, two("không chép được", "could not copy"), http.StatusBadRequest)
			return
		}
		if err := a.clip(string(b)); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
		}
	})
}
