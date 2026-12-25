package main

import (
	"errors"
	"strings"
)

// Lời báo hai thứ tiếng trong một chuỗi; web/words.js tách ra theo thứ tiếng người chơi đang dùng.
const cut = "\x01"

func two(vi, en string) string  { return vi + cut + en }
func fail2(vi, en string) error { return errors.New(two(vi, en)) }
func pick(s string, en bool) string {
	a, b, ok := strings.Cut(s, cut)
	if en && ok {
		return b
	}
	return a
}
func wrap(vi, en string, err error) string {
	return two(vi+": "+pick(err.Error(), false), en+": "+pick(err.Error(), true))
}

// plain: cho hộp thoại và log, nơi không biết người chơi dùng thứ tiếng nào.
func plain(err error) string { return strings.ReplaceAll(err.Error(), cut, "\n") }
