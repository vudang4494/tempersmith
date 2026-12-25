package main

import (
	"bytes"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestShotIsHandedOverOnceThenForgotten(t *testing.T) {
	a := &app{subs: map[chan event]struct{}{}, token: "t", host: "h"}
	m := http.NewServeMux()
	a.shotRoutes(m)
	get := func(q string) (int, string) {
		w := httptest.NewRecorder()
		m.ServeHTTP(w, httptest.NewRequest("GET", "/api/shot"+q, nil))
		b, _ := io.ReadAll(w.Body)
		return w.Code, string(b)
	}
	a.shots.put(&frame{ID: 7, W: 1, H: 1, pix: []byte("abcd")})
	if c, _ := get("?id=6"); c != 404 {
		t.Fatal("ảnh khác không được đưa ra", c)
	}
	if c, b := get("?id=7"); c != 200 || b != "abcd" {
		t.Fatal(c, b)
	}
	if c, _ := get("?id=7"); c != 404 || a.shots.last != nil {
		t.Fatal("lấy xong phải quên ngay")
	}
}

func TestTagsSheet(t *testing.T) {
	a := &app{subs: map[chan event]struct{}{}, token: "t", host: "h"}
	m := http.NewServeMux()
	a.shotRoutes(m)
	var got sheet
	still := true
	a.tags = func(s sheet) bool { got = s; return still }
	post := func(q string, body []byte) int {
		w := httptest.NewRecorder()
		m.ServeHTTP(w, httptest.NewRequest("POST", "/api/tags?"+q, bytes.NewReader(body)))
		return w.Code
	}
	if c := post("id=3&x=10&y=20&w=2&h=1&ms=99999&free=0", []byte{255, 0, 0, 255, 200, 100, 50, 128}); c != 200 {
		t.Fatal(c)
	}
	if got.X != 10 || got.Y != 20 || got.Life != 15*time.Second || got.Free || !bytes.Equal(got.Pix, []byte{0, 0, 255, 255, 25, 50, 100, 128}) {
		t.Fatalf("%+v", got)
	}
	still = false
	if c := post("id=3&x=0&y=0&w=1&h=1", make([]byte, 4)); c != http.StatusAccepted {
		t.Fatal("đã di chuyển thì phải báo lại", c)
	}
	for _, bad := range []string{"id=1&x=-1&y=0&w=1&h=1", "id=1&x=0&y=0&w=0&h=1", "id=1&x=0&y=0&w=9000&h=1", "id=1&x=0&y=0&w=8000&h=8000", "id=1&x=0&y=0&w=3&h=3"} {
		if c := post(bad, make([]byte, 4)); c != 400 {
			t.Errorf("%s: %d", bad, c)
		}
	}
}

func TestBlankAndHiddenArea(t *testing.T) {
	p := make([]byte, 40*20*4)
	if !blank(p) {
		t.Fatal("ảnh đen phải bị coi là trống")
	}
	for i := range p {
		p[i] = byte(i * 7)
	}
	if blank(p) {
		t.Fatal("ảnh thật không được coi là trống")
	}
	hideArea(p, 40, 20, area{-5, 2, 3, 99})
	if p[2*40*4] != 0 || p[(2*40+2)*4+1] != 0 || p[(2*40+3)*4+1] == 0 || p[1*40*4+1] == 0 {
		t.Fatal("che sai vùng")
	}
}

func TestLootKeyMustDifferFromTheBoardKey(t *testing.T) {
	for _, c := range []struct {
		q    dockWish
		want bool
	}{{dockWish{Cmd: "set", Key: 0x73, Loot: true, LootKey: 0x72}, true}, {dockWish{Cmd: "set", Key: 0x73, Loot: true, LootKey: 0x73}, false}, {dockWish{Cmd: "set", Key: 0x73, Loot: true}, false}, {dockWish{Cmd: "set", Key: 0x73, LootKey: 0x72}, false}} {
		q := c.q
		if !q.tidy() || q.Loot != c.want {
			t.Errorf("%+v: %v", c.q, q.Loot)
		}
	}
}
