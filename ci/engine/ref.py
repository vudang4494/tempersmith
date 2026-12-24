# Chạy Path of Building gốc, mã chưa sửa, bằng LuaJIT trên hai nhân vật thử, ghi số chuẩn để test so với bộ máy trong app.
# python3 ci/engine/ref.py <poe1|poe2> <bản clone Path of Building>     cần: pip install lupa
import json, os, sys
import lupa.luajit21 as lj
GAME, ROOT = sys.argv[1], os.path.abspath(sys.argv[2]); TEST = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'test'); NAME, MAIN = ('witch', 5) if GAME == 'poe2' else ('elementalist', 1)
UNIQUE = [('Body Armour', 'Cloak of Defiance'), ('Gloves', 'Doedre\'s Tenure'), ('Belt', 'Headhunter')] if GAME == 'poe2' else [('Weapon 1', 'Marohi Erqi'), ('Weapon 1', 'Storm Cloud'), ('Body Armour', 'Belly of the Beast'), ('Gloves', 'Doedre\'s Tenure')]
FILE = os.path.join(TEST, NAME); FILE = os.path.abspath(FILE); os.chdir(f'{ROOT}/src'); L = lj.LuaRuntime(unpack_returned_tuples=True, encoding='latin-1')
L.execute(r'''package.path = "?.lua;../runtime/lua/?.lua;../runtime/lua/?/init.lua;" .. package.path
arg = {}
local function rd(n) local f = assert(io.open(n, 'rb')); local s = f:read('*a'); f:close(); return (s:gsub('^\239\187\191', ''):gsub('^#[^\n]*', '--')) end
function loadfile(n) local ok, s = pcall(rd, n); if not ok then return nil, s end; return loadstring(s, '@' .. n) end
function dofile(n) return assert(loadfile(n))() end
package.preload["lua-utf8"] = function() local u = setmetatable({}, {__index = string}); u.char = string.char; u.next = function(s, i, o) return i + (o or 1) end; u.offset = function(s,i) return i end; return u end
''')
L.execute(open('HeadlessWrapper.lua', encoding='latin-1').read().replace('#@\n', '', 1)); L.execute('Deflate = function() return "" end')
# Mặc hẳn hay tháo hẳn món đồ rồi để Path of Building tính lại từ đầu, như người chơi làm
L.execute(r'''local KEYS = {'Life','EnergyShield','Spirit','Armour','Evasion','FireResist','ColdResist','LightningResist','ChaosResist','FireResistOverCap','ColdResistOverCap','LightningResistOverCap','PhysicalMaximumHitTaken','FireMaximumHitTaken','ColdMaximumHitTaken','LightningMaximumHitTaken','ChaosMaximumHitTaken','TotalEHP','Str','Dex','Int','ReqStr','ReqDex','ReqInt','Mana','CombinedDPS'}
local function pack(o) local r = {}; for _, k in ipairs(KEYS) do if o[k] then r[k] = o[k] end end; if o.Minion then r.mdps = o.Minion.CombinedDPS end; return r end
function T_open(x, main) loadBuildFromXML(x, 'x'); build.mainSocketGroup = main; CF, BASE = build.calcsTab.calcs.getMiscCalculator(build); return pack(BASE) end
local function full() build.itemsTab:PopulateSlots(); build.modFlag = true; build.buildFlag = true; runCallback('OnFrame'); build.calcsTab:BuildOutput(); return pack(build.calcsTab.mainOutput) end
local function wear(slot, it) if it then build.itemsTab:AddItem(it, true); build.itemsTab.slots[slot]:SetSelItemId(it.id) else build.itemsTab.slots[slot]:SetSelItemId(0) end; return full() end
function T_none(slot) return wear(slot) end
function T_unique(slot, name) for _, X in pairs(data.uniques) do for _, raw in pairs(X) do if type(raw) == 'string' and raw:match('^%s*([^\n]+)') == name then local it = new('Item'):Item(raw, 'UNIQUE', true); if it.base.armour or it.base.weapon then it.quality = 20 end; it:BuildAndParseRaw(); return wear(slot, it) end end end; error('không có ' .. name) end
function T_item(slot, raw) local it = new('Item'):Item(raw); assert(it.base); return wear(slot, it) end''')
G = L.globals(); fresh = lambda: G.T_open(open(f'{FILE}.xml', encoding='latin-1').read(), MAIN); again = lambda f, *a: (fresh(), f(*a))[1]; old = json.load(open(f'{FILE}.json')); T = lambda t: {k: v for k, v in sorted(dict(t).items())}
out = {'base': T(fresh()), 'none': {s: T(again(G.T_none, s)) for s in old['none']}, 'belt': old['belt'], 'swap': T(again(G.T_item, 'Belt', old['belt'])), 'unique': {n: {'slot': s, **T(again(G.T_unique, s, n))} for s, n in UNIQUE}}
moved = [k for k, v in out['base'].items() if abs(v - old['base'].get(k, 0)) > 1e-6 * max(1, abs(v))]; json.dump(out, open(f'{FILE}.json', 'w'), indent=0); print(GAME, 'số chuẩn mới, khác bản trước:', ', '.join(moved) or 'không')
