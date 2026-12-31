-- Cố vấn: hỏi Path of Building "đổi cái này thì sao" trên đúng nhân vật đang nạp. Vào ra bằng JSON.
local json = require('dkjson')
collectgarbage('setpause', 110); collectgarbage('setstepmul', 400) -- dọn rác sớm: game đang chạy cần RAM hơn app, đo thấy không chậm đi
local STAT = { 'Life', 'EnergyShield', 'Mana', 'Spirit', 'Armour', 'Evasion', 'Ward', 'TotalEHP', 'PhysicalMaximumHitTaken', 'FireMaximumHitTaken', 'ColdMaximumHitTaken', 'LightningMaximumHitTaken', 'ChaosMaximumHitTaken', 'Str', 'Dex', 'Int', 'ReqStr', 'ReqDex', 'ReqInt', 'EffectiveMovementSpeedMod', 'SpiritUnreserved', 'ManaUnreserved', 'LifeUnreserved' }
local SLOTS = { 'Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Belt', 'Amulet', 'Ring 1', 'Ring 2' }
local CF
local function num(v) if type(v) ~= 'number' or v ~= v then return 0 end; if v > 1e12 then return 1e12 end; return v end
local function heal(o) return num(o.LifeRegenRecovery) + num(o.LifeLeechGainRate) + num(o.LifeRecoupRecoveryAvg) + num(o.EnergyShieldRegenRecovery) + num(o.EnergyShieldLeechGainRate) + num(o.EnergyShieldRecoupRecoveryAvg) end
local SQUIRE = false -- Knight để Squire đánh
local MUTE = false -- nhân vật không có skill nào ra damage: bỏ qua con số của cú đánh thường, chỉ xét độ trâu
-- Mấy con cùng đánh: minion theo giới hạn hoặc số lần đã giữ Spirit, totem theo số totem đang đứng. Path of Building chỉ hiện damage của một con
-- Damage của n con cùng đánh một mục tiêu, từ damage d của một con: đòn trúng cộng dồn, Ignite, Bleed, Decay thì không (fixes.py ghi DotShare, DotStack, DotRoom). Để ở đây vì máy chủ dựng kho chỉ nạp advise.lua và forge.lua, không nạp boot.lua
function crowd(o, n, d) if n <= 1 then return d end; local t, s = tonumber(o.DotShare) or 0, tonumber(o.DotStack) or 0; return d * ((1 - t) * n + t * math.max(1, math.min(tonumber(o.DotRoom) or 1, 1 - s + s * n))) end
local function many(o)
  local g = build.skillsTab.socketGroupList[build.mainSocketGroup]; for _, s in ipairs(g and g.gemList or {}) do local e = s.gemData and s.gemData.grantedEffect; if e and not e.support then if SkillType.MultipleReservation and e.skillTypes and e.skillTypes[SkillType.MultipleReservation] then return math.max(1, num(s.count)) end; break end end
  return math.min(40, math.max(1, num(o.ActiveMinionLimit))) end
local function pack(o)
  local r = {}; for _, k in ipairs(STAT) do r[k] = num(o[k]) end
  for _, e in ipairs({ 'Fire', 'Cold', 'Lightning', 'Chaos' }) do r[e] = num(o[e .. 'Resist']) + num(o[e .. 'ResistOverCap']); r[e .. 'Max'] = num(o[e .. 'Resist']) end
  r.n = math.max(1, num(o.Bodies)); local d = crowd(o, r.n, num(o.CombinedDPS)) -- skill vừa tự đánh vừa gọi minion (Absolution of Inspiring): lấy phần lớn hơn
  if o.Minion then local n = many(o); local m = crowd(o.Minion, n, num(o.Minion.CombinedDPS)); if m >= d then r.n, d = n, m end end; r.dps = MUTE and 0 or d; r.aoe = num(o.AreaOfEffectMod); r.heal = heal(o); r.regen, r.regenES = num(o.NetLifeRegen or o.LifeRegenRecovery), num(o.EnergyShieldRegenRecovery); for _, e in ipairs({ 'Physical', 'Fire', 'Cold', 'Lightning', 'Chaos' }) do r[e .. 'Dot'] = num(o[e .. 'TakenDotMult']) end -- hồi luôn có, và phần damage theo thời gian mỗi loại thật sự ăn vào máu
  local m = o.Minion; if m and num(m.PhysicalMaximumHitTaken) > 0 then local t = 0; for _, e in ipairs({ 'Physical', 'Fire', 'Cold', 'Lightning', 'Chaos' }) do t = t + math.log(math.max(1, num(m[e .. 'MaximumHitTaken']))) end; r.mob = math.exp(t / 5) end -- độ trâu của minion
  return r
end
local function calc(over, fast) return pack(CF(over or {}, false, nil, fast)) end
-- Tính một lần với phần thay thế over, y như bộ so sánh của Path of Building (getMiscCalculator) nhưng bỏ hai thứ app không đọc: lượt tính nền trước mỗi lần dựng bộ so sánh, và Full DPS, vốn dựng lại cả nhân vật cho từng nhóm gem.
-- Path of Building gộp chỉ số cần của mọi Weapon Set. Gem chỉ dùng ở set khác không được tính vào set đang đánh, không thì nó che mất chỗ thiếu thật; bù lại, set khác cần gì thì đổi ra mức tương đương ở set này (FAR.need) để đổi đồ không làm hỏng set đó.
local FAR
-- Mỗi support cần 5 chỉ số theo màu, chỉ tính các bộ gem dùng được ở Weapon Set đó. Path of Building đếm mọi bộ, và lúc thử gem thì không đếm viên mới.
local function supNeed(w) local n = { 0, 0, 0 }; for _, g in ipairs(build.skillsTab.socketGroupList) do if g.enabled and g['set' .. w] ~= false then for _, x in ipairs(g.gemList) do local e = x.gemData and x.gemData.grantedEffect or x.grantedEffect; if x.enabled and e and e.support and not e.hidden and n[e.color] then n[e.color] = n[e.color] + 1 end end end end
  return { source = 'Support Gems', Str = n[1] * 5, Dex = n[2] * 5, Int = n[3] * 5 } end
function RUN(over, _, _, skip) local C = build.calcsTab.calcs; local env = C.initEnv(build, 'CALCULATOR', over); env.triggerSourceCache = {}
  if env.weaponSet and env.requirementsTable then local off, L = {}, { supNeed(env.weaponSet) }; if FAR then L[2] = FAR.need; for _, g in ipairs(FAR.groups) do for _, x in ipairs(g.gemList) do off[x] = true end end end; for _, k in ipairs(env.requirementsTable) do if k.source ~= 'Support Gems' and not (k.sourceGem and off[k.sourceGem]) then L[#L + 1] = k end end; env.requirementsTable = L end
  C.perform(env, skip); return env.player.output end
local function fresh() return RUN, RUN({}) end
local function reset() CF = RUN end
local NOFULL = { __index = function() return 0 end }
-- Mỗi lượt tính, Path of Building ghép lại dòng của mọi điểm trên cây (hai tới bốn lần, mỗi lần hơn trăm điểm). Điểm nằm ngoài vùng của jewel bán kính thì kết quả luôn như nhau, nên nhớ lại.
local function tune()
  local C = build.calcsTab.calcs; if C.tuned then return end; C.tuned = true; C.calcFullDPS = function() return setmetatable({ skills = {} }, NOFULL) end
  if getHashFromString and not HASHED then local hash, seen = getHashFromString, {}; HASHED = true; getHashFromString = function(x) local v = seen[x]; if not v then v = hash(x); seen[x] = v end; return v end end -- băm lại chữ của từng jewel ở mỗi lượt
  local plain, kept = C.buildModListForNode, setmetatable({}, { __mode = 'k' })
  C.buildModListForNode = function(env, node, reuse, inc, keys)
    if not reuse or env.mode == 'MAIN' then return plain(env, node, reuse, inc, keys) end
    for _, rad in pairs(env.radiusJewelList) do if rad.nodes and rad.nodes[node.id] then return plain(env, node, reuse, inc, keys) end end
    local k, L = kept[node], node.modList; if k and k.src == L and k.n == #L and k.inc == inc and k.keys == keys and k.key == node.keystoneMod and k.mode == node.allocMode then return k.list, k.ex end
    for i = 1, #L do if L[i].name == 'AllocatedPassiveSkillHasNoEffect' then return plain(env, node, reuse, inc, keys) end end
    local was = env.explodeSources and #env.explodeSources; local list, ex = plain(env, node, nil, inc, keys)
    if not (was and #env.explodeSources > was) then kept[node] = { src = L, n = #L, inc = inc, keys = keys, key = node.keystoneMod, mode = node.allocMode, list = list, ex = ex } end; return list, ex
  end
  -- Cả cây: phần nằm ngoài vùng jewel ghép sẵn thành một danh sách, dùng lại khi vẫn đúng các điểm đó
  local all, packs, odd = C.buildModListForNodeList, {}, setmetatable({}, { __mode = 'k' })
  local function strange(L) local v = odd[L]; if v == nil then v = false; for i = 1, #L do local n = L[i].name; if n == 'AllocatedPassiveSkillHasNoEffect' then v = 2; break elseif n == 'SmallPassiveSkillEffect' then v = 1 end end; odd[L] = v end; return v end
  C.buildModListForNodeList = function(env, nodes, finish, keys)
    if env.mode == 'MAIN' then return all(env, nodes, finish, keys) end
    local near, free, n, R, inc = {}, {}, 0, env.radiusJewelList, 0
    -- Như bản gốc: jewel bán kính phải biết nguồn trước khi ghép điểm đầu tiên. Thiếu bước này thì nhân vật thứ hai có jewel Time-Lost không mở được
    for _, rad in pairs(R) do if rad.data and rad.nodeId then wipeTable(rad.data); rad.data.modSource = 'Tree:' .. rad.nodeId end end
    for id, node in pairs(nodes) do local w = strange(node.modList); if w == 2 then return all(env, nodes, finish, keys) elseif w == 1 then inc = inc + node.modList:Sum('INC', nil, 'SmallPassiveSkillEffect') end
      local hit; for _, rad in pairs(R) do if rad.nodes and rad.nodes[node.id] then hit = true; break end end; if hit then near[id] = node else n = n + 1; free[n] = node end end
    if inc ~= 0 and (next(near) or finish and next(env.extraRadiusNodeList or {})) then return all(env, nodes, finish, keys) end -- phần tăng cho điểm nhỏ phải tính trên cả cây
    local got; for i, p in ipairs(packs) do if p.n == n and p.keys == keys and p.inc == inc then local ok = true; for j = 1, n do local q = free[j]; local m = p.at[q]; if m ~= q.modList or p.mode[q] ~= (q.allocMode or 0) or p.size[q] ~= #m then ok = false; break end end; if ok then got = p; if i > 1 then table.remove(packs, i); table.insert(packs, 1, p) end; break end end end
    if not got then local was = env.explodeSources and #env.explodeSources; got = { n = n, keys = keys, inc = inc, at = {}, mode = {}, size = {}, list = new('ModList'):ModList(), ex = {} }
      for j = 1, n do local q = free[j]; local L, ex = C.buildModListForNode(env, q, true, inc, keys); got.list:AddList(L); if ex then got.ex[#got.ex + 1] = ex end; got.at[q], got.mode[q], got.size[q] = q.modList, q.allocMode or 0, #q.modList end
      if was and #env.explodeSources > was then for i = #env.explodeSources, was + 1, -1 do env.explodeSources[i] = nil end; return all(env, nodes, finish, keys) end
      table.insert(packs, 1, got); packs[7] = nil end
    local list, ex = all(env, near, finish, keys); list:AddList(got.list); if ex then for _, x in ipairs(got.ex) do ex[#ex + 1] = x end end; return list, ex
  end
end
local HELD = {} -- đang mặc thử hẳn một món: ô đó vốn đeo món nào
local function worn(slot) if HELD[slot] ~= nil then return HELD[slot] or nil end; local s = build.itemsTab.slots[slot]; return s and build.itemsTab.items[s.selItemId] end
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
  for _, L in pairs(data.uniques) do for _, raw in pairs(L) do if type(raw) == 'string' then raw = raw:gsub('^%s*Item Class:[^\n]*\n', ''):gsub('^%s*Rarity:[^\n]*\n', ''); local a, b = raw:match('^%s*([^\n]+)\n%s*([^\n]+)'); if a then STOCK[a .. ', ' .. b:gsub('{[^}]*}', '')] = raw end end end end; return STOCK end
-- Kiểu ghi biến thể mới của Path of Building: chọn theo nhóm. Trả về nhóm nhận được biến thể này ở phiên bản hiện tại; nil là món dùng kiểu cũ.
local function choice(it, v) for g in pairsSortByKey(it.variantGroups or {}) do if it:IsVariantGroupOptionEligible(g, v) then return g end end end
local function grouped(it) local n = 0; for _ in pairs(it.variantGroups or {}) do n = n + 1 end; return n end
local function unique(c)
  local id = c.unique .. '|' .. (c.variant or '') .. '|' .. (c.slot == 'Amulet' and 'a' or '') .. '|' .. table.concat(c.foul or {}, ','); if MADE[id] and c.slot ~= 'Amulet' then return MADE[id] end
  local raw = stock()[c.unique]; if not raw then error('kho không có món ' .. tostring(c.unique)) end; local it = new('Item'):Item(raw, 'UNIQUE', true); if not it.base then error('không nhận ra base của ' .. c.unique) end
  if c.variant and it.variantList and it.variantList[c.variant] then local g = choice(it, c.variant); if g then it.variantGroupSelections = it.variantGroupSelections or {}; it.variantGroupSelections[g] = c.variant; it:NormaliseVariantSelections() else it.variant = c.variant end end; if it.base.armour or it.base.weapon then it.quality = 20 end
  -- Bản Foulborn: đổi đúng dòng mà game đổi, bằng bảng và hàm của chính Path of Building
  for _, f in ipairs(c.foul or {}) do local hit; for _, m in ipairs(it.explicitModLines) do if m.newModId == f and not m.mutated and it:CheckModLineVariant(m) then hit = m.modId; break end end; if not hit then error('không có dòng Foulborn ' .. f) end; it:MutateMod(hit, f, true) end
  local old = c.slot and worn(c.slot); if old and old.enchantModLines and it.base.type == 'Amulet' and not it.corrupted then it.enchantModLines = old.enchantModLines end; it:BuildAndParseRaw(); MADE[id] = it; return it
end
local function item(c) if c.unique then return unique(c) end; if c.base then return blank(c) end; if c.raw then return copied(c.raw) end; return edit(c.slot, c) end

-- Level gem cao nhất mà nhân vật dùng được: nhân vật còn thấp thì chưa cắm được gem level 20
local function fits(g) local L, n = g.grantedEffect and g.grantedEffect.levels, g.naturalMaxLevel or 1; if not L then return n end; while n > 1 and L[n] and (L[n].levelRequirement or 0) > build.characterLevel do n = n - 1 end; return n end
local function gemSet(c, f)
  local list = build.skillsTab.socketGroupList[c.group].gemList; local g, keep = build.data.gems[c.gem], list[c.index]; if not g then error('gem lạ') end
  list[c.index] = { level = c.level or fits(g), quality = c.quality or 0, count = keep and keep.count or 1, enabled = true, enableGlobal1 = true, enableGlobal2 = true, qualityId = keep and keep.qualityId, gemId = g.id, nameSpec = g.name, skillId = g.grantedEffectId, gemData = g, skillMinion = keep and keep.skillMinion, skillMinionSkill = keep and keep.skillMinionSkill }
  if not f then return end; local ok, r = pcall(f); list[c.index] = keep; if not ok then error(r) end; return r
end
-- Tắt hẳn một gem rồi đo, để biết Path of Building có tính được tác dụng của nó không
local function gemOff(c) local g = build.skillsTab.socketGroupList[c.group].gemList[c.index]; local on = g.enabled; g.enabled = false; local ok, r = pcall(calc, nil, true); g.enabled = on; if not ok then error(r) end; return r end
-- Skill chỉ dùng được ở vài Weapon Set thì trả danh sách các set đó; dùng được ở mọi set thì trả nil
local function inSets(g) if not build.itemsTab.GetWeaponSetCount then return nil end; local n, r = build.itemsTab:GetWeaponSetCount(), {}; for i = 1, n do if g['set' .. i] ~= false then r[#r + 1] = i end end; return #r > 0 and #r < n and r or nil end
local function mainSet() local S = build.skillsTab; return S.GetSocketGroupWeaponSet and S:GetSocketGroupWeaponSet(S.socketGroupList[build.mainSocketGroup]) or 1 end
local function groups() local r = {}
  for i, g in ipairs(build.skillsTab.socketGroupList) do
    build.mainSocketGroup = i; local ok, o = pcall(function() local _, b = fresh(); return pack(b) end)
    local names, act, first = {}, nil, nil; for k, s in ipairs(g.gemList) do local d = s.gemData; names[k] = { name = s.nameSpec, level = s.level, quality = s.quality, support = (d and d.grantedEffect and d.grantedEffect.support) or false, color = d and d.grantedEffect and d.grantedEffect.color, id = d and d.id, top = d and d.grantedEffect and not d.grantedEffect.support and fits(d) or nil, corrupted = s.corrupted or false }; if not act and not names[k].support then first = s.grantedEffect or d and d.grantedEffect; act = s.nameSpec ~= '' and s.nameSpec or first and first.name; names[k].name = act or '' end end -- Thorns, quái nổ khi chết: Path of Building tự thêm, gem không có tên
    if act then r[#r + 1] = { i = i, name = act, gems = names, slot = g.slot, given = g.source and true or nil, sets = inSets(g), dps = ok and o.dps or 0, n = ok and o.n > 1 and o.n or nil, block = g.source == 'Explode' or first and first.skillTypes and first.skillTypes[SkillType.ActiveBlock or 0] or nil } end
  end
  return r
end
-- Dòng của món Unique mà Path of Building không tính được gì: thay món đi là mất mà con số không cho thấy (Headhunter)
local function silent(it) if it.rarity ~= 'UNIQUE' and it.rarity ~= 'RELIC' then return nil end; local L = {}
  for _, m in ipairs(it.explicitModLines or {}) do if it:CheckModLineVariant(m) and not m.line:find('Metadata/', 1, true) and not m.line:find('^[%a ]*ID: ') and not m.line:find('^LevelReq: ') and not m.line:find('^Item Level: ') and (m.extra or not m.modList or #m.modList == 0) then L[#L + 1] = m.range and itemLib.applyRange(m.line, m.range, m.valueScalar, m.corruptedRange) or m.line end end; return #L > 0 and L or nil end
local function gear(L) local r = {}
  for _, n in ipairs(L or SLOTS) do local it = worn(n); if it then
    local an = {}; for _, m in ipairs(it.enchantModLines or {}) do local x = m.line:match('Allocates (.+)'); if x then an[#an + 1] = x end end
    r[n] = { raw = it:BuildRaw(), name = it.title or it.name, base = it.baseName, type = it.base.type, rarity = it.rarity, quality = it.quality or 0, sockets = it.itemSocketCount or 0, runes = it.runes or {}, corrupted = (it.corrupted or it.mirrored) and true or false, ilvl = it.itemLevel or 0, catalyst = it.catalyst, anoint = an, silent = silent(it) } end end
  return r
end
-- Jewel đổi hẳn cây passive (Timeless, Thread of Hope, Impossible Escape, From Nothing, cluster): cắm thử một mình thì con số vô nghĩa
local LEAPS = { 'conqueredBy', 'intuitiveLeapLike', 'impossibleEscapeKeystone', 'impossibleEscapeKeystones', 'fromNothingKeystone', 'fromNothingKeystones' }
local function remakes(it) local d = it.jewelData or {}; for _, k in ipairs(LEAPS) do local v = d[k]; if v and (type(v) ~= 'table' or next(v) ~= nil) then return true end end; return it.baseName == 'Timeless Jewel' or it.base.subType == 'Cluster' or it.baseName:find('Cluster Jewel') ~= nil end
-- Ổ jewel trên cây đang mở: ô nào, đang cắm gì
local function sockets() local r = {}; for id, s in pairs(build.itemsTab.sockets or {}) do if build.spec.allocNodes[id] then local it = worn(s.slotName); r[#r + 1] = { slot = s.slotName, id = id, name = it and (it.title or it.name), base = it and it.baseName, rarity = it and it.rarity, raw = it and it:BuildRaw(), wide = it and it.jewelRadiusIndex and true or nil, tree = it and remakes(it) or nil, silent = it and silent(it) or nil } end end; table.sort(r, function(x, y) return x.id < y.id end); return r end
local API = {}
-- Build dùng cây passive mùa khác: gói chỉ mang cây mới nhất nên chuyển sang cây đó, như nút Convert của Path of Building.
-- Class và ascendancy tìm theo tên ở thẻ Build, vì số thứ tự của chúng đổi theo mùa. Trả về XML mới và cây cũ của spec đang dùng.
local function modern(xml)
  local B, cid, aid = xml:match('<Build%s[^>]*>') or '', nil, nil; local cn, an = B:match('%sclassName="([^"]*)"'), B:match('ascendClassName="([^"]*)"')
  for i, c in pairs(__mainObject__.main:LoadTree(latestTreeVersion).classes) do if c.name == cn then cid = i; for k, x in pairs(c.classes or {}) do if x.name == an then aid = k end end end end
  local at, n, was = tonumber((xml:match('<Tree%s[^>]*>') or ''):match('activeSpec="(%d+)"')) or 1, 0, nil
  xml = xml:gsub('<Spec%s[^>]*>', function(tag) n = n + 1; local v = tag:match('treeVersion="([^"]*)"'); if not v or v == latestTreeVersion then return end
    local L = {}; for id in (tag:match('%snodes="([^"]*)"') or ''):gmatch('%d+') do id = tonumber(id); if id < 65536 then L[#L + 1] = id end end; if n == at then was = { from = v, nodes = L } end
    tag = tag:gsub('treeVersion="[^"]*"', 'treeVersion="' .. latestTreeVersion .. '"'); if cid and not tag:find('classInternalId=') then tag = tag:gsub('classId="[^"]*"', 'classId="' .. cid .. '"') end
    if aid and not tag:find('ascendancyInternalId=') then tag = tag:gsub('ascendClassId="[^"]*"', 'ascendClassId="' .. aid .. '"') end; return tag end)
  return xml, was
end
-- Điểm passive: đang dùng bao nhiêu, và có tất cả bao nhiêu ở level này. Hai bộ vũ khí của PoE2 dùng chung điểm.
-- Điểm quest chỉ biết chắc khi đã qua hết các act; trước đó thì số điểm đã dùng lúc nhập mã cho biết đã nhận tới đâu, lên thêm level nào cộng thêm level đó.
local FROM = { lv = 1, used = 0 }
local function spent() local u, _, _, _, w1, w2 = build.spec:CountAllocNodes(); return u - math.min(w1 or 0, w2 or 0), u end
local function earned(lv) local quest = 0; if build.data.itemMods.Runes then if lv >= 65 then quest = 24 end elseif lv >= 67 then quest = 22 end; return lv - 1 + quest end
local function owned() local lv = build.characterLevel; return math.max(earned(FROM.lv), FROM.used) + lv - FROM.lv end
-- Lên level: máu gốc, level quái đang so và mức gem cắm được đều đổi theo
local function rise(lv) build.characterLevel = lv; build.configTab:BuildModList() end
function API.load(a)
  MADE = {}; MUTE = false; collectgarbage()
  local xml, was = modern(a.xml); loadBuildFromXML(xml, 'x'); tune(); if not build.calcsTab.mainOutput then error('Path of Building không đọc được mã này. Hãy lấy mã mới từ Path of Building bản mới nhất hoặc poe.ninja.') end
  -- Mã không ghi mức trừ kháng thì Path of Building coi như đã xong campaign (-60%). App biết đang ở act nào thì dùng đúng mức của act đó.
  local own = xml:find('name="resistancePenalty"', 1, true) or xml:find("name='resistancePenalty'", 1, true); if a.penalty and not own then build.configTab.input.resistancePenalty = a.penalty; build.configTab:BuildModList(); build.buildFlag = true; runCallback('OnFrame') end
  local given, G = build.mainSocketGroup, groups()
  -- Skill chính: tin nhóm gem mà mã đã ghi, miễn nó có damage đáng kể. Không thì lấy nhóm mạnh nhất, nhóm ít support bị hạ xuống vì thường chỉ là đòn đánh thường của vũ khí.
  local best, top, said = 0, 0, 0; for _, g in ipairs(G) do if g.dps > top and not g.block then top = g.dps end; if g.i == given and not g.block then said = g.dps end end; if top <= 0 then for _, g in ipairs(G) do top = math.max(top, g.dps) end end
  if said < 0.08 * top or said <= 0 then for _, g in ipairs(G) do local n = 0; for _, x in ipairs(g.gems) do if x.support then n = n + 1 end end; local v = g.dps * (0.3 + 0.14 * math.min(5, n)) * (g.block and 0.01 or 1); if v > best then best = v; given = g.i end end end; build.mainSocketGroup = given
  -- Knight để Squire đánh: Path of Building chưa tính Squire, nên không lấy damage của chính Knight làm thước đo, trừ khi người chơi tự chọn một skill
  SQUIRE = false; for _, n in pairs(build.spec.allocNodes) do if n.dn == 'Esteemed Mentor' then SQUIRE = true end end
  MUTE = top <= 0 or (SQUIRE and not a.main); if a.main then local top = -1; for _, g in ipairs(G) do if g.name == a.main and g.dps > top then given, top = g.i, g.dps end end end
  build.mainSocketGroup = given; reset(); local S = build.spec
  local old; for _, it in pairs(build.itemsTab.items) do if it.baseName == 'Timeless Jewel' then for _, sl in pairs(build.itemsTab.slots) do if sl.selItemId == it.id then old = it.title or it.name end end; for _, id in pairs(S.jewels or {}) do if id == it.id then old = it.title or it.name end end end end
  farther(); FROM = { lv = build.characterLevel, used = spent() }; local moved; if was then local n = 0; for _, id in ipairs(was.nodes) do if not S.allocNodes[id] then n = n + 1 end end; moved = { from = was.from:gsub('_', '.', 1), to = latestTreeVersion:gsub('_', '.', 1), lost = n, all = #was.nodes } end
  return { squire = SQUIRE or nil, moved = moved, timeless = not build.data.itemMods.Runes and old or nil, cls = S.curClassName, asc = S.curAscendClassName, level = build.characterLevel, spare = math.max(0, owned() - (spent())), penalty = num(build.configTab.input.resistancePenalty or -60), main = given, skills = G, gear = gear(), gears = { ['2'] = gear({ 'Weapon 1 Swap', 'Weapon 2 Swap' }), ['3'] = gear({ 'Weapon 1 Set 3', 'Weapon 2 Set 3' }) }, wset = mainSet(), nset = build.itemsTab.GetWeaponSetCount and build.itemsTab:GetWeaponSetCount() or 1, jewels = sockets(), stats = calc() }
end
-- Strength, Dexterity, Intelligence: có bao nhiêu, cần bao nhiêu ở từng weapon set, và món nào đang gánh bao nhiêu
local ATT = { 'Str', 'Dex', 'Int' }
function API.needs(a)
  local C, two, r = build.calcsTab.calcs, build.data.itemMods.Runes ~= nil, { sets = {}, by = {} }
  local home = {}; for _, g in ipairs(build.skillsTab.socketGroupList) do for _, x in ipairs(g.gemList) do home[x] = g end end
  -- Gem chỉ dùng ở Weapon Set này thì không đòi chỉ số ở Weapon Set kia; Path of Building gộp cả hai nên báo thiếu oan
  local function at(w, slot) local env = C.initEnv(build, 'CALCULATOR', { weaponSet = two and w or nil, repSlotName = slot }); env.triggerSourceCache = {}; local L = env.requirementsTable or {}; if two then local L2 = { supNeed(w) }; for _, k in ipairs(L) do if k.source ~= 'Support Gems' then L2[#L2 + 1] = k end end; L = L2; env.requirementsTable = L end; C.perform(env, true); local o, q = env.player.output, {}
    for _, a in ipairs(ATT) do local top, src = 0, nil
      for _, k in ipairs(L) do local v, m, g = num(k[a]), 1, k.sourceGem and home[k.sourceGem]
        if k.source == 'Item' then m = num(k.sourceItem.base.weapon and o.GlobalWeaponAttributeRequirements or o.GlobalItemAttributeRequirements or 1) elseif k.source == 'Gem' then m = num(o.GlobalGemAttributeRequirements or 1); if g and g['set' .. w] == false then v = 0 end end
        v = math.floor(v * m); if v > top then top = v; src = k.sourceItem and (k.sourceItem.rarity == 'UNIQUE' and k.sourceItem.title or k.sourceItem.baseName) or k.sourceGem and k.sourceGem.nameSpec or 'Support' end end
      q[a] = num(o[a]); q['Req' .. a] = math.min(top, num(o['Req' .. a])); if q['Req' .. a] > 0 then q['why' .. a] = src end end; return q end
  for w = 1, two and build.itemsTab:GetWeaponSetCount() or 1 do r.sets[w] = at(w) end
  if a and a.brief then return r end
  for _, n in ipairs(SLOTS) do if worn(n) and not n:find('Weapon') then local q = at(1, n); local d, any = { slot = n }, false; for _, a in ipairs(ATT) do local v = r.sets[1][a] - q[a]; if v >= 1 then d[a] = v; any = true end end; if any then r.by[#r.by + 1] = d end end end
  return r
end
-- Nạp xong hoặc đổi skill chính thì tính lại FAR
function farther() FAR = nil; local n = build.itemsTab.GetWeaponSetCount and build.itemsTab:GetWeaponSetCount() or 1; if n < 2 then return end
  local M, G = mainSet(), {}; for _, g in ipairs(build.skillsTab.socketGroupList) do if g['set' .. M] == false then G[#G + 1] = g end end; if #G == 0 and not (worn('Weapon 1 Swap') or worn('Weapon 1 Set 3')) then return end
  local S, need = API.needs({ brief = true }).sets, { source = 'Support Gems' }; for _, a in ipairs(ATT) do need[a] = 0; for w, q in ipairs(S) do if w ~= M then need[a] = math.max(need[a], q['Req' .. a] - q[a] + S[M][a]) end end; need[a] = math.max(0, math.min(need[a], S[M][a])) end
  FAR = { groups = G, need = need }
end
-- Mọi món Unique nhân vật này mặc được: ô nào, cần level mấy, dòng nào (số giữa khoảng roll), dòng nào Path of Building không đọc được
local GEAR = { 'Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Belt', 'Amulet', 'Ring 1', 'Ring 2' }
-- Biến thể của phiên bản cũ: tên bắt đầu bằng "Pre 3.16.0", hoặc chỉ ghi ở cuối như "One Abyssal Socket (Pre 3.21.0)". Món rớt bây giờ không bao giờ như vậy.
local function past(v) return v:find('%f[%a]Pre %d') or v:find('%f[%a]Legacy%f[%A]') end
function API.uniques(a) local r, want = {}, a.names and {}; for _, k in ipairs(a.names or {}) do want[k] = true end
  for key, raw in pairs(stock()) do if not want or want[raw:match('^%s*([^\n]+)')] then local ok, x = pcall(function()
    local it = unique({ unique = key }); if (it.requirements and it.requirements.level or 0) > build.characterLevel then return end; local S = {}; local gem = it.base.type == 'Jewel'; if gem then for _, s in ipairs(sockets()) do if build.itemsTab:IsItemValidForSlot(it, s.slot) then S[#S + 1] = s.slot end end else for _, s in ipairs(GEAR) do if build.itemsTab:IsItemValidForSlot(it, s) then S[#S + 1] = s end end end; if #S == 0 then return end
    local V, now = {}, it.variant; for i, v in ipairs(it.variantList or {}) do if v == 'Current' then V = {}; break end; if not past(v) and (grouped(it) == 0 or choice(it, i)) then V[#V + 1] = { i = i, name = v } end end
    return { key = key, name = it.title or it.name, base = it.baseName, type = it.base.type, level = it.requirements and it.requirements.level or 0, slots = S, variants = #V > 1 and V or nil, variant = now, jewel = gem and { wide = it.jewelRadiusIndex and true or nil, limit = it.limit, mix = (it.hasAltVariant or grouped(it) > 1) and true or nil, tree = remakes(it) or nil, sub = it.base.subType } or nil } end)
    if ok and x then r[#r + 1] = x end end end
  table.sort(r, function(x, y) return x.key < y.key end); return r
end
-- Dòng Foulborn mà một món Unique có thể mang: mã và chữ, để khớp với món đang rao
function API.fouls(a) local r, want = {}, {}; for _, k in ipairs(a.names or {}) do want[k] = true end; if not data.itemMods.Foulborn then return r end
  for key, raw in pairs(stock()) do local n = raw:match('^%s*([^\n]+)'); if want[n] then pcall(function() local it, L, seen = unique({ unique = key }), {}, {}
    for _, m in ipairs(it.explicitModLines) do local f = m.newModId; if f and not seen[f] and data.itemMods.Foulborn[f] and it:CheckModLineVariant(m) then seen[f] = true; local T = {}; for _, x in ipairs(data.itemMods.Foulborn[f]) do T[#T + 1] = x end; L[#L + 1] = { id = f, t = table.concat(T, ' ') } end end
    if #L > 0 then r[#r + 1] = { key = key, name = n, list = L } end end) end end; return r
end
-- Nguyên văn mọi món Unique trong kho, để ci/make-uniques.mjs soạn sổ tra theo phiên bản
function API.raws()
  local T = {}; for n, b in pairs(build.data.itemBasesByName or build.data.itemBases) do b = b.type and b or b[1]; T[n] = b.type end
  return { raw = stock(), type = T, v = latestTreeVersion:gsub('_', '.', 1) .. '' }
end
-- Chữ của một món Unique, đúng các số app đã tính
function API.reads(a) local r = {}
  for i, c in ipairs(a.list) do local ok, x = pcall(function() local it, L = unique(c), {}
    for _, g in ipairs({ it.implicitModLines, it.explicitModLines }) do for _, m in ipairs(g or {}) do if it:CheckModLineVariant(m) then L[#L + 1] = { t = m.range and itemLib.applyRange(m.line, m.range, m.valueScalar, m.corruptedRange) or m.line, deaf = (m.extra or not m.modList or #m.modList == 0) and true or nil } end end end
    return { lines = L, corrupted = it.corrupted and true or nil } end); r[i] = ok and x or { error = tostring(x):sub(1, 200), lines = {} } end
  return r
end
function API.main(a) if SQUIRE then MUTE = a.none or false end; build.mainSocketGroup = a.i; reset(); farther(); return calc() end
-- Thử nhiều thay đổi, mỗi cái riêng lẻ: {slot, raw | base, mods | quality, runes, anoint, lines, catalyst}, {slot, empty} hoặc {group, index, gem}
-- Chế độ so sánh của Path of Building bỏ qua skill do món đồ cho (Curse on Hit, Trigger, Grants Skill, đòn đánh thường theo loại vũ khí PoE2).
-- Món nào làm đổi các skill đó thì phải mặc hẳn, để Path of Building dựng lại danh sách skill, tính, rồi trả mọi thứ về nguyên trạng.
local function grants(slot, it) if not it then return '' end; local r = {}; for _, k in ipairs(it.grantedSkills or {}) do r[#r + 1] = tostring(k.skillId) .. ':' .. tostring(k.level) end; table.sort(r); if slot:find('Weapon') then r[#r + 1] = it.base.type end; return table.concat(r, '|') end
local function sync() build.calcsTab.calcs.initEnv(build, 'MAIN') end
local function wipe(t) for k in pairs(t) do t[k] = nil end end
local function active(g) for _, x in ipairs(g and g.gemList or {}) do local d = x.grantedEffect or x.gemData and x.gemData.grantedEffect; if x.skillId or d and not d.support then return x.skillId or d.id end end end
local function snap() local st = build.skillsTab; local S = { main = build.mainSocketGroup, num = build.calcsTab.input.skill_number, list = {} }
  for i, g in ipairs(st.socketGroupList) do local f, m = {}, {}; for k, v in pairs(g) do f[k] = v end; for k, x in ipairs(g.gemList) do m[k] = x end; S.list[i] = { g, f, m } end
  local set = st.skillSets and st.skillSets[st.activeSkillSetId]; if set and set.removedSocketGroupList then S.gone = set.removedSocketGroupList; S.was = {}; for k, v in pairs(S.gone) do S.was[k] = v end end; return S end
local function unsnap(S) local L = build.skillsTab.socketGroupList; wipe(L); for i, q in ipairs(S.list) do local g = q[1]; wipe(g); for k, v in pairs(q[2]) do g[k] = v end; wipe(g.gemList); for k, x in ipairs(q[3]) do g.gemList[k] = x end; L[i] = g end
  if S.gone then wipe(S.gone); for k, v in pairs(S.was) do S.gone[k] = v end end; build.mainSocketGroup = S.main; build.calcsTab.input.skill_number = S.num end
-- Skill chính nằm ở nhóm nào sau khi danh sách đổi; không còn thì trả nil
local function refind(S) local q = S.list[S.main]; if not q then return S.main end; local L, id = build.skillsTab.socketGroupList, q[3][1] and active({ gemList = q[3] }); for i, g in ipairs(L) do if g == q[1] then return i end end; for i, g in ipairs(L) do if id and active(g) == id then return i end end end
local function put(slot, it) local T = build.itemsTab; local s, o, off = T.slots[slot], T.slots['Weapon 2'], nil; local old = s.selItemId; if it then it.id = nil; T:AddItem(it, true); s:SetSelItemId(it.id) else s:SetSelItemId(0) end
  if slot == 'Weapon 1' and it and o.selItemId ~= 0 and not T:IsItemValidForSlot(T.items[o.selItemId], 'Weapon 2') then off = o.selItemId; o:SetSelItemId(0) end
  return function() if off then o:SetSelItemId(off) end; s:SetSelItemId(old); if it then T.items[it.id] = nil; for k, id in ipairs(T.itemOrderList) do if id == it.id then table.remove(T.itemOrderList, k); break end end; it.id = nil end end, off and 'Weapon 2' end
local LOST = 'món này làm mất skill đang đo'
function API.try(a) local out, temp, plain, held = {}, nil, {}, {}
  -- keep: sắp mặc ngay món khác nên chưa cần dựng lại bộ tính
  local function back(keep) if not temp then return end; temp.undo(); HELD = {}; unsnap(temp.S); temp = nil; if keep then return end; sync(); build.buildFlag = false; reset() end
  local function run(i, f) local ok, r = pcall(f); out[i] = ok and r or { error = tostring(r):sub(1, 300) } end
  -- Món không đổi danh sách skill thử trước. Món đổi skill xếp theo từng loại, để mỗi loại chỉ phải dựng lại danh sách skill một lần.
  for i, c in ipairs(a.list) do
    if c.off or c.gem then plain[#plain + 1] = { i, c } else local ok, it = pcall(function() if c.empty then return nil end; return item(c) end); local sig = ok and grants(c.slot, it)
      if not ok then out[i] = { error = tostring(it):sub(1, 300) } elseif sig == grants(c.slot, worn(c.slot)) then plain[#plain + 1] = { i, c, it } else held[#held + 1] = { i, c, it, sig, c.slot .. '|' .. sig } end end
  end
  for _, q in ipairs(plain) do local c = q[2]; run(q[1], function() if c.off then return gemOff(c) end; if c.gem then return gemSet(c, function() return calc(nil, a.fast) end) end; return calc({ repSlotName = c.slot, repItem = q[3] }, a.fast) end) end
  table.sort(held, function(x, y) if x[5] == y[5] then return x[1] < y[1] end; return x[5] < y[5] end)
  for _, q in ipairs(held) do local c, it = q[2], q[3]; run(q[1], function()
    if not temp or temp.sig ~= q[5] then back(true); local was = worn(c.slot); temp = { sig = q[5], S = snap() }; temp.undo, temp.drops = put(c.slot, it); HELD[c.slot] = was or false; sync(); local m = refind(temp.S); if m then build.mainSocketGroup = m else temp.lost = true end end
    if temp.lost then error(LOST) end; local r = calc({ repSlotName = c.slot, repItem = it }, a.fast); r.drops = temp.drops; return r end) end
  back(); return out
end
-- Áp dụng cùng lúc. keep = false thì tính xong trả mọi thứ về như cũ.
local replant, branch
local LAYER -- các điểm passive đang thử thêm, cho lượt đi map với cả bộ
function API.all(a) local undo, over, S, moved = {}, nil, snap(), false
  local ok, r = pcall(function() for _, c in ipairs(a.list) do
    if c.rise then if a.keep then rise(c.rise) end
    elseif c.tree then if a.keep then replant(c.tree) else over = over or { add = {}, drop = {} }; for _, x in ipairs(c.tree.add or {}) do over.add[#over.add + 1] = x end; for _, x in ipairs(c.tree.drop or {}) do over.drop[#over.drop + 1] = x end end
    elseif c.gem then local L = build.skillsTab.socketGroupList[c.group].gemList; local i, old = c.index, L[c.index]; undo[#undo + 1] = function() L[i] = old end; gemSet(c)
    else MADE = {}; local it = item(c); MADE = {}; if grants(c.slot, it) ~= grants(c.slot, worn(c.slot)) then moved = true end; undo[#undo + 1] = put(c.slot, it) end
  end
  build.buildFlag = false; if moved then sync(); build.mainSocketGroup = refind(S) or error(LOST); reset() end; if a.run then LAYER = over and branch(over); local ok, r = pcall(a.run); LAYER = nil; if not ok then error(r, 0) end; return r end; return calc(over and branch(over)) end)
  if a.keep and ok then for _, c in ipairs(a.list) do moved = moved or c.rise ~= nil end; reset(); r = calc(); r.spare = math.max(0, owned() - (spent())); r.gear, r.jewels = gear(), sockets(); if moved then local m = build.mainSocketGroup; r.skills = groups(); r.main = m; build.mainSocketGroup = m; reset() end
  else for i = #undo, 1, -1 do undo[i]() end; if moved then unsnap(S); sync(); reset() end; build.buildFlag = false end
  if not ok then error(r) end; return r
end
-- Rune, soul core, idol đặt được vào món ở từng ô
-- Rune có giới hạn số lượng tính chung trên cả người: nhiều loại dùng chung một suất (mọi Legacy of ... chỉ được một)
local function limitOf(n) local _, m = next(build.data.itemMods.Runes[n] or {}); if m and m.limit then return m.limitId or n, m.limit end end
function API.runes(a) local r = { held = {} }; for _, s in pairs(build.itemsTab.slots) do local it = build.itemsTab.items[s.selItemId]; for _, n in ipairs(it and it.runes or {}) do local id = limitOf(n); if id then r.held[id] = (r.held[id] or 0) + 1 end end end; local function linesOf(it, name) local base, spec = it:GetSocketedAugmentTypes(); local d, L = build.data.itemMods.Runes[name], {}; if d then for _, k in ipairs(base == spec and { base } or { base, spec }) do for _, x in ipairs(d[k] or {}) do L[#L + 1] = x end end end; return L end
  for _, slot in ipairs(a.slots) do local it = worn(slot); if it then
    local base, spec = it:GetSocketedAugmentTypes(); local L = {}; local kinds = base == spec and { base } or { base, spec }
    for name, d in pairs(build.data.itemMods.Runes) do local lines, lv, lim, uni = {}, 0, nil, true
      for _, k in pairs(kinds) do local m = d[k]; if m then for _, x in ipairs(m) do lines[#lines + 1] = x end; lv = math.max(lv, m.levelReq or 0); lim = m.limit; uni = m.canSocketInUniqueItems end end
      if #lines > 0 and lv <= build.characterLevel and (it.rarity ~= 'UNIQUE' or uni) then L[#L + 1] = { name = name, lines = lines, limit = lim, lid = lim and limitOf(name) or nil } end end
    table.sort(L, function(x, y) return x.name < y.name end); local now = {}; for i, n in ipairs(it.runes or {}) do now[i] = { name = n, lines = linesOf(it, n), lid = limitOf(n) } end; r[slot] = { list = L, now = now } end end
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
  for _, d in pairs(build.data.gems) do local e = d.grantedEffect; if one and e and e.support and not e.hidden and not e.legacy and not d.name:find('^Awakened') and (d.naturalMaxLevel or 0) >= 20 and not turns(e) and calcLib.canGrantedEffectSupportActiveSkill(e, act) then r[#r + 1] = { id = d.id, name = d.name, color = e.color } elseif not one and e and e.support and not e.hidden and ((d.Tier or 0) > 0 or d.tags.lineage) and calcLib.canGrantedEffectSupportActiveSkill(e, act) and not (d.tags.lineage and turns(e)) then r[#r + 1] = { id = d.id, name = d.name, tier = d.Tier, family = d.gemFamily, lineage = d.tags.lineage or nil } end end
  table.sort(r, function(x, y) return x.name < y.name end); return r
end
local EMPTY = setmetatable({}, { __jsontype = 'array' })
-- ---------- Cây passive ----------
local KIND = { Notable = 'N', Keystone = 'K', Socket = 'J', Mastery = 'M', Normal = 's' }
local function shown(n) return not n.ascendancyName and KIND[n.type] and n.x and not n.variantRequirement and not n.isMultipleChoiceVariant and not n.unlockConstraint end
-- Hồi mỗi giây: Life và Energy Shield, từ regen, leech, recoup
-- Cây như trong Path of Building: để chính PassiveTreeView của nó vẽ, chỉ ghi lại từng lệnh vẽ (hình nào, ở đâu, màu gì).
-- add, drop: điểm nên lấy và nên bỏ, hiện bằng chế độ so sánh cây có sẵn của nó: xanh là lấy, đỏ là bỏ.
local VIEW
-- Mọi class và ascendancy, để ci/engine/uses.mjs biết bản gốc dùng những hình nào
function API.classes() local r = {}; for i, c in pairs(build.spec.tree.classes) do local n = 0; for k in pairs(c.classes or {}) do if type(k) == 'number' and k > n then n = k end end; r[#r + 1] = { i, n } end; return r end
function API.draw(a)
  if a.class then build.spec:SelectClass(a.class); build.spec:SelectAscendClass(a.asc or 0) end
  VIEW = VIEW or new('PassiveTreeView'):PassiveTreeView(); local spec, size = build.spec, build.spec.tree.size; VIEW.zoom, VIEW.zoomLevel, VIEW.zoomX, VIEW.zoomY = 1, 0, 0, 0; VIEW.searchStrCached = VIEW.searchStr
  local on = {}; for _, i in ipairs(a.add or {}) do on[i] = true end; for _, i in ipairs(a.drop or {}) do on[i] = false end; if a.every then for i, n in pairs(spec.nodes) do on[i] = not n.alloc end end; VIEW.compareSpec = nil
  if next(on) then VIEW.compareSpec = setmetatable({ nodes = setmetatable({}, { __index = function(t, i) local n = spec.nodes[i]; if not n or on[i] == nil then return n end; local c = setmetatable({ alloc = on[i] }, { __index = n }); rawset(t, i, c); return c end }) }, { __index = spec }) end
  local Q, T, at, n, la, su, C = {}, {}, {}, 0, 0, 0, { 1, 1, 1, 1 }; local function tex(h) local f = h and h.file or ''; if not at[f] then T[#T + 1] = f; at[f] = #T end; return at[f] end
  local function put(h, V, U, stack) n = n + 1; Q[n] = { la, su, n, tex(h), stack or 1, V, U, C } end
  local was = {}; for _, k in ipairs({ 'DrawImage', 'DrawImageQuad', 'SetDrawColor', 'SetDrawLayer', 'DrawString', 'SetViewport', 'GetCursorPos', 'IsKeyDown' }) do was[k] = _G[k] end
  function SetDrawLayer(l, s) if l then la = l; su = s or 0 else su = s or 0 end end
  function SetDrawColor(r, g, b, o) if type(r) == 'string' then local h = r:match('%^x(%x%x%x%x%x%x)'); if h then C = { tonumber(h:sub(1, 2), 16) / 255, tonumber(h:sub(3, 4), 16) / 255, tonumber(h:sub(5, 6), 16) / 255, 1 } else C = { 1, 1, 1, 1 } end elseif r then C = { r, g or 0, b or 0, o or 1 } end end
  function DrawImage(h, x, y, w, t, ...) if not h then return end; local U, k = { ... }, nil; if #U < 4 then k = U[1]; U = { 0, 0, 1, 1 } else k = U[5] end; put(h, { x, y, x + w, y, x + w, y + t, x, y + t }, { U[1], U[2], U[3], U[2], U[3], U[4], U[1], U[4] }, k) end
  function DrawImageQuad(h, x1, y1, x2, y2, x3, y3, x4, y4, ...) if not h then return end; local U, k = { ... }, nil; if #U < 8 then k = U[1]; U = { 0, 0, 1, 0, 1, 1, 0, 1 } else k = U[9] end; put(h, { x1, y1, x2, y2, x3, y3, x4, y4 }, U, k) end
  function DrawString() end; function SetViewport() end; function GetCursorPos() return -1e9, -1e9 end; function IsKeyDown() return false end
  local ok, e = pcall(VIEW.Draw, VIEW, build, { x = -size / 2, y = -size / 2, width = size, height = size }, {}); for k, f in pairs(was) do _G[k] = f end; if not ok then error(e) end
  table.sort(Q, function(p, q) if p[1] ~= q[1] then return p[1] < q[1] end; if p[2] ~= q[2] then return p[2] < q[2] end; return p[3] < q[3] end)
  local out = {}; for i, q in ipairs(Q) do local V, U, c = q[6], q[7], q[8]; out[i] = ('%d %d %.1f %.1f %.1f %.1f %.1f %.1f %.1f %.1f %.5g %.5g %.5g %.5g %.5g %.5g %.5g %.5g %.3g %.3g %.3g %.3g'):format(q[4] - 1, q[5] - 1, V[1], V[2], V[3], V[4], V[5], V[6], V[7], V[8], U[1], U[2], U[3], U[4], U[5], U[6], U[7], U[8], c[1], c[2], c[3], c[4] or 1) end
  return { size = size, tex = T, quads = table.concat(out, '\n') }
end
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
      else q.sd = n.sd or {}; q.deaf = {}; for i, m in ipairs(n.mods or {}) do if not m.combined and (not m.list or m.extra) then q.deaf[#q.deaf + 1] = i end end; if #q.deaf == 0 and n.grantedSkills and #n.grantedSkills > 0 then q.deaf[1] = 1 end end
      if q.attr and not n.alloc then q.opt = {}; for i, o in ipairs(n.options or {}) do if not o.unlockedBy then q.opt[#q.opt + 1] = { o = i, name = o.name or o.dn, sd = o.sd } end end end
    end; N[#N + 1] = q end end
  local own, u = spent()
  local o = CF({}, false); return { nodes = N, start = start, spare = math.max(0, owned() - own), used = u, level = build.characterLevel, heal = heal(o), mp = num(o.ManaRegenRecovery) + num(o.ManaLeechGainRate), use = num(o.ManaPerSecondCost) }
end
-- Mọi điểm trên cây kể cả ascendancy: chỗ, cỡ, tên, dòng, để rê chuột vào là đọc được
function API.names() local S, T, r = build.spec, build.spec.tree, {}; for id, n in pairs(S.nodes) do if n.x and n.dn and n.size and KIND[n.type] and not (n.group and n.group.isProxy) and not n.isProxy then
  local fx; if n.type == 'Mastery' and not n.alloc then fx = {}; for _, e in ipairs(n.masteryEffects or {}) do local f = T.masteryEffects[e.effect]; if f then fx[#fx + 1] = f.sd end end; if #fx == 0 then fx = nil end end
  r[#r + 1] = { i = id, x = n.x, y = n.y, r = n.size, k = KIND[n.type], n = n.dn, sd = not fx and n.sd and #n.sd > 0 and n.sd or nil, fx = fx, on = n.alloc or nil, set = (n.allocMode or 0) > 0 and n.allocMode or nil, asc = n.ascendancyName, quest = n.isQuestReward or nil } end end; return r end
-- Tên riêng mà game dùng cho từng điểm passive, gem và ascendancy: Build Planner trong PoE2 chỉ hiểu các tên này
function API.ids() local N, K, A = {}, {}, {}
  for id, n in pairs(build.spec.nodes) do if n.stringId and type(id) == 'number' and id < 65536 then N[#N + 1] = { id, n.stringId } end end
  -- Trùng tên thì lấy viên còn trong game (Tier từ 1). Số thứ ba: level nhân vật cần có để cắt được viên đó, support thì là Tier
  local by = {}; for _, d in pairs(data.gems) do if d.gameId and d.name then local o = by[d.name]; if not o or (o.Tier or 0) < 1 and (d.Tier or 0) >= 1 then by[d.name] = d end end end
  for name, d in pairs(by) do local ge, t = d.grantedEffect, d.Tier or 0; local L = ge and not ge.support and ge.levels and ge.levels[math.max(1, t)]; K[#K + 1] = { name, d.gameId, ge and ge.support and -t or L and num(L.levelRequirement) or 0 } end
  for _, c in pairs(build.spec.tree.classes) do for _, x in pairs(c.classes or {}) do if x.name and x.internalId then A[#A + 1] = { x.name, x.internalId } end end end
  return { nodes = N, gems = K, asc = A } end
-- Lựa chọn của điểm thuộc tính: số thứ tự, hoặc tên thuộc tính khi đường đi lấy từ một build mẫu
local function picked(n, a) if type(a) ~= 'string' then return a end; for i, o in ipairs(n and n.options or {}) do if (o.name or o.dn) == a then return i end end end
-- Điểm giả để đo: chỉ lấy các dòng không nằm trong skip; attr là lựa chọn của điểm thuộc tính, effect là hiệu ứng mastery
local function ghost(x)
  local S, T = build.spec, build.spec.tree; local n = S.nodes[x.id]; if not n then error('không có điểm passive ' .. tostring(x.id)) end
  local src = x.attr and n.options[picked(n, x.attr)] or x.effect and T.masteryEffects[x.effect] or n; if not src.mods then T:ProcessStats(src) end
  local skip, M = {}, new('ModList'):ModList(); for _, i in ipairs(x.skip or {}) do skip[i] = true end
  for i, m in ipairs(src.mods or {}) do if m.list and not m.extra and not skip[i] then for _, mod in ipairs(m.list) do M:AddMod(modLib.setSource(mod, 'Tree:' .. x.id)) end end end
  return setmetatable({ modList = M, allocMode = 0, alloc = true }, { __index = n })
end
function branch(c) local o = { addNodes = {}, removeNodes = {} }; for _, x in ipairs(c.add or {}) do o.addNodes[ghost(x)] = true end; for _, id in ipairs(c.drop or {}) do local n = build.spec.allocNodes[id]; if not n then error('điểm ' .. tostring(id) .. ' không có trên cây') end; o.removeNodes[n] = true end; return o end
-- Đổi hẳn trên cây: bỏ trước, lấy sau, rồi để Path of Building nối lại đường
function replant(c) local S, T = build.spec, build.spec.tree
  for _, id in ipairs(c.drop or {}) do local n = S.allocNodes[id]; if n then S:DeallocSingleNode(n) end end
  for _, x in ipairs(c.add or {}) do local n = S.nodes[x.id]; if n then n.alloc = true; n.allocMode = 0; S.allocNodes[x.id] = n
    if x.attr then S:SwitchAttributeNode(x.id, picked(n, x.attr)) elseif x.effect then n.sd = T.masteryEffects[x.effect].sd; n.allMasteryOptions = false; T:ProcessStats(n); S.masterySelections[x.id] = x.effect end end end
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
-- Đi thử map: mỗi tình huống {me, foe, curse, pen} là các mod thêm vào phía người chơi và phía quái, y như mục Configuration của Path of Building, xong thì trả lại nguyên trạng.
local PENS = { 'enemyFirePen', 'enemyColdPen', 'enemyLightningPen' }
local function inside(c, f) local tab, was = build.configTab, {}; local M0, E0 = tab.modList, tab.enemyModList
  local function more(from, add) local l = new('ModList'); if l.ModList then l = l:ModList() end; l:AddList(from); for _, m in ipairs(add or {}) do l:NewMod(m[1], m[2], m[3], 'Map') end; return l end
  local me = more(M0, c.me); for _, k in ipairs(c.curse or {}) do me:NewMod('ExtraCurse', 'LIST', { skillId = k[1], level = k[2], applyToPlayer = true }, 'Map') end
  if (c.pen or 0) > 0 then for _, k in ipairs(PENS) do was[k] = { tab.input[k] }; tab.input[k] = num(tab.input[k] or tab.placeholder[k]) + c.pen end end; tab.modList, tab.enemyModList = me, more(E0, c.foe)
  local ok, r = pcall(f); tab.modList, tab.enemyModList = M0, E0; for k, v in pairs(was) do tab.input[k] = v[1] end; return ok, r
end
function API.maps(a) local out = {}; if a.with then local L = a.with; return API.all({ list = L, run = function() return API.maps({ list = a.list }) end }) end -- with: đi thử map khi đã mặc cả bộ đồ của kế hoạch
  for i, c in ipairs(a.list) do
    local ok, r = inside(c, function() local f, o = fresh(); if LAYER then o = f(LAYER, false) end; local q, m = pack(o), o.Minion; local minion = m and num(m.CombinedDPS) * many(o) >= num(o.CombinedDPS)
      local t = { dps = q.dps, heal = q.heal, ehp = q.TotalEHP, life = q.Life, es = q.EnergyShield, pool = (q.Life > 1 and q.Life or 0) + q.EnergyShield, armour = q.Armour, M = {}, critCut = num(o.CritExtraDamageReduction), mana = num(o.ManaRegenRecovery) + num(o.ManaLeechGainRate) + num(o.ManaRecoupRecoveryAvg), cost = num(o.ManaPerSecondCost), move = q.EffectiveMovementSpeedMod, act = num(o.ActionSpeedMod), rate = num(o.HitSpeed or o.Speed), proxy = (minion or num(o.Bodies) > 0) and true or false, avoid = {} }
      for j, k in ipairs({ 'Physical', 'Fire', 'Cold', 'Lightning', 'Chaos' }) do t.M[j] = num(o[k .. 'MaximumHitTaken']) end; for _, k in ipairs({ 'Freeze', 'Shock', 'Ignite', 'Poison', 'Bleed', 'Stun' }) do t.avoid[k] = num(o[k .. 'AvoidChance']) end; return t end)
    out[i] = ok and r or { error = tostring(r):sub(1, 300) }
  end; reset(); return out
end
-- Thử từng món đồ khi đang ở trong map đó
function API.mapfix(a) local ok, r = inside(a.scene, function() reset(); if a.all then return { API.all({ list = a.all }) } end; return API.try({ list = a.list }) end); reset(); if not ok then error(r) end; return r end
function advise(s) local a = json.decode(s); local f = API[a.op]; if not f then error('không có lệnh ' .. tostring(a.op)) end; local r = f(a); if type(r) == 'table' and next(r) == nil then r = EMPTY end; return json.encode(r) end
return 'ok'
