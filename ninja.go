package main

// Lấy nhân vật theo tên account. GGG đang ngừng nhận ứng dụng mới nên app không đăng nhập vào tài khoản GGG được như Path of Building.
// Thay vào đó app mở trang hồ sơ công khai trên poe.ninja trong một cửa sổ người chơi nhìn thấy, và chỉ đọc bảng đang hiện trên trang đó.

import (
	_ "embed"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strings"
	"unicode/utf8"
)

//go:embed web/ninja.js
var ninjaReader string

const (
	ninjaSite = "https://poe.ninja"
	maxSeen   = 256 << 10
)

// ninjaBase là trang được mở. Bộ kiểm thử trên Windows thay bằng một trang giả trên máy, không gọi ra ngoài.
func ninjaBase() string {
	if s := os.Getenv("TEMPERSMITH_NINJA"); strings.HasPrefix(s, "http://127.0.0.1:") {
		return strings.TrimSuffix(s, "/")
	}
	return ninjaSite
}

// Tên account của GGG: chữ của mọi ngôn ngữ, số, gạch dưới, rồi # hay - và bốn số. Tên nhân vật: chữ và gạch dưới.
var ninjaPath = regexp.MustCompile(`^/poe[12]/profile/[^/?#\\]{2,60}(?:/[A-Za-z0-9_-]{2,60}/character/[^/?#\\]{2,60})?$`)

// ninjaLink nhận đường dẫn trong trang, trả về link đầy đủ. Chỉ trang hồ sơ và trang của một nhân vật.
func ninjaLink(p string) string {
	u, err := url.Parse(p)
	if err != nil || u.Host != "" || u.Scheme != "" || u.RawQuery != "" || u.Fragment != "" || strings.Contains(u.Path, "..") || !ninjaPath.MatchString(u.Path) {
		return ""
	}
	return ninjaBase() + u.EscapedPath()
}

// ninjaScript: phần đọc bảng, gắn vào cửa sổ đó và chỉ chạy trên đúng trang này.
func ninjaScript() string {
	b, _ := json.Marshal([]string{ninjaBase()})
	return strings.Replace(ninjaReader, "ORIGINS", string(b), 1)
}

type ninjaChar struct {
	Name   string `json:"name"`
	League string `json:"league"`
	Title  string `json:"title"`
	Level  int    `json:"level"`
	Class  string `json:"cls"`
	Seen   string `json:"seen"`
}

type ninjaPage struct {
	Game    string      `json:"game"`
	Account string      `json:"account"`
	League  string      `json:"league"`
	Name    string      `json:"name"`
	List    []ninjaChar `json:"list"`
	Empty   bool        `json:"empty"`
}

func short(s string, n int) string {
	s = strings.ToValidUTF8(strings.Map(func(r rune) rune {
		if r < 32 {
			return -1
		}
		return r
	}, s), "")
	if utf8.RuneCountInString(s) > n {
		return string([]rune(s)[:n])
	}
	return s
}

// ninjaRead kiểm lại thứ trang web báo về trước khi đưa cho giao diện: trang web nào cũng là nguồn ngoài.
func ninjaRead(s string) (*ninjaPage, bool) {
	var p ninjaPage
	if len(s) > maxSeen || json.Unmarshal([]byte(s), &p) != nil || !games(p.Game) || p.Account == "" {
		return nil, false
	}
	p.Account, p.League, p.Name = short(p.Account, 60), short(p.League, 60), short(p.Name, 60)
	list := make([]ninjaChar, 0, len(p.List))
	for _, c := range p.List {
		if len(list) == 400 {
			break
		}
		c = ninjaChar{short(c.Name, 60), short(c.League, 60), short(c.Title, 80), min(max(c.Level, 0), 100), short(c.Class, 40), short(c.Seen, 40)}
		if c.Name != "" && c.League != "" {
			list = append(list, c)
		}
	}
	p.List = list
	return &p, true
}

// looksLikeCode: mã Path of Building là base64 dài, không có khoảng trắng.
var pobCode = regexp.MustCompile(`^[A-Za-z0-9_+/=-]{400,}$`)

func looksLikeCode(s string) bool { return pobCode.MatchString(strings.TrimSpace(s)) }

func (a *app) ninjaRoutes(m *http.ServeMux) {
	m.HandleFunc("POST /api/ninja", func(w http.ResponseWriter, r *http.Request) {
		var q struct{ Path, Hint string }
		err := json.NewDecoder(io.LimitReader(r.Body, 1<<10)).Decode(&q)
		if err == nil && q.Path == "" {
			if a.ninjaShut != nil {
				a.ninjaShut()
			}
			return
		}
		link := ninjaLink(q.Path)
		if err != nil || link == "" {
			http.Error(w, two("tên account không đúng dạng", "that is not an account name"), http.StatusBadRequest)
			return
		}
		if a.ninja != nil && a.ninja(link, short(q.Hint, 120)) {
			w.WriteHeader(http.StatusAccepted) // cửa sổ của app: danh sách và mã tự về
			return
		}
		if a.open == nil {
			http.Error(w, two("không mở được trang này", "could not open the page"), http.StatusNotImplemented)
			return
		}
		if err := a.open(link); err != nil { // không dựng được cửa sổ thì mở bằng trình duyệt, người chơi dán mã
			fail(w, err)
		}
	})
}
