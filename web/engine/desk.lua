-- Giao diện gốc của Path of Building chạy trong app. boot.lua đã nạp chương trình với các hàm vẽ rỗng; ở đây nối nó với màn hình, chuột, phím, file và mạng qua desk-worker.js.
-- host_ask(câu hỏi) là cửa duy nhất ra ngoài: dòng đầu là tên việc, phần còn lại là dữ liệu.
local ask = function(op, ...) return host_ask(table.concat({ op, ... }, '\n')) end
host_draw()
local T0, CX, CY, KEYS = os.clock(), 0, 0, {}
GetTime = function() return math.floor((os.clock() - T0) * 1000) end
GetCursorPos = function() return CX, CY end
IsKeyDown = function(k) return KEYS[k] == true or #k == 1 and KEYS[k:lower()] == true end
SetCursorPos, ShowCursor, SetForeground, SetClearColor = function() end, function() end, function() end, function() end
Copy = function(t) ask('copy', t) end
Paste = function() return ask('paste') end
OpenURL = function(u) ask('url', u) end
SpawnProcess = function() end
Inflate = function(d) return ask('inflate', d) end
Deflate = function(d, gz) return ask(gz and 'gzip' or 'deflate', d) end
Exit, Restart = function() end, function() end
do -- hình: số hiệu xin lần đầu vẽ
  local C = getmetatable(NewImageHandle()); local cls = C.__index
  C.__index = function(h, k) if k == 1 then local f = rawget(h, 'file'); if not f then return nil end; local n = tonumber(ask('tex', f)); rawset(h, 1, n); return n end; return cls[k] end
  local size = C.ImageSize; C.ImageSize = function(h) local w, t = size(h); if w == 1 and h.file then local r = ask('size', h.file); if r then local a, b = r:match('(%d+) (%d+)'); w, t = tonumber(a), tonumber(b) end end; return w, t end
  local load = C.Load; C.Load = function(h, f, ...) rawset(h, 1, nil); return load(h, f, ...) end
  C.IsLoading, C.IsValid = function() return false end, function(h) return h.file ~= nil end
end
-- File: thư mục của người dùng nằm ở /pob/, còn lại đọc từ gói
local env = os.getenv; os.getenv = function(k) if k == 'USERPROFILE' then return '/pob' end; return env and env(k) end
local packed, mine = io.open, function(n) n = n:gsub('\\', '/'):gsub('//+', '/'):gsub('^/pob/Documents/My Games/Path of Exile 2/BuildPlanner', '/pob/BuildPlanner'); return n:sub(1, 5) == '/pob/' and n or nil end
function io.open(name, mode)
  local p = mine(name); if not p then return packed(name, mode) end; mode = mode or 'r'
  if mode:find('[wa]') then
    local buf, F = { mode:find('a') and ask('read', p) or '' }, {}
    function F:write(...) for i = 1, select('#', ...) do buf[#buf + 1] = tostring((select(i, ...))) end; return self end
    function F:flush() end; function F:seek() return 0 end
    function F:close() if buf then local e = ask('write', p, table.concat(buf)); buf = nil; if e and e ~= '' then return nil, e end end; return true end
    return F
  end
  local s = ask('read', p); if not s then return nil, name .. ': No such file or directory', 2 end
  local at, F = 1, {}
  function F:read(k) k = tostring(k or '*l'):gsub('^%*', ''); if k:sub(1, 1) == 'a' then local r = s:sub(at); at = #s + 1; return r end; local n = tonumber(k); if n then if at > #s then return nil end; local r = s:sub(at, at + n - 1); at = at + n; return r end; if at > #s then return nil end; local e = s:find('\n', at, true) or #s + 1; local r = s:sub(at, e - 1); at = e + 1; return r end
  function F:lines() return function() return self:read('l') end end
  function F:seek(w, o) if w == 'end' then at = #s + 1; return #s end; at = (w == 'cur' and at or 1) + (o or 0); return at - 1 end
  function F:write() return nil, 'read only' end; function F:close() end
  return F
end
os.remove = function(n) local e = ask('remove', mine(n) or n); if e and e ~= '' then return nil, e end; return true end
os.rename = function(a, b) local e = ask('rename', mine(a) or a, mine(b) or b); if e and e ~= '' then return nil, e end; return true end
MakeDir = function(p) local e = mine(p) and ask('mkdir', mine(p)); if e and e ~= '' then return nil, e end; return true end
RemoveDir = function(p) local e = mine(p) and ask('rmdir', mine(p)); if e and e ~= '' then return nil, e end; return true end
function NewFileSearch(spec, dirs)
  local p = mine(spec); local s = p and ask('list', dirs and 'd' or 'f', p); if not s or s == '' then return nil end
  local L, i = {}, 1; for a, b, c in s:gmatch('([^\t\n]+)\t(%d+)\t(%d+)') do L[#L + 1] = { a, tonumber(b), tonumber(c) } end; if not L[1] then return nil end
  return { NextFile = function() i = i + 1; return L[i] ~= nil end, GetFileName = function() return L[i][1] end, GetFileSize = function() return L[i][2] end, GetFileModifiedTime = function() return L[i][3] end }
end
GetUserPath = function() return '/pob' end
-- Mạng: chỉ tải mã build từ các trang chia sẻ. App tự lo bản mới; trang trade mở bằng trình duyệt chứ không gọi máy.
local waiting, nid = {}, 0
function launch:DownloadPage(url, callback, params) nid = nid + 1; waiting[nid] = callback; ask('fetch', tostring(nid), url, params and params.header or '', '', params and params.body or '') end
function desk_fetched(s) local id, bad, body = s:match('^(%d+)\n([^\n]*)\n(.*)$'); local f = waiting[tonumber(id)]; waiting[tonumber(id)] = nil; if f then local e = PCall(f, { header = '', body = body }, bad ~= '' and bad or nil); if e then launch:ShowErrMsg('In download callback: %s', e) end end; return '' end
function launch:CheckForUpdate() end
main = launch.main; launch.devMode = false; main.toastMessages = {}; if ToastNotification then ToastNotification:Clear(true) end
do local C = main.controls; C.checkUpdate.shown = false; C.applyUpdate.shown = false end
main:ChangeUserPath('/pob/', true); main.showPublicBuilds = false
-- Việc chuột phím từ trang. Mỗi dòng một việc.
-- Giao diện xử lý phím lúc vẽ, nên phím nào vừa nhấn trong khung này thì giữ trạng thái tới hết khung, kể cả khi đã nhả.
local new, late = {}, {}; local function off(k) if new[k] or (k == 'CTRL' or k == 'SHIFT' or k == 'ALT') and next(new) then late[#late + 1] = k else KEYS[k] = nil end end
function desk_input(s)
  for op, a, b in s:gmatch('(%a+) ?([^ \n]*) ?([^\n]*)') do
    if a == 'SPACE' then a = ' ' end
    if op == 'move' then CX, CY = tonumber(a), tonumber(b)
    elseif op == 'down' then KEYS[a] = true; if a:sub(-6) ~= 'BUTTON' then new[a] = true end; runCallback('OnKeyDown', a, b == '2')
    elseif op == 'up' then off(a); runCallback('OnKeyUp', a)
    elseif op == 'hold' then KEYS[a] = true
    elseif op == 'free' then off(a)
    elseif op == 'char' then runCallback('OnChar', a:gsub('%x%x', function(h) return string.char(tonumber(h, 16)) end), nil)
    elseif op == 'blur' then for k in pairs(KEYS) do KEYS[k] = nil; runCallback('OnKeyUp', k) end end
  end
  return ''
end
-- Một khung hình. Trả '1' khi còn việc chạy dở nên cần vẽ tiếp ngay.
function desk_frame() runCallback('OnFrame'); for i = 1, #late do KEYS[late[i]] = nil; late[i] = nil end; for k in pairs(new) do new[k] = nil end; local b = main.modes.BUILD; local ct = main.mode == 'BUILD' and b.calcsTab; return (next(main.onFrameFuncs) or main.newMode or (main.toastMessages or {})[1] and (main.toastMode == 'SHOWING' or main.toastMode == 'HIDING') or (ct and ct.powerBuilder)) and '1' or '0' end
-- Đổi loadout: Path of Building xét tay trái bằng cây cũ, nên sang mốc vừa có Giant's Blood là khiên của mốc đó bị tháo mất. Tính lại với cây mới rồi đeo lại đúng món của bộ đồ đó.
do local B = main.modes.BUILD; local was = B.SetActiveLoadout
  if was then function B:SetActiveLoadout(l)
    local set, keep = l and self.itemsTab.itemSets[l.itemSetId], {}; for _, n in ipairs({ 'Weapon 2', 'Weapon 2 Swap', 'Weapon 2 Set 3' }) do local s = set and set[n]; if s and (s.selItemId or 0) ~= 0 then keep[n] = s.selItemId end end
    was(self, l); if not next(keep) then return end; self.calcsTab:BuildOutput()
    for n, id in pairs(keep) do local s = self.itemsTab.slots[n]; if s and s.selItemId == 0 and self.itemsTab.items[id] and self.itemsTab:IsItemValidForSlot(self.itemsTab.items[id], n) then s:SetSelItemId(id); s:Populate(); self.buildFlag = true end end
  end end
end
return 'ok'
