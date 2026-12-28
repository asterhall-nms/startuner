//go:build !windows

package main

import (
	"path/filepath"
	"testing"
)

func checkTrash(t *testing.T, bin, was string) {
	if !isDir(filepath.Join(bin, filepath.Base(was), "GLOBALS")) {
		t.Fatal("pas dans la Corbeille")
	}
}
