package main

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestDockStaysInsideTheGame(t *testing.T) {
	g := area{1920, 0, 3840, 1080} // game ở màn hình thứ hai
	for _, side := range []string{"left", "right"} {
		for _, y := range []float64{0, 0.34, 1} {
			for _, size := range [][2]int{{38, 150}, {344, 110}, {400, 900}, {400, 4000}} {
				r := dockAt(g, side, y, size[0], size[1])
				if r.L < g.L || r.R > g.R || r.T < g.T || r.B > g.B {
					t.Fatalf("%s %v %v: %v ra ngoài %v", side, y, size, r, g)
				}
				if side == "left" && r.L != g.L || side == "right" && r.R != g.R {
					t.Fatalf("%s: %v không sát mép", side, r)
				}
			}
		}
	}
}

func TestDockDropRemembersWhereItWasPut(t *testing.T) {
	g := area{0, 0, 1920, 1080}
	side, y := dockDrop(g, 1500, 400, 150)
	if side != "right" {
		t.Fatal(side)
	}
	r := dockAt(g, side, y, 38, 150)
	if mid := (r.T + r.B) / 2; mid < 398 || mid > 402 {
		t.Fatalf("thả ở 400 mà nằm ở %d", mid)
	}
	if _, y := dockDrop(g, 10, -500, 150); y != 0 {
		t.Fatal(y)
	}
	if _, y := dockDrop(g, 10, 5000, 150); y != 1 {
		t.Fatal(y)
	}
}

func TestOnlyTheRealGameWindowCounts(t *testing.T) {
	for _, c := range []struct{ class, title, want string }{
		{"POEWindowClass", "Path of Exile", "poe1"}, {"POEWindowClass", "Path of Exile 2", "poe2"}, {"CabinetWClass", "Path of Exile 2", ""},
		{"Chrome_WidgetWin_1", "Path of Exile 2", ""}, {"POEWindowClass", "Path of Exile 2 - Discord", ""}, {"Notepad", "path of exile", ""},
	} {
		if got := gameTitle(c.class, c.title); got != c.want {
			t.Errorf("%s %q: %q, cần %q", c.class, c.title, got, c.want)
		}
	}
}

func TestDockCommands(t *testing.T) {
	a := &app{subs: map[chan event]struct{}{}, token: "t", host: "h"}
	var got []dockWish
	var clip string
	a.dock = func(q dockWish) { got = append(got, q) }
	a.clip = func(s string) error { clip = s; return nil }
	post := func(path, body string) int {
		r := httptest.NewRequest("POST", "http://h/t/api/"+path, strings.NewReader(body))
		w := httptest.NewRecorder()
		a.routes().ServeHTTP(w, r)
		return w.Code
	}
	if c := post("dock", `{"cmd":"set","on":true,"key":13,"side":"top","y":9}`); c != 200 || len(got) != 1 {
		t.Fatal(c, got)
	}
	if q := got[0]; q.Key != 0x73 || q.Side != "left" || q.Y != 0.34 || !q.On { // phím ngoài F2 đến F10 không được dùng
		t.Fatalf("%+v", q)
	}
	if c := post("dock", `{"cmd":"press","key":65}`); c != 400 || len(got) != 1 {
		t.Fatal("lệnh lạ phải bị từ chối", c)
	}
	if c := post("clip", `"!Reflect"`); c != 200 || clip != `"!Reflect"` {
		t.Fatal(c, clip)
	}
	if c := post("clip", strings.Repeat("x", maxClip+1)); c != 400 {
		t.Fatal("chuỗi quá dài phải bị từ chối", c)
	}
}

// Trang trade chỉ được mở qua đường link đã kiểm; link lạ bị từ chối dù xin mở cạnh game.
func TestTradeBesideTheGame(t *testing.T) {
	a := &app{subs: map[chan event]struct{}{}, token: "t", host: "h"}
	var beside, outside []string
	works := true
	a.beside = func(s string) bool { beside = append(beside, s); return works }
	a.open = func(s string) error { outside = append(outside, s); return nil }
	post := func(path, body string) int {
		r := httptest.NewRequest("POST", "http://h/t/api/"+path, strings.NewReader(body))
		w := httptest.NewRecorder()
		a.routes().ServeHTTP(w, r)
		return w.Code
	}
	const link = "https://www.pathofexile.com/trade2/search/poe2/HC%20Test?q=%7B%7D"
	if c := post("open?in=game", link); c != 200 || len(beside) != 1 || len(outside) != 0 {
		t.Fatal(c, beside, outside)
	}
	if c := post("open?in=game", "https://example.com/trade2/search/poe2/x"); c != 400 || len(beside) != 1 {
		t.Fatal(c, beside)
	}
	works = false
	if c := post("open?in=game", link); c != 200 || len(outside) != 1 { // không dựng được cửa sổ thì mở bằng trình duyệt
		t.Fatal(c, outside)
	}
	if c := post("open", link); c != 200 || len(outside) != 2 || len(beside) != 2 {
		t.Fatal(c, outside, beside)
	}
}
