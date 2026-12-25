# Chạy bản .exe thật trên Windows, giả lập người chơi bấm Ctrl+C lên một món đồ, chụp màn hình trước và sau.
# Phím chỉ được giả lập trong kiểm thử này; chương trình không bao giờ gửi phím.
param([string]$Exe = "dist\Tempersmith.exe", [string]$Out = "shots")
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force $Out, "$env:APPDATA\Tempersmith" | Out-Null
Copy-Item "test\state-smoke.json" "$env:APPDATA\Tempersmith\state.json"
# Log giả ở một chỗ cài thường gặp: app phải tự tìm ra
$log = "C:\Games\Path of Exile 2\logs\Client.txt"; New-Item -ItemType Directory -Force (Split-Path $log) | Out-Null
Set-Content $log '2026/12/23 09:00:00 1000 2caa05ff [DEBUG Client 1] Generating level 1 area "G1_1" with seed 1'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -Namespace W -Name U -MemberDefinition @'
[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
[DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);
[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);
[DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
public struct RECT { public int L, T, R, B; }
'@
function Shot($name) {
  $b = [Windows.Forms.SystemInformation]::VirtualScreen; $i = New-Object Drawing.Bitmap $b.Width, $b.Height
  [Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Left, $b.Top, 0, 0, $i.Size); $i.Save((Join-Path (Resolve-Path $Out) $name))
}
function Rect($title = "Tempersmith") { $h = [W.U]::FindWindow([NullString]::Value, $title); if ($h -eq [IntPtr]::Zero) { throw "Khong thay cua so $title" }; $r = New-Object W.U+RECT; [void][W.U]::GetWindowRect($h, [ref]$r); [pscustomobject]@{ W = $r.R - $r.L; H = $r.B - $r.T; X = $r.L; Y = $r.T; Top = ([W.U]::GetWindowLong($h, -20) -band 8) -ne 0 } }
$p = Start-Process $Exe -PassThru
Start-Sleep 12
if ($p.HasExited) { throw "Chuong trinh tat ngay, ma $($p.ExitCode)" }
$a = Rect; "Cua so chinh: $($a | ConvertTo-Json -Compress)"; Shot "1-main.png"
if ($a.X -lt 0 -or $a.Y -lt 0) { throw "Cua so tran ra ngoai man hinh" }
$hide = Rect "Tempersmith panel"; if ($hide.X -gt -30000) { throw "Bang phai nam ngoai man hinh khi chua dung" }
# Ctrl+C phải rơi vào cửa sổ app, không phải console đang chạy script này.
[void][W.U]::SetCursorPos($a.X + 300, $a.Y + 12); [W.U]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); [W.U]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep 1
if ([W.U]::GetForegroundWindow() -ne [W.U]::FindWindow([NullString]::Value, "Tempersmith")) { Shot "error.png"; throw "Cua so Tempersmith khong o phia truoc" }
[void][W.U]::SetCursorPos(120, 300)
$item = Get-Content -Raw "test\item-poe2.txt"
[W.U]::keybd_event(0x11, 0, 0, [UIntPtr]::Zero); [W.U]::keybd_event(0x43, 0, 0, [UIntPtr]::Zero)
Set-Clipboard -Value $item; Start-Sleep -Milliseconds 120
[W.U]::keybd_event(0x43, 0, 2, [UIntPtr]::Zero); [W.U]::keybd_event(0x11, 0, 2, [UIntPtr]::Zero)
Start-Sleep 4
$b = Rect "Tempersmith panel"; "Bang canh chuot: $($b | ConvertTo-Json -Compress)"; Shot "2-panel.png"
if (-not $b.Top -or $b.X -lt 0 -or $b.W -ge $a.W -or $b.H -lt 200) { throw "Bang khong hien dung" }
# Viền dưới phải cùng màu với viền trên: đáy bảng không bị cắt
$i = New-Object Drawing.Bitmap 1, $b.H; [Drawing.Graphics]::FromImage($i).CopyFromScreen($b.X + 230, $b.Y, 0, 0, $i.Size); $top = $i.GetPixel(0, 0).ToString(); $end = $i.GetPixel(0, $b.H - 1).ToString()
if ($top -ne $end) { throw "Day bang bi cat: vien tren $top, vien duoi $end" }
$m = Rect; if ($m.W -ne $a.W -or $m.X -ne $a.X) { throw "Cua so chinh bi doi kich thuoc" }
# Cửa sổ chính thử món lên nhân vật bằng Path of Building rồi gửi sang bảng: đợi xong, bảng không được đổi cao quá một dòng chữ
Start-Sleep 20; $b2 = Rect "Tempersmith panel"; "Bang sau khi thu do: $($b2 | ConvertTo-Json -Compress)"; Shot "2-panel-tried.png"; if ([Math]::Abs($b2.H - $b.H) -gt 30) { throw "Bang doi chieu cao sau khi tinh xong" }
[void][W.U]::SetCursorPos(1000, 740); Start-Sleep 2
$c = Rect "Tempersmith panel"; "Sau khi roi chuot: $($c | ConvertTo-Json -Compress)"; Shot "3-item.png"
if ($c.X -gt -30000) { throw "Bang khong tu an" }
# Toạ độ = tâm nút trên trang rộng 1008 px, tiếng Việt, cộng khung cửa sổ (8, 31). Đổi chữ trên menu thì đo lại.
# Vừa copy món nên cột nhân vật đẩy dãy nút sang phải: Lò rèn ở x = 465, vào rồi thì cột đó ẩn đi.
# Mục Craft có dãy nút con ở y = 122: Soi một món, Lò rèn, Kèo, Nguyên liệu, Gem
# Lò rèn: bấm nút, đợi giải xong, đánh vài nhát bằng phím cách, rồi cho tự rèn
function Click($x, $y, $wait) { [void][W.U]::SetCursorPos($a.X + $x, $a.Y + $y); [W.U]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); [W.U]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep $wait }
Click 305 60 2; Click 465 122 14; Shot "4-forge.png"
Click 500 200 1; 1..5 | % { [W.U]::keybd_event(0x20, 0, 0, [UIntPtr]::Zero); [W.U]::keybd_event(0x20, 0, 2, [UIntPtr]::Zero); Start-Sleep -Milliseconds 250 }; Shot "4-strikes.png"
# Nguyên liệu, kèo (máy săn chạy ở luồng riêng), gem
Click 406 122 3; Shot "5-materials.png"
Click 291 122 20; Shot "5-finds.png"
# Trang Gem, rồi copy một support: bảng phải hiện lại với nội dung về gem
Click 495 122 2; Shot "5-gems.png"
[void][W.U]::SetCursorPos(200, 420)
[W.U]::keybd_event(0x11, 0, 0, [UIntPtr]::Zero); [W.U]::keybd_event(0x43, 0, 0, [UIntPtr]::Zero)
Set-Clipboard -Value "Item Class: Support Gems`r`nRarity: Gem`r`nRemnant Resonance`r`n--------`r`nSupport, Remnant`r`nLevel: 1"; Start-Sleep -Milliseconds 120
[W.U]::keybd_event(0x43, 0, 2, [UIntPtr]::Zero); [W.U]::keybd_event(0x11, 0, 2, [UIntPtr]::Zero); Start-Sleep 3
$g = Rect "Tempersmith panel"; "Bang gem: $($g | ConvertTo-Json -Compress)"; Shot "6-gem-panel.png"
if ($g.X -lt 0 -or $g.H -lt 120 -or $g.H -eq $b.H) { throw "Bang gem khong hien dung" }
# Vào một khu nguy hiểm: cảnh báo hiện ở mép trái, rồi tự ẩn
[void][W.U]::SetCursorPos(1000, 740); Start-Sleep 3
Add-Content $log '2026/12/23 09:10:00 2000 2caa05ff [DEBUG Client 1] Generating level 80 area "MapBackwash" with seed 2'
Start-Sleep 4; $n = Rect "Tempersmith panel"; "Canh bao khu: $($n | ConvertTo-Json -Compress)"; Shot "7-area-warning.png"
if ($n.X -lt 0 -or $n.X -gt 60 -or $n.H -lt 120) { throw "Canh bao khu khong hien dung" }
Start-Sleep 9; $n2 = Rect "Tempersmith panel"; if ($n2.X -gt -30000) { throw "Canh bao khu khong tu an" }
Click 367 60 6; Shot "8-new-build.png"
# Trang Nhân vật: bộ máy Path of Building chạy trong WebView2, quét xong phải có kế hoạch
Click 202 60 9; Shot "9-first-list.png"; Start-Sleep 45; Shot "9-character.png"
$st = Get-Content -Raw "$env:APPDATA\Tempersmith\state.json" | ConvertFrom-Json; if (-not $st.plans.w1.good.Count) { throw "Path of Building trong app khong ra ke hoach" }; "Ke hoach: $($st.plans.w1.tried) thay doi da thu, $($st.plans.w1.good.Count) co loi"
# Kho Unique của mùa
Click 199 622 2; Click 288 276 6; Shot "9-uniques.png"
# Trang Map: cho nhân vật đi thử map ngẫu nhiên
Click 260 60 14; Shot "10-map.png"
Stop-Process $p
"OK"
