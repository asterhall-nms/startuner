package main

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"unsafe"
)

// La Corbeille garde, pour chaque dossier « $R… », une fiche « $I… » avec son ancienne place.
func checkTrash(t *testing.T, _, was string) {
	// Le début du chemin peut être écrit en court (RUNNER~1) : on compare la fin, avec le dossier du test.
	tail := was[strings.Index(was, `GAMEDATA`)-4:]
	w, _ := syscall.UTF16FromString(tail)
	want := unsafe.Slice((*byte)(unsafe.Pointer(&w[0])), 2*(len(w)-1))
	l, _ := filepath.Glob(filepath.VolumeName(was) + `\$Recycle.Bin\*\$I*`)
	for _, f := range l {
		if x, err := os.ReadFile(f); err == nil && bytes.Contains(x, want) {
			r := filepath.Join(filepath.Dir(f), "$R"+strings.TrimPrefix(filepath.Base(f), "$I"))
			if y, err := os.ReadFile(filepath.Join(r, "GLOBALS", "GCX.GLOBAL.EXML")); err != nil || string(y) != jet {
				t.Fatal("contenu perdu", err)
			}
			os.RemoveAll(r)
			os.Remove(f)
			return
		}
	}
	t.Fatalf("pas dans la Corbeille (%d fiches)", len(l))
}
