package main

import (
	"encoding/binary"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"unicode/utf16"
)

// La Corbeille de Windows, vue depuis l'outil : seulement les mods qui viennent de ce jeu.

type Binned struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	When string `json:"when"`
	Size int64  `json:"size"`

	at, card string // le dossier dans la Corbeille, et sa fiche
}

// readCard lit une fiche « $I… » : un numéro de version, la taille, la date, puis l'ancienne place.
func readCard(b []byte) (path string, size, when int64, ok bool) {
	if len(b) < 28 {
		return
	}
	size, when = int64(binary.LittleEndian.Uint64(b[8:])), int64(binary.LittleEndian.Uint64(b[16:]))
	var raw []byte
	switch binary.LittleEndian.Uint64(b) {
	case 1: // avant Windows 10 : 260 caractères
		raw = b[24:]
	case 2:
		n := int(binary.LittleEndian.Uint32(b[24:]))
		if n < 1 || n > 32768 || len(b) < 28+2*n {
			return
		}
		raw = b[28 : 28+2*n]
	default:
		return
	}
	u := make([]uint16, 0, len(raw)/2)
	for i := 0; i+1 < len(raw); i += 2 {
		c := binary.LittleEndian.Uint16(raw[i:])
		if c == 0 {
			break
		}
		u = append(u, c)
	}
	path = string(utf16.Decode(u))
	return path, size, when, path != ""
}

// unbin remet un mod supprimé à sa place. Il n'écrase jamais un mod réinstallé entre-temps.
func (a *App) unbin(id string) (string, error) {
	if gameRunning() {
		return "", errRunning()
	}
	for _, x := range binned(a.modsDir()) {
		if x.ID != id {
			continue
		}
		to := filepath.Join(a.modsDir(), x.Name)
		if x.Name != filepath.Base(x.Name) || strings.ContainsAny(x.Name, `/\:`) || x.Name == "." || x.Name == ".." {
			return "", errChanged()
		}
		if _, err := os.Lstat(to); !errors.Is(err, os.ErrNotExist) {
			return "", errors.New(T("bn_there", "m", x.Name))
		}
		if err := os.Rename(x.at, to); err != nil {
			return "", explain(err, to)
		}
		if x.card != "" {
			os.Remove(x.card)
		}
		return x.Name, nil
	}
	return "", errChanged()
}
