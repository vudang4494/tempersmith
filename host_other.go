//go:build !windows

package main

import (
	"fmt"
	"log"
	"os"
	"os/signal"
)

// Ngoài Windows chỉ có giao diện trong trình duyệt, dán món đồ bằng Ctrl+V.
func runHost(_ *app, link string, _ bool) {
	documents = func() string { return os.Getenv("TEMPERSMITH_DOCS") } // thử phần ghi file Build Planner ngoài Windows
	fmt.Println("Open in your browser (mở trong trình duyệt):", link)
	c := make(chan os.Signal, 1)
	signal.Notify(c, os.Interrupt)
	<-c
}

func fatal(err error) { log.Fatal(err) }

func installRoots() []string { return nil }

func outlive(int) {}
