package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestMemo(t *testing.T) {
	a, link := start(t)
	name := func(i int) string { return fmt.Sprintf("%024x", i) }
	if c, _ := get(t, link+"api/memo/"+name(1)); c != 404 {
		t.Fatal(c)
	}
	for i := range keepMemo + 3 {
		if c := post(t, link+"api/memo/"+name(i), fmt.Sprintf(`{"v":%d}`, i)); c != 200 {
			t.Fatal(c)
		}
	}
	if c, b := get(t, link+"api/memo/"+name(keepMemo+2)); c != 200 || b != fmt.Sprintf(`{"v":%d}`, keepMemo+2) {
		t.Fatal(c, b)
	}
	if L, _ := os.ReadDir(filepath.Join(a.dir, "memo")); len(L) != keepMemo {
		t.Fatal(len(L))
	}
	for _, bad := range []string{"..%2fstate.json", "abc", strings.Repeat("g", 24)} {
		if c := post(t, link+"api/memo/"+bad, "x"); c == 200 {
			t.Fatal(bad)
		}
	}
}
