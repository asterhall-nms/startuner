package main

import (
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
)

// Les dossiers de la liste : ils n'existent que dans l'outil, rien ne bouge sur le disque.
// Chaque mod rangé a une ligne dans Place. Une fois écrite, seul le joueur la change :
// ni une nouvelle version de l'outil ni celle d'un mod ne défont son rangement.

type Group struct {
	ID    string `json:"id"`
	Name  string `json:"name"` // vide : le nom courant de son thème, traduit
	Kind  string `json:"kind"` // thème, pour un dossier créé par l'outil
	Icon  string `json:"icon"`
	Color string `json:"color"`
}

// Pin est un raccourci de l'accueil. L'interface sait ce qu'il vise.
type Pin struct {
	Kind  string `json:"kind"` // mod, set, page, act ou profile
	ID    string `json:"id"`
	Name  string `json:"name,omitempty"`
	Icon  string `json:"icon,omitempty"`
	Color string `json:"color,omitempty"`
}

// Guess est un dossier que l'outil propose de créer.
type Guess struct {
	Kind string   `json:"kind"`
	Mods []string `json:"mods"`
}

const maxGroups, maxPins = 40, 40

var wordRe = regexp.MustCompile(`^[a-z0-9-]{0,24}$`)

// Un thème se reconnaît aux mots du nom, puis aux fichiers que le mod change.
type theme struct {
	kind, icon, color string
	words, files      *regexp.Regexp
}

var themes = []theme{
	{"ships", "rocket", "bleu",
		regexp.MustCompile(`\b(corvettes?|(star)?ships?|spaceships?|spacecraft|fighters?|haulers?|cockpits?|hyperdrive|vaisseaux?)\b`),
		regexp.MustCompile(`^MODELS/COMMON/SPACECRAFT/|^TEXTURES/COMMON/SPACECRAFT/|^GLOBALS/GC(AI)?SPACESHIPGLOBALS|^GLOBALS/GCBUILDABLESHIP`)},
	{"fleet", "ship", "rouge",
		regexp.MustCompile(`\b(freighters?|frigates?|fleet|cargos?|fregates?)\b`),
		regexp.MustCompile(`^MODELS/COMMON/SPACECRAFT/(INDUSTRIAL|COMMONPARTS/HANGAR|FRIGATES)|^GLOBALS/GCFREIGHTER|^GLOBALS/GCFLEET`)},
	{"build", "home", "vert",
		regexp.MustCompile(`\b(bases?|build(ing|able|frame)?s?|decor(ation)?s?|furniture|beds?|z?lights?|lamps?|palettes?|landing|walls?|doors?|teleporters?|construction|power)\b`),
		regexp.MustCompile(`^METADATA/REALITY/TABLES/BASEBUILDING|^MODELS/PLANETS/BIOMES/COMMON/BUILDINGS/|^GLOBALS/GCBUILDING|^UI/BASEPARTS`)},
	{"body", "user", "rose",
		regexp.MustCompile(`\b(body|bodies|characters?|player|armou?rs?|helmets?|outfits?|capes?|exosuits?|jetpacks?|customi[sz]ation|personnages?)\b`),
		regexp.MustCompile(`^MODELS/COMMON/PLAYER/|^TEXTURES/COMMON/PLAYER/|^GLOBALS/GCPLAYERGLOBALS|CHARACTERCUSTOMISATION`)},
	{"tools", "tool", "violet",
		regexp.MustCompile(`\b(multi ?tools?|weapons?|rifles?|pistols?|scanners?|mining|laser|visor)\b`),
		regexp.MustCompile(`^MODELS/COMMON/WEAPONS/|^TEXTURES/COMMON/WEAPONS/`)},
	{"world", "planet", "orange",
		regexp.MustCompile(`\b(planets?|biomes?|creatures?|fauna|flora|weather|storms?|wind|sky|skies|clouds?|water|terrain|grass|trees?|sentinels?|settlements?|planetes?)\b`),
		regexp.MustCompile(`^MODELS/PLANETS/(CREATURES|BIOMES/[^C]|BIOMES/C[^O])|^TEXTURES/PLANETS/|^METADATA/SIMULATION/(SOLARSYSTEM|ECOSYSTEM)|^GLOBALS/GC(ENVIRONMENT|CREATURE|SKY|WATER|TERRAIN|SETTLEMENT)`)},
	{"ui", "layout", "mer",
		regexp.MustCompile(`\b(hud|ui|menus?|interface|icons?|fonts?|camera|fov|reticle|crosshair|photo|screen|subtitles?)\b`),
		regexp.MustCompile(`^UI/|^TEXTURES/UI/|^FONTS/|^GLOBALS/GC(UI|CAMERA)GLOBALS`)},
	{"trade", "coins", "or",
		regexp.MustCompile(`\b(trade|trading|economy|prices?|rewards?|loot|stacks?|inventor(y|ies)|craft(ing|able)?|refiners?|units|nanites?|commerce)\b`),
		regexp.MustCompile(`^METADATA/REALITY/TABLES/(REWARD|NMS_REALITY_GC(PRODUCT|SUBSTANCE)|COSTTABLE)|^METADATA/SIMULATION/ECONOMY`)},
}

var camel = regexp.MustCompile(`([a-z])([A-Z])`)
var notWord = regexp.MustCompile(`[^\p{L}]+`)

// themeOf devine le thème d'un mod. En cas de doute, il se tait.
func themeOf(m *Mod) string {
	name := strings.ToLower(notWord.ReplaceAllString(camel.ReplaceAllString(m.Folder+" "+m.Name, "$1 $2"), " "))
	best, second, kind := 0.0, 0.0, ""
	for _, t := range themes {
		s := 0.0
		if t.words.MatchString(name) {
			s = 3
			if t.kind == "ships" || t.kind == "fleet" {
				s = 6.5 // « pièces de corvette » : la corvette dit plus que les pièces
			}
		}
		n, table := 0, false
		for _, f := range m.files {
			if t.files.MatchString(f.rel) {
				n++
				table = table || strings.HasPrefix(f.rel, "METADATA/") || strings.HasPrefix(f.rel, "GLOBALS/")
			}
		}
		if table {
			s += 2.5
		} else if n > 0 {
			s += 2.5 * float64(n) / float64(len(m.files))
		}
		if s > best {
			best, second, kind = s, best, t.kind
		} else if s > second {
			second = s
		}
	}
	if best < 1.5 || best-second < .5 {
		return ""
	}
	return kind
}

// heir retrouve la ligne d'un mod renommé par sa mise à jour, « Mod v1.0 » devenu « Mod v1.1 ».
func heir[V any](l map[string]V, folder string, mods []*Mod) (string, bool) {
	fam, old := family(folder), ""
	for _, m := range mods {
		if m.Folder != folder && family(m.Folder) == fam {
			return "", false // deux versions côte à côte : on ne devine pas
		}
	}
	for f := range l {
		if f != folder && family(f) == fam && !slices.ContainsFunc(mods, func(m *Mod) bool { return m.Folder == f }) {
			if old != "" {
				return "", false
			}
			old = f
		}
	}
	return old, old != ""
}

// arrange donne à chaque mod son dossier, et range les nouveaux si le joueur l'a accepté.
func (a *App) arrange(s *State) {
	change := false
	if a.cfg.Place == nil {
		a.cfg.Place = map[string]string{}
	}
	todo := map[string][]*Mod{}
	for _, m := range s.Mods {
		if m.Tool {
			continue
		}
		if _, ok := a.cfg.Place[m.Folder]; !ok {
			if old, ok := heir(a.cfg.Place, m.Folder, s.Mods); ok {
				a.cfg.Place[m.Folder] = a.cfg.Place[old]
				delete(a.cfg.Place, old)
				change = true
			} else if !m.House && !m.Rich && !m.Empty {
				if k := themeOf(m); k != "" && !slices.Contains(a.cfg.NoKind, k) {
					todo[k] = append(todo[k], m)
				}
			}
		}
	}
	for _, t := range themes {
		l, i := todo[t.kind], slices.IndexFunc(a.cfg.Groups, func(g Group) bool { return g.Kind == t.kind })
		if len(l) == 0 || i < 0 && len(l) < 2 { // un dossier pour un seul mod allongerait la liste
			continue
		}
		if a.cfg.Sort != "on" {
			g := Guess{Kind: t.kind}
			for _, m := range l {
				g.Mods = append(g.Mods, m.Name)
			}
			if a.cfg.Sort == "" {
				s.Guesses = append(s.Guesses, g)
			}
			continue
		}
		if i < 0 {
			if len(a.cfg.Groups) >= maxGroups {
				continue
			}
			a.cfg.Groups = append(a.cfg.Groups, Group{ID: a.groupID(), Kind: t.kind, Icon: t.icon, Color: t.color})
			i = len(a.cfg.Groups) - 1
		}
		for _, m := range l {
			a.cfg.Place[m.Folder] = a.cfg.Groups[i].ID
		}
		change = true
	}
	for _, m := range s.Mods {
		if g := a.cfg.Place[m.Folder]; a.groupAt(g) >= 0 {
			m.Group = g
		}
	}
	for i, p := range a.cfg.Pins {
		f, rest, _ := strings.Cut(p.ID, "|")
		if p.Kind != "mod" && p.Kind != "set" || slices.ContainsFunc(s.Mods, func(m *Mod) bool { return m.Folder == f }) {
			continue
		}
		var same []string
		for _, m := range s.Mods {
			if family(m.Folder) == family(f) {
				same = append(same, m.Folder)
			}
		}
		if len(same) != 1 {
			continue
		}
		if a.cfg.Pins[i].ID = same[0]; p.Kind == "set" {
			a.cfg.Pins[i].ID += "|" + rest
		}
		change = true
	}
	if change {
		a.saveCfg()
	}
	s.Groups, s.Sort, s.Pins, s.Shut = append([]Group{}, a.cfg.Groups...), a.cfg.Sort, a.cfg.Pins, a.cfg.Shut
}

func (a *App) groupAt(id string) int {
	return slices.IndexFunc(a.cfg.Groups, func(g Group) bool { return id != "" && g.ID == id })
}

func (a *App) groupID() string {
	n := 0
	for _, g := range a.cfg.Groups {
		if i, _ := strconv.Atoi(g.ID); i > n {
			n = i
		}
	}
	for _, g := range a.cfg.Place { // un numéro déjà donné ne sert pas deux fois
		if i, _ := strconv.Atoi(g); i > n {
			n = i
		}
	}
	return strconv.Itoa(n + 1)
}

// setGroup crée un dossier, ou change son nom et son allure.
func (a *App) setGroup(id string, g Group, mod string) error {
	g.Name = cleanName(g.Name)
	if !wordRe.MatchString(g.Icon) || !wordRe.MatchString(g.Color) {
		return errChanged()
	}
	if id == "" {
		if len(a.cfg.Groups) >= maxGroups {
			return errors.New(T("fo_full"))
		}
		if g.Name == "" {
			g.Name = T("fo_new")
		}
		g.ID, g.Kind = a.groupID(), ""
		a.cfg.Groups = append(a.cfg.Groups, g)
		if mod != "" {
			return a.place(mod, g.ID)
		}
		return a.saveCfg()
	}
	i := a.groupAt(id)
	if i < 0 {
		return errChanged()
	}
	o := &a.cfg.Groups[i]
	if g.Name == "" && o.Kind == "" {
		g.Name = o.Name
	}
	o.Name, o.Icon, o.Color = g.Name, g.Icon, g.Color
	return a.saveCfg()
}

// dropGroup retire un dossier de la liste. Ses mods y restent, et l'outil ne le recrée pas.
func (a *App) dropGroup(id string) error {
	i := a.groupAt(id)
	if i < 0 {
		return errChanged()
	}
	if k := a.cfg.Groups[i].Kind; k != "" && !slices.Contains(a.cfg.NoKind, k) {
		a.cfg.NoKind = append(a.cfg.NoKind, k)
	}
	a.cfg.Groups = slices.Delete(a.cfg.Groups, i, i+1)
	for f, g := range a.cfg.Place {
		if g == id {
			a.cfg.Place[f] = ""
		}
	}
	delete(a.cfg.Shut, "g"+id)
	return a.saveCfg()
}

// orderGroups range les dossiers comme demandé.
func (a *App) orderGroups(ids []string) error {
	var l []Group
	for _, id := range ids {
		i := a.groupAt(id)
		if i < 0 || slices.ContainsFunc(l, func(g Group) bool { return g.ID == id }) {
			return errChanged()
		}
		l = append(l, a.cfg.Groups[i])
	}
	if len(l) != len(a.cfg.Groups) {
		return errChanged()
	}
	a.cfg.Groups = l
	return a.saveCfg()
}

// place range un mod dans un dossier, ou l'en sort si group est vide.
func (a *App) place(id, group string) error {
	if a.cur == nil || group != "" && a.groupAt(group) < 0 {
		return errChanged()
	}
	for _, m := range a.cur.Mods {
		if m.ID == id && !m.Tool {
			a.cfg.Place[m.Folder] = group
			return a.saveCfg()
		}
	}
	return errChanged()
}

// autoSort accepte ou refuse le rangement automatique. Ce qui est déjà rangé ne bouge pas.
func (a *App) autoSort(on bool) error {
	if a.cfg.Sort = "off"; on {
		a.cfg.Sort = "on"
	}
	return a.saveCfg()
}

func (a *App) setPins(l []Pin) error {
	if len(l) > maxPins {
		return errors.New(T("pin_full"))
	}
	for i, p := range l {
		if !slices.Contains([]string{"mod", "set", "page", "act", "profile"}, p.Kind) || len(p.ID) > 600 || !wordRe.MatchString(p.Icon) || !wordRe.MatchString(p.Color) {
			return errChanged()
		}
		l[i].Name = cleanName(p.Name)
	}
	a.cfg.Pins = append([]Pin{}, l...)
	return a.saveCfg()
}

func (a *App) shut(id string, on bool) error {
	if !wordRe.MatchString(id) || id == "" {
		return errChanged()
	}
	a.cfg.Shut[id] = on
	return a.saveCfg()
}

// toggleGroup active ou désactive tous les mods d'un dossier, en une seule écriture.
func (a *App) toggleGroup(id string, on bool) error {
	if gameRunning() {
		return errRunning()
	}
	i := a.groupAt(id)
	if i < 0 || a.cur == nil {
		return errChanged()
	}
	want := map[string]bool{}
	for _, m := range a.cur.Mods {
		if m.Group == id {
			want[m.Folder] = on
		}
	}
	files, lines, err := a.enableFiles(want)
	if err != nil || len(files) == 0 {
		return err
	}
	name := a.cfg.Groups[i].Name
	if name == "" {
		name = T("kd_" + a.cfg.Groups[i].Kind)
	}
	return a.commit(name, lines, files)
}

// note garde un mot du joueur sur un mod. Vide, il l'efface.
func (a *App) note(id, s string) error {
	if a.cur == nil {
		return errChanged()
	}
	if s = strings.TrimSpace(strings.ReplaceAll(s, "\r", "")); len([]rune(s)) > 600 {
		s = string([]rune(s)[:600])
	}
	for _, m := range a.cur.Mods {
		if m.ID != id {
			continue
		}
		if a.cfg.Notes == nil {
			a.cfg.Notes = map[string]string{}
		}
		if a.cfg.Notes[m.Folder] = s; s == "" {
			delete(a.cfg.Notes, m.Folder)
		}
		return a.saveCfg()
	}
	return errChanged()
}

// recall rend à chaque mod la note du joueur, même quand une mise à jour a renommé son dossier.
func (a *App) recall(mods []*Mod) {
	change := false
	for _, m := range mods {
		if _, ok := a.cfg.Notes[m.Folder]; !ok {
			if old, ok := heir(a.cfg.Notes, m.Folder, mods); ok {
				a.cfg.Notes[m.Folder] = a.cfg.Notes[old]
				delete(a.cfg.Notes, old)
				change = true
			}
		}
		m.Note = a.cfg.Notes[m.Folder]
	}
	if change {
		a.saveCfg()
	}
}

// unchanged repère les mods dont aucun fichier n'est plus récent que le jeu.
// Les fichiers réglés avec l'outil ne comptent pas : leur date est celle du réglage.
func (a *App) unchanged(s *State) {
	st, err := os.Stat(filepath.Join(a.cfg.Game, "Binaries", "NMS.exe"))
	if err != nil {
		return
	}
	s.GameDate = st.ModTime().Format(time.RFC3339)
	for _, m := range s.Mods {
		skip := map[string]bool{}
		for _, p := range m.Params {
			if p.Kept || !sameValue(p.Value, p.Orig) {
				skip[p.path] = true
			}
		}
		seen, fresh := false, false
		for p, t := range m.times {
			if !skip[p] {
				seen, fresh = true, fresh || t.After(st.ModTime())
			}
		}
		m.Before = seen && !fresh && !m.Tool
	}
}
