# Người chơi đang ở bản cũ: mở lên với GitHub thật, app có tự lấy bản mới nhất không, và mở lại thì thấy gì.
param([string]$From, [string]$Out = "shots")
$ErrorActionPreference = "Stop"; New-Item -ItemType Directory -Force $Out, "app", "$env:APPDATA\Tempersmith" | Out-Null
Copy-Item "test\state-smoke.json" "$env:APPDATA\Tempersmith\state.json"
Invoke-WebRequest "https://github.com/vudang4494/tempersmith/releases/download/v$From/Tempersmith.exe" -OutFile "app\Tempersmith.exe"
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -Namespace W -Name U -MemberDefinition '[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t); [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);'
function Shot($n) { $b = [Windows.Forms.SystemInformation]::VirtualScreen; $i = New-Object Drawing.Bitmap $b.Width, $b.Height; [Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Left, $b.Top, 0, 0, $i.Size); $i.Save((Join-Path (Resolve-Path $Out) $n)) }
function Ver { (& (Resolve-Path "app\Tempersmith.exe") -version | Out-String).Trim() }
"Bat dau: $(Ver)"; $want = (Invoke-RestMethod "https://api.github.com/repos/vudang4494/tempersmith/releases/latest").tag_name; "Moi nhat: $want"
$p = Start-Process (Resolve-Path "app\Tempersmith.exe") -PassThru; $t = Get-Date; Start-Sleep 25; Shot "$From-1-mo-len.png"
foreach ($i in 1..60) { if (Test-Path "app\Tempersmith.exe") { $v = Ver; if ($v -match [regex]::Escape($want.TrimStart("v"))) { break } }; Start-Sleep 5 }
"Sau $([int]((Get-Date) - $t).TotalSeconds) giay file la: $v"; Start-Sleep 5; Shot "$From-2-tai-xong.png"; Get-ChildItem app | Format-Table Name, Length | Out-String
# Đóng cửa sổ bằng dấu X rồi mở lại như người chơi
[void][W.U]::PostMessage([W.U]::FindWindow([NullString]::Value, "Tempersmith"), 0x10, [IntPtr]::Zero, [IntPtr]::Zero); Start-Sleep 6; "Dong bang dau X thi app con chay: $(-not $p.HasExited)"; if (-not $p.HasExited) { Stop-Process $p }
$p = Start-Process (Resolve-Path "app\Tempersmith.exe") -PassThru; Start-Sleep 40; Shot "$From-3-mo-lai.png"; "Mo lai: $(Ver)"
if ($v -notmatch [regex]::Escape($want.TrimStart("v"))) { throw "Ban $From khong tu len duoc $want" }
