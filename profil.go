package main

import (
	"encoding/json"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

// Le profil du joueur, tenu par Asterhall, le lanceur de la suite, dans le dossier commun.
// Startuner le lit seulement. Format : docs/PROFIL.md du dépôt asterhall-nms/asterhall.
const linkLauncher = "launcher.txt"

// Player est ce que l'outil affiche du profil. Version change avec l'avatar ; 0 s'il n'y en a pas.
type Player struct {
	Name    string `json:"name"`
	Version int    `json:"version"`
}

// readPlayer rend nil si Asterhall n'est pas sur ce PC, ou si son profil manque ou n'est pas lisible.
func readPlayer(dir string) *Player {
	if readLink(dir, linkLauncher) == "" {
		return nil
	}
	var p struct {
		Format, Version int
		Pseudo          string
	}
	if json.Unmarshal(readUpTo(filepath.Join(dir, "profil.json"), 1<<16), &p) != nil || p.Format != 1 {
		return nil
	}
	name := strings.Join(strings.Fields(p.Pseudo), " ")
	if len([]rune(name)) > 32 {
		name = ""
	}
	if p.Version < 0 || len(readAvatar(dir)) == 0 {
		p.Version = 0
	}
	if name == "" && p.Version == 0 {
		return nil
	}
	return &Player{name, p.Version}
}

// readAvatar rend l'image de l'avatar, ou rien si ce n'est pas un PNG.
func readAvatar(dir string) []byte {
	b := readUpTo(filepath.Join(dir, "avatar.png"), 4<<20)
	if !strings.HasPrefix(string(b), "\x89PNG\r\n\x1a\n") {
		return nil
	}
	return b
}

// readUpTo lit un fichier, ou rien s'il manque ou dépasse la taille attendue.
func readUpTo(path string, max int64) []byte {
	f, err := os.Open(path)
	if err != nil {
		return nil
	}
	defer f.Close()
	b, err := io.ReadAll(io.LimitReader(f, max+1))
	if err != nil || int64(len(b)) > max {
		return nil
	}
	return b
}

// openPlayer ouvre Asterhall sur le profil. S'il est déjà ouvert, il change de page et passe devant tout seul.
func openPlayer(dir string) (bool, error) {
	exe := readLink(dir, linkLauncher)
	if exe == "" {
		return false, nil
	}
	return true, startTool(exe, "--page", "profil")
}

// startTool lance un autre outil de la suite.
func startTool(exe string, args ...string) error {
	c := exec.Command(exe, args...)
	c.Dir = filepath.Dir(exe)
	for _, v := range os.Environ() { // nos variables de redémarrage ne le regardent pas
		if !strings.HasPrefix(v, "NMSC_") {
			c.Env = append(c.Env, v)
		}
	}
	if err := c.Start(); err != nil {
		return explain(err, filepath.Base(exe))
	}
	go c.Wait()
	return nil
}
