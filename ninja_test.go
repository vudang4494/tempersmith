package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestNinjaLink(t *testing.T) {
	t.Setenv("TEMPERSMITH_NINJA", "")
	for in, want := range map[string]string{
		"/poe2/profile/Ten-1234":                             "https://poe.ninja/poe2/profile/Ten-1234",
		"/poe1/profile/T%C3%AAn-1234":                        "https://poe.ninja/poe1/profile/T%C3%AAn-1234",
		"/poe2/profile/Ten-1234/runesofaldurhc/character/Bu": "https://poe.ninja/poe2/profile/Ten-1234/runesofaldurhc/character/Bu",
		"/poe2/api/profile/characters/Ten-1234":              "",
		"/poe2/profile/Ten-1234/../../../account":            "",
		"/poe2/profile/Ten-1234?x=1":                         "",
		"https://evil.example/poe2/profile/Ten-1234":         "",
		"//evil.example/poe2/profile/Ten-1234":               "",
		"/account":                                           "",
		"":                                                   "",
	} {
		if got := ninjaLink(in); got != want {
			t.Errorf("%s: ra %q, cần %q", in, got, want)
		}
	}
	t.Setenv("TEMPERSMITH_NINJA", "https://evil.example")
	if ninjaBase() != ninjaSite {
		t.Error("biến môi trường không được trỏ ra ngoài máy")
	}
}

func TestNinjaRead(t *testing.T) {
	p, ok := ninjaRead(`{"game":"poe2","account":"Ten-1234","list":[{"name":"Bua\n","league":"hc","title":"HC","level":999,"cls":"Lich","seen":"now"},{"name":"","league":"x"}]}`)
	if !ok || len(p.List) != 1 || p.List[0].Name != "Bua" || p.List[0].Level != 100 {
		t.Fatalf("đọc sai: %v %+v", ok, p)
	}
	for _, s := range []string{"", "{", `{"game":"poe3","account":"a"}`, `{"game":"poe2"}`, `"` + strings.Repeat("a", maxSeen) + `"`} {
		if _, ok := ninjaRead(s); ok {
			t.Errorf("phải bỏ: %.30s", s)
		}
	}
	if !looksLikeCode(strings.Repeat("eNq_-", 100)) || looksLikeCode("Item Class: Boots") || looksLikeCode(strings.Repeat("a b", 300)) {
		t.Error("nhận nhầm mã Path of Building")
	}
	if strings.Contains(ninjaScript(), "ORIGINS") || !strings.Contains(ninjaScript(), `["https://poe.ninja"]`) {
		t.Error("script chưa gắn đúng trang")
	}
}

func TestNinjaRoute(t *testing.T) {
	var got, hint string
	shut := false
	a := &app{ninja: func(l, h string) bool { got, hint = l, h; return true }, ninjaShut: func() { shut = true }}
	m := http.NewServeMux()
	a.ninjaRoutes(m)
	post := func(s string) int {
		w := httptest.NewRecorder()
		m.ServeHTTP(w, httptest.NewRequest("POST", "/api/ninja", strings.NewReader(s)))
		return w.Code
	}
	if c := post(`{"path":"/poe2/profile/Ten-1234","hint":"Bấm nút"}`); c != http.StatusAccepted || !strings.HasSuffix(got, "/poe2/profile/Ten-1234") || hint != "Bấm nút" {
		t.Errorf("mở trang: %d %q %q", c, got, hint)
	}
	if c := post(`{"path":"/poe2/builds"}`); c != http.StatusBadRequest {
		t.Errorf("trang khác phải bị chặn: %d", c)
	}
	if c := post(`{}`); c != http.StatusOK || !shut {
		t.Errorf("đóng cửa sổ: %d %v", c, shut)
	}
}
