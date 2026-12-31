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
# Coi như máy đã có Path of Building với một build trong thư mục của nó
$pob = Join-Path ([Environment]::GetFolderPath("MyDocuments")) "Path of Building (PoE2)\Builds"; New-Item -ItemType Directory -Force $pob | Out-Null; Copy-Item "test\knight.xml" (Join-Path $pob "Build co san.xml")
# Máy đã chơi PoE2: app được ghi file dẫn đường cho Build Planner trong game
$guide = Join-Path ([Environment]::GetFolderPath("MyDocuments")) "My Games\Path of Exile 2\BuildPlanner\Tempersmith.build"; New-Item -ItemType Directory -Force (Split-Path (Split-Path $guide)) | Out-Null
Add-Type -Namespace W -Name U -MemberDefinition @'
[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
[DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);
[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);
[DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
[DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
public struct RECT { public int L, T, R, B; }
'@
function Shot($name) {
  $b = [Windows.Forms.SystemInformation]::VirtualScreen; $i = New-Object Drawing.Bitmap $b.Width, $b.Height
  [Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Left, $b.Top, 0, 0, $i.Size); $i.Save((Join-Path (Resolve-Path $Out) $name))
}
function Rect($title = "Tempersmith") { $h = [W.U]::FindWindow([NullString]::Value, $title); if ($h -eq [IntPtr]::Zero) { throw "Khong thay cua so $title" }; $r = New-Object W.U+RECT; [void][W.U]::GetWindowRect($h, [ref]$r); [pscustomobject]@{ W = $r.R - $r.L; H = $r.B - $r.T; X = $r.L; Y = $r.T; Top = ([W.U]::GetWindowLong($h, -20) -band 8) -ne 0 } }
$env:TEMPERSMITH_NINJA = "http://127.0.0.1:8123"; $web = Start-Process node -ArgumentList "ci/fake-ninja.mjs", "8123" -PassThru -WindowStyle Hidden # trang giả thay poe.ninja, không gọi ra ngoài
$p = Start-Process $Exe -PassThru
Start-Sleep 12
if ($p.HasExited) { throw "Chuong trinh tat ngay, ma $($p.ExitCode)" }
# Máy chạy thử có lúc rất chậm: đợi cửa sổ vào đúng chỗ và trang đã vẽ (nền không còn trắng), tối đa 90 giây
foreach ($i in 1..30) { $a = Rect; if ($a.X -ge 0) { $dot = New-Object Drawing.Bitmap 1, 1; [Drawing.Graphics]::FromImage($dot).CopyFromScreen($a.X + 20, $a.Y + 400, 0, 0, $dot.Size); if ($dot.GetPixel(0, 0).R -lt 120) { break } }; Start-Sleep 3 }; if ($i -gt 1) { Start-Sleep 6 }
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
# Cửa sổ chính thử món lên nhân vật bằng Path of Building và tính giá bán rồi gửi sang bảng
Start-Sleep 20; $b2 = Rect "Tempersmith panel"; "Bang sau khi thu do: $($b2 | ConvertTo-Json -Compress)"; Shot "2-panel-tried.png"; if ($b2.X -lt 0 -or $b2.H -lt 120) { throw "Bang bien mat sau khi tinh xong" }
[void][W.U]::SetCursorPos(1000, 740); Start-Sleep 2
$c = Rect "Tempersmith panel"; "Sau khi roi chuot: $($c | ConvertTo-Json -Compress)"; Shot "3-item.png"
if ($c.X -gt -30000) { throw "Bang khong tu an" }
# Toạ độ = tâm nút trên trang rộng 1008 px, tiếng Việt, cộng khung cửa sổ (8, 31). Thanh trên đổi thì đo lại.
# Lò rèn: bấm nút, đợi giải xong, đánh vài nhát bằng phím cách, rồi cho tự rèn
function Click($x, $y, $wait) { [void][W.U]::SetCursorPos($a.X + $x, $a.Y + $y); [W.U]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); [W.U]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep $wait }
function Go($area, $sub, $wait) { Click @{ nhanvat = 275; craft = 356; gia = 413; dung = 485; pob = 608; canh = 947 }[$area] 60 1; if ($sub) { Click @{ gem = 141; map = 216; de = 194; kho = 312; unique = 141; keo = 225 }[$sub] 108 $wait } else { Start-Sleep $wait } }
Go craft de 14; Shot "4-forge.png"
Click 600 296 1; 1..5 | % { [W.U]::keybd_event(0x20, 0, 0, [UIntPtr]::Zero); [W.U]::keybd_event(0x20, 0, 2, [UIntPtr]::Zero); Start-Sleep -Milliseconds 250 }; Shot "4-strikes.png"
# Nguyên liệu, kèo (máy săn chạy ở luồng riêng), gem
Go craft kho 3; Shot "5-materials.png"
# Sàn giá: app phải tự lấy những giờ còn thiếu từ GGG rồi cất trên máy
Go gia '' 3; Shot "5-market.png"
function Newest($f) { [long]((Get-Content -Raw $f | ConvertFrom-Json).poe2.h.PSObject.Properties.Name | % { [long]$_ } | Sort-Object | Select-Object -Last 1) }
$mk = "$env:APPDATA\Tempersmith\market.json"; $due = [long][Math]::Floor([DateTimeOffset]::UtcNow.ToUnixTimeSeconds() / 3600) * 3600 - 3600; $kit = Newest "web\market.json" # $due: giờ mới nhất GGG đã công bố
if (Test-Path $mk) { $top = Newest $mk; "Gia san: gio moi nhat $top, GGG da co toi $due, ban kem app $kit"; if ($top -lt $due - 3600) { throw "Gia san bi cu" } } elseif ($kit -lt $due - 3600) { throw "App khong tu lay gia Currency Exchange" } else { "Gia san: ban kem app con moi, khong phai lay them" }
Go gia keo 20; Shot "5-finds.png"
# Trang Gem, rồi copy một support: bảng phải hiện lại với nội dung về gem
Go nhanvat gem 2; Shot "5-gems.png"
[void][W.U]::SetCursorPos(200, 420)
[W.U]::keybd_event(0x11, 0, 0, [UIntPtr]::Zero); [W.U]::keybd_event(0x43, 0, 0, [UIntPtr]::Zero)
Set-Clipboard -Value "Item Class: Support Gems`r`nRarity: Gem`r`nRemnant Resonance`r`n--------`r`nSupport, Remnant`r`nLevel: 1"; Start-Sleep -Milliseconds 120
[W.U]::keybd_event(0x43, 0, 2, [UIntPtr]::Zero); [W.U]::keybd_event(0x11, 0, 2, [UIntPtr]::Zero); Start-Sleep 3
$g = Rect "Tempersmith panel"; "Bang gem: $($g | ConvertTo-Json -Compress)"; Shot "6-gem-panel.png"
if ($g.X -lt 0 -or $g.H -lt 120 -or $g.H -eq $b.H) { throw "Bang gem khong hien dung" }
# Trang Nhân vật: bộ máy Path of Building chạy trong WebView2, quét xong phải có kế hoạch
Go nhanvat '' 9; Shot "8-first-list.png"; Start-Sleep 45; Shot "8-character.png"
$st = Get-Content -Raw "$env:APPDATA\Tempersmith\state.json" | ConvertFrom-Json; if (-not $st.plans.w1.good.Count) { throw "Path of Building trong app khong ra ke hoach" }; "Ke hoach: $($st.plans.w1.tried) thay doi da thu, $($st.plans.w1.good.Count) co loi"
Go gia unique 2; Click 266 222 6; Shot "8-uniques.png"
Go dung '' 6; Shot "8-new-build.png"
# Giao diện Path of Building gốc: vẽ được, dùng chung thư mục build của Path of Building trên máy, và ghi được file Build Planner cho game
Go pob '' 25; Shot "8-pob.png"; $pt = New-Object Drawing.Bitmap 600, 500; [Drawing.Graphics]::FromImage($pt).CopyFromScreen($a.X + 330, $a.Y + 130, 0, 0, $pt.Size); $tints = @{}; for ($i = 0; $i -lt 600; $i += 6) { for ($k = 0; $k -lt 500; $k += 6) { $tints[$pt.GetPixel($i, $k).ToArgb()] = 1 } }; "Path of Building trong app: $($tints.Count) mau tren khung cay"; if ($tints.Count -lt 200) { throw "Giao dien Path of Building khong ve ra cay passive" }
Click 612 119 4; $plan = @(Get-ChildItem (Join-Path ([Environment]::GetFolderPath("MyDocuments")) "My Games\Path of Exile 2\BuildPlanner") -Filter *.build -ErrorAction SilentlyContinue | Where-Object Name -ne "Tempersmith.build"); if (-not $plan.Count) { Shot "error.png"; throw "Khong ghi duoc file Build Planner" }; "Build Planner: $($plan[0].Name), $($plan[0].Length) byte"
Click 37 159 4; Shot "8-pob-list.png"
Go canh '' 3; Shot "8-beside-the-game.png"

# ---------- Bảng cạnh game ----------
# Game giả: một cửa sổ không viền phủ kín màn hình, đúng tên cửa sổ của PoE2
$board = Rect "Tempersmith board"; if ($board.X -gt -30000) { throw "Bang canh game phai an khi chua mo game" }
$fake = Join-Path $env:TEMP "fake-game.ps1"
# Màn hình của game giả: một đống loot vẽ bằng đúng phông chữ của game
$scr = [Windows.Forms.SystemInformation]::PrimaryMonitorSize; $env:LOOT = Join-Path $env:TEMP "loot.bmp"; node ci/scene.mjs $env:LOOT $scr.Width $scr.Height; if ($LASTEXITCODE) { throw "Khong ve duoc canh loot" }
Set-Content $fake @'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$f = New-Object Windows.Forms.Form; $f.Text = "Path of Exile 2"; $f.FormBorderStyle = "None"; $f.WindowState = "Maximized"; $f.BackColor = "Black"
$f.BackgroundImage = [Drawing.Image]::FromFile($env:LOOT); $f.BackgroundImageLayout = "None"
[Windows.Forms.Application]::Run($f)
'@
$game = Start-Process pwsh -ArgumentList "-NoProfile", "-WindowStyle", "Hidden", "-File", $fake -PassThru; Start-Sleep 6
$gh = [W.U]::FindWindow([NullString]::Value, "Path of Exile 2"); if ($gh -eq [IntPtr]::Zero) { Shot "error.png"; throw "Khong mo duoc game gia" }
function Tap($x, $y) { [void][W.U]::SetCursorPos($x, $y); Start-Sleep -Milliseconds 120; [W.U]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 60; [W.U]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 700 }
function Key($k) { [W.U]::keybd_event($k, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 90; [W.U]::keybd_event($k, 0, 2, [UIntPtr]::Zero); Start-Sleep 1 }
# Máy thử chỉ có 2 nhân và đang bận tính: đợi bảng tới đúng cỡ, tối đa 12 giây. Mất cú bấm thì vẫn báo lỗi.
function Board([scriptblock]$ok) { foreach ($i in 1..40) { $r = Rect "Tempersmith board"; if (& $ok $r) { break }; Start-Sleep -Milliseconds 300 }; $r }
function InGame($step) { if ([W.U]::GetForegroundWindow() -ne $gh) { Shot "error.png"; throw "${step}: game mat quyen dieu khien" } }
Tap ($scr.Width - 200) ($scr.Height - 200); Start-Sleep 1; InGame "Bam vao game"
$t = Rect "Tempersmith board"; "The o mep game: $($t | ConvertTo-Json -Compress)"; Shot "9-board-tab.png"
if ($t.X -ne 0 -or $t.W -gt 60 -or $t.H -lt 100 -or -not $t.Top) { throw "The canh game khong hien dung" }
Tap ($t.X + 18) ($t.Y + 60); $o = Board { param($r) $r.W -ge 380 }; "Bang mo bang chuot: $($o | ConvertTo-Json -Compress)"; Shot "9-board-open.png"
if ($o.W -lt 380 -or $o.H -lt 200 -or $o.Y + $o.H -gt $scr.Height) { throw "Bang khong mo khi bam vao the" }; InGame "Bam vao the"
# Danh sách việc bây giờ, rồi bốn mục chi tiết ở hàng nút dưới cùng: Điểm, Đồ, Gem, Khu
function Part($n) { $o = Rect "Tempersmith board"; Tap ($o.X + @(31, 76, 119, 167)[$n]) ($o.Y + $o.H - 19) }; function Back { $o = Rect "Tempersmith board"; Tap ($o.X + 21) ($o.Y + 25); $o = Board { param($r) $r.W -lt 410 }; if ($o.W -ge 410) { Shot "error.png"; throw "Nut quay lai khong an" } }
Part 0; Start-Sleep 6; Shot "9-board-tree.png"; InGame "Muc Diem"
$o = Rect "Tempersmith board"; if ($o.H -lt 420) { Shot "error.png"; throw "Muc Diem khong co hinh cay" }
Back; Part 3; Shot "9-board-area.png"; InGame "Muc Khu"
Back; Part 2; Shot "9-board-gem.png"; InGame "Muc Gem"
Back; Part 1; Shot "9-board-gear.png"; InGame "Muc Do"
# Tìm nút chính màu đỏ trong một cửa sổ: trả về tâm của nó
function MainButton($r, [switch]$Last) { $rows = @(for ($y = 40; $y -lt $r.H - 12; $y += 3) { $y }); if ($Last) { [array]::Reverse($rows) }
  $i = New-Object Drawing.Bitmap $r.W, $r.H; [Drawing.Graphics]::FromImage($i).CopyFromScreen($r.X, $r.Y, 0, 0, $i.Size); $hot = { param($x, $y) if ($x -ge $r.W -or $y -ge $r.H) { return $false }; $c = $i.GetPixel($x, $y); $c.R -gt 112 -and $c.R -lt 185 -and $c.G -lt 60 -and $c.B -lt 52 -and $c.R - $c.G -gt 78 }
  foreach ($y in $rows) { for ($x = 8; $x -lt $r.W - 30; $x += 6) { if ((& $hot $x $y) -and (& $hot $x ($y + 5)) -and (& $hot ($x + 3) $y) -and (& $hot ($x + 6) $y) -and (& $hot ($x + 9) $y)) { return @(($r.X + $x + 12), ($r.Y + $y + $(if ($Last) { 1 } else { 8 }))) } } }
  Shot "error.png"; throw "Khong thay nut chinh"
}
# Nút Chép chuỗi lọc đồ ở vendor: chữ phải vào clipboard, bảng thu lại thành tin ngắn
Set-Clipboard -Value "chua chep"; $o = Rect "Tempersmith board"; $q = MainButton $o; Tap $q[0] $q[1]; $clip = Get-Clipboard; $f1 = Board { param($r) $r.H -le 220 }; "Da chep: $clip, bang: $($f1 | ConvertTo-Json -Compress)"; Shot "9-board-copied.png"
if ($clip -eq "chua chep" -or $clip -notmatch '^".+"$' -or $clip.Length -gt 250) { throw "Nut Chep khong dua duoc chu vao clipboard" }; if ($f1.H -gt 220) { throw "Chep xong bang phai thu lai" }; InGame "Nut Chep"
Start-Sleep 8; Key 0x73; $k = Board { param($r) $r.W -ge 380 }; "Bang mo bang F4: $($k | ConvertTo-Json -Compress)"; if ($k.W -lt 380) { Shot "error.png"; throw "F4 khong mo bang" }
Key 0x73; $k = Board { param($r) $r.W -le 60 }; if ($k.W -gt 60) { Shot "error.png"; throw "F4 khong thu bang" }
# Nhặt một Sceptre +4 Level Minion rồi bấm Ctrl+C: cạnh chuột phải hiện giá bán và cách craft thêm. Bấm nút thì trang trade mở ngay trên game
[void][W.U]::SetCursorPos(420, 330); $loot = "Item Class: Sceptres`r`nRarity: Rare`r`nDoom Call`r`nRattling Sceptre`r`n--------`r`nItem Level: 81`r`n--------`r`n+4 to Level of all Minion Skills`r`n+20% to Fire Resistance"
[W.U]::keybd_event(0x11, 0, 0, [UIntPtr]::Zero); [W.U]::keybd_event(0x43, 0, 0, [UIntPtr]::Zero); Set-Clipboard -Value $loot; Start-Sleep -Milliseconds 120; [W.U]::keybd_event(0x43, 0, 2, [UIntPtr]::Zero); [W.U]::keybd_event(0x11, 0, 2, [UIntPtr]::Zero)
Start-Sleep 14; $s1 = Rect "Tempersmith panel"; "Bang gia ban: $($s1 | ConvertTo-Json -Compress)"; Shot "9-sell-in-game.png"; if ($s1.X -lt 0) { throw "Bang gia ban khong hien" }; InGame "Soi mon trong game"
$q = MainButton $s1; Tap $q[0] $q[1]; Start-Sleep 9; $tr = Rect "Tempersmith trade"; "Trang trade: $($tr | ConvertTo-Json -Compress)"; Shot "9-trade-in-game.png"; if (-not $tr.Top -or $tr.X -lt 0) { throw "Trang trade khong mo canh game" }
[void][W.U]::PostMessage([W.U]::FindWindow([NullString]::Value, "Tempersmith trade"), 0x10, [IntPtr]::Zero, [IntPtr]::Zero); Start-Sleep 3; if ($p.HasExited) { throw "Dong trang trade lam tat ca app" }; if ([W.U]::FindWindow([NullString]::Value, "Tempersmith trade") -ne [IntPtr]::Zero) { throw "Trang trade khong dong" }; InGame "Dong trang trade"
[void][W.U]::SetCursorPos($scr.Width - 200, $scr.Height - 200); Start-Sleep 2
# Ctrl+C lên một chồng rune: giá theo giao dịch thật, kèm orb nên đổi
[void][W.U]::SetCursorPos(420, 330); [W.U]::keybd_event(0x11, 0, 0, [UIntPtr]::Zero); [W.U]::keybd_event(0x43, 0, 0, [UIntPtr]::Zero); Set-Clipboard -Value "Item Class: Augments`r`nRarity: Currency`r`nMasterwork Rune`r`n--------`r`nStack Size: 3/20"; Start-Sleep -Milliseconds 120; [W.U]::keybd_event(0x43, 0, 2, [UIntPtr]::Zero); [W.U]::keybd_event(0x11, 0, 2, [UIntPtr]::Zero)
Start-Sleep 3; $s2 = Rect "Tempersmith panel"; "Bang gia rune: $($s2 | ConvertTo-Json -Compress)"; Shot "9-price-in-game.png"; if ($s2.X -lt 0) { throw "Bang gia rune khong hien" }
[void][W.U]::SetCursorPos($scr.Width - 200, $scr.Height - 200); Start-Sleep 2
# Vào khu nguy hiểm: tin ngắn hiện ra rồi tự thu
Add-Content $log '2026/12/23 09:10:00 2000 2caa05ff [DEBUG Client 1] Generating level 80 area "MapBackwash" with seed 2'
Start-Sleep 3; $n = Rect "Tempersmith board"; "Canh bao khu: $($n | ConvertTo-Json -Compress)"; Shot "9-board-warning.png"; if ($n.W -lt 300 -or $n.H -gt 220) { throw "Canh bao khu khong hien dung" }
Start-Sleep 10; $n = Rect "Tempersmith board"; if ($n.W -gt 60) { throw "Canh bao khu khong tu thu lai" }
# Lên level: tin ngắn chỉ đúng điểm, và file dẫn đường trong game được ghi lại theo level mới
if (-not (Test-Path $guide)) { throw "Chua ghi file dan duong cho Build Planner" }; $g0 = Get-Content -Raw $guide | ConvertFrom-Json; "Dan duong trong game: $($g0.passives.Count) diem, $($g0.skills.Count) skill, $($g0.inventory_slots.Count) o do"; if ($g0.passives.Count -lt 50 -or -not $g0.skills.Count -or -not $g0.inventory_slots.Count) { throw "File dan duong thieu noi dung" }
Add-Content $log '2026/12/23 09:11:00 2100 2caa05ff [INFO Client 1] : Smith (Witch) is now level 86'
Start-Sleep 3; $n = Rect "Tempersmith board"; "Bao len level: $($n | ConvertTo-Json -Compress)"; Shot "9-board-level.png"; if ($n.W -lt 300) { throw "Len level khong bao" }
foreach ($i in 1..40) { $g1 = Get-Content -Raw $guide | ConvertFrom-Json; if ($g1.description -match "level 86" -and "$($g1.passives.additional_text)" -match "Take now") { break }; Start-Sleep 3 }; "Dan duong sau khi len level: $($g1.description)"; if ($g1.description -notmatch "level 86" -or "$($g1.passives.additional_text)" -notmatch "Take now") { Shot "error.png"; throw "File dan duong khong theo level moi" }
$n = Board { param($r) $r.W -le 60 }; if ($n.W -gt 60) { throw "Tin len level khong tu thu lai" }
# ---------- Giá loot trên màn hình ----------
$tags = "Tempersmith loot prices"; function Seen { [W.U]::IsWindowVisible([W.U]::FindWindow([NullString]::Value, $tags)) }
function Grab { $i = New-Object Drawing.Bitmap $scr.Width, $scr.Height; [Drawing.Graphics]::FromImage($i).CopyFromScreen(0, 0, 0, 0, $i.Size); $i }
[void][W.U]::SetCursorPos($scr.Width - 60, $scr.Height - 60); Key 0x72; Start-Sleep 3; if (Seen) { throw "Chua bat ma van chup man hinh khi bam F3" }
# Bật ngay trên bảng, ở mục Khu
Key 0x73; $o = Board { param($r) $r.W -ge 380 }; Part 3; Shot "9-loot-off.png"; $q = MainButton (Rect "Tempersmith board") -Last; Tap $q[0] $q[1]; Start-Sleep 2; Shot "9-loot-on.png"; Key 0x73; Start-Sleep 3; InGame "Bat xem gia loot"
[void][W.U]::SetCursorPos($scr.Width - 60, $scr.Height - 60); $was = Grab; Key 0x72; Start-Sleep 5; if (-not (Seen)) { Shot "error.png"; throw "Bam F3 khong hien gia loot" }; InGame "Xem gia loot"
$now = Grab; Shot "9-loot-prices.png"; $r = Rect $tags; "Lop gia loot: $($r | ConvertTo-Json -Compress)"; if (-not $r.Top) { throw "Lop gia khong nam tren game" }
# Cạnh phải của từng nhãn có giá phải có thẻ: đếm điểm ảnh khác trước
foreach ($l in (Get-Content -Raw "$env:LOOT.json" | ConvertFrom-Json)) { $hit = 0; $all = 0; for ($x = $l.x + $l.w + 14; $x -lt $l.x + $l.w + 44; $x += 2) { for ($y = $l.y + [int]($l.h * 0.35); $y -lt $l.y + $l.h * 0.65; $y += 2) { $all++; if ($was.GetPixel($x, $y) -ne $now.GetPixel($x, $y)) { $hit++ } } }
  "  $($l.t): $([int](100 * $hit / $all))%"; $want = $l.t -ne "Waypoint"; if (($hit / $all -gt 0.7) -ne $want) { Shot "error.png"; throw "The gia cua $($l.t) khong dung" } }
# Bắt đầu đi thì thẻ giá biến mất ngay, và không tự hiện lại
Key 0x57; if (Seen) { Shot "error.png"; throw "Di chuyen roi ma the gia con hien" }; Start-Sleep 3; if (Seen) { throw "The gia tu hien lai" }
# Không đụng gì thì tự ẩn sau vài giây
Key 0x72; Start-Sleep 4; if (-not (Seen)) { throw "Lan bam thu hai khong hien gia" }; Start-Sleep 9; if (Seen) { throw "The gia khong tu an" }
Key 0x73; Start-Sleep 1; Shot "9-loot-board.png"; Key 0x73
# Kéo thẻ sang mép phải
[void][W.U]::SetCursorPos($n.X + 18, $n.Y + 60); Start-Sleep -Milliseconds 150; [W.U]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 300
foreach ($q in 1..10) { [void][W.U]::SetCursorPos($n.X + 18 + $q * ($scr.Width - 60) / 10, 300 + $q * 10); Start-Sleep -Milliseconds 60 }; [W.U]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep 1
$r = Rect "Tempersmith board"; "Keo sang phai: $($r | ConvertTo-Json -Compress)"; Shot "9-board-right.png"; if ($r.X + $r.W -ne $scr.Width -or $r.W -gt 60) { throw "Keo the sang mep phai khong duoc" }
# Rời game: bảng biến mất
Stop-Process $game; Start-Sleep 3; $r = Rect "Tempersmith board"; if ($r.X -gt -30000) { Shot "error.png"; throw "Dong game roi ma bang con hien" }
# Trang Map: cho nhân vật đi thử map ngẫu nhiên
Go nhanvat map 14; Shot "10-map.png"
# Lấy nhân vật theo tên account: mở trang hồ sơ (trang giả), đọc danh sách, đóng lại; bấm Lấy, bấm Copy PoB code trên trang, app tự nhận
Click 947 60 1; Click 250 108 3; Shot "11-chars.png"; Click 575 299 1; Start-Sleep 9; Shot "11-account.png"
$st = Get-Content -Raw "$env:APPDATA\Tempersmith\state.json" | ConvertFrom-Json; if ($st.roster.poe2.list[0].name -ne "Bua_Thu") { Shot "error.png"; throw "Khong doc duoc danh sach nhan vat" }; "Account $($st.account): $($st.roster.poe2.list.Count) nhan vat"
if ([W.U]::FindWindow([NullString]::Value, "Tempersmith poe.ninja") -ne [IntPtr]::Zero) { throw "Doc xong danh sach ma cua so chua dong" }
$q = MainButton (Rect) -Last; Tap $q[0] $q[1]; Start-Sleep 7; Shot "11-profile.png"
$w = [W.U]::GetForegroundWindow(); if ($w -eq [W.U]::FindWindow([NullString]::Value, "Tempersmith")) { Shot "error.png"; throw "Trang nhan vat khong mo" }; $r = New-Object W.U+RECT; [void][W.U]::GetWindowRect($w, [ref]$r)
$q = MainButton ([pscustomobject]@{ X = $r.L; Y = $r.T; W = $r.R - $r.L; H = $r.B - $r.T }); Tap $q[0] $q[1]; Start-Sleep 8; Shot "11-imported.png"
$st = Get-Content -Raw "$env:APPDATA\Tempersmith\state.json" | ConvertFrom-Json; $c = $st.chars | Where-Object { $_.ign -eq "Bua_Thu" }; if (-not $c -or -not $c.code) { Shot "error.png"; throw "Bam Copy PoB code ma app khong nhan" }; "Da nhap $($c.name), level $($c.level), league $($c.from.title)"
# Chọn một build rồi bấm Chơi build này: file trong game đổi thành đường đi từ level 1, và nhân vật mới lên level thì app biết
Go dung '' 5; $q = MainButton (Rect); Tap $q[0] $q[1]; foreach ($i in 1..40) { Start-Sleep 2; $g2 = Get-Content -Raw $guide | ConvertFrom-Json; if ($g2.description -match "from level 1") { break } }; Start-Sleep 2; Shot "12-play-build.png"
$low = @($g2.passives | Where-Object { $_.level_interval -and $_.level_interval[0] -le 5 }); "Choi tu level 1: $($g2.description) $($g2.passives.Count) diem, $($low.Count) diem truoc level 6, $($g2.skills.Count) skill"; if ($g2.description -notmatch "from level 1" -or $low.Count -lt 3 -or $g2.skills.Count -lt 1) { Shot "error.png"; throw "Chua ghi duong di tu level 1" }
$st = Get-Content -Raw "$env:APPDATA\Tempersmith\state.json" | ConvertFrom-Json; $c = $st.chars | Where-Object { $_.id -eq $st.native.id }; Add-Content $log "2026/12/23 09:20:00 2200 2caa05ff [INFO Client 1] : Tan_Thu ($($c.cls)) is now level 2"; Start-Sleep 4; Shot "12-play-level2.png"
$st = Get-Content -Raw "$env:APPDATA\Tempersmith\state.json" | ConvertFrom-Json; $c = $st.chars | Where-Object { $_.id -eq $st.native.id }; "Dang choi: $($c.run.name) level $($c.run.level)"; if ($c.run.level -ne 2) { Shot "error.png"; throw "Nhan vat moi len level ma app khong biet" }
Stop-Process $web
Stop-Process $p
"OK"
