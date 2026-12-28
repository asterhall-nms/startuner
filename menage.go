package main

import (
	"errors"
	"os"
	"path/filepath"
	"slices"
)

// Supprimer un mod, ou seulement ne plus le montrer.
// Un mod supprimé part à la Corbeille de Windows : l'outil n'efface jamais rien pour de bon.

// remove envoie des mods à la Corbeille. Il rend les noms de ceux qui y sont partis
// et de ceux que Windows a refusé de déplacer.
func (a *App) remove(ids []string) (gone, kept []string, err error) {
	if gameRunning() {
		return nil, nil, errRunning()
	}
	if a.diag.Phase != "" { // la recherche désactive des mods pour un temps
		return nil, nil, errors.New(T("dl_diag"))
	}
	if a.cur == nil || len(ids) == 0 {
		return nil, nil, errChanged()
	}
	var mods []*Mod
	for _, id := range ids {
		i := slices.IndexFunc(a.cur.Mods, func(m *Mod) bool { return m.ID == id && !m.Tool })
		if i < 0 {
			return nil, nil, errChanged()
		}
		// Seulement un vrai dossier, rangé juste sous MODS.
		m := a.cur.Mods[i]
		if st, err := os.Lstat(m.dir); err != nil || !st.IsDir() || filepath.Dir(m.dir) != filepath.Clean(a.modsDir()) {
			return nil, nil, errChanged()
		}
		mods = append(mods, m)
	}
	shown := false
	for _, m := range mods {
		// Une réponse « d'accord » de Windows ne suffit pas : on regarde si le dossier est parti.
		if e := trash(m.dir); e != nil || isDir(m.dir) {
			kept = append(kept, m.Name)
			continue
		}
		gone = append(gone, m.Name)
		for _, p := range a.prof.List { // réinstallé un jour, il doit se voir
			if p.Hide[m.Folder] {
				delete(p.Hide, m.Folder)
				shown = true
			}
		}
	}
	if shown {
		err = a.saveProfiles()
	}
	return gone, kept, err
}

// hide retire un mod de la liste, sur le profil utilisé. Le mod reste actif.
func (a *App) hide(id string, on bool) error {
	p := a.profile(a.prof.Active)
	if p == nil || a.cur == nil {
		return errChanged()
	}
	for _, m := range a.cur.Mods {
		if m.ID != id {
			continue
		}
		if on {
			if p.Hide == nil {
				p.Hide = map[string]bool{}
			}
			p.Hide[m.Folder] = true
		} else {
			delete(p.Hide, m.Folder)
		}
		return a.saveProfiles()
	}
	return errChanged()
}

// elsewhere donne les autres profils qui activent ce mod.
func (a *App) elsewhere(folder string) []string {
	var r []string
	for _, p := range a.prof.List {
		if p.ID != a.prof.Active && p.On[folder] {
			r = append(r, p.Name)
		}
	}
	return r
}
