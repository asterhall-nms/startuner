package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestLiaison(t *testing.T) {
	d := filepath.Join(t.TempDir(), "commun")
	writeLink(d)
	me, _ := os.Executable()
	if b, _ := os.ReadFile(filepath.Join(d, linkMods)); string(b) != me {
		t.Fatalf("noté %q, attendu %q", b, me)
	}
	exe := filepath.Join(d, "Éditeur à moi.exe")
	os.WriteFile(exe, []byte("x"), 0o755)
	txt := filepath.Join(d, "autre.txt")
	os.WriteFile(txt, nil, 0o644)
	for s, want := range map[string]string{exe: exe, "\ufeff" + exe + "\r\n": exe, txt: "", "x.exe": "", filepath.Join(d, "parti.exe"): "", d: "", "": ""} {
		os.WriteFile(filepath.Join(d, linkSaves), []byte(s), 0o644)
		if got := readLink(d, linkSaves); got != want {
			t.Errorf("%q : %q, attendu %q", s, got, want)
		}
	}
	if s, err := (&App{}).openEditor(filepath.Join(d, "vide")); s != "absent" || err != nil {
		t.Fatal(s, err)
	}
}
