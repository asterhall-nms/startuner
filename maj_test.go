package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
)

// Le dépôt a changé d'adresse, et peut-être de nom. L'outil suit les redirections
// de GitHub, et ne télécharge qu'aux adresses connues.
func TestMoved(t *testing.T) {
	if !ours(dlBase + "/" + repo + "/releases/download/v1/x.exe") {
		t.Fatal("l'adresse interrogée n'est pas acceptée")
	}
	var file string
	mux := http.NewServeMux()
	s := httptest.NewServer(mux)
	defer s.Close()
	mux.HandleFunc("/repos/"+repo+"/releases/latest", func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, s.URL+"/repositories/1/releases/latest", http.StatusMovedPermanently)
	})
	mux.HandleFunc("/repositories/1/releases/latest", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, `{"tag_name":"v99.0.0","assets":[{"name":"Startuner.exe","size":1,"digest":"sha256:0","browser_download_url":%q}]}`, file)
	})
	api, dl := apiBase, dlBase
	apiBase, dlBase = s.URL, "https://github.com"
	defer func() { apiBase, dlBase = api, dl }()
	fakeGame(t) // charge les textes
	for u, want := range map[string]bool{
		"https://github.com/clement669/nms-mod-config-menu/releases/download/v99.0.0/Startuner.exe":           true,
		"https://github.com/asterhall-nms/nms-mod-config-menu/releases/download/v99.0.0/Startuner.exe":        true,
		"https://github.com/asterhall-nms/startuner/releases/download/v99.0.0/Startuner.exe":                  true,
		"https://github.com/clement669/startuner/releases/download/v99.0.0/Startuner.exe":                     false,
		"https://github.com/asterhall/nms-mod-config-menu/releases/download/v99.0.0/Startuner.exe":            false,
		"https://github.com/asterhall-nms/autre/releases/download/v99.0.0/Startuner.exe":                      false,
		"https://github.com/asterhall-nms/nms-mod-config-menu-2/releases/download/v99.0.0/Startuner.exe":      false,
		"http://github.com/asterhall-nms/nms-mod-config-menu/releases/download/v99.0.0/Startuner.exe":         false,
		"https://github.com.exemple.fr/asterhall-nms/nms-mod-config-menu/releases/download/v99/Startuner.exe": false,
	} {
		file = u
		r, err := latest()
		if err != nil {
			t.Fatal(err)
		}
		if r.Newer != want || (r.url == u) != want {
			t.Errorf("%s : proposée %v, attendu %v", u, r.Newer, want)
		}
	}
}
