-- Soi build: gom sự thật từ Path of Building để check.js suy ra chỗ sai. Phần nhanh đọc kết quả có sẵn; phần từng skill phải tính lại nên gọi riêng từng lần một.
local J = require('dkjson')
local num = function(v) if type(v) ~= 'number' or v ~= v or v > 1e12 or v < -1e12 then return nil end; return v end
local plain = function(s) return s and StripEscapes(tostring(s)):gsub(':%s*$', '') or nil end
local KEEP = { 'Life', 'LifeUnreserved', 'Mana', 'ManaUnreserved', 'EnergyShield', 'Ward', 'Spirit', 'SpiritUnreserved', 'Armour', 'Evasion', 'BlockChance', 'Str', 'Dex', 'Int', 'ReqStr', 'ReqDex', 'ReqInt', 'Omni', 'ReqOmni', 'ReqStrItem', 'ReqDexItem', 'ReqIntItem', 'FireResist', 'ColdResist', 'LightningResist', 'ChaosResist', 'FireResistMax', 'ColdResistMax', 'LightningResistMax', 'ChaosResistMax', 'FireResistTotal', 'ColdResistTotal', 'LightningResistTotal', 'ManaRegenRecovery', 'LifeRegenRecovery', 'PhysicalMaximumHitTaken', 'FireMaximumHitTaken', 'ColdMaximumHitTaken', 'LightningMaximumHitTaken', 'ChaosMaximumHitTaken', 'TotalEHP', 'CharmLimit' }
local function points(o)
  local S = build.spec; local used, asc, _, sockets, a, b, c = S:CountAllocNodes(); local M = build.calcsTab.mainOutput or {}; local extra, L = o.ExtraPoints or M.ExtraPoints or 0, build.characterLevel or 1
  if not a then local done = L >= 68; return { used = used, max = L - 1 + (done and 23 or 0) + extra, sure = done, asc = asc, ascMax = L >= 75 and 8 or nil, sockets = sockets } end
  -- Weapon Mastery của Master at Arms nằm trong danh sách của từng weapon set nhưng không tốn điểm
  local F = { 0, 0, 0 }; for _, n in pairs(S.allocNodes) do if n.ascendancyName and F[n.allocMode or 0] then F[n.allocMode] = F[n.allocMode] + 1 end end; a, b, c = a - F[1], b - F[2], c and c - F[3]
  local top = math.max(a, b, c or 0); local spent = used - (a + b + (c or 0)) + top; local done = L >= 65; local W = { a, b, c }
  return { used = spent, max = L - 1 + (done and (build.maxWeaponSets or 24) or 0) + extra, sure = done, asc = asc, ascMax = L >= 75 and 8 or nil, sockets = sockets, sets = W, setMax = (build.maxWeaponSets or 24) + (o.PassivePointsToWeaponSetPoints or M.PassivePointsToWeaponSetPoints or 0) }
end
-- Gem ghi level cao hơn mức nhân vật cắm được: trong game không gắn vào được, nên mọi con số đều cao hơn thật
local function tooHigh(g) local r = {}; for _, s in ipairs(g.gemList) do local d = s.gemData; local L = d and d.grantedEffect and d.grantedEffect.levels; local q = L and L[s.level]; if q and (q.levelRequirement or 0) > build.characterLevel then local n = s.level; while n > 1 and L[n] and (L[n].levelRequirement or 0) > build.characterLevel do n = n - 1 end; r[#r + 1] = { name = s.nameSpec, lv = s.level, need = q.levelRequirement, top = n } end end; return #r > 0 and r or nil end
local function supports(g)
  local r = {}; for j, x in ipairs(g.gemList) do local e = x.gemData and x.gemData.grantedEffect or x.grantedEffect
    if x.enabled and e and e.support then local d = x.displayEffect or x; local L = e.levels and (e.levels[x.level] or e.levels[1]) or {}; r[#r + 1] = { j = j, name = e.name, mult = num(L.manaMultiplier), over = d.superseded and true or nil, idle = (d.isSupporting == nil or next(d.isSupporting) == nil) and #(g.displaySkillList or {}) > 0 and not d.superseded and true or nil } end end; return r
end
-- Tính lại nhân vật với skill i đang đo, mọi thứ khác giữ nguyên
local function run() local C = build.calcsTab.calcs; local env = C.initEnv(build, 'CALCULATOR', {}); env.triggerSourceCache = {}; C.perform(env); return env end
local function dps() local e = run(); local m = e.minion and e.minion.output; return (num(e.player.output.CombinedDPS) or 0) + (m and num(m.CombinedDPS) or 0) end
function AUDIT()
  local o, T = build.calcsTab.mainOutput or {}, build.itemsTab; if not __DESK then build.calcsTab.calcs.initEnv(build, 'MAIN'); o = run().player.output end; local out = { level = build.characterLevel, cls = build.spec.curClassName, asc = build.spec.curAscendClassName, points = points(o), stats = {}, groups = {}, gear = {}, assume = {}, warn = {}, main = build.mainSocketGroup, conds = nil }
  for _, k in ipairs(KEEP) do out.stats[k] = num(o[k]) end
  for i, g in ipairs(build.skillsTab.socketGroupList) do local act; for _, s in ipairs(g.displaySkillList or {}) do if not act and not (s.activeEffect.grantedEffect.support) then act = s end end
    if act and g.enabled and g.slotEnabled ~= false then local t = act.skillTypes or {}; out.groups[#out.groups + 1] = { i = i, name = act.activeEffect.grantedEffect.name, item = g.source ~= nil or nil, aura = (t[SkillType.HasReservation] or SkillType.Persistent and t[SkillType.Persistent]) and true or nil, sup = supports(g), high = tooHigh(g), off1 = g.set1 == false or nil, off2 = g.set2 == false or nil, off3 = g.set3 == false or nil, level = act.activeEffect.srcInstance and act.activeEffect.srcInstance.level } end end
  for name, s in pairs(T.slots) do local it = T.items[s.selItemId]; if not s.inactive and not s.nodeId and type(name) == 'string' then local e = { slot = name, on = it and true or nil }; if it then e.name = it.name; local n, f = it.itemSocketCount or 0, 0; for _, q in ipairs(it.runes or {}) do if q and q ~= 'None' then f = f + 1 end end; if n > f and it.runes then e.empty = n - f end; local w = it.base and data.weaponTypeInfo[it.base.type]; if name == 'Weapon 1' and w and w.oneHand then e.one = true end; if it.rarity == 'RARE' or it.rarity == 'MAGIC' then e.raw = it:BuildRaw() end end; out.gear[#out.gear + 1] = e end end
  local bare = 0; for id, n in pairs(build.spec.allocNodes) do if n.type == 'Socket' then local s = T.sockets and T.sockets[id]; if s and not T.items[s.selItemId] then bare = bare + 1 end end end; out.bare = bare
  local cfg = build.configTab; local set = cfg.configSets and cfg.configSets[cfg.activeConfigSetId]; local inp = set and set.input or cfg.input or {}; local opts = LoadModule('Modules/ConfigOptions')
  for _, v in ipairs(opts) do if v.var and v.label then local x = inp[v.var]; if x ~= nil and x ~= false and x ~= 0 and x ~= '' and (v.type == 'check' or v.type == 'count' or v.type == 'integer' or v.type == 'countAllowZero') and x ~= v.defaultState and (v.var:find('^condition') or v.var:find('^multiplier') or v.var:find('^buff') or v.var:find('^use') or v.var:find('^override')) then out.assume[#out.assume + 1] = { v = v.var, n = plain(type(v.label) == 'function' and v.label() or v.label), x = x ~= true and num(x) or nil } end end end
  local boss = inp.enemyIsBoss; out.boss = type(boss) == 'string' and boss or nil
  if build.controls and build.controls.warnings then for _, l in ipairs(build.controls.warnings.lines or {}) do out.warn[#out.warn + 1] = plain(l) end end
  return J.encode(out)
end
-- Một skill: giá dùng, tốc độ, hút và hồi. Trả nguyên trạng ngay cả khi lỗi.
function AUDIT_SKILL(s)
  local i, was = tonumber(s), build.mainSocketGroup; build.mainSocketGroup = i
  local ok, r = pcall(function() local o, out = run().player.output, { i = i }
    for _, k in ipairs({ 'ManaCost', 'LifeCost', 'ESCost', 'RageCost', 'ManaPerSecondCost', 'LifePerSecondCost', 'Speed', 'Cooldown', 'ManaUnreserved', 'LifeUnreserved', 'ManaRegenRecovery', 'ManaLeechGainRate', 'ManaOnHitRate', 'LifeLeechGainRate', 'LifeRegenRecovery', 'CombinedDPS', 'AverageDamage', 'HitChance' }) do out[k] = num(o[k]) end; return out end)
  build.mainSocketGroup = was; if not ok then return J.encode({ i = i, bad = tostring(r):sub(1, 200) }) end; return J.encode(r)
end
-- Damage của skill chính khi bỏ đúng một thứ: 'base', 'cfg tên' (một giả định ở tab Configuration) hoặc 'gem bộ số' (một support).
function AUDIT_IF(s)
  local kind, a, b = s:match('^(%a+) ?(%S*) ?(%S*)$'); local undo; local f1, f2 = build.buildFlag, build.modFlag
  if kind == 'cfg' then local cfg = build.configTab; local set = cfg.configSets and cfg.configSets[cfg.activeConfigSetId]; local inp = set and set.input or cfg.input; local was = inp[a]; inp[a] = nil; cfg:BuildModList(); undo = function() inp[a] = was; cfg:BuildModList() end
  elseif kind == 'gem' then local g = build.skillsTab.socketGroupList[tonumber(a)].gemList[tonumber(b)]; local was = g.enabled; g.enabled = false; undo = function() g.enabled = was end end
  local ok, r = pcall(dps); if undo then undo() end; build.buildFlag, build.modFlag = f1, f2; if not ok then return '{}' end; return J.encode({ dps = r })
end
return 'ok'
