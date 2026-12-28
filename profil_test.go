package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestProfil(t *testing.T) {
	d := t.TempDir()
	put := func(f, s string) { os.WriteFile(filepath.Join(d, f), []byte(s), 0o755) }
	png := "\x89PNG\r\n\x1a\nimage"
	put("profil.json", `{"format":1,"pseudo":"Nadira","version":3}`)
	put("avatar.png", png)
	if p := readPlayer(d); p != nil {
		t.Fatal("sans Asterhall, rien ne doit s'afficher", p)
	}
	if ok, err := openPlayer(d); ok || err != nil {
		t.Fatal(ok, err)
	}
	put("Asterhall.exe", "x")
	put(linkLauncher, filepath.Join(d, "Asterhall.exe"))
	for _, c := range []struct {
		json, avatar string
		want         *Player
	}{
		{`{"format":1,"pseudo":"Nadira","version":3}`, png, &Player{"Nadira", 3}},
		{`{"format":1,"pseudo":" <b>É\n o ","version":3}`, png, &Player{"<b>É o", 3}},
		{`{"format":1,"pseudo":"Nadira","version":3}`, "<svg>", &Player{"Nadira", 0}},
		{`{"format":1,"pseudo":"","version":3}`, png, &Player{"", 3}},
		{`{"format":1,"pseudo":"` + strings.Repeat("a", 33) + `","version":3}`, png, &Player{"", 3}},
		{`{"format":1,"pseudo":"","version":3}`, "", nil},
		{`{"format":2,"pseudo":"Nadira","version":3}`, png, nil},
		{`{"format":1,"pseudo":5}`, png, nil},
		{`{"format":1,`, png, nil},
	} {
		put("profil.json", c.json)
		put("avatar.png", c.avatar)
		got := readPlayer(d)
		if (got == nil) != (c.want == nil) || got != nil && *got != *c.want {
			t.Errorf("%s : %v, attendu %v", c.json, got, c.want)
		}
	}
	os.Remove(filepath.Join(d, "profil.json"))
	if p := readPlayer(d); p != nil {
		t.Fatal(p)
	}
}
