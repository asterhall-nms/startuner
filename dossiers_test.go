package main

import (
	"encoding/binary"
	"os"
	"path/filepath"
	"slices"
	"testing"
	"time"
	"unicode/utf16"
)

// Les vrais noms et fichiers de mods installés.
func TestKinds(t *testing.T) {
	const bb = "METADATA/REALITY/TABLES/BASEBUILDINGOBJECTSTABLE"
	for _, x := range []struct {
		folder, want string
		files        []string
	}{
		{"!zLights  v7.0", "build", nil},
		{"0-Ultra Base Building", "build", []string{"GLOBALS/GCDEBUGOPTIONS.GLOBAL", "METADATA/GAMESTATE/DEFAULTSAVEDATA"}},
		{"~~~BuildFrame_RecTUM", "build", []string{"UI/BASEPARTSMENU"}},
		{"BetterBodyCustomization", "body", []string{"MODELS/COMMON/PLAYER/PLAYERCHARACTER/A", "METADATA/UI/CHARACTERCUSTOMISATIONUIDATA", "LANGUAGE/NMS_LOC4_ENGLISH"}},
		{"Corvette_Teleport_Cable_Collision_Fix", "ships", []string{"MODELS/PLANETS/BIOMES/COMMON/BUILDINGS/X"}},
		{"CorvetteLandingPads", "ships", []string{bb}},
		{"Craftable and Buyable Corvette Parts", "ships", []string{bb, "METADATA/REALITY/DEFAULTREALITY"}},
		{"gBase Sleepy-Time Bed", "build", []string{bb}},
		{"MOD_Winder_HubFlag", "build", []string{bb, "CUSTOMMODELS/SC_HUBFLAG/X.SCENE", "GLOBALS/GCDEBUGOPTIONS.GLOBAL"}},
		{"Jank7.Extended_Palette_Colours_v1.0", "build", nil},
		{"OutpostLandingPadRecycler", "build", []string{bb}},
		{"Better HUD", "ui", nil},
		{"gJetpack", "body", []string{"GLOBALS/GCPLAYERGLOBALS.GLOBAL"}},
		{"Truc", "", nil},
		{"Shipping Forecast", "", nil},
	} {
		m := &Mod{Folder: x.folder, Name: x.folder}
		for _, f := range x.files {
			m.files = append(m.files, modFile{rel: f})
		}
		if k := themeOf(m); k != x.want {
			t.Errorf("%s : %q au lieu de %q", x.folder, k, x.want)
		}
	}
}

func TestGroups(t *testing.T) {
	a := fakeGame(t)
	a.load()
	d := a.cfg.Game
	for _, n := range []string{"Corvette A v1.0", "Corvette B", "Base Lamps", "Chantiers Express", "Truc"} {
		addMod(t, a, n, map[string]string{"GLOBALS/GCX.GLOBAL.EXML": jet})
	}
	order(t, a, "Corvette A v1.0", "Corvette B", "Base Lamps", "Chantiers Express", "Truc")
	id := func(f string) string { return mod(t, a, f).ID }
	in := func(f string) string { return mod(t, a, f).Group }
	do := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
		a.rescan()
	}
	// Tant que le joueur n'a rien dit, l'outil propose et ne range pas.
	s := a.rescan()
	if len(s.Guesses) != 1 || s.Guesses[0].Kind != "ships" || len(s.Guesses[0].Mods) != 2 || len(s.Groups) != 0 {
		t.Fatalf("%+v", s.Guesses)
	}
	do(a.autoSort(true))
	g := in("Corvette B")
	if g == "" || in("Corvette A v1.0") != g || in("Base Lamps") != "" || in("Chantiers Express") != "" || len(a.cur.Groups) != 1 {
		t.Fatalf("%+v", a.cur.Groups)
	}
	// Le choix du joueur tient, même après une relance ou une nouvelle version du mod.
	do(a.setGroup("", Group{Name: " Mes  essais ", Icon: "star", Color: "or"}, id("Corvette A v1.0")))
	mine := in("Corvette A v1.0")
	if mine == g || a.cur.Groups[1].Name != "Mes essais" {
		t.Fatalf("%+v", a.cur.Groups)
	}
	do(a.place(id("Corvette B"), ""))
	os.Rename(filepath.Join(a.modsDir(), "Corvette A v1.0"), filepath.Join(a.modsDir(), "Corvette A v1.1"))
	do(a.note(id("Base Lamps"), " pour la base \r\n"))
	b := &App{data: a.data}
	b.load()
	b.cfg.Game = d
	a = b
	if in("Corvette A v1.1") != mine || in("Corvette B") != "" || mod(t, a, "Base Lamps").Note != "pour la base" {
		t.Fatal(a.cfg.Place)
	}
	// Un nouveau mod du même thème rejoint le dossier ; un dossier supprimé ne revient pas.
	addMod(t, a, "Corvette C", map[string]string{"GLOBALS/GCX.GLOBAL.EXML": jet})
	if in("Corvette C") != g {
		t.Fatal(a.cfg.Place)
	}
	do(a.orderGroups([]string{mine, g}))
	if a.orderGroups([]string{g}) == nil || a.orderGroups([]string{g, g}) == nil {
		t.Fatal("ordre incomplet accepté")
	}
	do(a.dropGroup(g))
	addMod(t, a, "Corvette D", map[string]string{"GLOBALS/GCX.GLOBAL.EXML": jet})
	addMod(t, a, "Corvette E", map[string]string{"GLOBALS/GCX.GLOBAL.EXML": jet})
	if in("Corvette C") != "" || in("Corvette D") != "" || len(a.cur.Groups) != 1 {
		t.Fatalf("%+v", a.cur.Groups)
	}
	// Refus
	if a.setGroup("99", Group{}, "") == nil || a.setGroup("", Group{Icon: "<b>"}, "") == nil || a.place(id("Truc"), "99") == nil || a.shut("", true) == nil {
		t.Fatal("accepté")
	}
}

func TestToggleGroup(t *testing.T) {
	a := fakeGame(t)
	a.load()
	for _, n := range []string{"A", "B", "C"} {
		addMod(t, a, n, map[string]string{"GLOBALS/GCX.GLOBAL.EXML": jet})
	}
	order(t, a, "A", "B", "C")
	if err := a.setGroup("", Group{Name: "G"}, mod(t, a, "A").ID); err != nil {
		t.Fatal(err)
	}
	g := mod(t, a, "A").Group
	a.place(mod(t, a, "B").ID, g)
	a.rescan()
	n := len(a.backups())
	if err := a.toggleGroup(g, false); err != nil {
		t.Fatal(err)
	}
	if mod(t, a, "A").Enabled || mod(t, a, "B").Enabled || !mod(t, a, "C").Enabled || len(a.backups()) != n+1 {
		t.Fatal("dossier")
	}
	if err := a.restore(a.backups()[0].ID); err != nil || !mod(t, a, "A").Enabled {
		t.Fatal("retour", err)
	}
}

func TestPins(t *testing.T) {
	a := fakeGame(t)
	a.load()
	if a.rescan().Pins != nil {
		t.Fatal("déjà choisis")
	}
	if a.setPins([]Pin{{Kind: "exe", ID: "x"}}) == nil || a.setPins(make([]Pin, 99)) == nil {
		t.Fatal("accepté")
	}
	if err := a.setPins([]Pin{}); err != nil || a.rescan().Pins == nil {
		t.Fatal("une liste vide est un choix", err)
	}
}

func TestUnchanged(t *testing.T) {
	a := fakeGame(t)
	exe := filepath.Join(a.cfg.Game, "Binaries", "NMS.exe")
	os.WriteFile(exe, []byte("x"), 0o644)
	for _, n := range []string{"Vieux", "Neuf"} {
		addMod(t, a, n, map[string]string{"GLOBALS/GCX.GLOBAL.EXML": jet, "UI/A.MBIN": "x"})
	}
	old := time.Now().Add(-48 * time.Hour)
	for _, f := range []string{"GLOBALS/GCX.GLOBAL.EXML", "UI/A.MBIN"} {
		os.Chtimes(filepath.Join(a.modsDir(), "Vieux", f), old, old)
	}
	os.Chtimes(exe, old.Add(time.Hour), old.Add(time.Hour))
	m := mod(t, a, "Vieux")
	if !m.Before || mod(t, a, "Neuf").Before || a.cur.GameDate == "" {
		t.Fatalf("%+v", m)
	}
	// Un réglage changé avec l'outil ne fait pas passer le mod pour neuf.
	if _, err := a.save([]Change{{m.Params[0].ID, "50"}}); err != nil {
		t.Fatal(err)
	}
	if !mod(t, a, "Vieux").Before {
		t.Fatal("trompé par son propre réglage")
	}
}

func TestReadCard(t *testing.T) {
	p := `C:\Jeu\GAMEDATA\MODS\Été`
	u := append(utf16.Encode([]rune(p)), 0)
	b := binary.LittleEndian.AppendUint64(nil, 2)
	b = binary.LittleEndian.AppendUint64(b, 42)
	b = binary.LittleEndian.AppendUint64(b, 7)
	b = binary.LittleEndian.AppendUint32(b, uint32(len(u)))
	for _, c := range u {
		b = binary.LittleEndian.AppendUint16(b, c)
	}
	if was, size, when, ok := readCard(b); !ok || was != p || size != 42 || when != 7 {
		t.Fatal(was, size, when, ok)
	}
	for _, x := range [][]byte{nil, b[:20], b[:40], slices.Concat([]byte{9}, b[1:])} {
		if _, _, _, ok := readCard(x); ok {
			t.Fatal("accepté", x)
		}
	}
}
