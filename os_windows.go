package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

// Variables pour que les tests puissent viser un faux serveur.
var apiBase = "https://api.github.com"
var dlBase = "https://github.com"
var rawBase = "https://raw.githubusercontent.com"

func osName() string {
	v := regString(syscall.HKEY_LOCAL_MACHINE, `SOFTWARE\Microsoft\Windows NT\CurrentVersion`, "CurrentBuildNumber")
	return "Windows " + v
}

func validExe(b []byte) bool { return len(b) > 1<<20 && b[0] == 'M' && b[1] == 'Z' }

func dataDir() string { return filepath.Join(os.Getenv("LOCALAPPDATA"), "NMSModConfig") }

// linkDir est commun à cet outil et à l'éditeur de sauvegarde, qui y écrit aussi : ne pas le renommer.
func linkDir() string { return filepath.Join(os.Getenv("LOCALAPPDATA"), "NMS Tools") }

// exeOf donne le programme d'un processus.
func exeOf(pid uint32) string {
	h, err := syscall.OpenProcess(0x1000, false, pid) // PROCESS_QUERY_LIMITED_INFORMATION
	if err != nil {
		return ""
	}
	defer syscall.CloseHandle(h)
	buf := make([]uint16, 32768)
	n := uint32(len(buf))
	if r, _, _ := syscall.NewLazyDLL("kernel32.dll").NewProc("QueryFullProcessImageNameW").Call(uintptr(h), 0, uintptr(unsafe.Pointer(&buf[0])), uintptr(unsafe.Pointer(&n))); r == 0 {
		return ""
	}
	return syscall.UTF16ToString(buf[:n])
}

// showWindowOf ramène devant la fenêtre d'un programme déjà ouvert.
func showWindowOf(exe string) bool {
	var h uintptr
	for {
		h, _, _ = user32.NewProc("FindWindowExW").Call(0, h, 0, 0) // fenêtre principale suivante
		if h == 0 {
			return false
		}
		visible, _, _ := user32.NewProc("IsWindowVisible").Call(h)
		owner, _, _ := user32.NewProc("GetWindow").Call(h, 4) // GW_OWNER
		if visible == 0 || owner != 0 {
			continue
		}
		var pid uint32
		user32.NewProc("GetWindowThreadProcessId").Call(h, uintptr(unsafe.Pointer(&pid)))
		if pid == 0 || !strings.EqualFold(exeOf(pid), exe) {
			continue
		}
		if min, _, _ := user32.NewProc("IsIconic").Call(h); min != 0 {
			user32.NewProc("ShowWindowAsync").Call(h, 9) // SW_RESTORE
		}
		user32.NewProc("SetForegroundWindow").Call(h)
		return true
	}
}

func fatal(s string) {
	t, _ := syscall.UTF16PtrFromString(s)
	c, _ := syscall.UTF16PtrFromString("Startuner")
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(t)), uintptr(unsafe.Pointer(c)), 0x10)
}

// systemLang donne la langue d'affichage de Windows.
func systemLang() string {
	id, _, _ := syscall.NewLazyDLL("kernel32.dll").NewProc("GetUserDefaultUILanguage").Call()
	return map[uintptr]string{0x07: "de", 0x09: "en", 0x0a: "es", 0x0c: "fr", 0x16: "pt"}[id&0x3ff]
}

func gameRunning() bool {
	h, err := syscall.CreateToolhelp32Snapshot(syscall.TH32CS_SNAPPROCESS, 0)
	if err != nil {
		return false
	}
	defer syscall.CloseHandle(h)
	var e syscall.ProcessEntry32
	e.Size = uint32(unsafe.Sizeof(e))
	for err = syscall.Process32First(h, &e); err == nil; err = syscall.Process32Next(h, &e) {
		if strings.EqualFold(syscall.UTF16ToString(e.ExeFile[:]), "NMS.exe") {
			return true
		}
	}
	return false
}

func regString(root syscall.Handle, path, name string) string {
	var k syscall.Handle
	p, _ := syscall.UTF16PtrFromString(path)
	if syscall.RegOpenKeyEx(root, p, 0, syscall.KEY_READ, &k) != nil {
		return ""
	}
	defer syscall.RegCloseKey(k)
	n, _ := syscall.UTF16PtrFromString(name)
	buf := make([]uint16, 1024)
	size, typ := uint32(len(buf)*2), uint32(0)
	if syscall.RegQueryValueEx(k, n, nil, &typ, (*byte)(unsafe.Pointer(&buf[0])), &size) != nil || typ != syscall.REG_SZ {
		return ""
	}
	return syscall.UTF16ToString(buf)
}

func drives() []string {
	var r []string
	for c := 'C'; c <= 'Z'; c++ {
		if d := string(c) + `:\`; isDir(d) {
			r = append(r, d)
		}
	}
	return r
}

var libRe = regexp.MustCompile(`"path"\s+"([^"]+)"`)

func findGame() string {
	var libs []string
	for _, s := range []string{
		regString(syscall.HKEY_CURRENT_USER, `Software\Valve\Steam`, "SteamPath"),
		regString(syscall.HKEY_LOCAL_MACHINE, `SOFTWARE\WOW6432Node\Valve\Steam`, "InstallPath"),
		`C:\Program Files (x86)\Steam`} {
		if s == "" {
			continue
		}
		s = filepath.FromSlash(s)
		libs = append(libs, s)
		if b, err := os.ReadFile(filepath.Join(s, "steamapps", "libraryfolders.vdf")); err == nil {
			for _, m := range libRe.FindAllStringSubmatch(string(b), -1) {
				libs = append(libs, strings.ReplaceAll(m[1], `\\`, `\`))
			}
		}
	}
	for _, d := range drives() {
		libs = append(libs, d+"SteamLibrary")
	}
	for _, l := range libs {
		if g := filepath.Join(l, "steamapps", "common", "No Man's Sky"); isGame(g) {
			return g
		}
	}
	for _, d := range drives() {
		for _, g := range []string{d + `GOG Galaxy\Games\No Man's Sky`, d + `GOG Games\No Man's Sky`, d + `Program Files (x86)\GOG Galaxy\Games\No Man's Sky`} {
			if isGame(g) {
				return g
			}
		}
	}
	return ""
}

func findAmumss() string {
	for _, d := range drives() {
		es, _ := os.ReadDir(d)
		for _, e := range es {
			if e.IsDir() && isAmumss(filepath.Join(d, e.Name())) {
				return filepath.Join(d, e.Name())
			}
		}
	}
	return ""
}

func openFolder(p string) error { return exec.Command("explorer.exe", p).Start() }

func openTrash() error { return exec.Command("explorer.exe", "shell:RecycleBinFolder").Start() }

// trash envoie un dossier à la Corbeille. S'il ne peut pas y entrer (trop gros, disque sans
// Corbeille), Windows demande avant d'effacer pour de bon.
func trash(p string) error {
	from, err := syscall.UTF16FromString(p)
	if err != nil {
		return err
	}
	from = append(from, 0) // la liste des chemins finit par deux zéros
	op := struct {
		hwnd     uintptr
		fn       uint32
		from, to *uint16
		flags    uint16
		aborted  int32
		names    uintptr
		title    *uint16
	}{hwnd: window, fn: 3, from: &from[0], flags: 0x40 | 0x10 | 0x4000 | 0x400 | 0x4} // FO_DELETE ; ALLOWUNDO, NOCONFIRMATION, WANTNUKEWARNING, NOERRORUI, SILENT
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	ole := syscall.NewLazyDLL("ole32.dll")
	if r, _, _ := ole.NewProc("CoInitializeEx").Call(0, 2); int32(r) >= 0 {
		defer ole.NewProc("CoUninitialize").Call()
	}
	r, _, _ := syscall.NewLazyDLL("shell32.dll").NewProc("SHFileOperationW").Call(uintptr(unsafe.Pointer(&op)))
	if r != 0 || op.aborted != 0 {
		return syscall.Errno(r)
	}
	return nil
}

// binned liste les mods de ce jeu qui sont dans la Corbeille, les plus récents d'abord.
func binned(mods string) []Binned {
	r := []Binned{}
	home, err := os.Stat(mods)
	if err != nil {
		return r
	}
	// Chaque compte a son dossier ; ceux des autres ne se lisent pas.
	dirs, _ := os.ReadDir(filepath.VolumeName(mods) + `\$Recycle.Bin`)
	for _, d := range dirs {
		in := filepath.Join(filepath.VolumeName(mods)+`\$Recycle.Bin`, d.Name())
		es, _ := os.ReadDir(in)
		for _, e := range es {
			tail, ok := strings.CutPrefix(e.Name(), "$I")
			if !ok || e.IsDir() {
				continue
			}
			b, err := os.ReadFile(filepath.Join(in, e.Name()))
			if err != nil {
				continue
			}
			was, size, when, ok := readCard(b)
			at := filepath.Join(in, "$R"+tail)
			if st, err := os.Stat(filepath.Dir(was)); !ok || err != nil || !os.SameFile(st, home) || !isDir(at) {
				continue
			}
			ft := syscall.Filetime{LowDateTime: uint32(when), HighDateTime: uint32(when >> 32)}
			r = append(r, Binned{tail, filepath.Base(was), time.Unix(0, ft.Nanoseconds()).Format(time.RFC3339), size, at, filepath.Join(in, e.Name())})
		}
	}
	sort.Slice(r, func(i, j int) bool { return r[i].When > r[j].When })
	return r
}

// openText ouvre toujours le Bloc-notes : le fichier vient d'un mod, on ne lance rien d'autre.
func openText(p string) error { return exec.Command("notepad.exe", p).Start() }

func openURL(u string) error {
	return exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", u).Start()
}

func runBuild(dir string) error {
	c := exec.Command("cmd.exe", "/c", "BUILDMOD.bat")
	c.Dir = dir
	c.SysProcAttr = &syscall.SysProcAttr{CreationFlags: 0x10} // nouvelle console
	return c.Start()
}

// buildCmd prépare AMUMSS sans fenêtre : l'outil lit sa sortie et lui répond.
func buildCmd(dir string, opts []string) *exec.Cmd {
	c := exec.Command("cmd.exe", append([]string{"/d", "/c", "BUILDMOD.bat"}, opts...)...)
	c.Dir = dir
	c.SysProcAttr = &syscall.SysProcAttr{CreationFlags: 0x08000000}
	return c
}

func killTree(c *exec.Cmd) {
	k := exec.Command("taskkill.exe", "/T", "/F", "/PID", strconv.Itoa(c.Process.Pid))
	k.SysProcAttr = &syscall.SysProcAttr{CreationFlags: 0x08000000}
	k.Run()
}

func openEdge(u, profile string) error {
	for _, v := range []string{"ProgramFiles(x86)", "ProgramFiles"} {
		e := filepath.Join(os.Getenv(v), "Microsoft", "Edge", "Application", "msedge.exe")
		if _, err := os.Stat(e); err == nil {
			return exec.Command(e, "--app="+u, "--user-data-dir="+profile, "--window-size=1280,860", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-sync", "--disable-background-mode").Start()
		}
	}
	return openURL(u)
}
