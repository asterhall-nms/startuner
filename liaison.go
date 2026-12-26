package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

// La liaison avec l'éditeur de sauvegarde. Au démarrage, chaque outil note où il se trouve
// dans un petit fichier d'un dossier commun ; l'autre n'a plus qu'à le lire. Les fichiers portent
// le rôle des outils, pas leur nom ni celui de leur programme, qui peuvent changer.
const (
	linkMods  = "mod-settings.txt"
	linkSaves = "save-editor.txt"
	editorURL = "https://github.com/clement669/nms-save-editor/releases/latest"
)

func writeLink(dir string) {
	exe, err := os.Executable()
	if err != nil || dir == "" || os.MkdirAll(dir, 0o755) != nil {
		return
	}
	os.WriteFile(filepath.Join(dir, linkMods), []byte(exe), 0o644)
}

// readLink donne le programme noté dans le fichier, s'il est toujours là.
func readLink(dir, file string) string {
	b, err := os.ReadFile(filepath.Join(dir, file))
	if err != nil {
		return ""
	}
	exe := strings.TrimSpace(strings.TrimPrefix(string(b), "\ufeff"))
	if !filepath.IsAbs(exe) || !strings.EqualFold(filepath.Ext(exe), ".exe") {
		return ""
	}
	if s, err := os.Stat(exe); err != nil || !s.Mode().IsRegular() {
		return ""
	}
	return exe
}

// openEditor ramène l'éditeur devant s'il est ouvert, le lance sinon. Rend « front », « started » ou « absent ».
func (a *App) openEditor(dir string) (string, error) {
	exe := readLink(dir, linkSaves)
	if exe == "" {
		return "absent", nil
	}
	if showWindowOf(exe) {
		return "front", nil
	}
	if time.Since(a.editorAt) < 8*time.Second { // il est en train de s'ouvrir
		return "started", nil
	}
	c := exec.Command(exe)
	c.Dir = filepath.Dir(exe)
	for _, v := range os.Environ() { // nos variables de redémarrage ne le regardent pas
		if !strings.HasPrefix(v, "NMSC_") {
			c.Env = append(c.Env, v)
		}
	}
	if err := c.Start(); err != nil {
		return "", explain(err, filepath.Base(exe))
	}
	a.editorAt = time.Now()
	go c.Wait()
	return "started", nil
}
