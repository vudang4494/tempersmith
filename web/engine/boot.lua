-- Chuẩn bị môi trường cho Path of Building chạy không giao diện trên Lua 5.2: file đọc từ gói dữ liệu trong bộ nhớ.
package.path = "?.lua;../runtime/lua/?.lua;../runtime/lua/?/init.lua"
arg = {}; __E = {}
print = function(...) local t = {...}; for i = 1, select('#', ...) do t[i] = tostring(t[i]) end; local s = table.concat(t, '\t'); if not s:find('missing node') and not s:find('not found...', 1, true) then host_log(s) end end
jit = { opt = { start = function() end }, version = 'none', os = 'Other', arch = 'wasm', status = function() return false end, off = function() end, on = function() end, flush = function() end }
function setfenv(f, t) local i = 1; while true do local n = debug.getupvalue(f, i); if n == '_ENV' then debug.upvaluejoin(f, i, function() return t end, 1); break elseif not n then break end; i = i + 1 end; return f end
function getfenv() return _G end
io = { stdout = { write = function(_, ...) host_log(table.concat({...})) end }, stderr = { write = function() end }, read = function() end, write = function(...) host_log(table.concat({...})) end }
function io.open(name, mode)
  if (mode or 'r'):find('[wa]') then return nil, 'read only' end
  local s = host_read(name); if not s then return nil, name .. ': No such file or directory', 2 end; local at = 1
  local F = {}
  function F:read(k) k = tostring(k or '*l'):gsub('^%*', ''); if k:sub(1, 1) == 'a' then local r = s:sub(at); at = #s + 1; return r end; if at > #s then return nil end; local e = s:find('\n', at, true) or #s + 1; local r = s:sub(at, e - 1); at = e + 1; return r end
  function F:lines() return function() return self:read('l') end end
  function F:seek(w, o) if w == 'end' then return #s end; at = (o or 0) + 1; return at - 1 end
  function F:close() s = '' end
  return F
end
function io.lines(n) return assert(io.open(n)):lines() end
-- Lối tắt cho vài phép so cờ được gọi hàng triệu lần mỗi phút: đa số dòng mod không có cờ nào, và bản này không có trình biên dịch LuaJIT để tự bỏ qua. Kết quả y hệt; không thấy đúng câu cần thay thì để nguyên.
local function quick(n, s)
  if n:find('Classes/Mod', 1, true) then return (s:gsub('band%(flags, mod%.flags%) == mod%.flags and MatchKeywordFlags%(keywordFlags, mod%.keywordFlags%)', '(mod.flags == 0 or band(flags, mod.flags) == mod.flags) and (mod.keywordFlags == 0 or MatchKeywordFlags(keywordFlags, mod.keywordFlags))')) end
  if __DESK and n:find('Modules/Main.lua', 1, true) then return (s:gsub('pairsYield%(%{%}%)', 'pairsYield(data.uniques)', 1):gsub('pairsYield%(%{%}%)', 'pairsYield(data.rares)', 1)) end -- giao diện đầy đủ có danh sách mọi món Unique và Rare mẫu
  if n:find('Data/Global.lua', 1, true) then s = s:gsub('local function and2%(a, b%)', '%0 if a == 0 or b == 0 then return 0 end if a > 0 and b > 0 and a < 0x80000000 and b < 0x80000000 then return bit_band(a, b) end ') end
  return s
end
function loadfile(n) local s = host_read(n); if not s then return nil, 'cannot open ' .. n end; return load(quick(n, s), '@' .. n) end
function dofile(n) return assert(loadfile(n))() end
package.preload['lua-utf8'] = function() local u = setmetatable({}, { __index = string }); u.next = function(s, i, o) return i + (o or 1) end; u.offset = function(s, i) return i end; return u end
table.insert(package.searchers, 2, function(name) for p in package.path:gmatch('[^;]+') do local f = p:gsub('%?', (name:gsub('%.', '/'))); local s = host_read(f); if s then return assert(load(s, '@' .. f)), f end end return '\n\tkhông có ' .. name end)
-- Để vẽ lại đúng cây của Path of Building: nhớ tên từng hình và trả đúng kích thước (art.lua do ci/engine/art.py ghi vào gói)
do local plain, ART = dofile, host_read('art.lua'); ART = ART and load(ART, '@art.lua')() or {}; __E.art = ART
  function dofile(n) local r = plain(n); if n:find('_SimpleGraphic', 1, true) then local C = getmetatable(NewImageHandle()); C.Load = function(h, f) h.valid = true; local g = f:gsub('^TreeData/', 'TreeData/' .. (ART.version or '') .. '/', 1); h.file = not ART[f] and ART[g] and g or f end; C.ImageSize = function(h) local z = ART[h.file]; if z then return z[1], z[2] end; return 1, 1 end end; return r end
  plain('HeadlessWrapper.lua'); dofile = plain end
Deflate = function() return '' end
if not __DESK then -- món Unique: tìm trong dữ liệu khi cần
  local M, by = __mainObject__.main, {}
  for _, L in pairs(data.uniques) do for _, raw in pairs(L) do local a, b = raw:match('^%s*([^\n]+)\n([^\n]+)'); if a then by[a .. ', ' .. b] = raw end end end
  if M and M.uniqueDB then setmetatable(M.uniqueDB.list, { __index = function(t, k) local raw = by[k]; if not raw then return end; by[k] = nil; local it = new('Item'):Item(raw, 'UNIQUE', true); if it.base then rawset(t, k, it); return it end end }) end
end
if not build then error(__mainObject__ and __mainObject__.promptMsg or 'Path of Building không khởi động được') end
return 'ok'
