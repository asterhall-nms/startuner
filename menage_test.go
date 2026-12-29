package main

import (
	"os"
	"path/filepath"
	"slices"
	"testing"
	"time"
)

func menageGame(t *testing.T) *App {
	a := fakeGame(t)
	a.loadProfiles()
	for _, n := range []string{"A", "B", "C", "Chantiers Express", "0_AMUMSS_EXPORT"} {
		addMod(t, a, n, map[string]string{"GLOBALS/GCX.GLOBAL.EXML": jet})
	}
	order(t, a, "A", "B", "C", "Chantiers Express", "0_AMUMSS_EXPORT")
	a.rescan()
	return a
}

func TestRemoveRefuses(t *testing.T) {
	a := menageGame(t)
	id := func(f string) string { return mod(t, a, f).ID }
	for _, l := range [][]string{nil, {"rien"}, {id("A"), "rien"}, {id("0_AMUMSS_EXPORT")}} {
		if _, _, err := a.remove(l); err == nil {
			t.Fatal("accepté", l)
		}
	}
	x := []string{id("A")}
	a.diag.Phase = "half"
	if _, _, err := a.remove(x); err == nil {
		t.Fatal("accepté pendant une recherche")
	}
	a.diag.Phase = ""
	a.cur.Mods[0].dir = filepath.Dir(a.modsDir())
	if _, _, err := a.remove([]string{a.cur.Mods[0].ID}); err == nil {
		t.Fatal("accepté hors de MODS")
	}
	if n := len(a.rescan().Mods); n != 5 {
		t.Fatal(n)
	}
}

func TestHide(t *testing.T) {
	a := menageGame(t)
	id := func(f string) string { return mod(t, a, f).ID }
	if err := a.hide(id("A"), true); err != nil {
		t.Fatal(err)
	}
	if m := mod(t, a, "A"); !m.Hidden || !m.Enabled || mod(t, a, "B").Hidden {
		t.Fatalf("%+v", m)
	}
	// Une copie du profil garde la liste telle quelle, un profil vierge repart de zéro.
	if _, err := a.newProfile("Copie", false); err != nil {
		t.Fatal(err)
	}
	a.hide(id("B"), true)
	if !mod(t, a, "A").Hidden {
		t.Fatal("copie")
	}
	a.toggle(id("C"), false)
	if m := mod(t, a, "C"); m.Enabled || !slices.Equal(m.Elsewhere, []string{"Principal"}) {
		t.Fatalf("%+v", m)
	}
	if _, err := a.newProfile("Neuf", true); err != nil {
		t.Fatal(err)
	}
	if mod(t, a, "A").Hidden {
		t.Fatal("profil neuf")
	}
	if _, err := a.switchTo("1"); err != nil {
		t.Fatal(err)
	}
	b := &App{data: a.data}
	b.cfg.Game, b.st.Orig = a.cfg.Game, map[string]string{}
	b.load()
	b.cfg.Game = a.cfg.Game
	if !mod(t, b, "A").Hidden || mod(t, b, "B").Hidden || !mod(t, b, "Chantiers Express").House || mod(t, b, "A").House {
		t.Fatal("après relance")
	}
}

// Sous Windows, ce test se sert de la vraie Corbeille.
func TestRemove(t *testing.T) {
	t.Setenv("NMSC_TRASH", t.TempDir())
	a := menageGame(t)
	id := func(f string) string { return mod(t, a, f).ID }
	a.toggle(id("A"), false)
	a.hide(id("A"), true)
	addMod(t, a, "Vide", map[string]string{"__folder_managed_by_vortex": ""})
	if m := mod(t, a, "Vide"); !m.Empty || mod(t, a, "A").Size != int64(len(jet)) {
		t.Fatalf("%+v", m)
	}
	gone, kept, err := a.remove([]string{id("A"), id("Vide")})
	if err != nil || len(kept) != 0 || !slices.Equal(gone, []string{"A", "Vide"}) {
		t.Fatal(gone, kept, err)
	}
	if n := len(a.rescan().Mods); n != 4 {
		t.Fatal(n)
	}
	if b, _ := os.ReadFile(filepath.Join(a.modsDir(), "B", "GLOBALS", "GCX.GLOBAL.EXML")); string(b) != jet {
		t.Fatal("B a été touché")
	}
	l := binned(a.modsDir())
	i := slices.IndexFunc(l, func(x Binned) bool { return x.Name == "A" })
	if len(l) != 2 || i < 0 {
		t.Fatalf("%+v", l)
	}
	if w, err := time.Parse(time.RFC3339, l[i].When); err != nil || time.Since(w).Abs() > time.Hour {
		t.Fatal(l[i].When)
	}
	// Une place déjà reprise n'est jamais écrasée.
	addMod(t, a, "A", map[string]string{"X.TXT": "neuf"})
	if _, err := a.unbin(l[i].ID); err == nil {
		t.Fatal("écrasé")
	}
	os.RemoveAll(filepath.Join(a.modsDir(), "A"))
	if n, err := a.unbin(l[i].ID); err != nil || n != "A" {
		t.Fatal(n, err)
	}
	if b, _ := os.ReadFile(filepath.Join(a.modsDir(), "A", "GLOBALS", "GCX.GLOBAL.EXML")); string(b) != jet || len(binned(a.modsDir())) != 1 {
		t.Fatal("mal remis")
	}
	if _, err := a.unbin(l[i].ID); err == nil {
		t.Fatal("remis deux fois")
	}
	if m := mod(t, a, "A"); m.Enabled || !m.Listed {
		t.Fatalf("%+v", m)
	}
	// Remis en place, il se voit de nouveau.
	if mod(t, a, "A").Hidden {
		t.Fatal("encore masqué")
	}
}

// Nos mods se reconnaissent à leur signature, même renommés.
func TestHouse(t *testing.T) {
	a := fakeGame(t)
	for f, infos := range map[string]string{
		"Nouveau nom":        "@mod Logic Blocks\n@mod.fr Asterhall Circuits\n@author Clément Gagnot\n",
		"Asterhall Circuits": "",
		"Autre":              "@mod Logic Blocks\n@author Quelqu'un\n",
	} {
		addMod(t, a, f, map[string]string{"GCPLAYERGLOBALS.GLOBAL.EXML": jet, infosName: infos})
	}
	if !mod(t, a, "Nouveau nom").House || !mod(t, a, "Asterhall Circuits").House || mod(t, a, "Autre").House {
		t.Fatal("mods Asterhall")
	}
	if b, err := giftFS.ReadFile("cadeau/nmsMCM_wiki.txt"); err != nil || len(b) == 0 {
		t.Fatal("fiche Stardex absente du mod offert")
	}
}
