package main

// Ảnh bộ máy Path of Building sau khi khởi động: giao diện ghi một lần, những lần mở app sau đọc lại cho nhanh. Mỗi game giữ một ảnh.

import (
	"compress/gzip"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

const (
	maxSnap  = 1 << 30
	snapHead = 16 // phần đầu để nguyên, sau đó là bộ nhớ nén gzip
)

var snapName = regexp.MustCompile(`^poe[12]-[0-9a-f]{24}$`)

func (a *app) snapRead(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if !snapName.MatchString(name) {
		http.NotFound(w, r)
		return
	}
	f, err := os.Open(filepath.Join(a.dir, "snap", name))
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer f.Close()
	w.Header().Set("Content-Type", "application/octet-stream")
	_, _ = io.Copy(w, f)
}

func (a *app) snapWrite(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if !snapName.MatchString(name) {
		http.NotFound(w, r)
		return
	}
	dir := filepath.Join(a.dir, "snap")
	if err := os.MkdirAll(dir, 0o700); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	tmp, err := os.CreateTemp(dir, "tmp-*")
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer os.Remove(tmp.Name()) // đổi tên xong thì không còn gì để xoá
	body := http.MaxBytesReader(w, r.Body, maxSnap)
	if _, err = io.CopyN(tmp, body, snapHead); err == nil {
		z, _ := gzip.NewWriterLevel(tmp, gzip.BestSpeed)
		_, err = io.Copy(z, body)
		if e := z.Close(); err == nil {
			err = e
		}
	}
	if e := tmp.Close(); err == nil {
		err = e
	}
	if err == nil {
		err = os.Rename(tmp.Name(), filepath.Join(dir, name))
	}
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	old, _ := filepath.Glob(filepath.Join(dir, name[:5]+"*"))
	for _, p := range old {
		if !strings.HasSuffix(p, name) {
			_ = os.Remove(p)
		}
	}
}
