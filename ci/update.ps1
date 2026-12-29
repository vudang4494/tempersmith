# Thử tự cập nhật bằng chương trình thật: bản 0.0.1 gặp một máy chủ giả có bản 99.0.0, phải tự tải, tự thay file, rồi mở lại bằng bản mới khi bấm nút.
param([string]$Out = "shots")
$ErrorActionPreference = "Stop"
$dir = Join-Path $env:RUNNER_TEMP "len ban"; Remove-Item -Recurse -Force $dir -ErrorAction Ignore; New-Item -ItemType Directory -Force $dir, "$dir\web\v99.0.0", $Out, "$env:APPDATA\Tempersmith" | Out-Null
$url = "http://127.0.0.1:8127"; $exe = Join-Path $dir "Tempersmith (1).exe"; $new = "$dir\web\v99.0.0\Tempersmith.exe"
go build -trimpath -ldflags "-s -w -H windowsgui -X main.version=0.0.1 -X main.releaseAPI=$url/latest -X main.releaseFiles=$url/" -o $exe .; if ($LASTEXITCODE) { throw "Khong build duoc ban cu" }
go build -trimpath -ldflags "-s -w -H windowsgui -X main.version=99.0.0" -o $new .; if ($LASTEXITCODE) { throw "Khong build duoc ban moi" }
$want = (Get-FileHash $new).Hash.ToLower(); Set-Content "$dir\web\v99.0.0\SHA256SUMS.txt" "$want  Tempersmith.exe"; Set-Content "$dir\web\latest" '{"tag_name":"v99.0.0"}'
# Máy chủ giả đứt kết nối một lần ở giữa file, để thử cả phần tải nối tiếp
Set-Content "$dir\serve.mjs" @'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; let cut = true; const root = process.argv[2];
http.createServer((q, r) => { const f = path.join(root, q.url); if (!fs.existsSync(f)) { r.writeHead(404).end(); return; } const n = fs.statSync(f).size, m = /bytes=(\d+)-/.exec(q.headers.range || ''), a = m ? +m[1] : 0; console.log(q.url, a);
  r.writeHead(m ? 206 : 200, { 'Content-Length': n - a, ...(m && { 'Content-Range': `bytes ${a}-${n - 1}/${n}` }) }); const s = fs.createReadStream(f, { start: a }); s.pipe(r); if (cut && n > 1e7) { cut = false; setTimeout(() => r.destroy(), 25); } }).listen(8127, '127.0.0.1');
'@
$serve = Start-Process node -ArgumentList "`"$dir\serve.mjs`"", "`"$dir\web`"" -PassThru -RedirectStandardOutput "$dir\serve.log"
Copy-Item "test\state-smoke.json" "$env:APPDATA\Tempersmith\state.json" -Force
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -Namespace V -Name U -MemberDefinition @'
[DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);
[DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);
[DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
public struct RECT { public int L, T, R, B; }
'@
function Shot($name) { $b = [Windows.Forms.SystemInformation]::VirtualScreen; $i = New-Object Drawing.Bitmap $b.Width, $b.Height; [Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Left, $b.Top, 0, 0, $i.Size); $i.Save((Join-Path (Resolve-Path $Out) $name)) }
function Until($what, $seconds, $test) { foreach ($i in 1..($seconds * 2)) { if (& $test) { "  ${what}: $([math]::Round($i / 2, 1)) giay"; return }; Start-Sleep -Milliseconds 500 }; Shot "error.png"; Get-Content "$dir\serve.log"; Get-ChildItem $dir | Out-String; throw "Het gio: $what" }
$p = Start-Process $exe -PassThru
Until "tu tai va thay file" 180 { (Test-Path "$exe.old") -and (Test-Path $exe) -and (Get-FileHash $exe).Hash.ToLower() -eq $want }
if ($p.HasExited) { throw "App tu dong khi dang chay" }
Start-Sleep 5; Shot "11-update-ready.png"; Get-Content "$dir\serve.log"
$h = [V.U]::FindWindow([NullString]::Value, "Tempersmith"); [void][V.U]::SetForegroundWindow($h); $r = New-Object V.U+RECT; [void][V.U]::GetWindowRect($h, [ref]$r)
[void][V.U]::SetCursorPos($r.L + 49, $r.T + 624); Start-Sleep -Milliseconds 300; [V.U]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 80; [V.U]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero)
Until "ban cu thoat" 30 { $p.HasExited }
Until "ban moi mo cua so" 60 { [V.U]::FindWindow([NullString]::Value, "Tempersmith") -ne [IntPtr]::Zero }
$q = Get-CimInstance Win32_Process | ? { $_.ExecutablePath -eq $exe }; if (@($q).Count -ne 1 -or $q.ProcessId -eq $p.Id) { throw "Phai co dung mot app dang chay tu file moi" }
Until "nhan ra minh la ban moi" 90 { try { (Get-Content -Raw "$env:APPDATA\Tempersmith\state.json" | ConvertFrom-Json).ran -eq "99.0.0" } catch { $false } }
$s = Get-Content -Raw "$env:APPDATA\Tempersmith\state.json" | ConvertFrom-Json; if ($s.chars[0].id -ne (Get-Content -Raw "test\state-smoke.json" | ConvertFrom-Json).chars[0].id) { throw "Mat nhan vat sau khi len ban" }
Until "don file cu" 20 { -not (Test-Path "$exe.old") }
Shot "11-updated.png"; Get-ChildItem $dir | % { "  $($_.Name)" }
Stop-Process -Id $q.ProcessId; Stop-Process $serve
"OK"
