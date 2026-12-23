package main

import (
	"bufio"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

const zoneLine = `2026/12/14 22:11:42 365072796 2caa05ff [DEBUG Client 36916] Generating level 10 area "G1_11" with seed 3945996938`

func TestLogLines(t *testing.T) {
	e, ok := parseLog("poe2", zoneLine)
	if !ok || e.Kind != "zone" || e.ID != "G1_11" || e.Level != 10 {
		t.Fatal(e, ok)
	}
	e, ok = parseLog("poe2", `2026/12/14 22:20:01 365572796 3ef232c2 [INFO Client 36916] : Vudang (Demon Magus) is now level 33`)
	if !ok || e.Name != "Vudang" || e.Class != "Demon Magus" || e.Level != 33 {
		t.Fatal(e, ok)
	}
	e, ok = parseLog("poe1", `2026/12/14 22:20:01 365572796 3ef232c2 [INFO Client 36916] : Vudang has been slain.`)
	if !ok || e.Kind != "death" || e.Name != "Vudang" {
		t.Fatal(e, ok)
	}
	// Chat và lời nhắn không bao giờ được coi là sự kiện, kể cả khi người ta gõ y hệt câu của game
	for _, l := range []string{
		`2026/12/14 22:20:01 365572796 3ef232c2 [INFO Client 36916] @From Ai: Vudang has been slain.`,
		`2026/12/14 22:20:01 365572796 3ef232c2 [INFO Client 36916] #Ai: hi: Vudang (Witch) is now level 99`,
		`2026/12/14 22:20:01 365572796 3ef232c2 [INFO Client 36916] Ai: Generating level 80 area "G1_1" with seed 1`,
		`2026/12/14 22:20:01 365572796 3ef232c2 [INFO Client 36916] : AFK mode is now ON.`, "", "Generating level",
	} {
		if e, ok := parseLog("poe2", l); ok {
			t.Fatal(l, e)
		}
	}
}

func TestLogTail(t *testing.T) {
	p := filepath.Join(t.TempDir(), "Client.txt")
	write := func(s string) {
		f, err := os.OpenFile(p, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o600)
		if err != nil {
			t.Fatal(err)
		}
		defer f.Close()
		if _, err := f.WriteString(s); err != nil {
			t.Fatal(err)
		}
	}
	level := func(n string) string { return "a b 1 c [INFO Client 1] : Vudang (Witch) is now level " + n + "\r\n" }
	write(level("2") + level("3") + zoneLine + "\r\n" + strings.Replace(zoneLine, "G1_11", "G1_12", 1) + "\r\n" + "a b 1 c [INFO Client 1] : Vud")
	tail := &logTail{game: "poe2", path: p}
	got := tail.start()
	if len(got) != 2 || got[0].Level != 3 || got[1].ID != "G1_12" || !got[0].Old {
		t.Fatal(got)
	}
	if e := tail.next(); len(e) != 0 { // dòng đang ghi dở chưa được tính
		t.Fatal(e)
	}
	write("ang has been slain.\r\n" + zoneLine + "\r\n")
	if e := tail.next(); len(e) != 2 || e[0].Kind != "death" || e[0].Old || e[1].ID != "G1_11" {
		t.Fatal(e)
	}
	if err := os.WriteFile(p, []byte(level("4")), 0o600); err != nil { // game mở log mới
		t.Fatal(err)
	}
	if e := tail.next(); len(e) != 1 || e[0].Level != 4 {
		t.Fatal(e)
	}
}

func TestFindLog(t *testing.T) {
	root := t.TempDir()
	logs := filepath.Join(root, "Path of Exile 2", "logs")
	if err := os.MkdirAll(logs, 0o700); err != nil {
		t.Fatal(err)
	}
	p := filepath.Join(logs, "Client.txt")
	if err := os.WriteFile(p, nil, 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, "secret.txt"), []byte("x"), 0o600); err != nil {
		t.Fatal(err)
	}
	for _, given := range []string{"", p, logs, filepath.Join(root, "Path of Exile 2")} {
		if got := findLog("poe2", given, []string{"/không/có", root}); got != p {
			t.Fatal(given, got)
		}
	}
	if got := findLog("poe2", filepath.Join(root, "secret.txt"), nil); got != "" { // chỉ nhận đúng file Client.txt
		t.Fatal(got)
	}
	if got := findLog("poe1", "", []string{root}); got != "" {
		t.Fatal(got)
	}
	if got := steamLibraries([]byte(`"0" { "path"		"D:\\Game\\Steam" "apps" {} } "1" { "path" "E:\\Lib" }`)); len(got) != 2 || !strings.HasPrefix(got[1], `E:\Lib`) {
		t.Fatal(got)
	}
}

func TestLogEventsReachTheUIOnlyWhenOn(t *testing.T) {
	a, link := start(t)
	root := t.TempDir()
	logs := filepath.Join(root, "Path of Exile 2", "logs")
	_ = os.MkdirAll(logs, 0o700)
	p := filepath.Join(logs, "Client.txt")
	_ = os.WriteFile(p, []byte(zoneLine+"\n"), 0o600)
	a.roots, a.logPace = func() []string { return []string{root} }, 5*time.Millisecond
	res, err := http.Get(link + "api/events")
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	seen := make(chan string, 20)
	go func() {
		s := bufio.NewScanner(res.Body)
		for s.Scan() {
			if d, ok := strings.CutPrefix(s.Text(), "data: "); ok {
				var e struct{ Kind, ID string }
				_ = json.Unmarshal([]byte(d), &e)
				seen <- e.Kind + e.ID
			}
		}
	}()
	expect := func(want string) {
		t.Helper()
		select {
		case got := <-seen:
			if got != want {
				t.Fatalf("%q, cần %q", got, want)
			}
		case <-time.After(3 * time.Second):
			t.Fatal("không thấy " + want)
		}
	}
	if c := post(t, link+"api/log", `{"on":true}`); c != 200 {
		t.Fatal(c)
	}
	expect("zoneG1_11")
	expect("state")
	f, _ := os.OpenFile(p, os.O_APPEND|os.O_WRONLY, 0o600)
	_, _ = f.WriteString(strings.Replace(zoneLine, "G1_11", "G1_13", 1) + "\n")
	expect("zoneG1_13")
	post(t, link+"api/log", `{"on":false}`)
	expect("state")
	_, _ = f.WriteString(zoneLine + "\n")
	_ = f.Close()
	select {
	case got := <-seen:
		t.Fatal("đã tắt mà vẫn đọc: " + got)
	case <-time.After(80 * time.Millisecond):
	}
	if c := post(t, link+"api/log", `{`); c != 400 {
		t.Fatal(c)
	}
}
