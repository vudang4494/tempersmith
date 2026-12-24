package main

import (
	"compress/gzip"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestSnapshotIsKeptOncePerGame(t *testing.T) {
	a, link := start(t)
	one, two := "poe1-0123456789abcdef01234567", "poe1-ffffffffffffffffffffffff"
	if c, _ := get(t, link+"api/snap/"+one); c != 404 {
		t.Fatalf("chưa có ảnh mà trả %d", c)
	}
	for _, n := range []string{one, "poe2-0123456789abcdef01234567", two} {
		if c := post(t, link+"api/snap/"+n, strings.Repeat("h", 16)+"ảnh "+n); c != 200 {
			t.Fatalf("ghi %s: %d", n, c)
		}
	}
	c, b := get(t, link+"api/snap/"+two)
	if c != 200 || !strings.HasPrefix(b, strings.Repeat("h", 16)) {
		t.Fatalf("%d %q", c, b)
	}
	z, err := gzip.NewReader(strings.NewReader(b[16:]))
	if err != nil {
		t.Fatal(err)
	}
	if x, err := io.ReadAll(z); err != nil || string(x) != "ảnh "+two {
		t.Fatalf("%v %q", err, x)
	}
	if c, _ := get(t, link+"api/snap/"+one); c != 404 {
		t.Fatal("ảnh cũ của game phải bị xoá")
	}
	if c := post(t, link+"api/snap/..%2fstate.json", "x"); c == 200 {
		t.Fatal("tên lạ phải bị từ chối")
	}
	if L, _ := os.ReadDir(filepath.Join(a.dir, "snap")); len(L) != 2 {
		t.Fatalf("còn %d file", len(L))
	}
}
