package main

import (
	"os"
	"slices"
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
	// Le reste de chaque fiche n'a pas bougé : mêmes lignes, dans un autre ordre.
	b, _ := os.ReadFile(a.settingsFile())
	lines := func(b []byte) string {
		l := strings.Split(string(b), "\n")
		slices.Sort(l)
		return strings.Join(l, "\n")
	}
	if lines(b) != lines(before) {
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

// La place et le numéro vont toujours ensemble, et chaque mod garde son état.
func TestArrange(t *testing.T) {
	a := ordreGame(t, "", "A", "B", "C", "D")
	p := a.settingsFile()
	b, _ := os.ReadFile(p)
	b, _ = setEnabled(b, "C", false)
	b = []byte(strings.Replace(string(b), "\t\t\t<Property name=\"EnabledVR\" value=\"false\" />\r\n", "\t\t\t<Property name=\"EnabledVR\" value=\"false\" />\r\n\t\t\t<Property name=\"Dependencies\">\r\n\t\t\t\t<Property name=\"Dependencies\" value=\"9\" />\r\n\t\t\t</Property>\r\n", 1))
	// Une ancienne version de l'outil ne changeait que les numéros : D 0, A 1, B 2, C 3.
	for i, n := range []string{"1", "2", "3", "0"} {
		b = []byte(strings.Replace(string(b), `"ModPriority" value="`+string(rune('0'+i))+`"`, `"ModPriority" value="#`+n+`"`, 1))
	}
	b = []byte(strings.ReplaceAll(string(b), "#", ""))
	os.WriteFile(p, b, 0o644)
	a.rescan()
	if mod(t, a, "C").Lead {
		t.Fatal("C a le bon numéro mais pas la bonne place")
	}
	must(t, a, a.loadFirst(mod(t, a, "C").ID), "C B A D")
	b, _ = os.ReadFile(p)
	l := entries(b)
	if !tidy(l) || mod(t, a, "C").Enabled || !mod(t, a, "D").Enabled || !mod(t, a, "C").First {
		t.Fatal(string(b))
	}
	c := string(b[l[3].start:l[3].end])
	if !strings.Contains(c, `_index="3"`) && strings.Contains(string(b), `_index="1"`) || !strings.Contains(c, `value="9"`) || strings.Count(string(b), "GcModSettingsInfo") != 4 || !strings.HasSuffix(string(b), "\t\t</Property>\r\n\t</Property>\r\n</Data>") {
		t.Fatal(string(b))
	}
	must(t, a, a.prefer(mod(t, a, "B").ID, []string{mod(t, a, "D").ID}), "C A D B")
	b, _ = os.ReadFile(p)
	if !tidy(entries(b)) {
		t.Fatal(string(b))
	}
}
