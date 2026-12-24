-- Cố vấn: hỏi Path of Building "đổi cái này thì sao" trên đúng nhân vật đang nạp. Vào ra bằng JSON.
local json = require('dkjson')
collectgarbage('setpause', 110); collectgarbage('setstepmul', 400) -- dọn rác sớm: game đang chạy cần RAM hơn app, đo thấy không chậm đi
local STAT = { 'Life', 'EnergyShield', 'Mana', 'Spirit', 'Armour', 'Evasion', 'Ward', 'TotalEHP', 'PhysicalMaximumHitTaken', 'FireMaximumHitTaken', 'ColdMaximumHitTaken', 'LightningMaximumHitTaken', 'ChaosMaximumHitTaken', 'Str', 'Dex', 'Int', 'ReqStr', 'ReqDex', 'ReqInt', 'EffectiveMovementSpeedMod', 'SpiritUnreserved', 'ManaUnreserved', 'LifeUnreserved' }
local SLOTS = { 'Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Belt', 'Amulet', 'Ring 1', 'Ring 2' }
local CF
local function num(v) if type(v) ~= 'number' or v ~= v then return 0 end; if v > 1e12 then return 1e12 end; return v end
local function heal(o) return num(o.LifeRegenRecovery) + num(o.LifeLeechGainRate) + num(o.LifeRecoupRecoveryAvg) + num(o.EnergyShieldRegenRecovery) + num(o.EnergyShieldLeechGainRate) + num(o.EnergyShieldRecoupRecoveryAvg) end
local function pack(o)
  local r = {}; for _, k in ipairs(STAT) do r[k] = num(o[k]) end
  for _, e in ipairs({ 'Fire', 'Cold', 'Lightning', 'Chaos' }) do r[e] = num(o[e .. 'Resist']) + num(o[e .. 'ResistOverCap']); r[e .. 'Max'] = num(o[e .. 'Resist']) end
  r.dps = num(o.Minion and o.Minion.CombinedDPS or o.CombinedDPS); r.heal = heal(o); return r
end
local function calc(over, fast) return pack(CF(over or {}, false, nil, fast)) end
local function fresh() return build.calcsTab.calcs.getMiscCalculator(build) end
local function reset() CF = fresh() end
local function worn(slot) local s = build.itemsTab.slots[slot]; return s and build.itemsTab.items[s.selItemId] end
local function make(raw) local it = new('Item'):Item(raw); if not it.base then error('không nhận ra loại đồ của món này') end; return it end
local function setRunes(it, names) it.itemSocketCount = #names; it.sockets = {}; for i = 1, #names do it.sockets[i] = { group = i } end; it.runes = names; it:UpdateRunes() end

-- Bản sao của món đang mặc với Quality, rune, dòng khắc hoặc catalyst khác
local function edit(slot, e)
  local old = worn(slot); if not old then error('ô này đang trống') end; local it = make(old:BuildRaw())
  if e.quality then it.quality = e.quality end
  if e.runes then setRunes(it, e.runes) end
  if e.anoint then it.enchantModLines = {}; for _, n in ipairs(e.anoint) do table.insert(it.enchantModLines, { enchant = true, line = 'Allocates ' .. n }) end end
  if e.lines then for _, l in ipairs(e.lines) do table.insert(it.explicitModLines, { line = l, modList = (modLib.parseMod(l)) or {}, modTags = {} }) end end
  if e.catalyst then it.catalyst = e.catalyst; it.catalystQuality = 20 end
  if e.craft then for i = #it.explicitModLines, 1, -1 do if it.explicitModLines[i].crafted then table.remove(it.explicitModLines, i) end end; for _, l in ipairs(e.craft) do table.insert(it.explicitModLines, { line = l, crafted = true, range = 0.5, modTags = {}, modList = {} }) end end
  it:BuildAndParseRaw(); return it
end
-- Món mới từ base trắng, Quality 20, giữ rune và dòng khắc của món đang mặc nếu còn hợp
local function blank(c)
  local b = build.data.itemBasesByName and (build.data.itemBasesByName[c.base] or {})[1] or build.data.itemBases[c.base]; if not b then error('không có base ' .. c.base) end
  local imp = {}; for l in (b.implicit or ''):gmatch('[^\n]+') do imp[#imp + 1] = '{range:0.5}' .. l end
  local L = { 'Rarity: RARE', 'New', c.base, 'Item Level: ' .. (c.ilvl or 80), 'Implicits: ' .. #imp }; for _, l in ipairs(imp) do L[#L + 1] = l end; for _, l in ipairs(c.mods or {}) do L[#L + 1] = '{range:0.5}' .. l end
  local it = make(table.concat(L, '\n')); local old = worn(c.slot); local n = c.sockets or 0
  if n > 0 then local names = {}; for i = 1, n do names[i] = old and old.runes and old.runes[i] or 'None' end; setRunes(it, names) end
  if old and old.enchantModLines and it.base.type == 'Amulet' then it.enchantModLines = old.enchantModLines end
  if b.armour or b.weapon then it.quality = 20 end; it:BuildAndParseRaw(); return it
end
-- Món copy từ game: để nguyên như đang có, không tự thêm Quality
local function copied(raw) if not raw:find('Unique ID: ') then raw = raw .. '\nUnique ID: x' end; return make(raw) end
-- Món Unique trong kho của Path of Building: mỗi dòng lấy giữa khoảng roll, Quality 20, giữ dòng khắc của amulet đang đeo
local STOCK, MADE = nil, {}
local function stock() if STOCK then return STOCK end; STOCK = {}
  for _, L in pairs(data.uniques) do for _, raw in pairs(L) do if type(raw) == 'string' then local a, b = raw:match('^%s*([^\n]+)\n%s*([^\n]+)'); if a then STOCK[a .. ', ' .. b:gsub('{[^}]*}', '')] = raw end end end end; return STOCK end
local function unique(c)
  local id = c.unique .. '|' .. (c.variant or '') .. '|' .. (c.slot == 'Amulet' and 'a' or ''); if MADE[id] and c.slot ~= 'Amulet' then return MADE[id] end
  local raw = stock()[c.unique]; if not raw then error('kho không có món ' .. tostring(c.unique)) end; local it = new('Item'):Item(raw, 'UNIQUE', true); if not it.base then error('không nhận ra base của ' .. c.unique) end
  if c.variant and it.variantList and it.variantList[c.variant] then it.variant = c.variant end; if it.base.armour or it.base.weapon then it.quality = 20 end
  local old = c.slot and worn(c.slot); if old and old.enchantModLines and it.base.type == 'Amulet' and not it.corrupted then it.enchantModLines = old.enchantModLines end; it:BuildAndParseRaw(); MADE[id] = it; return it
end
local function item(c) if c.unique then return unique(c) end; if c.base then return blank(c) end; if c.raw then return copied(c.raw) end; return edit(c.slot, c) end

local function gemSet(c, f)
  local list = build.skillsTab.socketGroupList[c.group].gemList; local g, keep = build.data.gems[c.gem], list[c.index]; if not g then error('gem lạ') end
  list[c.index] = { level = c.level or g.naturalMaxLevel, quality = c.quality or 0, count = keep and keep.count or 1, enabled = true, enableGlobal1 = true, enableGlobal2 = true, qualityId = keep and keep.qualityId, gemId = g.id, nameSpec = g.name, skillId = g.grantedEffectId, gemData = g, skillMinion = keep and keep.skillMinion, skillMinionSkill = keep and keep.skillMinionSkill }
  if not f then return end; local ok, r = pcall(f); list[c.index] = keep; if not ok then error(r) end; return r
end
-- Tắt hẳn một gem rồi đo, để biết Path of Building có tính được tác dụng của nó không
local function gemOff(c) local g = build.skillsTab.socketGroupList[c.group].gemList[c.index]; local on = g.enabled; g.enabled = false; local ok, r = pcall(calc, nil, true); g.enabled = on; if not ok then error(r) end; return r end
local function groups() local r = {}
  for i, g in ipairs(build.skillsTab.socketGroupList) do
    build.mainSocketGroup = i; local ok, o = pcall(function() local _, b = fresh(); return pack(b) end)
    local names, act = {}, nil; for k, s in ipairs(g.gemList) do local d = s.gemData; names[k] = { name = s.nameSpec, level = s.level, quality = s.quality, support = (d and d.grantedEffect and d.grantedEffect.support) or false, color = d and d.grantedEffect and d.grantedEffect.color, id = d and d.id, corrupted = s.corrupted or false }; if not act and not names[k].support then act = s.nameSpec end end
    if act then r[#r + 1] = { i = i, name = act, gems = names, slot = g.slot, dps = ok and o.dps or 0 } end
  end
  return r
end
local function gear() local r = {}
  for _, n in ipairs(SLOTS) do local it = worn(n); if it then
    local an = {}; for _, m in ipairs(it.enchantModLines or {}) do local x = m.line:match('Allocates (.+)'); if x then an[#an + 1] = x end end
    r[n] = { raw = it:BuildRaw(), name = it.title or it.name, base = it.baseName, type = it.base.type, rarity = it.rarity, quality = it.quality or 0, sockets = it.itemSocketCount or 0, runes = it.runes or {}, corrupted = (it.corrupted or it.mirrored) and true or false, ilvl = it.itemLevel or 0, catalyst = it.catalyst, anoint = an } end end
  return r
end
local API = {}
function API.load(a)
  MADE = {}; collectgarbage()
  loadBuildFromXML(a.xml, 'x'); if not build.calcsTab.mainOutput then error('Path of Building không đọc được nhân vật này') end
  local given, G = build.mainSocketGroup, groups(); local best = 0; for _, g in ipairs(G) do if g.dps > best then best = g.dps; build.mainSocketGroup = g.i; given = g.i end end
  if a.main then local top = -1; for _, g in ipairs(G) do if g.name == a.main and g.dps > top then given, top = g.i, g.dps end end end
  build.mainSocketGroup = given; reset(); local S = build.spec
  local old; for _, it in pairs(build.itemsTab.items) do if it.baseName == 'Timeless Jewel' then for _, sl in pairs(build.itemsTab.slots) do if sl.selItemId == it.id then old = it.title or it.name end end; for _, id in pairs(S.jewels or {}) do if id == it.id then old = it.title or it.name end end end end
  return { timeless = not build.data.itemMods.Runes and old or nil, cls = S.curClassName, asc = S.curAscendClassName, level = build.characterLevel, main = given, skills = G, gear = gear(), stats = calc() }
end
-- Mọi món Unique nhân vật này mặc được: ô nào, cần level mấy, dòng nào (số giữa khoảng roll), dòng nào Path of Building không đọc được
local GEAR = { 'Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Belt', 'Amulet', 'Ring 1', 'Ring 2' }
local OLD = { Pre = true, Legacy = true }
function API.uniques(a) local r, want = {}, a.names and {}; for _, k in ipairs(a.names or {}) do want[k] = true end
  for key, raw in pairs(stock()) do if not want or want[raw:match('^%s*([^\n]+)')] then local ok, x = pcall(function()
    local it = unique({ unique = key }); if (it.requirements and it.requirements.level or 0) > build.characterLevel then return end; local S = {}; for _, s in ipairs(GEAR) do if build.itemsTab:IsItemValidForSlot(it, s) then S[#S + 1] = s end end; if #S == 0 then return end
    local V, now = {}, it.variant; for i, v in ipairs(it.variantList or {}) do if v == 'Current' then V = {}; break end; if not OLD[v:match('^%a+') or ''] then V[#V + 1] = { i = i, name = v } end end
    return { key = key, name = it.title or it.name, base = it.baseName, type = it.base.type, level = it.requirements and it.requirements.level or 0, slots = S, variants = #V > 1 and V or nil, variant = now } end)
    if ok and x then r[#r + 1] = x end end end
  table.sort(r, function(x, y) return x.key < y.key end); return r
end
-- Chữ của một món Unique, đúng các số app đã tính
function API.reads(a) local r = {}
  for i, c in ipairs(a.list) do local ok, x = pcall(function() local it, L = unique(c), {}
    for _, g in ipairs({ it.implicitModLines, it.explicitModLines }) do for _, m in ipairs(g or {}) do if it:CheckModLineVariant(m) then L[#L + 1] = { t = m.range and itemLib.applyRange(m.line, m.range, m.valueScalar, m.corruptedRange) or m.line, deaf = (m.extra or not m.modList or #m.modList == 0) and true or nil } end end end
    return { lines = L, corrupted = it.corrupted and true or nil } end); r[i] = ok and x or { error = tostring(x):sub(1, 200), lines = {} } end
  return r
end
function API.main(a) build.mainSocketGroup = a.i; reset(); return calc() end
-- Thử nhiều thay đổi, mỗi cái riêng lẻ: {slot, raw | base, mods | quality, runes, anoint, lines, catalyst}, {slot, empty} hoặc {group, index, gem}
function API.try(a) local out = {}
  for i, c in ipairs(a.list) do
    local ok, r = pcall(function() if c.off then return gemOff(c) end; if c.gem then return gemSet(c, function() return calc(nil, a.fast) end) end; local it; if not c.empty then it = item(c) end; return calc({ repSlotName = c.slot, repItem = it }, a.fast) end)
    out[i] = ok and r or { error = tostring(r):sub(1, 300) }
  end
  return out
end
-- Áp dụng cùng lúc. keep = false thì tính xong trả mọi thứ về như cũ.
local replant, branch
function API.all(a) local T, undo, over = build.itemsTab, {}, nil
  for _, c in ipairs(a.list) do
    if c.tree then if a.keep then replant(c.tree) else over = over or { add = {}, drop = {} }; for _, x in ipairs(c.tree.add or {}) do over.add[#over.add + 1] = x end; for _, x in ipairs(c.tree.drop or {}) do over.drop[#over.drop + 1] = x end end
    elseif c.gem then local L = build.skillsTab.socketGroupList[c.group].gemList; local i, old = c.index, L[c.index]; undo[#undo + 1] = function() L[i] = old end; gemSet(c)
    else MADE = {}; local it = item(c); MADE = {}; local s = T.slots[c.slot]; local old = s.selItemId; T:AddItem(it, true); s:SetSelItemId(it.id); undo[#undo + 1] = function() s:SetSelItemId(old); T.items[it.id] = nil; for k, id in ipairs(T.itemOrderList) do if id == it.id then table.remove(T.itemOrderList, k); break end end end end
  end
  build.buildFlag = false; local ok, r = pcall(function() return calc(over and branch(over)) end); if a.keep and ok then reset(); r = calc() end; if a.keep and ok then reset(); r.gear = gear() else for i = #undo, 1, -1 do undo[i]() end; build.buildFlag = false end
  if not ok then error(r) end; return r
end
-- Rune, soul core, idol đặt được vào món ở từng ô
function API.runes(a) local r = {}; local function linesOf(it, name) local base, spec = it:GetSocketedAugmentTypes(); local d, L = build.data.itemMods.Runes[name], {}; if d then for _, k in ipairs(base == spec and { base } or { base, spec }) do for _, x in ipairs(d[k] or {}) do L[#L + 1] = x end end end; return L end
  for _, slot in ipairs(a.slots) do local it = worn(slot); if it then
    local base, spec = it:GetSocketedAugmentTypes(); local L = {}; local kinds = base == spec and { base } or { base, spec }
    for name, d in pairs(build.data.itemMods.Runes) do local lines, lv, lim, uni = {}, 0, nil, true
      for _, k in pairs(kinds) do local m = d[k]; if m then for _, x in ipairs(m) do lines[#lines + 1] = x end; lv = math.max(lv, m.levelReq or 0); lim = m.limit; uni = m.canSocketInUniqueItems end end
      if #lines > 0 and lv <= build.characterLevel and (it.rarity ~= 'UNIQUE' or uni) then L[#L + 1] = { name = name, lines = lines, limit = lim } end end
    table.sort(L, function(x, y) return x.name < y.name end); local now = {}; for i, n in ipairs(it.runes or {}) do now[i] = { name = n, lines = linesOf(it, n) } end; r[slot] = { list = L, now = now } end end
  return r
end
-- Mọi notable khắc được lên dây chuyền
function API.notables() local r = {}
  for id, n in pairs(build.spec.tree.nodes) do if n.type == 'Notable' and not n.ascendancyName and n.recipe and #n.recipe == 3 and not build.spec.allocNodes[id] then r[#r + 1] = { name = n.dn, recipe = n.recipe, lines = n.sd } end end
  table.sort(r, function(x, y) return x.name < y.name end); local now = {}; local am = worn('Amulet'); for _, m in ipairs(am and am.enchantModLines or {}) do local n = m.line:match('Allocates (.+)'); if n then for _, q in pairs(build.spec.tree.nodes) do if q.dn == n and q.type == 'Notable' then now = q.sd end end end end; return { list = r, now = now }
end
-- Support gắn được vào một skill
function API.supports(a) local g = build.skillsTab.socketGroupList[a.group]; local act; for _, s in ipairs(build.calcsTab.mainEnv.player.activeSkillList) do if s.socketGroup == g then act = s; break end end
  local r = {}; if not act then return r end
  -- Support biến skill thành kích hoạt, totem, trap, mine, brand: đổi hẳn cách đánh nên không gợi ý
  local function turns(e) for _, t in ipairs(e.addSkillTypes or {}) do if t == SkillType.Triggered or t == SkillType.SummonsTotem or t == SkillType.Trapped or t == SkillType.RemoteMined or t == SkillType.Brand or t == SkillType.HasReservation then return true end end; return (e.name or ''):find('Totem') or (e.name or ''):find('^Cast ') or (e.name or ''):find('Trap') or (e.name or ''):find('Mine') or e.name == 'Immolate' or e.name == 'Bloodlust' or e.name == 'Hypothermia' end -- ba cái cuối chỉ có tác dụng với địch đang cháy, chảy máu, bị chill
  local one = not build.data.itemMods.Runes -- PoE1: gem chia theo màu, không có bậc
  for _, d in pairs(build.data.gems) do local e = d.grantedEffect; if one and e and e.support and not e.hidden and not e.legacy and not d.name:find('^Awakened') and (d.naturalMaxLevel or 0) >= 20 and not turns(e) and calcLib.canGrantedEffectSupportActiveSkill(e, act) then r[#r + 1] = { id = d.id, name = d.name, color = e.color } elseif not one and e and e.support and not e.hidden and (d.Tier or 0) > 0 and not d.tags.lineage and calcLib.canGrantedEffectSupportActiveSkill(e, act) then r[#r + 1] = { id = d.id, name = d.name, tier = d.Tier, family = d.gemFamily } end end
  table.sort(r, function(x, y) return x.name < y.name end); return r
end
local EMPTY = setmetatable({}, { __jsontype = 'array' })
-- ---------- Cây passive ----------
local KIND = { Notable = 'N', Keystone = 'K', Socket = 'J', Mastery = 'M', Normal = 's' }
local function shown(n) return not n.ascendancyName and KIND[n.type] and n.x and not n.variantRequirement and not n.isMultipleChoiceVariant and not n.unlockConstraint end
-- Hồi mỗi giây: Life và Energy Shield, từ regen, leech, recoup
-- Cả cây: vị trí, đường nối, điểm đang có. Điểm trong tầm far thì kèm tên và các dòng.
function API.tree(a)
  local S, T, N, start = build.spec, build.spec.tree, {}, {}; local far, G = a.far or 8, build.calcsTab.mainEnv.grantedPassives or {}
  for id, n in pairs(S.allocNodes) do if n.type == 'ClassStart' then start[#start + 1] = id end end
  for id, n in pairs(S.nodes) do if shown(n) and (n.alloc or (n.pathDist or 1000) < 1000) then
    local to = {}; for _, o in ipairs(n.linked) do if shown(o) or o.type == 'ClassStart' then to[#to + 1] = o.id end end
    local q = { i = id, x = math.floor(n.x + 0.5), y = math.floor(n.y + 0.5), k = KIND[n.type], to = to, on = n.alloc or nil, set = (n.allocMode or 0) > 0 and n.allocMode or nil, granted = G[id] or nil }
    if n.alloc or n.pathDist <= far then
      q.name = n.dn; q.attr = n.isAttribute or nil; q.leap = #(n.intuitiveLeapLikesAffecting or {}) > 0 or nil; q.jewel = n.type == 'Socket' and (S.jewels[id] or 0) ~= 0 or nil
      if n.type == 'Mastery' and not n.alloc then q.fx = {}; for _, e in ipairs(n.masteryEffects or {}) do local f, used = T.masteryEffects[e.effect]; for _, v in pairs(S.masterySelections or {}) do if v == e.effect then used = true end end; if f and not used then q.fx[#q.fx + 1] = { e = e.effect, sd = f.sd } end end
      else q.sd = n.sd or {}; q.deaf = {}; for i, m in ipairs(n.mods or {}) do if not m.combined and (not m.list or m.extra) then q.deaf[#q.deaf + 1] = i end end end
      if q.attr and not n.alloc then q.opt = {}; for i, o in ipairs(n.options or {}) do if not o.unlockedBy then q.opt[#q.opt + 1] = { o = i, name = o.name or o.dn, sd = o.sd } end end end
    end; N[#N + 1] = q end end
  local o = CF({}, false); return { nodes = N, start = start, used = (S:CountAllocNodes()), level = build.characterLevel, heal = heal(o), mp = num(o.ManaRegenRecovery) + num(o.ManaLeechGainRate), use = num(o.ManaPerSecondCost) }
end
-- Điểm giả để đo: chỉ lấy các dòng không nằm trong skip; attr là lựa chọn của điểm thuộc tính, effect là hiệu ứng mastery
local function ghost(x)
  local S, T = build.spec, build.spec.tree; local n = S.nodes[x.id]; if not n then error('không có điểm passive ' .. tostring(x.id)) end
  local src = x.attr and n.options[x.attr] or x.effect and T.masteryEffects[x.effect] or n; if not src.mods then T:ProcessStats(src) end
  local skip, M = {}, new('ModList'):ModList(); for _, i in ipairs(x.skip or {}) do skip[i] = true end
  for i, m in ipairs(src.mods or {}) do if m.list and not m.extra and not skip[i] then for _, mod in ipairs(m.list) do M:AddMod(modLib.setSource(mod, 'Tree:' .. x.id)) end end end
  return setmetatable({ modList = M, allocMode = 0, alloc = true }, { __index = n })
end
function branch(c) local o = { addNodes = {}, removeNodes = {} }; for _, x in ipairs(c.add or {}) do o.addNodes[ghost(x)] = true end; for _, id in ipairs(c.drop or {}) do local n = build.spec.allocNodes[id]; if not n then error('điểm ' .. tostring(id) .. ' không có trên cây') end; o.removeNodes[n] = true end; return o end
-- Đổi hẳn trên cây: bỏ trước, lấy sau, rồi để Path of Building nối lại đường
function replant(c) local S, T = build.spec, build.spec.tree
  for _, id in ipairs(c.drop or {}) do local n = S.allocNodes[id]; if n then S:DeallocSingleNode(n) end end
  for _, x in ipairs(c.add or {}) do local n = S.nodes[x.id]; if n then n.alloc = true; n.allocMode = 0; S.allocNodes[x.id] = n
    if x.attr then S:SwitchAttributeNode(x.id, x.attr) elseif x.effect then n.sd = T.masteryEffects[x.effect].sd; n.allMasteryOptions = false; T:ProcessStats(n); S.masterySelections[x.id] = x.effect end end end
  S:BuildAllDependsAndPaths()
end
-- Các skill gây damage khác có bị yếu đi không: đo từng skill trên cây cũ và cây mới
function API.others(a) local out, main = {}, build.mainSocketGroup
  for _, i in ipairs(a.groups) do if i ~= main then build.mainSocketGroup = i; local ok, r = pcall(function() local f = fresh(); return { i = i, was = pack(f({}, false)).dps, now = pack(f(branch(a), false)).dps } end); if ok then out[#out + 1] = r end end end
  build.mainSocketGroup = main; reset(); return out
end
-- Các chỉ số khác bị đổi, ngoài phần app chấm điểm: hồi máu, tốc độ, vùng, thời gian...
local function side(a, b, tag, out) for k, v in pairs(a) do if type(v) == 'number' and v == v and math.abs(v) < 1e12 then local w = b[k]; if type(w) == 'number' and w == w and math.abs(w - v) > 1e-3 * math.max(0.05, math.abs(v)) then out[tag .. k] = { v, w } end end end return out end
function API.passives(a) local out, raw0 = {}, a.side and CF({}, false) or nil
  for i, c in ipairs(a.list) do
    local ok, r = pcall(function() local o = CF(branch(c), false, nil, c.hit); local q = pack(o); q.mp = num(o.ManaRegenRecovery) + num(o.ManaLeechGainRate); q.use = num(o.ManaPerSecondCost); if a.side then q.side = side(raw0, o, '', {}); if raw0.Minion and o.Minion then side(raw0.Minion, o.Minion, 'Minion.', q.side) end end; return q end)
    out[i] = ok and r or { error = tostring(r):sub(1, 300) }
  end
  return out
end
function advise(s) local a = json.decode(s); local f = API[a.op]; if not f then error('không có lệnh ' .. tostring(a.op)) end; local r = f(a); if type(r) == 'table' and next(r) == nil then r = EMPTY end; return json.encode(r) end
return 'ok'
