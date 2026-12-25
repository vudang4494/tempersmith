package main

// Kết quả Path of Building đã tính cho từng trạng thái nhân vật (web/memo.js), để lần mở sau khỏi tính lại. Giữ 24 trạng thái dùng gần nhất.

import (
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"time"
)

const (
	maxMemo  = 32 << 20
	keepMemo = 24
)

var memoName = regexp.MustCompile(`^[0-9a-f]{24}$`)

func (a *app) memoRead(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if !memoName.MatchString(name) {
		http.NotFound(w, r)
		return
	}
	p := filepath.Join(a.dir, "memo", name)
	b, err := os.ReadFile(p)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	now := time.Now()
	_ = os.Chtimes(p, now, now) // vừa dùng thì xếp lên đầu
	w.Header().Set("Content-Type", "application/json")
	_, _ = w.Write(b)
}

func (a *app) memoWrite(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if !memoName.MatchString(name) {
		http.NotFound(w, r)
		return
	}
	b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxMemo))
	if err != nil {
		http.Error(w, err.Error(), http.StatusRequestEntityTooLarge)
		return
	}
	dir := filepath.Join(a.dir, "memo")
	if err = os.MkdirAll(dir, 0o700); err == nil {
		tmp := filepath.Join(dir, name+".tmp")
		if err = os.WriteFile(tmp, b, 0o600); err == nil {
			err = os.Rename(tmp, filepath.Join(dir, name))
		}
	}
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	trimMemo(dir)
}

func trimMemo(dir string) {
	type file struct {
		path string
		at   time.Time
	}
	var all []file
	L, _ := os.ReadDir(dir)
	for _, e := range L {
		if i, err := e.Info(); err == nil && memoName.MatchString(e.Name()) {
			all = append(all, file{filepath.Join(dir, e.Name()), i.ModTime()})
		}
	}
	sort.Slice(all, func(i, j int) bool { return all[i].at.After(all[j].at) })
	for i := keepMemo; i < len(all); i++ {
		_ = os.Remove(all[i].path)
	}
}
