package main

import (
	"bytes"
	"errors"
	"os"
	"regexp"
	"slices"
	"sort"
	"strconv"
	"strings"
)

// Le premier mod lu est le dernier de la liste du jeu, avec le plus grand numéro. En cas
// de conflit c'est l'inverse, le premier de la liste l'emporte (voir prefer). On ne sait
// pas si le jeu suit la place ou le numéro : dans ses propres fichiers les deux vont
// ensemble, l'outil les garde donc d'accord.
// Un mod peut demander à être lu en premier avec @first, le joueur aussi.

// ent est un mod dans la liste du jeu.
type ent struct {
	name       string
	o          int // son numéro
	pos        int // sa place dans la liste
	start, end int // sa fiche dans le fichier
}

// entries donne les mods du plus petit numéro au plus grand.
func entries(b []byte) (l []ent) {
	for i, x := range entryRe.FindAllSubmatchIndex(b, -1) {
		o, _ := strconv.Atoi(string(b[x[4]:x[5]]))
		e := ent{unxml(string(b[x[2]:x[3]])), o, i, x[0], x[1]}
		if n := bytes.Index(b[x[1]:], []byte("\n\t\t</Property>")); n >= 0 {
			e.end += n
		}
		l = append(l, e)
	}
	sort.SliceStable(l, func(i, j int) bool { return l[i].o < l[j].o })
	return
}

// tidy dit si la place et le numéro de chaque mod sont déjà d'accord.
func tidy(l []ent) bool {
	for i, e := range l {
		if e.pos != i || i > 0 && e.o <= l[i-1].o {
			return false
		}
	}
	return true
}

var indexRe = regexp.MustCompile(`^(<Property name="Data" value="GcModSettingsInfo" _index=")\d+`)
var prioRe = regexp.MustCompile(`(<Property name="ModPriority" value=")\d+`)

// arrange range les fiches dans l'ordre de l et les renumérote, comme le fait le jeu.
// Rien d'autre ne change dans chaque fiche.
func arrange(b []byte, l []ent) []byte {
	slots := slices.Clone(l)
	sort.Slice(slots, func(i, j int) bool { return slots[i].start < slots[j].start })
	var r []byte
	last := 0
	for i, s := range slots {
		n := []byte("${1}" + strconv.Itoa(i))
		r = append(r, b[last:s.start]...)
		r = append(r, prioRe.ReplaceAll(indexRe.ReplaceAll(b[l[i].start:l[i].end], n), n)...)
		last = s.end
	}
	return append(r, b[last:]...)
}

func indexOf(l []ent, folder string) int {
	return slices.IndexFunc(l, func(e ent) bool { return strings.EqualFold(e.name, folder) })
}

// place met un mod à la position to, comptée sans lui. L'ordre des autres ne bouge pas.
func place(l []ent, from, to int) []ent {
	return slices.Insert(slices.Delete(slices.Clone(l), from, from+1), to, l[from])
}

// First est ce que le joueur a décidé pour la première place d'un mod.
type First struct {
	Under  []string `json:",omitempty"` // mods qui étaient lus après lui, pour pouvoir annuler
	Manual bool     `json:",omitempty"` // sa place parmi les premiers vient du joueur
	Off    bool     `json:",omitempty"` // le joueur ne veut pas suivre la demande de l'auteur
}

// wants dit si un mod doit rester parmi les premiers : son auteur le demande, ou le joueur l'a choisi.
func (a *App) wants(m *Mod) bool {
	f, ok := a.cfg.First[m.Folder]
	return !f.Off && (ok || m.Asks)
}

func (a *App) wanting(mods []*Mod, folder string) bool {
	return slices.ContainsFunc(mods, func(m *Mod) bool { return strings.EqualFold(m.Folder, folder) && a.wants(m) })
}

// chosen dit si le joueur a lui-même fixé la place d'un mod parmi les premiers.
func (a *App) chosen(folder string) bool {
	for f, x := range a.cfg.First {
		if x.Manual && strings.EqualFold(f, folder) {
			return true
		}
	}
	return false
}

// models compte les modèles 3D d'un mod. Le jeu n'a qu'un nombre limité de places pour
// les objets qui s'accrochent : un mod léger en tête en laisse presque toutes aux suivants.
// Ce n'est qu'une estimation, tous les modèles n'ont pas de point d'accroche.
func models(mods []*Mod, folder string) int {
	for _, m := range mods {
		if strings.EqualFold(m.Folder, folder) {
			return m.Models
		}
	}
	return 0
}

// lift prépare la montée d'un mod. top : devant tous les autres. Sinon il passe devant
// tous ceux qui n'ont rien demandé, puis devant les mods de tête plus lourds que lui,
// mais jamais devant une place choisie par le joueur.
func (a *App) lift(b []byte, m *Mod, top bool) (nb []byte, under []string, found bool) {
	l := entries(b)
	from := indexOf(l, m.Folder)
	if from < 0 {
		return b, nil, false
	}
	rest := slices.Delete(slices.Clone(l), from, from+1)
	to := len(rest)
	if !top {
		for to > 0 && a.wanting(a.cur.Mods, rest[to-1].name) {
			to--
		}
	}
	for from < to && to < len(rest) && !a.chosen(rest[to].name) && m.Models < models(a.cur.Mods, rest[to].name) {
		to++
	}
	for _, e := range l[:from] {
		under = append(under, e.name)
	}
	if to = max(from, to); to == from && tidy(l) {
		return b, under, true // déjà bien placé
	}
	return arrange(b, place(l, from, to)), under, true
}

// lifted retient une montée réussie. Le point de retour reste celui d'avant la première.
func (a *App) lifted(folder string, under []string, manual bool) error {
	f, ok := a.cfg.First[folder]
	if !ok || f.Off {
		f = First{Under: under}
	}
	f.Manual = manual
	if a.cfg.First == nil {
		a.cfg.First = map[string]First{}
	}
	a.cfg.First[folder] = f
	return a.saveCfg()
}

// orderFirst range les mods de tête, le premier chargé d'abord. Ils échangent leurs
// places entre eux, les autres mods ne changent pas. Sans liste, l'ordre est automatique.
func (a *App) orderFirst(ids []string) error {
	if gameRunning() {
		return errRunning()
	}
	auto := len(ids) == 0
	var mods []*Mod
	if auto {
		for _, m := range a.cur.Mods {
			if m.Lead && m.Enabled && a.wants(m) {
				mods = append(mods, m)
			}
		}
		sort.SliceStable(mods, func(i, j int) bool {
			if mods[i].Models != mods[j].Models {
				return mods[i].Models < mods[j].Models
			}
			return mods[i].Order > mods[j].Order
		})
	}
	for _, id := range ids {
		m := a.modByID(id)
		if m == nil || !m.Lead || !a.wants(m) || slices.Contains(mods, m) {
			return errChanged()
		}
		mods = append(mods, m)
	}
	p := a.settingsFile()
	b, err := os.ReadFile(p)
	if err != nil {
		return explain(err, p)
	}
	l := entries(b)
	var slots []int
	under := map[string][]string{}
	for _, m := range mods {
		i := indexOf(l, m.Folder)
		if i < 0 {
			return errChanged()
		}
		slots = append(slots, i)
		for _, e := range l[:i] {
			under[m.Folder] = append(under[m.Folder], e.name)
		}
	}
	was := slices.Clone(l)
	to := slices.Clone(slots)
	sort.Sort(sort.Reverse(sort.IntSlice(to)))
	var names []string
	for k, i := range slots {
		l[to[k]] = was[i]
		names = append(names, mods[k].Name)
	}
	if nb := arrange(b, l); string(nb) != string(b) {
		if err := a.commit(strings.Join(names, ", "), []string{T("bk_order")}, map[string][]byte{p: nb}); err != nil {
			return err
		}
	}
	for _, m := range mods {
		if err := a.lifted(m.Folder, under[m.Folder], !auto); err != nil {
			return explain(err, "config.json")
		}
	}
	return nil
}

func (a *App) modByID(id string) *Mod {
	for _, m := range a.cur.Mods {
		if m.ID == id {
			return m
		}
	}
	return nil
}

// loadFirst charge un mod avant tous les autres.
func (a *App) loadFirst(id string) error {
	m := a.modByID(id)
	if m == nil {
		return errChanged()
	}
	return a.liftAll([]*Mod{m}, true)
}

// followAsks place d'un coup les mods activés qui demandent à être chargés en premier.
func (a *App) followAsks() error {
	var l []*Mod
	for _, m := range a.cur.Mods {
		if m.Asks && m.Listed && m.Enabled && !m.Empty && !m.Lead && a.wants(m) {
			l = append(l, m)
		}
	}
	return a.liftAll(l, false)
}

func (a *App) liftAll(mods []*Mod, top bool) error {
	if gameRunning() {
		return errRunning()
	}
	p := a.settingsFile()
	b, err := os.ReadFile(p)
	if err != nil {
		return explain(err, p)
	}
	nb, names, unders := b, []string{}, map[string][]string{}
	for _, m := range mods {
		x, under, found := a.lift(nb, m, top)
		if !found {
			return errors.New(T("e_unlisted"))
		}
		nb, unders[m.Folder] = x, under
		names = append(names, m.Name)
	}
	if string(nb) != string(b) {
		if err := a.commit(strings.Join(names, ", "), []string{T("bk_lead")}, map[string][]byte{p: nb}); err != nil {
			return err
		}
	}
	for f, u := range unders {
		if err := a.lifted(f, u, top); err != nil {
			return explain(err, "config.json")
		}
	}
	return nil
}

// unlift remet un mod à sa place d'avant, juste devant ceux qu'il précédait déjà.
func (a *App) unlift(id string) error {
	if gameRunning() {
		return errRunning()
	}
	m := a.modByID(id)
	if m == nil {
		return errChanged()
	}
	f, ok := a.cfg.First[m.Folder]
	if !ok || f.Off {
		return errChanged()
	}
	p := a.settingsFile()
	b, err := os.ReadFile(p)
	if err != nil {
		return explain(err, p)
	}
	l := entries(b)
	from, to, n := indexOf(l, m.Folder), 0, 0
	if from < 0 {
		return errors.New(T("e_unlisted"))
	}
	for i, e := range l {
		if i == from {
			continue
		}
		n++
		// Un autre mod monté en tête depuis ne dit plus rien de l'ancienne place.
		if slices.Contains(f.Under, e.name) && !a.wanting(a.cur.Mods, e.name) {
			to = n
		}
	}
	if to != from {
		if err := a.commit(m.Name, []string{T("bk_unlead")}, map[string][]byte{p: arrange(b, place(l, from, to))}); err != nil {
			return err
		}
	}
	return a.forgetFirst(m)
}

// forgetFirst ne suit plus la demande de l'auteur, tant que le joueur ne change pas d'avis.
func (a *App) forgetFirst(m *Mod) error {
	if _, ok := a.cfg.First[m.Folder]; !ok && !m.Asks {
		return nil
	}
	delete(a.cfg.First, m.Folder)
	if m.Asks {
		if a.cfg.First == nil {
			a.cfg.First = map[string]First{}
		}
		a.cfg.First[m.Folder] = First{Off: true}
	}
	if err := a.saveCfg(); err != nil {
		return explain(err, "config.json")
	}
	return nil
}

// leads dit où en est chaque mod. Ahead : les mods activés lus avant lui.
func (a *App) leads(mods []*Mod) {
	for _, m := range mods {
		if !m.Listed || m.Empty || m.Tool {
			continue
		}
		f, ok := a.cfg.First[m.Folder]
		m.Lead, m.First, m.Undo, m.Refused = true, true, ok && !f.Off, f.Off
		for _, o := range mods {
			if o != m && o.Listed && o.Enabled && !o.Empty && !o.Tool && (o.Order >= m.Order || o.pos > m.pos) {
				m.First = false
				if a.wants(o) {
					m.Ahead = append(m.Ahead, o.ID)
				} else {
					m.Lead = false
				}
			}
		}
		if !m.Lead {
			m.Ahead = nil
		}
	}
}

func (a *App) reread(folder string) *Mod {
	for _, m := range a.rescan().Mods {
		if m.Folder == folder {
			return m
		}
	}
	return nil
}
