package main

import (
	"os"
	"strings"
	"testing"
)

// lu donne les mods dans l'ordre où le jeu les lit.
func lu(a *App) string {
	b, _ := os.ReadFile(a.settingsFile())
	var r []string
	for _, e := range entries(b) {
		r = append([]string{e.name}, r...)
	}
	return strings.Join(r, " ")
}

func ordreGame(t *testing.T, asks string, names ...string) *App {
	a := fakeGame(t)
	for _, n := range names {
		f := map[string]string{"GCX.GLOBAL.EXML": jet}
		if strings.Contains(asks, n) {
			f[infosName] = "@mod " + n + "\n\n@first\n"
		}
		addMod(t, a, n, f)
	}
	order(t, a, names...)
	a.rescan()
	return a
}

func must(t *testing.T, a *App, err error, want string) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
	a.rescan()
	if got := lu(a); got != want {
		t.Fatalf("%s au lieu de %s", got, want)
	}
}

func modele(n int) map[string]string {
	f := map[string]string{}
	for i := 0; i < n; i++ {
		f["MODELS/M"+string(rune('A'+i))+".SCENE.MBIN"] = "x"
	}
	return f
}

func TestLoadFirst(t *testing.T) {
	a := ordreGame(t, "", "A", "B", "C", "D")
	id := func(f string) string { return mod(t, a, f).ID }
	before, _ := os.ReadFile(a.settingsFile())
	must(t, a, a.loadFirst(id("B")), "B D C A")
	// Seul le numéro du mod visé a changé.
	b, _ := os.ReadFile(a.settingsFile())
	if string(b) != strings.Replace(string(before), `"ModPriority" value="1"`, `"ModPriority" value="4"`, 1) {
		t.Fatal(string(b))
	}
	if m := mod(t, a, "B"); !m.First || !m.Lead || !m.Undo {
		t.Fatalf("%+v", m)
	}
	n := len(a.backups())
	must(t, a, a.loadFirst(id("B")), "B D C A")
	if len(a.backups()) != n {
		t.Fatal("écriture inutile")
	}
	// Annuler le remet à sa place, même si le jeu a renuméroté entre-temps.
	order(t, a, "A", "C", "D", "B")
	must(t, a, a.unlift(id("B")), "D C B A")
	if m := mod(t, a, "B"); m.Undo || m.Lead || m.Refused {
		t.Fatalf("%+v", m)
	}
	// Donner la priorité au mod de tête lui fait quitter la première place.
	must(t, a, a.loadFirst(id("C")), "C D B A")
	must(t, a, a.prefer(id("C"), []string{id("A")}), "D B A C")
	if mod(t, a, "C").Undo {
		t.Fatal("C est resté parmi les premiers")
	}
	// Le mod du bas retourne tout en bas.
	must(t, a, a.loadFirst(id("C")), "C D B A")
	must(t, a, a.unlift(id("C")), "D B A C")
}

func TestAsksFirst(t *testing.T) {
	a := ordreGame(t, "A B", "A", "B", "C", "D")
	addMod(t, a, "A", modele(5))
	addMod(t, a, "B", modele(2))
	id := func(f string) string { return mod(t, a, f).ID }
	toggle := func(f string, on, placed bool, want string) {
		t.Helper()
		first, err := a.toggle(id(f), on)
		if first != placed {
			t.Fatal(f, first)
		}
		must(t, a, err, want)
	}
	if m := mod(t, a, "A"); !m.Asks || m.Lead || m.Models != 5 {
		t.Fatalf("%+v", m)
	}
	toggle("C", false, false, "D C B A")
	toggle("A", false, false, "D C B A")
	n := len(a.backups())
	toggle("A", true, true, "A D C B")
	if len(a.backups()) != n+1 {
		t.Fatal("deux écritures")
	}
	// Le plus léger passe devant.
	toggle("B", false, false, "A D C B")
	toggle("B", true, true, "B A D C")
	if m := mod(t, a, "A"); m.First || !m.Lead || len(m.Ahead) != 1 || m.Ahead[0] != id("B") {
		t.Fatalf("%+v", m)
	}
	// Le choix du joueur n'est pas défait par une nouvelle activation.
	must(t, a, a.orderFirst([]string{id("A"), id("B")}), "A B D C")
	toggle("B", false, false, "A B D C")
	toggle("B", true, false, "A B D C")
	addMod(t, a, "D", map[string]string{infosName: "@first"})
	a.rescan()
	must(t, a, a.orderFirst(nil), "D B A C")
	// Refuser : l'outil n'insiste pas.
	must(t, a, a.unlift(id("B")), "D A C B")
	if m := mod(t, a, "B"); !m.Refused || m.Undo {
		t.Fatalf("%+v", m)
	}
	toggle("B", false, false, "D A C B")
	toggle("B", true, false, "D A C B")
	must(t, a, a.followAsks(), "D A C B")
	must(t, a, a.loadFirst(id("B")), "B D A C")
	if m := mod(t, a, "B"); m.Refused || !m.First {
		t.Fatalf("%+v", m)
	}
	// Une liste qui ne correspond plus est refusée.
	if a.orderFirst([]string{id("C")}) == nil || a.loadFirst("rien") == nil {
		t.Fatal("accepté")
	}
}

func TestFollowAsks(t *testing.T) {
	a := ordreGame(t, "A B", "A", "B", "C", "D")
	addMod(t, a, "A", modele(1))
	addMod(t, a, "B", modele(3))
	a.rescan()
	must(t, a, a.followAsks(), "A B D C")
	// Un mod placé à la main reste devant, même plus lourd que le nouveau.
	must(t, a, a.loadFirst(mod(t, a, "B").ID), "B A D C")
	addMod(t, a, "C", map[string]string{infosName: "@first"})
	a.rescan()
	must(t, a, a.followAsks(), "B C A D")
	// Une copie de sécurité reste utilisable.
	must(t, a, a.restore(a.backups()[0].ID), "B A D C")
}

func TestFirstKeyword(t *testing.T) {
	for s, want := range map[string]bool{"@first": true, "@mod X\n@first\n@author Y": true, "@first no": false, "@about first": false} {
		f := newManifest()
		f.infos([]byte(s))
		if f.First != want || len(f.problems) != 0 {
			t.Fatalf("%q : %v %v", s, f.First, f.problems)
		}
	}
	a := fakeGame(t)
	addMod(t, a, "J", map[string]string{"X.EXML": jet, manifestName: `{"format":1,"first":true}`})
	if m := mod(t, a, "J"); !m.Asks || m.Lead {
		t.Fatalf("%+v", m) // le jeu ne l'a pas encore vu
	}
	if a.loadFirst(mod(t, a, "J").ID) == nil {
		t.Fatal("accepté sans liste du jeu")
	}
}

// Des numéros égaux ou très écartés ne doivent pas déranger les autres mods.
func TestPlaceNumbers(t *testing.T) {
	l := []ent{{"A", 0, 0, 0}, {"B", 0, 0, 0}, {"C", 7, 0, 0}, {"D", 8, 0, 0}}
	r := place(l, 0, 3)
	if r[3].name != "A" || r[3].o != 9 || r[0].o != 0 || r[1].o != 7 {
		t.Fatal(r)
	}
	r = place(l, 3, 2)
	if r[2].name != "D" || r[2].o != 1 || r[3].o != 7 {
		t.Fatal(r)
	}
	r = place(l, 3, 0)
	if r[0].name != "D" || r[0].o != 0 || r[1].o != 1 || r[2].o != 0 && r[2].o != 2 || r[3].o != 7 {
		t.Fatal(r)
	}
}
