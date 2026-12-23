package main

// Đọc Client.txt, file log mà game tự ghi: chỉ lấy ba loại dòng (vào khu, lên level, chết). Dòng chat và mọi dòng khác bị bỏ ngay, không lưu, không gửi đi đâu.
// Chỉ chạy khi người chơi tự bật (quy định của GGG: được đọc log khi người dùng biết app dùng dữ liệu đó làm gì).

import (
	"bytes"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"
)

type logEvent struct {
	Kind  string `json:"kind"` // zone, level, death
	Game  string `json:"game"`
	ID    string `json:"id,omitempty"`   // mã khu
	Name  string `json:"name,omitempty"` // tên nhân vật
	Class string `json:"cls,omitempty"`
	Level int    `json:"level,omitempty"`
	Old   bool   `json:"old,omitempty"` // có sẵn trong log trước khi bật
}

var (
	// 2026/12/14 22:11:42 365072796 2caa05ff [DEBUG Client 36916] Generating level 10 area "G1_11" with seed 3945996938
	reZone = regexp.MustCompile(`^\S+ \S+ \d+ \S+ \[\w+ Client \d+\] Generating level (\d{1,3}) area "([\w-]{1,80})" with seed`)
	// ... [INFO Client 1234] : Ten (Witch) is now level 12. Tên nhân vật không có dấu cách, nên một câu chat không giả được dòng này.
	reLevel = regexp.MustCompile(`^\S+ \S+ \d+ \S+ \[\w+ Client \d+\] : (\S{1,40}) \(([\w ]{2,30})\) is now level (\d{1,3})\s*$`)
	reDeath = regexp.MustCompile(`^\S+ \S+ \d+ \S+ \[\w+ Client \d+\] : (\S{1,40}) has been slain\.\s*$`)
)

func parseLog(game, line string) (logEvent, bool) {
	if m := reZone.FindStringSubmatch(line); m != nil {
		n, _ := strconv.Atoi(m[1])
		return logEvent{Kind: "zone", Game: game, ID: m[2], Level: n}, true
	}
	if m := reLevel.FindStringSubmatch(line); m != nil {
		n, _ := strconv.Atoi(m[3])
		return logEvent{Kind: "level", Game: game, Name: m[1], Class: m[2], Level: n}, true
	}
	if m := reDeath.FindStringSubmatch(line); m != nil {
		return logEvent{Kind: "death", Game: game, Name: m[1]}, true
	}
	return logEvent{}, false
}

// logTail đọc phần mới thêm vào cuối một file log.
type logTail struct {
	game, path string
	at         int64
	rest       []byte
}

const (
	logLook = 4 << 20 // lúc mới bật, chỉ xem lại chừng này ở cuối file để biết đang ở khu nào, level mấy
	logStep = 1 << 20
)

// start xem lại phần cuối file: khu gần nhất và lần lên level gần nhất của mỗi nhân vật.
func (t *logTail) start() []logEvent {
	f, err := os.Open(t.path)
	if err != nil {
		return nil
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil {
		return nil
	}
	from := max(0, st.Size()-logLook)
	b := make([]byte, st.Size()-from)
	n, _ := f.ReadAt(b, from)
	b = b[:n]
	end := bytes.LastIndexByte(b, '\n') + 1
	t.at, t.rest = from+int64(end), nil
	var zone *logEvent
	level := map[string]logEvent{}
	order := []string{}
	for line := range strings.Lines(string(b[:end])) {
		e, ok := parseLog(t.game, strings.TrimRight(line, "\r\n"))
		if !ok {
			continue
		}
		e.Old = true
		switch e.Kind {
		case "zone":
			zone = &e
		case "level":
			if _, seen := level[e.Name]; !seen {
				order = append(order, e.Name)
			}
			level[e.Name] = e
		}
	}
	out := []logEvent{}
	for _, n := range order[max(0, len(order)-6):] {
		out = append(out, level[n])
	}
	if zone != nil {
		out = append(out, *zone)
	}
	return out
}

// next trả các sự kiện mới. File ngắn lại nghĩa là game vừa mở log mới: đọc lại từ đầu.
func (t *logTail) next() []logEvent {
	st, err := os.Stat(t.path)
	if err != nil || st.Size() == t.at {
		return nil
	}
	if st.Size() < t.at {
		t.at, t.rest = 0, nil
	}
	f, err := os.Open(t.path)
	if err != nil {
		return nil
	}
	defer f.Close()
	b, err := io.ReadAll(io.NewSectionReader(f, t.at, min(logStep, st.Size()-t.at)))
	if err != nil || len(b) == 0 {
		return nil
	}
	t.at += int64(len(b))
	b = append(t.rest, b...)
	end := bytes.LastIndexByte(b, '\n') + 1
	t.rest = append([]byte(nil), b[end:]...)
	if len(t.rest) > 1<<16 { // dòng dài bất thường: bỏ, không giữ mãi trong bộ nhớ
		t.rest = nil
	}
	out := []logEvent{}
	for line := range strings.Lines(string(b[:end])) {
		if e, ok := parseLog(t.game, strings.TrimRight(line, "\r\n")); ok {
			out = append(out, e)
		}
	}
	return out
}

var gameDir = map[string]string{"poe1": "Path of Exile", "poe2": "Path of Exile 2"}

// findLog tìm Client.txt ở các chỗ cài thường gặp. given: đường dẫn người chơi tự nhập (file, thư mục logs hoặc thư mục game).
func findLog(game, given string, roots []string) string {
	ok := func(p string) bool { st, err := os.Stat(p); return err == nil && st.Mode().IsRegular() }
	if given != "" {
		for _, p := range []string{given, filepath.Join(given, "Client.txt"), filepath.Join(given, "logs", "Client.txt")} {
			if strings.EqualFold(filepath.Base(p), "Client.txt") && ok(p) {
				return p
			}
		}
		return ""
	}
	best, when := "", time.Time{}
	for _, r := range roots {
		if p := filepath.Join(r, gameDir[game], "logs", "Client.txt"); ok(p) {
			if st, err := os.Stat(p); err == nil && st.ModTime().After(when) {
				best, when = p, st.ModTime()
			}
		}
	}
	return best
}

// steamLibraries đọc các thư mục game khác mà Steam đang dùng.
func steamLibraries(vdf []byte) []string {
	out := []string{}
	for _, m := range regexp.MustCompile(`"path"\s+"([^"]+)"`).FindAllSubmatch(vdf, -1) {
		out = append(out, filepath.Join(strings.ReplaceAll(string(m[1]), `\\`, `\`), "steamapps", "common"))
	}
	return out
}

type logWish struct {
	On    bool              `json:"on"`
	Paths map[string]string `json:"paths"`
}

type logState struct {
	Kind string            `json:"kind"`
	On   bool              `json:"on"`
	Path map[string]string `json:"path"`
}

// followLogs bật hoặc tắt việc đọc log. Gọi lại lần nữa thì lần trước dừng.
func (a *app) followLogs(w logWish) {
	a.logMu.Lock()
	defer a.logMu.Unlock()
	if a.logStop != nil {
		close(a.logStop)
		a.logStop = nil
	}
	state := logState{Kind: "state", On: w.On, Path: map[string]string{}}
	if !w.On {
		a.emit("log", state)
		return
	}
	stop := make(chan struct{})
	a.logStop = stop
	roots := a.roots
	if roots == nil {
		roots = installRoots
	}
	go func() {
		tails := map[string]*logTail{}
		look := func() {
			dirs := roots()
			for g := range gameDir {
				if tails[g] != nil {
					continue
				}
				if p := findLog(g, w.Paths[g], dirs); p != "" {
					t := &logTail{game: g, path: p}
					tails[g] = t
					state.Path[g] = p
					for _, e := range t.start() {
						a.emit("log", e)
					}
				}
			}
			a.emit("log", state)
		}
		look()
		tick, again := time.NewTicker(a.logEvery()), time.NewTicker(time.Minute)
		defer tick.Stop()
		defer again.Stop()
		for {
			select {
			case <-stop:
				return
			case <-again.C:
				if len(tails) < len(gameDir) {
					look()
				}
			case <-tick.C:
				for _, t := range tails {
					for _, e := range t.next() {
						a.emit("log", e)
					}
				}
			}
		}
	}()
}

func (a *app) logEvery() time.Duration {
	if a.logPace > 0 {
		return a.logPace
	}
	return time.Second
}
