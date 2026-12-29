# Ouvre l'outil avec un faux jeu, l'utilise à la souris et vérifie sa fenêtre.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class W {
  [StructLayout(LayoutKind.Sequential)] public struct R { public int l, t, r, b; }
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string n);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h, out R r);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int x, int y, uint d, UIntPtr e);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
}
'@
$i = (Get-Item $args[0]).VersionInfo; "auteur $($i.CompanyName) droits $($i.LegalCopyright)"
if (!$i.CompanyName -or !$i.LegalCopyright) { throw 'auteur ou droits absents du fichier' }
$g = "$env:TEMP\jeu"; $m = "$g\GAMEDATA\MODS\0-Ultra Base Building\GLOBALS"
New-Item -ItemType Directory -Force $m, "$g\Binaries\SETTINGS", "$env:LOCALAPPDATA\NMSModConfig" | Out-Null
'<Data template="cGcDebugOptions"><Property name="DisableBaseBuildingLimits" value="true" /><Property name="BaseDownloadTimeout" value="120.000000" /><Property name="DisableBasePowerRequirements" value="false" /></Data>' | Set-Content "$m\GCDEBUGOPTIONS.GLOBAL.EXML"
@{ Game = $g; Lang = 'fr' } | ConvertTo-Json | Set-Content -Encoding ascii "$env:LOCALAPPDATA\NMSModConfig\config.json"
$env:NMSC_PORT = '45873'; $env:NMSC_TOKEN = 'essai' * 6
$p = Start-Process -PassThru $args[0] -RedirectStandardError "$env:TEMP\err.txt" -RedirectStandardOutput "$env:TEMP\out.txt"
$h = [IntPtr]::Zero
foreach ($i in 1..60) { Start-Sleep -Milliseconds 500; $h = [W]::FindWindow('NMSModConfigMenu', 'Startuner'); if ($h -ne 0 -and [W]::IsWindowVisible($h)) { break } }
if ($h -eq 0) { Get-Process | Where-Object MainWindowTitle | Format-Table Name, MainWindowTitle; throw 'pas de fenêtre' }
foreach ($i in 1..2) { Start-Sleep 3; $n = (Get-Process msedgewebview2 -ErrorAction SilentlyContinue).Count; $k = (Get-NetTCPConnection -OwningProcess $p.Id -ErrorAction SilentlyContinue | Group-Object State | ForEach-Object { "$($_.Name)=$($_.Count)" }) -join ' '; "t$($i*3) webview=$n reseau=$k" }
Get-Content "$env:TEMP\err.txt", "$env:TEMP\out.txt" | Select-Object -First 40
Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | ForEach-Object { 'CMD ' + $_.CommandLine.Substring(0, [Math]::Min(330, $_.CommandLine.Length)) }
function Rect { $r = New-Object W+R; [void][W]::GetWindowRect($h, [ref]$r); $r }
function Shot($n) {
  $s = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $b = New-Object System.Drawing.Bitmap $s.Width, $s.Height
  [System.Drawing.Graphics]::FromImage($b).CopyFromScreen(0, 0, 0, 0, $b.Size); $f = "$env:TEMP\$n.jpg"; $b.Save($f, [System.Drawing.Imaging.ImageFormat]::Jpeg)
  $t = [Convert]::ToBase64String([IO.File]::ReadAllBytes($f)); "IMG $n DEBUT"; for ($i = 0; $i -lt $t.Length; $i += 4000) { 'IMG ' + $n + ' ' + $t.Substring($i, [Math]::Min(4000, $t.Length - $i)) }
}
function Mouse($x, $y, $f) { [void][W]::SetCursorPos($x, $y); Start-Sleep -Milliseconds 150; foreach ($k in $f) { [W]::mouse_event($k, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 120 } }
$r = Rect; $c = New-Object W+R; [void][W]::GetClientRect($h, [ref]$c)
"ecran $([System.Windows.Forms.Screen]::PrimaryScreen.Bounds) fenetre $($r.l),$($r.t),$($r.r),$($r.b) client $($c.r)x$($c.b)"
Shot 'a'
# passer à l'éditeur de sauvegarde, imité par une petite fenêtre
$l = "$env:LOCALAPPDATA\NMS Tools"; "note $((Get-Content -Raw "$l\mod-settings.txt") -eq (Get-Item $args[0]).FullName)"
$d = "$env:TEMP\Éditeur été"; New-Item -ItemType Directory -Force $d | Out-Null; $e = (Get-Item $d).FullName + '\Faux éditeur.exe'
powershell -NoProfile -Command { param($f) Add-Type -OutputAssembly $f -OutputType WindowsApplication -ReferencedAssemblies System.Windows.Forms 'public static class F { [System.STAThread] public static void Main() { System.Windows.Forms.Application.Run(new System.Windows.Forms.Form { Text = "Faux" }); } }' } -args $e
function Editeur { (Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:45873/api/editor' -Headers @{ 'X-Token' = $env:NMSC_TOKEN } -Body '{}').editor }
function Verifie($n, $v) { "$n $v"; if (-not $v) { $script:rate = $true } }
Remove-Item "$l\save-editor.txt" -ErrorAction SilentlyContinue; Verifie 'editeur absent' ((Editeur) -eq 'absent')
[IO.File]::WriteAllText("$l\save-editor.txt", $e); Verifie 'editeur lance' ((Editeur) -eq 'started'); Start-Sleep 4
$f = @(Get-Process 'Faux éditeur'); Verifie 'une fenetre' ($f.Count -eq 1 -and $f[0].MainWindowHandle -ne 0); $w = $f[0].MainWindowHandle
[void][W]::ShowWindow($w, 6); Start-Sleep 1; Verifie 'editeur reduit' ([W]::IsIconic($w))
Verifie 'editeur retrouve' ((Editeur) -eq 'front'); Start-Sleep 1
Verifie 'editeur devant' (-not [W]::IsIconic($w) -and [W]::GetForegroundWindow() -eq $w -and @(Get-Process 'Faux éditeur').Count -eq 1)
$f | Stop-Process; Start-Sleep 1
if ($rate) { throw 'liaison avec l''éditeur' }
# déplacer par le bandeau
Mouse ($r.l + 500) ($r.t + 20) @(2); Start-Sleep -Milliseconds 300
foreach ($i in 1..8) { [void][W]::SetCursorPos($r.l + 500 - 5 * $i, $r.t + 20 + 5 * $i); Start-Sleep -Milliseconds 60 }
[W]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 400
$q = Rect; "deplacement $($q.l - $r.l),$($q.t - $r.t)"
# agrandir, restaurer
Mouse ($q.r - 8 - 69) ($q.t + 18) @(2, 4); Start-Sleep 1; "agrandie $([W]::IsZoomed($h))"; Shot 'b'
$z = Rect; Mouse ($z.r - 8 - 69) ($z.t + 8 + 18) @(2, 4); Start-Sleep 1; "restauree $(-not [W]::IsZoomed($h))"
$q = Rect; Mouse ($q.r - 8 - 115) ($q.t + 18) @(2, 4); Start-Sleep 1; "reduite $([W]::IsIconic($h))"; [void][W]::ShowWindow($h, 9); Start-Sleep 1
$q = Rect; Mouse ($q.r - 8 - 23) ($q.t + 18) @(2, 4)
"fermee $($p.WaitForExit(8000))"
Get-Content "$env:LOCALAPPDATA\NMSModConfig\config.json"
