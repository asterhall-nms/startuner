//go:build !windows

package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
)

var apiBase = os.Getenv("NMSC_API")
var dlBase = os.Getenv("NMSC_API")
var rawBase = os.Getenv("NMSC_API")

func osName() string { return "Test" }

func validExe(b []byte) bool { return len(b) > 1<<20 }

func dataDir() string          { return os.Getenv("NMSC_DATA") }
func linkDir() string          { return os.Getenv("NMSC_LINK") }
func showWindowOf(string) bool { return false }
func systemLang() string       { return os.Getenv("NMSC_LANG") }
func fatal(s string)           { fmt.Println(s) }
func gameRunning() bool        { _, e := os.Stat(os.Getenv("NMSC_RUNFILE")); return e == nil }
func findGame() string         { return os.Getenv("NMSC_GAME") }
func findAmumss() string       { return os.Getenv("NMSC_AMUMSS") }
func openFolder(string) error  { return nil }
func openTrash() error         { return nil }

// trash imite la Corbeille : NMSC_TRASH, un dossier. Sans lui, Windows « refuse ».
func trash(p string) error {
	return os.Rename(p, filepath.Join(os.Getenv("NMSC_TRASH"), filepath.Base(p)))
}

// binned et unbin imitent la lecture de la Corbeille.
func binned(mods string) []Binned {
	r := []Binned{}
	es, _ := os.ReadDir(os.Getenv("NMSC_TRASH"))
	for _, e := range es {
		if st, err := e.Info(); err == nil && e.IsDir() {
			r = append(r, Binned{e.Name(), e.Name(), st.ModTime().Format("2006-01-02T15:04:05Z07:00"), 0, filepath.Join(os.Getenv("NMSC_TRASH"), e.Name()), ""})
		}
	}
	return r
}

func openText(p string) error { return openURL(p) }
func openURL(u string) error  { return os.WriteFile("/tmp/t/url", []byte(u), 0o644) }
func buildCmd(dir string, opts []string) *exec.Cmd {
	c := exec.Command(os.Getenv("NMSC_BUILD"), opts...)
	c.Dir = dir
	c.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	return c
}
func killTree(c *exec.Cmd)                           { syscall.Kill(-c.Process.Pid, syscall.SIGKILL) }
func runBuild(string) error                          { return nil }
func openEdge(_, _ string) error                     { return nil }
func hasWebView() bool                               { return false }
func closeWindow()                                   {}
func runWindow(string, string, WinPos, func(WinPos)) {}
