-- Dựng cả nhân vật từ số 0 bằng chính Path of Building: vũ khí, support, đồ Unique và Rare đúng luật mod, ascendancy, cây passive, aura, jewel, flask.
-- Một mã cho cả hai game, chạy trong app (WebAssembly) lẫn trên máy chủ (LuaJIT, ci/engine/lab.py). Mọi con số đều do Path of Building tính.
local F = {}; FORGE = F
local TWO = data.itemMods.Runes ~= nil
local C -- việc đang làm
local BASES = {}; if data.itemBasesByName then for nm, L in pairs(data.itemBasesByName) do BASES[nm] = L[1] end else BASES = data.itemBases end
local function num(v) if type(v) ~= 'number' or v ~= v then return 0 end; if v > 1e15 then return 1e15 end; return v end
local function keys(t) local r = {}; for k in pairs(t) do r[#r + 1] = k end; table.sort(r, function(a, b) return tostring(a) < tostring(b) end); return r end
local function has(e, t) return t and e.skillTypes and e.skillTypes[t] or false end
local TICK, N = 0, 0
-- Nhường lại cho app sau mỗi lượt tính, để thanh tiến độ chạy và người chơi dừng được
local function breathe() N = N + 1; TICK = TICK + 1; if TICK >= (C.every or 40) and coroutine.running() then TICK = 0; coroutine.yield() end end

-- ---------- Rage ----------
-- Path of Building coi mọi nguồn Rage là đủ để giữ Rage tối đa. Ở đây chỉ nhận nguồn mà skill đang dùng nạp được liên tục.
local GONE = {}
local function steady(l) l = l:lower(); local e = C and C.skill; if not e then return true end
  if l:find('when you lose') or l:find('kill') or l:find('warcry') or l:find('hit by') or l:find('retaliat') or l:find('block') or l:find('stun') or l:find('heavy') then return false end
  if l:find('melee') then return has(e, SkillType.Melee) end; if l:find('attack') or l:find('weapon') or l:find('axes') or l:find('swords') then return has(e, SkillType.Attack) end; return true end
local function fake(m) return type(m) == 'table' and m.name == 'Condition:CanGainRage' end
local PARSE = modLib.parseMod
modLib.parseMod = function(l, ...) local L, x = PARSE(l, ...); if type(L) == 'table' and type(l) == 'string' and l:find('[Rr]age') and not steady(l) then local R = {}; for _, m in ipairs(L) do if not fake(m) then R[#R + 1] = m end end; return R, x end; return L, x end
local function rageRule() for _, g in ipairs(GONE) do table.insert(g[1], g[2]) end; GONE = {}; local T = build.spec.tree
  local seen = {}; for _, set in ipairs({ T.nodes, T.masteryEffects or {}, build.spec.nodes }) do for _, n in pairs(set) do local bad, ok; for _, l in ipairs(n.sd or {}) do if l:find('[Rr]age') then local x = l:lower(); if not steady(l) then bad = true elseif x:find('gains? %d+ rage') or x:find('gains? maximum rage') or x:find('regenerate') then ok = true end end end
    if bad and not ok then local L = n.modList; if L and not seen[L] then seen[L] = true; for i = #L, 1, -1 do if fake(L[i]) then GONE[#GONE + 1] = { L, table.remove(L, i) } end end end end end end end

-- ---------- Ba hạng ----------
-- start: vừa vào endgame, đồ rẻ. hard: chơi Hardcore lâu dài. max: trần damage, đồ roll đẹp nhất.
-- fit (PoE2): món Rare không được khó kiếm hơn đồ người chơi Hardcore đang mặc. 1: ngang món ở giữa, 2: ngang món tốt hơn ba phần tư. tops: tối đa mấy dòng ở hai bậc cao nhất
local GRADE = {
  start = { need = 0.6, lvl = 85, wT = 0.9, roll = 0.5, tier = TWO and 0.9 or 0.78, affix = TWO and 6 or 4, fit = 1, tops = 2, uniq = { 30, 12 }, clean = true, flask = 3, awk = false, infl = false, jewel = 3 },
  hard = { need = 1, lvl = 94, wT = 1.0, roll = 0.5, tier = TWO and 1 or 0.88, affix = TWO and 6 or 5, fit = 2, tops = 3, uniq = { 760, 400 }, clean = true, flask = 4, awk = false, infl = false, jewel = 4 },
  max = { need = 1, lvl = 98, wT = 0.15, roll = 1, tier = 1, affix = 6, uniq = nil, clean = false, flask = 5, awk = true, infl = true, jewel = 4 },
}

-- Gem người chơi cắt hoặc nhặt được, không phải skill do ascendancy hay món đồ cho
local function real(d) local e = d.grantedEffect; return e and not e.hidden and not e.fromTree and not e.fromItem and (not TWO or e.support or (d.Tier or 0) > 0) end

-- ---------- Tính và chấm ----------
local calcs = build.calcsTab.calcs
local CF
local function reset() CF = RUN end -- RUN ở advise.lua: cùng phép tính, bỏ lượt tính nền trước mỗi lần dựng bộ so sánh
local function sync() build.buildFlag = true; runCallback('OnFrame'); reset() end
local HIT = { 'Physical', 'Fire', 'Cold', 'Lightning', 'Chaos' }
-- Độ trâu: trung bình nhân của đòn to nhất chịu được theo từng loại, thêm một phần Effective HP để tính cả né, block
local function tough(o) local t = 0; for _, k in ipairs(HIT) do t = t + math.log(math.max(1, math.min(90000, num(o[k .. 'MaximumHitTaken'])))) end; return 0.75 * t / 5 + 0.25 * math.log(math.max(1, math.min(1e6, num(o.TotalEHP)))) end
-- Mức đòn một nhân vật Hardcore cần chịu được (đòn báo trước của boss pinnacle kèm mod map). Dưới mức này thì trâu thêm bao nhiêu đáng bấy nhiêu, quá mức thì phần dư chỉ tính ba phần mười.
local GOAL = { Physical = 11000, Fire = 25000, Cold = 25000, Lightning = 25000, Chaos = 16000, EHP = 150000 }
local function soft(x, g) g = g * C.g.need; if x <= g then return math.log(math.max(1, x)) end; return math.log(g) + 0.3 * math.log(x / g) end
local function safe(o) local t = 0; for _, k in ipairs(HIT) do t = t + soft(num(o[k .. 'MaximumHitTaken']), GOAL[k]) end; return 0.75 * t / 5 + 0.25 * soft(num(o.TotalEHP), GOAL.EHP) end
-- Chỗ yếu nhất mới là chỗ giết người: chịu được mấy đòn trung bình của boss map (cùng thước với trang Map và trang Sống sót). Trung bình nhân ở trên không thấy được build trâu mọi mặt trừ vật lý.
local BOSS_LV, BOSS_WANT = { hard = TWO and 79 or 83, start = TWO and 74 or 77 }, { hard = 2.6, start = 2 }
local function thin(o) local lv = BOSS_LV[C.grade]; if not lv then return 0 end; local hit, low = 6 * data.monsterDamageTable[lv], 1e9; for _, k in ipairs(HIT) do low = math.min(low, num(o[k .. 'MaximumHitTaken']) / (hit * (k == 'Chaos' and 0.4 or 1))) end
  local w = BOSS_WANT[C.grade]; return low < w and math.log(w / math.max(0.05, low)) or 0 end
-- Damage thật lên một boss. Totem và minion nhân số con; không tính Culling Strike vì đó không phải damage.
local function damage(o)
  local d = crowd(o, C.totem and math.max(1, num(o.ActiveTotemLimit)) or 1, num(o.CombinedDPS) - num(o.CullingDPS))
  if o.Minion then local n = C.minions or 1; if C.limit and not C.count then n = math.min(30, math.max(1, num(o[C.limit]))) end; d = math.max(d, crowd(o.Minion, n, num(o.Minion.CombinedDPS) - num(o.Minion.CullingDPS))) end
  return d
end
local function score(o)
  local d = damage(o); if d <= 0 then d = 1e-3 end; local s = math.log(d) + C.g.wT * safe(o) - 0.9 * thin(o)
  for _, e in ipairs({ 'Fire', 'Cold', 'Lightning' }) do local m = num(o[e .. 'Resist']); if m < 75 then s = s - (C.clean and 0.02 or 0.012) * (75 - m) end end
  if num(o.Life) > 1 and num(o.ChaosResist) < C.chaos then s = s - 0.003 * (C.chaos - num(o.ChaosResist)) end
  for _, a in ipairs({ 'Str', 'Dex', 'Int' }) do local need = num(o['Req' .. a]) - num(o[a]); if need > 0 then s = s - 0.05 - 0.004 * need end end
  -- Phải còn đủ Mana, Life hoặc Energy Shield để dùng skill; mìn giữ chỗ Mana cho tới khi nổ
  local cost = num(o.ManaCost); local want = cost * (C.mine and 12 or 3); local free = num(o.ManaUnreserved)
  if cost > 0 and free < want then s = s - 0.08 - 0.5 * (want - math.max(0, free)) / want end; if free < 0 then s = s - 0.5 - 0.002 * -free end
  -- Mana: tính cả một Mana Flask uống đều. Cạn trước 12 giây thì trừ điểm nặng, vì damage đó không giữ được
  local drain = num(o.ManaPerSecondCost) - num(o.ManaRegenRecovery) - num(o.ManaLeechGainRate) - num(o.ManaOnHitRate) - (TWO and 120 or 90); if drain > 0 and cost > 0 then local t = math.max(0, free) / drain; if t < 12 then s = s - 0.6 * (1 - t / 12) end end
  -- Skill trả bằng Life hay Energy Shield: một lần dùng không quá một phần tám máu, và không mất quá 4% máu mỗi giây sau khi hồi
  for _, k in ipairs({ { 'LifeCost', 'LifePerSecondCost', 'LifeUnreserved', 'LifeRegenRecovery', 'LifeLeechGainRate', 'LifeOnHitRate' }, { 'ESCost', 'ESPerSecondCost', 'EnergyShield', 'EnergyShieldRegenRecovery', 'EnergyShieldLeechGainRate', 'EnergyShieldOnHitRate' } }) do local c, have = num(o[k[1]]), math.max(1, num(o[k[3]])); if c > 0 or num(o[k[2]]) > 0 then
    if c > have / 8 then s = s - math.min(4, 0.3 + 4 * (c / have - 0.125)) end; local net = (num(o[k[2]]) - num(o[k[4]]) - num(o[k[5]]) - num(o[k[6]])) / have; if net > 0.04 then s = s - math.min(4, 0.1 + 6 * (net - 0.04)) end end end
  -- Bể máu thật: Ward chỉ đỡ được đòn đầu rồi vỡ, nên Life, Energy Shield và Mana đỡ thay phải đủ cho các đòn sau
  if C.grade ~= 'max' then local pool, want = 1e9, (TWO and 3600 or 4400) * C.g.need ^ 0.7; for _, k in ipairs(HIT) do local v = num(o[k .. 'TotalPool']); if v > 1 and not (k == 'Chaos' and num(o.Life) <= 1) then pool = math.min(pool, v) end end; if pool < 1e9 and pool < want then s = s - 1.1 * math.log(want / pool) end end
  if num(o.LifeUnreserved) < 0 or num(o.SpiritUnreserved) < 0 then s = s - 2 end
  if C.grade ~= 'max' then s = s + 0.6 * math.min(0.6, math.max(-0.3, (o.EffectiveMovementSpeedMod or 1) - 1)) end -- giày không có tốc độ chạy thì không ai mặc: Path of Building không chấm việc này
  if num(o.TotalDegen) > 0 and num(o.TotalNetRegen) < 0 then s = s - 0.4 - math.min(2, -num(o.TotalNetRegen) / math.max(1, num(o.Life) + num(o.EnergyShield)) * 8) end -- tự mất máu nhanh hơn hồi, như Righteous Fire
  return s, d
end
F.score, F.damage = score, damage
local function eval(over) breathe(); local ok, o = pcall(CF, over or {}, false); if not ok then return -99, 0 end; return score(o) end
local function now() return CF({}, false) end

-- ---------- Đồ ----------
local function make(raw) local ok, it = pcall(function() return new('Item'):Item(raw) end); if ok and it and it.base then return it end end
local function worn(slot) local s = build.itemsTab.slots[slot]; return s and build.itemsTab.items[s.selItemId] end
local function drop(it) local T = build.itemsTab; if it and T.items[it.id] == it then for n, s in pairs(T.slots) do if s.selItemId == it.id then return end end; T.items[it.id] = nil; for k, id in ipairs(T.itemOrderList) do if id == it.id then table.remove(T.itemOrderList, k); break end end end end
local function wear(slot, it) local T = build.itemsTab; local s = T.slots[slot]; if not s then return end; local old = worn(slot); if it then it.id = nil; T:AddItem(it, true); s:SetSelItemId(it.id) else s:SetSelItemId(0) end; T:PopulateSlots(); drop(old); sync() end
local function test(slot, it) return eval({ repSlotName = slot, repItem = it }) end
local INF = { shaper = 'Shaper Item', elder = 'Elder Item', crusader = 'Crusader Item', adjudicator = 'Warlord Item', basilisk = 'Hunter Item', eyrie = 'Redeemer Item' }
local NOARM = { Ring = true, Amulet = true, Belt = true, Quiver = true, Jewel = true, Flask = true }
local function raw(base, infl, mods, o)
  o = o or {}; local b, r = BASES[base], C.g.roll; local imp = {}; if o.implicits then imp = o.implicits else for l in (b.implicit or ''):gmatch('[^\n]+') do imp[#imp + 1] = '{range:' .. r .. '}' .. l end end
  local L = { 'Rarity: ' .. (o.rarity or 'RARE'), o.name or 'Rare ' .. b.type, base }; if o.rarity == 'MAGIC' then table.remove(L, 2) end; for _, k in ipairs(infl or {}) do L[#L + 1] = INF[k] end; L[#L + 1] = 'Item Level: ' .. (C.ilvl or 84); if b.armour or b.weapon then L[#L + 1] = 'Quality: 20' end
  if o.runes and #o.runes > 0 then L[#L + 1] = 'Sockets: ' .. (('S '):rep(#o.runes)):sub(1, -2); for _, n in ipairs(o.runes) do L[#L + 1] = 'Rune: ' .. n end end
  local ench = o.ench or {}; L[#L + 1] = 'Implicits: ' .. (#imp + #ench); for _, l in ipairs(ench) do L[#L + 1] = '{enchant}' .. l end; for _, l in ipairs(imp) do L[#L + 1] = l end
  for _, m in ipairs(mods) do for _, l in ipairs(m.lines) do L[#L + 1] = (m.craft and '{crafted}' or '') .. '{range:' .. r .. '}' .. l end end; return table.concat(L, '\n')
end
-- Luật lấy từ file game, xem ci/make-groups.mjs. fam: nhóm mod thật của từng loại dòng, hai dòng cùng nhóm không bao giờ nằm chung một món. w: trọng số ước tính (PoE2). real: độ khó của đồ người chơi Hardcore đang mặc
local LAW, KIND = {}, {}
local function famOf(g) local r = KIND[g]; if not r then r = {}; for x in ((LAW.fam or {})[g] or g):gmatch('%S+') do r[#r + 1] = x end; KIND[g] = r end; return r end
local function feud(a, b) for _, x in ipairs(famOf(a)) do for _, y in ipairs(famOf(b)) do if x == y then return true end end end; return false end
local function heft(g, t, ring) local w = LAW.w and (ring and LAW.w[g .. '@Ring'] or LAW.w[g]); return w and w[math.min(t, #w)] or 1000 end
local function middle(l) local n, t = 0, 0; for a, b in l:gmatch('%((%-?[%d%.]+)%-(%-?[%d%.]+)%)') do n = n + 1; t = t + math.abs(tonumber(a) + tonumber(b)) / 2 end; if n == 0 then for a in l:gmatch('[%d%.]+') do n = n + 1; t = t + (tonumber(a) or 0) end end; return n > 0 and t / n or 1 end
local function ways(m) return (m.group or '') .. '|' .. m[1]:gsub('[%d%.%-%+%(%)]+', '#') .. (m[2] or ''):gsub('[%d%.%-%+%(%)]+', '#') end
-- Độ khó của từng dòng trên một base PoE2: -log10 tỉ lệ ra đúng dòng đó từ bậc đó trở lên, trong số các dòng cùng bên. Cùng cách tính với web/scarce.js
local HARD = {}
local function ladder(base)
  if HARD[base] then return HARD[base] end; local b, F1, W = BASES[base], {}, { Prefix = 0, Suffix = 0 }; local tags = {}; for k, v in pairs(b.tags or {}) do if v and not k:find('^genesis_tree') then tags[k] = true end end
  for _, m in pairs(data.itemMods.Item) do if (m.type == 'Prefix' or m.type == 'Suffix') and m.weightKey and m[1] then local w = 0; for i, k in ipairs(m.weightKey) do if tags[k] or k == 'default' then w = m.weightVal[i] or 0; break end end; if w > 0 then local k = ways(m); F1[k] = F1[k] or {}; table.insert(F1[k], m) end end end
  local H = { of = {}, line = {} }; for k, L in pairs(F1) do table.sort(L, function(x, y) if x.level ~= y.level then return x.level > y.level end; return middle(x[1]) > middle(y[1]) end); for t, m in ipairs(L) do local w = heft(m.group, t, b.type == 'Ring'); W[m.type] = W[m.type] + w; H.of[m] = { t = t, n = #L, w = w } end end
  for _, L in pairs(F1) do local sum = 0; for _, m in ipairs(L) do local q = H.of[m]; sum = sum + q.w; q.h = -math.log10(sum / W[m.type]); q.top = q.t <= 2 and q.n >= 4 end end; H.F = F1; HARD[base] = H; return H
end
-- Một món ở ô này được khó tới đâu. nil: không giới hạn
local function room(slot, base) if not TWO or not C.g.fit or not LAW.real then return end; local k = slot:gsub('^Ring %d$', 'Ring'); if k == 'Weapon 2' and BASES[base].weapon then k = 'Weapon 1' end; local r = LAW.real[k]; return r and r[C.g.fit] end
-- Kho dòng đúng luật cho một base: chỉ dòng có tỉ lệ ra lớn hơn 0, theo item level và influence
local POOL = {}
local function pool(base, infl, src)
  local id = base .. '|' .. table.concat(infl or {}, '+') .. '|' .. (src or '') .. '|' .. C.grade; if POOL[id] then return POOL[id] end
  local b = BASES[base]; local tags, L, top = {}, {}, {}; for k, v in pairs(b.tags or {}) do if v and not k:find('^genesis_tree') then tags[k] = true end end; for _, k in ipairs(infl or {}) do local t = (b.influenceTags or {})[k]; if t then tags[t] = k end end
  local cap = math.floor(C.ilvl * C.g.tier); for id, m in pairs(data.itemMods[src or (TWO and 'Item' or 'Explicit')]) do if (m.type == 'Prefix' or m.type == 'Suffix') and (m.level or 1) <= cap and m.weightKey and m[1] then
    local w, by = 0, nil; for i, k in ipairs(m.weightKey) do if tags[k] or k == 'default' then w, by = m.weightVal[i] or 0, k; break end end; local up = C.g.infl and (m.affix or ''):find('Elevated') and by and by ~= 'default'
    if w > 0 or up then local key = (m.group or '') .. '|' .. m[1]:gsub('[%d%.%-%+%(%)]+', '#') .. (m[2] or ''):gsub('[%d%.%-%+%(%)]+', '#'); if not top[key] or m.level > top[key].level then top[key] = m end end end end
  local H = TWO and not src and C.g.fit and LAW.w and ladder(base); local function entry(m) local t = {}; for i = 1, 8 do if type(m[i]) == 'string' then t[#t + 1] = m[i] end end; local q = H and H.of[m]; return { pre = m.type == 'Prefix', group = m.group or t[1], lines = t, lv = m.level or 1, h = q and q.h, top = q and q.top } end
  for _, m in pairs(top) do local e = entry(m); L[#L + 1] = e; local q = H and H.of[m]; if q then e.alt = {}; local F1 = H.F[ways(m)]; for _, d in ipairs({ 1, 2, 4 }) do local a = F1[q.t + d]; if a and middle(m[1]) > 0 then local x = entry(a); x.part = math.min(1, middle(a[1]) / middle(m[1])); e.alt[#e.alt + 1] = x end end end end -- bậc thấp hơn của cùng dòng: yếu hơn nhưng dễ kiếm hơn
  if not TWO and not src and data.masterMods then local ar, best = b.armour, {}; local function fits(l) if not ar or not l:find('%% increased') and not l:find('^%+%([%d%-]+%) to [%a ]+$') then return true end; local a, e, s = ar.ArmourBaseMin, ar.EvasionBaseMin, ar.EnergyShieldBaseMin; if l:find('Armour') and not a or l:find('Evasion') and not e or l:find('Energy Shield') and not s then return false end; return not (l:find('increased Energy Shield') and (a or e)) end
    for _, m in ipairs(data.masterMods) do if m.types and m.types[b.type] and (m.type == 'Prefix' or m.type == 'Suffix') and fits(m[1] or '') then local key = m.group .. '|' .. (m[1] or ''):gsub('[%d%.%-%+%(%)]+', '#'); if not best[key] or m.level >= best[key].level then best[key] = m end end end
    for _, m in pairs(best) do local t = {}; for i = 1, 8 do if type(m[i]) == 'string' then t[#t + 1] = m[i] end end; L[#L + 1] = { pre = m.type == 'Prefix', group = m.group, lines = t, craft = true, lv = m.level } end end
  table.sort(L, function(x, y) return x.lines[1] .. x.group < y.lines[1] .. y.group end); POOL[id] = L; return L
end
local function affords(S, m, cap) local h, t = m.h or 0, m.top and 1 or 0; for _, x in ipairs(S) do h = h + (x.h or 0); if x.top then t = t + 1 end end; return h <= cap + 1e-6 and t <= C.g.tops end
local function legal(S, m, lim, all, cap) local p, s, c = 0, 0, 0; if #S >= all then return false end; for _, x in ipairs(S) do if x.pre then p = p + 1 else s = s + 1 end; if x.craft then c = c + 1 end; if x.group == m.group or feud(x.group, m.group) then return false end end; if m.craft and c >= 1 then return false end; if cap and not affords(S, m, cap) then return false end; return m.pre and p < lim or not m.pre and s < lim end
-- Chọn bộ dòng đáng nhất mà không khó kiếm quá mức cho phép. G: { dòng, giá trị } đã xếp. Chưa hỏi Path of Building: cộng giá trị từng dòng
local function thrift(G, lim, all, cap)
  local best, bv = {}, 0; local function sum(S) local v = 0; for _, g in ipairs(S) do v = v + g[2] end; return v end; local function bare(S, no) local T = {}; for i, g in ipairs(S) do if i ~= no then T[#T + 1] = g[1] end end; return T end
  local rate = 0; for _, g in ipairs(G) do rate = math.max(rate, g[2] / math.max(0.1, g[1].h or 1)) end
  for _, k in ipairs({ 0, 0.1, 0.2, 0.3, 0.45, 0.6, 0.8, 1 }) do local Q = {}; for _, g in ipairs(G) do Q[#Q + 1] = { g[1], g[2], g[2] - k * rate * (g[1].h or 0) } end; table.sort(Q, function(x, y) return x[3] > y[3] end); local S = {}
    for _, g in ipairs(Q) do if legal(bare(S), g[1], lim, all, cap) then S[#S + 1] = g end end
    for _ = 1, 8 do local moved; for i = 1, #S do local T = bare(S, i); for _, g in ipairs(G) do if g[2] > S[i][2] + 1e-9 and legal(T, g[1], lim, all, cap) then S[i] = g; moved = true; break end end end; if not moved then break end end
    local v = sum(S); if v > bv then best, bv = S, v end end
  return bare(best)
end
-- Rare tốt nhất trên một base: đo từng dòng, ghép, rồi thử đổi từng dòng một
local function rare(slot, base, infl, o)
  o = o or {}; local lim, all = o.lim or 3, o.all or math.min(C.g.affix, 2 * (o.lim or 3)); local P = pool(base, infl, o.src); local cap = not o.src and room(slot, base) or nil
  local function ev(S) local it = make(raw(base, infl, S, o)); if not it then return -99 end; return test(slot, it) end
  local S, G = {}, {}; local zero = ev(S); for _, m in ipairs(P) do local v = ev({ m }); if v > zero + 1e-6 then G[#G + 1] = { m, v - zero } end end; table.sort(G, function(x, y) return x[2] > y[2] end)
  if cap then for i = 1, #G do for _, a in ipairs(G[i][1].alt or {}) do G[#G + 1] = { a, G[i][2] * a.part } end end; table.sort(G, function(x, y) if x[2] ~= y[2] then return x[2] > y[2] end; return x[1].lines[1] < y[1].lines[1] end); S = thrift(G, lim, all, cap)
  else for _, g in ipairs(G) do if legal(S, g[1], lim, all) then S[#S + 1] = g[1] end end end; local cur = ev(S)
  for pass = 1, o.pass or 1 do local moved; for i = 1, #S do local out, T = S[i], {}; for j, x in ipairs(S) do if j ~= i then T[#T + 1] = x end end; local top, pick = cur, nil
      for k = 1, math.min(#G, o.wide or cap and 40 or 26) do local m = G[k][1]; if m ~= out and legal(T, m, lim, all, cap) then T[#T + 1] = m; local v = ev(T); T[#T] = nil; if v > top + 1e-6 then top, pick = v, m end end end
      if pick then T[#T + 1] = pick; S = T; cur = top; moved = true end end; if not moved then break end end
  if cap then for k = 1, #G do if #S >= all then break end; local m = G[k][1]; if legal(S, m, lim, all, cap) then S[#S + 1] = m; local v = ev(S); if v > cur + 1e-6 then cur = v else S[#S] = nil end end end end -- còn chỗ trống mà chưa chạm mức cho phép
  return { s = cur, S = S, base = base, infl = infl, o = o, raw = raw(base, infl, S, o) }
end
F.pool = pool
-- Implicit của Searing Exarch và Eater of Worlds (PoE1), chỉ khi không có influence
local ELD = {}
local function eldritch(slot, r)
  if TWO or not data.itemMods.Eldritch then return r end; local b = BASES[r.base]; local best = {}
  for _, ty in ipairs({ 'Exarch', 'Eater' }) do local id = ty .. '|' .. b.type .. '|' .. C.grade; local G = ELD[id]
    if not G then G = {}; ELD[id] = G; for _, m in pairs(data.itemMods.Eldritch) do if m.type == ty and (C.g.infl or m.level <= 75 and not m[1]:find('Pinnacle')) then local w = 0; for i, k in ipairs(m.weightKey) do if b.tags[k] or k == 'default' then w = m.weightVal[i]; break end end; if w > 0 then local key = m.group .. (m[1]:find('Pinnacle') and 'P' or m[1]:find('Unique Enemy') and 'U' or ''); if not G[key] or m.level > G[key].level then G[key] = m end end end end end
    local top, line; for _, k in ipairs(keys(G)) do local imp = { best[1] }; imp[#imp + 1] = '{' .. ty:lower() .. '}{range:' .. C.g.roll .. '}' .. G[k][1]; local it = make(raw(r.base, {}, r.S, { implicits = imp })); if it then local v = test(slot, it); if not top or v > top then top, line = v, imp[#imp] end end end
    if line then best[#best + 1] = line; r.s = top end end
  r.o = { implicits = best }; r.raw = raw(r.base, {}, r.S, r.o); return r
end
-- Nhẫn, belt PoE2 sinh ra từ Genesis Tree có dòng riêng (+Level mọi Spell trên nhẫn, +Level Minion trên belt...). Đồ Rare thường không bao giờ ra, nên bộ dựng không được đeo
local BORN; local plainly = function(l) return (l:gsub('%b{}', ''):gsub('[%d%.%-%+%(%)]+', '#')) end
local function born(it)
  if not TWO or not it or it.rarity ~= 'RARE' or not BASES[it.baseName or ''] then return false end
  if not BORN then BORN = {}; for _, m in pairs(data.itemMods.Item) do for _, k in ipairs(m.weightKey or {}) do if k:find('^genesis_tree') then for i = 1, 8 do if type(m[i]) == 'string' then BORN[plainly(m[i])] = true end end end end end end
  local ok = {}; for _, m in ipairs(pool(it.baseName)) do for _, l in ipairs(m.lines) do ok[plainly(l)] = true end end
  for _, l in ipairs(it.explicitModLines or {}) do local k = plainly(l.line or ''); if BORN[k] and not ok[k] then return true end end; return false
end
F.born = born
-- Món Rare đang mặc gồm những dòng nào của base. Dòng lấy theo đúng chữ trong dữ liệu nên biết chắc bậc.
-- Cùng một câu có khi đến từ nhiều nguồn (tự nhiên, bench, influence) thuộc nhóm khác nhau, nên giữ mọi khả năng (kinds). Dòng không nhận ra thì bỏ qua, không kết luận gì
local function readOff(it)
  local b = it and it.rarity == 'RARE' and BASES[it.baseName or '']; if not b or b.type == 'Flask' or b.type == 'Charm' then return end; local src = b.type == 'Jewel' and (b.subType == 'Abyss' and 'JewelAbyss' or 'Jewel') or nil; if b.subType == 'Cluster' then return end
  local left, got, by = {}, {}, {}; for i, l in ipairs(it.explicitModLines or {}) do left[#left + 1] = { i = i, x = (l.line or ''):gsub('%b{}', ''), c = l.crafted and true or false } end
  local H = TWO and not src and ladder(it.baseName); local function add(e) local k = e.lines[1]; by[k] = by[k] or {}; table.insert(by[k], e) end
  if H then for m, q in pairs(H.of) do local t = {}; for i = 1, 8 do if type(m[i]) == 'string' then t[#t + 1] = m[i] end end; add({ lines = t, group = m.group or t[1], h = q.h, top = q.top, craft = false }) end
  else local I = {}; for _, k in ipairs({ 'shaper', 'elder', 'crusader', 'adjudicator', 'basilisk', 'eyrie' }) do if it[k] then I[#I + 1] = k end end; for _, e in ipairs(pool(it.baseName, I, src)) do add({ lines = e.lines, group = e.group, craft = e.craft or false }) end end
  for want = 8, 1, -1 do for _, l in ipairs(left) do if not l.used then local hit; for _, e in ipairs(by[l.x] or {}) do if #e.lines == want and e.craft == l.c then if hit then hit.kinds[#hit.kinds + 1] = e.group; if e.h and e.h < (hit.h or 99) then hit.h, hit.top = e.h, e.top end else
    local at = { l }; for i = 2, #e.lines do for _, q in ipairs(left) do if not q.used and q ~= l and q.x == e.lines[i] and q.c == l.c then at[#at + 1] = q; break end end end; if #at == #e.lines then hit = { kinds = { e.group }, h = e.h, top = e.top, at = {} }; for _, z in ipairs(at) do z.used = true; hit.at[#hit.at + 1] = z.i end end end end end; if hit then got[#got + 1] = hit end end end end
  return got
end
local function rivals(a, b) for _, x in ipairs(a.kinds) do for _, y in ipairs(b.kinds) do if x ~= y and not feud(x, y) then return false end end end; return true end
local function without(it, e) local n = new('Item'):Item(it:BuildRaw()); local del = {}; for _, i in ipairs(e.at) do del[i] = true end; for i = #n.explicitModLines, 1, -1 do if del[i] then table.remove(n.explicitModLines, i) end end; n:BuildAndParseRaw(); return make(n:BuildRaw()) end
-- Gỡ dòng game không bao giờ cho ra cùng nhau, và (khi có mức) gỡ bớt dòng tới khi món không còn khó kiếm quá mức. Trả về số dòng đã gỡ
local function mend(slot, cap)
  local gone = 0; for _ = 1, 8 do local it = worn(slot); local L = readOff(it); if not L then return gone end; local bad
    for i = 1, #L do for j = i + 1, #L do if not bad and rivals(L[i], L[j]) then bad = { L[i], L[j] } end end end
    if not bad and cap then local h, t = 0, 0; for _, x in ipairs(L) do h = h + (x.h or 0); if x.top then t = t + 1 end end; if h > cap + 1e-6 or t > C.g.tops then bad = {}; for _, x in ipairs(L) do if t <= C.g.tops or x.top then bad[#bad + 1] = x end end end end
    if not bad then return gone end; local best, pick = -1e9, nil; for _, e in ipairs(bad) do local n = without(it, e); if n then local v = test(slot, n) + (cap and #bad > 2 and 0.02 * (e.h or 0) or 0); if v > best then best, pick = v, n end end end; if not pick then return gone end; wear(slot, pick); gone = gone + 1 end; return gone
end
F.mend, F.rare, F.wear = mend, rare, wear -- cho test
-- Rune cho đồ PoE2: từng lỗ một. Loại có giới hạn thì tính chung cả người, nhiều loại dùng chung một suất.
local function quota(nm) local _, m = next(data.itemMods.Runes[nm] or {}); if m and m.limit then return m.limitId or nm, m.limit end end
-- Build cũ trong kho có thể gắn quá suất: bỏ trống lỗ thừa. Trả về số món đã sửa
local function trim() if not TWO then return 0 end; local held, gone, S = {}, 0, {}; for at in pairs(build.itemsTab.slots) do S[#S + 1] = at end; table.sort(S, function(a, b) return tostring(a) < tostring(b) end)
  for _, at in ipairs(S) do local it = worn(at); local cut = {}; for i, x in ipairs(it and it.runes or {}) do local id, max = quota(x); if id then held[id] = (held[id] or 0) + 1; if held[id] > max then cut[#cut + 1] = i end end end
    if #cut > 0 then local n = new('Item'):Item(it:BuildRaw()); for _, i in ipairs(cut) do n.runes[i] = 'None' end; n:UpdateRunes(); n = make(n:BuildRaw()); if n then wear(at, n); gone = gone + 1 end end end
  if gone > 0 then sync() end; return gone end
local function runes(slot, r)
  if not TWO then return r end; local b = BASES[r.base]; if NOARM[b.type] then return r end; local n = (b.type == 'Body Armour' or (b.tags or {}).twohand or (b.tags or {}).two_hand_weapon) and 2 or 1; if C.grade == 'max' and n == 2 then n = 2 end; local R = {}
  local probe = make(raw(r.base, {}, {}, { runes = { 'None' } })); if not probe or not probe.GetSocketedAugmentTypes then return r end; local kb, ks = probe:GetSocketedAugmentTypes(); local L = {}
  for nm, d in pairs(data.itemMods.Runes) do local m = d[kb] or d[ks]; if m and not (m[1] or ''):find('^%-') and not (m[2] or ''):find('^%-') and (m.levelReq or 0) <= C.g.lvl and (not C.price or not C.g.uniq or not C.price.p[nm] or C.price.p[nm] <= C.g.uniq[2] / 3) and (C.grade == 'max' or C.price == nil or C.price.p[nm]) then L[#L + 1] = nm end end; table.sort(L); local held = {}; for at, s in pairs(build.itemsTab.slots) do if at ~= slot then local it = build.itemsTab.items[s.selItemId]; for _, x in ipairs(it and it.runes or {}) do local id = quota(x); if id then held[id] = (held[id] or 0) + 1 end end end end
  for i = 1, n do local top, pick = -99, nil; for _, nm in ipairs(L) do local id, max = quota(nm); if not id or (held[id] or 0) < max then R[i] = nm; local it = make(raw(r.base, {}, r.S, { runes = R })); if it then local v = test(slot, it); if v > top then top, pick = v, nm end end end end; if not pick then R[i] = nil; break end; R[i] = pick; r.s = top; local id = quota(pick); if id then held[id] = (held[id] or 0) + 1 end end
  r.o = { runes = R }; r.raw = raw(r.base, {}, r.S, r.o); return r
end
-- Base đáng xét cho một ô: loại phòng thủ nào cũng có đại diện, trang sức và vũ khí thì đo base trống
local BASE = {}
-- Từ bản 0.28.0, Path of Building tách khiên PoE2 thành bốn loại; bộ dựng vẫn coi là một nhóm
local KIN = { Buckler = 'Shield', Targe = 'Shield', ['Crest Shield'] = 'Shield', ['Tower Shield'] = 'Shield' }; local function kin(t) return KIN[t] or t end
local function bases(slot, type, k)
  local id = type .. '|' .. C.g.lvl; local L = BASE[id]; if not L then L = {}; BASE[id] = L; local best = {}
    for nm, b in pairs(BASES) do if kin(b.type) == type and (b.req and b.req.level or 0) <= C.g.lvl and not b.hidden and not nm:find('^Rune') and not nm:find('^Runic') and not nm:find('^Golden ') and not (type == 'Amulet' and nm:find('Talisman')) and not (b.tags or {}).runeforged and not (b.tags or {}).not_for_sale and not (b.tags or {}).demigods then
      if b.armour and type ~= 'Quiver' then local a = b.armour; local kind = ((a.ArmourBaseMin or a.Armour) and 'A' or '') .. ((a.EvasionBaseMin or a.Evasion) and 'E' or '') .. ((a.EnergyShieldBaseMin or a.EnergyShield) and 'S' or '') .. (type == 'Shield' and (b.subType or '') or ''); local lv = b.req and b.req.level or 0; if not best[kind] or lv > best[kind][2] or lv == best[kind][2] and nm < best[kind][1] then best[kind] = { nm, lv } end
      elseif b.weapon then if (b.req and b.req.level or 0) >= math.min(60, C.g.lvl - 25) then L[#L + 1] = nm end else L[#L + 1] = nm end end end
    for _, x in pairs(best) do L[#L + 1] = x[1] end; table.sort(L) end
  if #L <= k then return L end; local R = {}; for _, nm in ipairs(L) do local it = make(raw(nm, {}, {}, {})); if it and build.itemsTab:IsItemValidForSlot(it, slot) then R[#R + 1] = { nm, (test(slot, it)) } end end; table.sort(R, function(x, y) if x[2] ~= y[2] then return x[2] > y[2] end; return x[1] < y[1] end); local out = {}; for i = 1, math.min(k, #R) do out[i] = R[i][1] end; return out
end
-- ---------- Unique ----------
-- Lợi ích chỉ có một phần thời gian mà Path of Building tính như lúc nào cũng có
local PARTLY = { ['Bound Fate'] = true, ['Replica Bound Fate'] = true, ['Replica Bound Fates'] = true, ['Chains of Emancipation'] = true }
-- Dòng tự hại: nhân vật Hardcore và nhân vật mới vào endgame không mặc món có dòng này (cùng luật với HARM trong web/unique.js)
local HARM = { 'take [%d%.]+ [%a ]-damage per second', 'damage taken per second', '^you lose [%d%.]+%%? .*life', '^lose [%d%.]+%%? .*life', '^lose [%d%.]+%%? .*energy shield', 'sacrifice [%d%.]+%%? .*life', 'take [%d%.]+%% of .*life as', 'dealing you ', 'reflects? .* to you', 'can chill you$', 'can ignite you$', 'can shock you$', 'can freeze you$', 'can poison you$', '^you are cursed', '^you are shocked', '^you are ignited', '^you are poisoned', '^you are blind', '^hits against you are always', 'increased [%a ]-damage taken', '^cannot use life flasks', "^can't use life flasks", 'less life flask recovery', 'life recovery other than flasks cannot', 'lose all endurance charges when hit', 'your hits .* inflict .* on you', '^you have no life regeneration' }
local function hurts(u) if u.hurt == nil then u.hurt = false; for _, m in ipairs(u.probe.explicitModLines) do local l = m.line:lower():gsub('%(%-?[%d%.]+%-(%-?[%d%.]+)%)', '%1'); for _, p in ipairs(HARM) do if l:find(p) and not l:find('cannot') and not l:find('enem') and not l:find('minion') and not l:find('per second') == not p:find('per second') then u.hurt = m.line end end; if l:find('^cannot use life') then u.hurt = m.line end; if l:find('inflicts? .* on you[^r]') or l:find('inflicts? .* on you$') then if not l:find('cannot') then u.hurt = m.line end end end end; return u.hurt end
local STOCK
local function stock()
  if STOCK then return STOCK end; STOCK = {}; local seen = {}
  for _, L in pairs(data.uniques) do for _, r in pairs(L) do if type(r) == 'string' and not r:find('No longer obtainable') then local ok, it = pcall(function() return new('Item'):Item(r, 'UNIQUE', true) end)
    if ok and it and it.base then local V = {}; for i, v in ipairs(it.variantList or {}) do if not v:find('%f[%a]Pre %d') and not v:find('%f[%a]Legacy%f[%A]') then V[#V + 1] = i end end; if #V == 0 then V = { it.variant or false } end; local id = (it.title or '') .. ', ' .. (it.baseName or '')
      if it.title == 'Screams of the Desiccated' then V = {}; for i = 1, 13 do for j = i + 1, 13 do V[#V + 1] = { i, j } end end end
      if not seen[id] and #V <= 80 and not PARTLY[it.title or ''] then seen[id] = true; STOCK[#STOCK + 1] = { raw = r, probe = it, id = id, name = it.title, type = it.base.type, V = V, vl = it.variantList, lvl = it.requirements and it.requirements.level or 0, one = r:find('Limited to: 1') and true or nil } end end end end end
  table.sort(STOCK, function(a, b) return a.id < b.id end); return STOCK
end
-- Giá trên poe.ninja là của phiên bản rẻ nhất: món có nhiều phiên bản chỉ được coi là có giá khi bảng giá ghi đúng phiên bản đó
local function price(u, v) local p = C.price and C.price.u and C.price.u[u.id]; if not p then return end; if type(p) ~= 'table' then p = { p } end; if v and #u.V > 1 then local nm = type(v) == 'table' and '' or u.vl and u.vl[v] or ''; local q = type(p[3]) == 'table' and p[3][nm]; if q then return q end; if #u.V > 3 then return end end; return p[1] end
local function setVar(it, v) if type(v) == 'table' then it.variant, it.variantAlt = v[1], v[2] elseif v then it.variant = v end end
local function uq(u, v, r) local it = new('Item'):Item(u.raw, 'UNIQUE', true); setVar(it, v); for _, g in ipairs({ it.implicitModLines, it.explicitModLines }) do for _, m in ipairs(g) do if m.range then m.range = r end end end; if it.base.armour or it.base.weapon then it.quality = 20 end; it:BuildAndParseRaw(); return it end
-- Roll đẹp nhất: mỗi dòng lấy đầu nào có lợi cho nhân vật
local function roll(slot, it) local best = test(slot, it); if C.g.roll < 1 then return best end; for _, g in ipairs({ 'implicitModLines', 'explicitModLines' }) do for i = 1, #it[g] do local m = it[g][i]; if m and m.range then local was = m.range; m.range = was > 0.5 and 0 or 1; it:BuildAndParseRaw(); local s = test(slot, it); if s > best + 1e-9 then best = s else if it[g][i] then it[g][i].range = was end; it:BuildAndParseRaw() end end end end; return best end
local function uniques(slot, n, filt)
  local R, G = {}, C.seen[slot]; local near = G and #G > 0 and C.round > 1
  for _, u in ipairs(stock()) do if u.lvl <= C.g.lvl and (C.grade == 'max' or not hurts(u)) and (not filt or filt(u)) and (not near or G[u.id]) and build.itemsTab:IsItemValidForSlot(u.probe, slot) then
    if not (u.one and C.held[u.id] and C.held[u.id] ~= slot) then for _, v in ipairs(u.V) do local p = price(u, v); if not C.g.uniq or p and p <= C.g.uniq[TWO and 2 or 1] then local it = uq(u, v, C.g.roll); local s = test(slot, it); R[#R + 1] = { s = s, it = it, u = u, v = v, p = p } end end end end end
  table.sort(R, function(x, y) if x.s ~= y.s then return x.s > y.s end; return x.u.id < y.u.id end); if not near then G = {}; for i = 1, math.min(18, #R) do G[i] = true; G[R[i].u.id] = true end; C.seen[slot] = G end
  local top; for i = 1, math.min(n or 3, #R) do R[i].it = make(R[i].it:BuildRaw()) or R[i].it; R[i].s = roll(slot, R[i].it); if not top or R[i].s > top.s then top = R[i] end end; return top, R
end
local IK = { 'shaper', 'elder', 'crusader', 'adjudicator', 'basilisk', 'eyrie' }
local ELDS = { Helmet = true, ['Body Armour'] = true, Gloves = true, Boots = true }
-- Một ô: Rare tự ghép hay Unique, cái nào điểm cao hơn thì đeo
local function dress(slot, type, o)
  o = o or {}; if not build.itemsTab.slots[slot] then return end; local top
  if not o.rare then local u = uniques(slot, 3, function(u) return not o.type or kin(u.type) == kin(o.type) end); if u then top = { s = u.s, it = u.it, n = u.u.name, u = u.u } end end
  local rb; for _, b in ipairs(bases(slot, type, C.round > 1 and 3 or 2)) do local try = { {} }
    if C.g.infl and C.round > 1 and BASES[b].influenceTags and not TWO then local one = {}; for _, k in ipairs(IK) do one[#one + 1] = { k, rare(slot, b, { k }, { pass = 0 }).s } end; table.sort(one, function(x, y) return x[2] > y[2] end); try[2] = { one[1][1], one[2][1] } end
    for _, I in ipairs(try) do local r = rare(slot, b, I, { pass = C.round > 1 and 2 or 1 }); if #I == 0 and ELDS[type] and C.grade ~= 'start' then r = eldritch(slot, r) end; if not rb or r.s > rb.s then rb = r end end end
  if rb then rb = runes(slot, rb); if not top or rb.s >= top.s then top = { s = rb.s, it = make(rb.raw), n = nil } end end
  if top and top.it and (top.s > eval() + 1e-5 or not worn(slot)) then for id, s in pairs(C.held) do if s == slot then C.held[id] = nil end end; if top.u then C.held[top.u.id] = slot end; wear(slot, top.it) end
  return top
end

-- ---------- Gem ----------
local function gem(id, lv, q) local d = data.gems[id]; return { level = lv or d.naturalMaxLevel, quality = q or (TWO and 0 or 20), qualityId = 'Default', count = 1, enabled = true, enableGlobal1 = true, enableGlobal2 = true, gemId = d.id, nameSpec = d.name, skillId = d.grantedEffectId, gemData = d } end
local BYNAME; local function byName(n) if not BYNAME then BYNAME = {}; for id, d in pairs(data.gems) do BYNAME[d.name] = id end end; return BYNAME[n] end
local function group(L, slot) local g = { enabled = true, includeInFullDPS = false, gemList = L, label = '', slot = slot }; table.insert(build.skillsTab.socketGroupList, g); build.skillsTab:ProcessSocketGroup(g); return g end
local function ungroup(g) for i, x in ipairs(build.skillsTab.socketGroupList) do if x == g then table.remove(build.skillsTab.socketGroupList, i); return end end end
local TURN = { 'Triggered', 'SummonsTotem', 'Trapped', 'RemoteMined', 'Brand' }
-- Support đổi hẳn cách đánh (mìn, bẫy, totem, kích hoạt): chỉ hạng max mới được thử, và không ghép hai kiểu với nhau
local function turns(e) for _, t in ipairs(e.addSkillTypes or {}) do for _, k in ipairs(TURN) do if SkillType[k] and t == SkillType[k] then return k end end end; local n = e.name or ''; return n:find('^Cast ') and 'Triggered' or n:find('Totem') and n ~= 'Multiple Totems' and 'SummonsTotem' or nil end
local SUP
-- Gem mà Path of Building cộng thẳng dù điều kiện hiếm khi giữ được khi đứng đánh boss (PoE2): tiêu Rage mỗi lần dùng, phải chạy một đoạn mới dùng lại được, tự mất máu để giữ Rage
local NEVER = TWO and { ['Rageforged I'] = true, ['Rageforged II'] = true, ['Hit and Run'] = true, ["Garukhan's Resolve"] = true, ['Ambrosia I'] = true, ['Ambrosia II'] = true, ['Concoct I'] = true, ['Concoct II'] = true, ['Berserk'] = true } or {}
F.never = NEVER
local function supports()
  if SUP then return SUP end; SUP = {}; for id, d in pairs(data.gems) do local e = d.grantedEffect; if e and e.support and not e.hidden and not e.legacy and not NEVER[d.name] and not d.name:find('^Cast ') and not d.name:find('Overexertion') then
    if TWO then if (d.Tier or 0) > 0 or d.tags and d.tags.lineage then SUP[#SUP + 1] = { id = id, name = d.name, e = e, lv = 1, rich = d.tags and d.tags.lineage, fam = d.gemFamily, turn = turns(e) } end
    else SUP[#SUP + 1] = { id = id, name = d.name, e = e, lv = d.naturalMaxLevel or 20, rich = (d.naturalMaxLevel or 20) < 20 or d.name:find('^Awakened') and true or nil, turn = turns(e) } end end end
  table.sort(SUP, function(a, b) return a.id < b.id end); return SUP
end
local function clash(a, b) if a.id == b.id or a.e.plusVersionOf and (a.e.plusVersionOf == b.e.id) or b.e.plusVersionOf and b.e.plusVersionOf == a.e.id then return true end; if a.turn and b.turn then return true end; if a.fam and b.fam then local fa, fb = a.fam, b.fam; if type(fa) == 'table' then for _, x in ipairs(fa) do if type(fb) == 'table' then for _, y in ipairs(fb) do if x == y then return true end end elseif x == fb then return true end end; return false end; return fa == fb end; return false end
local function active() local g = build.skillsTab.socketGroupList[1]; for _, s in ipairs(build.calcsTab.mainEnv.player.activeSkillList) do if s.socketGroup == g then return s end end end
local function traits() -- đọc lại skill chính đang là gì: totem, mìn, minion
  local s = build.calcsTab.mainEnv and build.calcsTab.mainEnv.player.mainSkill; if not s then return end; local f, sd = s.skillFlags or {}, s.skillData or {}
  C.totem = f.totem and not sd.totemFireOnce and not (s.activeEffect.grantedEffect.id or ''):find('ExplosiveArrow') or false; C.mine = f.mine or false; C.trap = f.trap or false; local md = s.minion and s.minion.minionData; C.limit = md and md.limit or nil
end
-- Support làm mình mất máu mỗi lần dùng skill: không dùng cho Hardcore
local function bleeds(e) local function bad(L) for _, x in ipairs(L or {}) do local n = type(x) == 'table' and x[1] or x; if type(n) == 'string' and (n:find('^sacrifice_%%') or n:find('sacrifice_sacrifice') or n:find('skills_sacrifice') or n:find('self_damage') or n:find('lose_[x%%]+_of_.*life') or n:find('^gain_corrupted_blood') or n:find('life_cost_per_supported')) then return true end end return false end
  if bad(e.stats) or bad(e.constantStats) then return true end; for _, q in ipairs(e.statSets or {}) do if bad(q.stats) or bad(q.constantStats) then return true end end; return false end
F.bleeds = bleeds
local function links(n, native)
  local g = build.skillsTab.socketGroupList[1]; local st = build.skillsTab; local L = {}; local function setL(L) for i = #g.gemList, 2, -1 do g.gemList[i] = nil end; for i, x in ipairs(L) do g.gemList[i + 1] = gem(x.id, x.lv, not TWO and 20 or 0) end; st:ProcessSocketGroup(g) end
  local function val(L) setL(L); return eval() end
  setL({}); sync(); local act = active(); if not act then return end; local fl = act.skillFlags or {}; local own = fl.totem and 'SummonsTotem' or fl.mine and 'RemoteMined' or fl.trap and 'Trapped' or fl.brand and 'Brand' or nil
  local K = {}; for _, s in ipairs(supports()) do local min = act.minion and act.minion.activeSkillList and act.minion.activeSkillList[1]
    if (C.g.awk or not s.rich) and (C.grade == 'max' or not bleeds(s.e)) and not (s.turn and (native or own or s.turn == 'Triggered' or s.turn == 'Brand')) and (calcLib.canGrantedEffectSupportActiveSkill(s.e, act) or min and calcLib.canGrantedEffectSupportActiveSkill(s.e, min)) then K[#K + 1] = s end end
  local function free(L, s, skip) for i, x in ipairs(L) do if i ~= skip and clash(x, s) then return false end end; return true end
  local function full(L) val(L); sync(); traits() end
  if C.mode and C.mode ~= 'Native' and not own then -- cách đánh đã chốt: chọn support tốt nhất trong loại đó
    local best, pick = -999, nil; for _, s in ipairs(K) do if s.turn == C.mode then full({ s }); local v = eval(); if v > best then best, pick = v, s end end end; if pick then L[1] = pick; C.turned = true end; full(L)
  elseif not native and not own and not C.mode then -- thử đổi sang mìn, bẫy hay totem trước, vì các support sau phụ thuộc vào nó
    local best, pick = -99, nil; full({}); best = eval() + 0.35; for _, s in ipairs(K) do if s.turn then full({ s }); local v = eval(); if v > best then best, pick = v, s end end end; if pick then L[1] = pick end; full(L) end
  local nf = #L
  while #L < n do local top, pick = -999, nil; local base = val(L); for _, s in ipairs(K) do if not s.turn and free(L, s) then L[#L + 1] = s; local v = val(L); L[#L] = nil; if v > top then top, pick = v, s end end end; if not pick or top < base + 1e-5 then break end; L[#L + 1] = pick end
  for i = nf + 1, #L do local cur = val(L); for _, s in ipairs(K) do if not s.turn and free(L, s, i) then local w = L[i]; L[i] = s; local v = val(L); if v > cur + 1e-6 then cur = v else L[i] = w end end end end
  setL(L); sync(); traits(); C.sup = L
end
-- Aura, herald, banner, curse: thêm dần cái lợi nhất mà vẫn giữ chỗ được
local BUFF
local function buffs()
  if BUFF then return BUFF end; BUFF = {}; for id, d in pairs(data.gems) do local e = d.grantedEffect; if e and not e.support and real(d) and not NEVER[d.name] and not d.name:find('^Vaal ') and not id:find('Vaal') and e.id ~= C.effect then local curse = has(e, SkillType.AppliesCurse); local keep = has(e, SkillType.HasReservation) and not has(e, SkillType.ReservationBecomesCost)
    local summon = has(e, SkillType.Minion) or has(e, SkillType.CreatesMinion) or e.minionList and #e.minionList > 0; if curse and not has(e, SkillType.Triggered) or keep and not has(e, SkillType.RemoteMined) and d.name ~= 'Petrified Blood' and (not summon or d.name == 'Summon Skitterbots') or not TWO and d.name:find('Banner$') then BUFF[#BUFF + 1] = { id = id, name = d.name, curse = curse and (has(e, SkillType.Mark) and 'mark' or 'curse') or nil } end end end
  table.sort(BUFF, function(a, b) return a.id < b.id end); return BUFF
end
local function auras(k)
  for _, g in ipairs(C.aura or {}) do ungroup(g) end; C.aura = {}; sync(); local have, curse = {}, {}; local en = not TWO and C.grade ~= 'start' and byName('Enlighten')
  local function build1(b) local L = { gem(b.id, 20, not TWO and 20 or 0) }; if en and not b.curse then L[2] = gem(en, C.g.awk and 4 or 3, 0) end; return group(L) end
  for n = 1, k do local base = eval(); local bv, bb = 0.006, nil; for _, b in ipairs(buffs()) do if not have[b.id] and not (b.curse and curse[b.curse]) then local g = build1(b); local v = eval(); if v - base > bv then bv, bb = v - base, b end; ungroup(g) end end; if not bb then break end; have[bb.id] = true; if bb.curse then curse[bb.curse] = true end; C.aura[#C.aura + 1] = build1(bb); sync() end
end
-- Wither (PoE1): một Wither Totem giữ đủ 15 stack trên boss, đáng một nhóm gem khi damage là Chaos
local function wither()
  if TWO or C.wit then return end; local w, t, m = byName('Wither'), byName('Spell Totem'), byName('Multiple Totems'); if not (w and t and m) or C.totem then return end; local base = eval(); local was = build.configTab.input.multiplierWitheredStackCount
  build.configTab.input.multiplierWitheredStackCount = 15; build.configTab:BuildModList(); local g = group({ gem(w), gem(t), gem(m) }); sync(); if eval() > base + 0.08 then C.wit = g else ungroup(g); build.configTab.input.multiplierWitheredStackCount = was; build.configTab:BuildModList(); sync() end
end

-- ---------- Cây passive ----------
-- Điểm mà Path of Building tính như giảm damage hẳn, trong khi damage chỉ đến chậm hơn
local LATER = { ['Phased Form'] = true }
local function good(n) return not LATER[n.dn] and not n.isQuestReward and n.type ~= 'ClassStart' and n.type ~= 'AscendClassStart' and not n.variantRequirement and not n.unlockConstraint and not n.isProxy end
local function over(ids) local add = {}; for _, id in ipairs(ids) do add[build.spec.nodes[id]] = true end; return { addNodes = add } end
local function ghost(id, eff) local n, e = build.spec.nodes[id], build.spec.tree.masteryEffects[eff]; if not e.mods then build.spec.tree:ProcessStats(e) end; return { addNodes = { [setmetatable({ modList = e.modList, sd = e.sd, mods = e.mods, alloc = true }, { __index = n })] = true } } end
local function points() local u, a, b = build.spec:CountAllocNodes(); return u, a + num(b) end
-- Điểm thuộc tính của PoE2: lấy loại đang thiếu trước, đủ rồi thì loại nhiều điểm nhất
local function pickAttr() if not TWO then return end; local S = build.spec; local o = now(); local want, top; for i, a in ipairs({ 'Str', 'Dex', 'Int' }) do local need = num(o['Req' .. a]) - num(o[a]); if need > 0 and (not top or need > top) then top, want = need, i end end
  if not want then local best = -99; local any; for id, n in pairs(S.allocNodes) do if n.isAttribute then any = id; break end end; if not any then return end; for i = 1, 3 do S:SwitchAttributeNode(any, i); sync(); local v = eval(); if v > best then best, want = v, i end end end
  C.attr = want; return want end
local function take(id, eff) local S = build.spec; local n = S.nodes[id]; if eff then S.masterySelections[id] = eff; n.sd = S.tree.masteryEffects[eff].sd; n.allMasteryOptions = false; S.tree:ProcessStats(n) end; local path = n.path or {}; S:AllocNode(n)
  if TWO then for _, p in ipairs(path) do if p.isAttribute then pcall(function() S:SwitchAttributeNode(p.id, C.attr or 1) end) end end; S:BuildAllDependsAndPaths() end end
local function grow(max, D)
  local S = build.spec; local cache, step = {}, 0; pickAttr(); sync()
  while true do local left = max - (points()); if left <= 0 then break end; step = step + 1; if TWO and step % 8 == 0 then pickAttr() end; local base = eval(); local bv, bi, bf = 1e-5, nil, nil; local L = {}
    for id, n in pairs(S.nodes) do if not n.alloc and good(n) and not n.ascendancyName and n.type ~= 'Mastery' and n.path and #n.path > 0 and #n.path <= math.min(D, left) and (n.type ~= 'Normal' or #n.path <= 2 and not n.isAttribute) and (n.type ~= 'Socket' or C.sv > 0 and id < 65536) then L[#L + 1] = n end end
    local full = step % 11 == 1; table.sort(L, function(x, y) local a, b = cache[x.id] or 9, cache[y.id] or 9; if a ~= b then return a > b end; return x.id < y.id end)
    for i, n in ipairs(L) do if not full and i > 26 and cache[n.id] then break end; local ids = {}; for _, p in ipairs(n.path) do ids[#ids + 1] = p.id end; local v = (eval(over(ids)) - base + (n.type == 'Socket' and C.sv or 0)) / #ids; cache[n.id] = v; if v > bv then bv, bi, bf = v, n.id, nil end end
    if not TWO then for id, n in pairs(S.nodes) do if n.type == 'Mastery' and not n.alloc and not n.ascendancyName and n.path and #n.path == 1 then local used = {}; for _, e in pairs(S.masterySelections) do used[e] = true end; for _, e in ipairs(n.masteryEffects or {}) do if not used[e.effect] then local v = eval(ghost(id, e.effect)) - base; if v > bv then bv, bi, bf = v, id, e.effect end end end end end end
    if not bi then break end; take(bi, bf); sync(); C.tell('tree', points(), max) end
end
local function prune(k) local S = build.spec; for i = 1, k do local base = eval(); local worst, wid; for id, n in pairs(S.allocNodes) do if not n.ascendancyName and good(n) then local rem, c, ok = {}, 0, true; for _, d in ipairs(n.depends or {}) do if d.alloc then rem[d] = true; c = c + 1; if d.type == 'ClassStart' or d.ascendancyName or (S.jewels[d.id] or 0) ~= 0 then ok = false end end end; if ok and c > 0 and c <= 6 then local v = (base - eval({ removeNodes = rem })) / c; if not worst or v < worst then worst, wid = v, id end end end end; if not wid then break end; S:DeallocNode(S.nodes[wid]); sync() end end
local function ascend(pts) sync(); while true do local _, used = points(); local left = pts - used; if left <= 0 then break end; local base = eval(); local bv, bi = -9, nil
    for id, n in pairs(build.spec.nodes) do if n.ascendancyName and not n.alloc and good(n) and n.path and #n.path > 0 then local ids, cost = {}, 0; for _, p in ipairs(n.path) do ids[#ids + 1] = p.id; if not p.isMultipleChoiceOption then cost = cost + 1 end end; if cost > 0 and cost <= left then local v = (eval(over(ids)) - base) / cost; if v > bv or v == bv and id < bi then bv, bi = v, id end end end end
    if not bi then break end; take(bi); sync() end end
local function bare() for id, v in pairs(build.spec.jewels) do local s = build.itemsTab.slots['Jewel ' .. id]; if s and v ~= 0 then local it = worn('Jewel ' .. id); s:SetSelItemId(0); drop(it) end end end
-- Phần thưởng campaign của PoE2 (Spirit, kháng, Life) nằm trên cây dưới dạng điểm miễn phí: lấy hết. Tattoo thì lấy bản cho kháng.
local GIFT = { ['Tattoo of Tasalio'] = 2, ['Tattoo of Tawhoa'] = 2, ['Tattoo of Ngamahu'] = 2, ['Venom Draught'] = 2 }
local function gifts() if not TWO then return end; local S = build.spec; local L = {}; for id, n in pairs(S.nodes) do if n.isQuestReward and not n.alloc then L[#L + 1] = id end end; table.sort(L)
  for _, id in ipairs(L) do local n = S.nodes[id]; if n.isMultipleChoiceVariant then local o = n.options[GIFT[n.dn] or 1]; S:SwitchVariantNode(id, o.effectId) end; S:AllocNode(S.nodes[id]) end; S:BuildAllDependsAndPaths() end
local function wipe() bare(); build.spec:ResetNodes(); build.spec:BuildAllDependsAndPaths(); gifts(); sync() end
local function seat(c, a) build.spec:SelectClass(c); build.spec:SelectAscendClass(a); wipe() end
-- Ascendancy nào hợp nhất: cộng các notable lợi nhất lấy được bằng 8 điểm, đo ngay trên bộ đồ đang mặc
local function rank()
  local S, R = build.spec, {}; local base = eval(); local val = {}; for id, n in pairs(S.nodes) do if n.ascendancyName and n.type == 'Notable' and good(n) and n.modList then val[n.ascendancyName] = val[n.ascendancyName] or {}; local v = eval(over({ id })) - base; if v > 0 then table.insert(val[n.ascendancyName], v) end end end
  for i, c in pairs(S.tree.classes) do for j, a in pairs(c.classes or {}) do if type(j) == 'number' and j > 0 and a.name ~= 'Luminary' then local L = val[a.name] or {}; table.sort(L, function(x, y) return x > y end); R[#R + 1] = { c = i, a = j, name = a.name, cls = c.name, v = num(L[1]) + num(L[2]) + num(L[3]) + num(L[4]) * 0.5 } end end end
  table.sort(R, function(x, y) if x.v ~= y.v then return x.v > y.v end; return x.name < y.name end); return R
end
local JB = TWO and { 'Ruby', 'Emerald', 'Sapphire' } or { 'Cobalt Jewel', 'Crimson Jewel', 'Viridian Jewel' }
local ABY = { 'Searching Eye Jewel', 'Murderous Eye Jewel', 'Ghastly Eye Jewel', 'Hypnotic Eye Jewel' }
local function jewels()
  local ids = {}; for id, n in pairs(build.spec.allocNodes) do if n.type == 'Socket' and build.itemsTab.slots['Jewel ' .. id] then ids[#ids + 1] = id end end; table.sort(ids); bare(); sync(); local done = {}; local tpl
  for k, id in ipairs(ids) do local slot = 'Jewel ' .. id; local b0 = eval(); local top; local function offer(s, it, n) if it and (not top or s > top.s) then top = { s = s, it = it, n = n } end end
    if k <= 2 or k == 5 then tpl = {}; for _, b in ipairs(JB) do if BASES[b] then tpl[#tpl + 1] = rare(slot, b, {}, { src = 'Jewel', lim = 2, all = C.g.jewel, pass = 1, wide = 16 }) end end; if not TWO and data.itemMods.JewelAbyss then for _, b in ipairs(ABY) do if BASES[b] then tpl[#tpl + 1] = rare(slot, b, {}, { src = 'JewelAbyss', lim = 2, all = C.g.jewel, pass = 0 }) end end end; table.sort(tpl, function(x, y) return x.s > y.s end) end
    for i = 1, math.min(2, #tpl) do local it = make(tpl[i].raw); offer(test(slot, it), it, tpl[i].base) end
    if k == 1 then local u = uniques(slot, 3, function(u) return u.type == 'Jewel' and not done[u.id] and not u.name:find('Watcher') and not u.name:find('Forbidden') end); if u then offer(u.s, u.it, u.u.id) end end
    if not TWO and C.grade == 'max' and not done.eye and data.itemMods.WatchersEye then local head = "Rarity: UNIQUE\nWatcher's Eye\nPrismatic Jewel\nImplicits: 0\n{range:1}(4-6)% increased maximum Energy Shield\n{range:1}(4-6)% increased maximum Life\n{range:1}(4-6)% increased maximum Mana\n"; local R = {}; local z = test(slot, make(head)); for _, m in pairs(data.itemMods.WatchersEye) do if (m[1] or ''):find('affected by') then local it = make(head .. '{range:1}' .. m[1]); if it then local v = test(slot, it) - z; if v > 1e-4 then R[#R + 1] = { m[1], v } end end end end; table.sort(R, function(a, b) return a[2] > b[2] end); local t = {}; for i = 1, math.min(3, #R) do t[i] = '{range:1}' .. R[i][1] end; local it = make(head .. table.concat(t, '\n')); if it then offer(test(slot, it), it, 'eye') end end
    if top and top.s > b0 then wear(slot, top.it); done[top.n] = true; if k == 2 or #ids == 1 then C.sv = math.max(0.008, top.s - b0) end end; C.tell('jewel', k, #ids) end
end
-- ---------- Flask (PoE1) ----------
local FB = { 'Granite Flask', 'Jade Flask', 'Basalt Flask', 'Quicksilver Flask', 'Diamond Flask', 'Silver Flask', 'Bismuth Flask', 'Amethyst Flask', 'Sulphur Flask', 'Ruby Flask', 'Sapphire Flask', 'Topaz Flask' }
local function flasks()
  if TWO then return end; local T = build.itemsTab; local belt = worn('Belt'); for i = 1, 5 do local s = T.slots['Flask ' .. i]; if s then s.active = true; T.activeItemSet['Flask ' .. i].active = true; local it = worn('Flask ' .. i); s:SetSelItemId(0); drop(it) end end; sync(); if belt and belt.title == 'Screams of the Desiccated' then return end
  local got = {}; for i = 1, C.g.flask do local slot = 'Flask ' .. i; local base = eval(); local top = { s = base + 0.004 }; local u = uniques(slot, 2, function(u) return u.type == 'Flask' and not got[u.name] end); if u and u.s > top.s then top = { s = u.s, it = u.it, n = u.u.name } end
    for _, b in ipairs(FB) do if BASES[b] and not got[b] then local r = rare(slot, b, {}, { src = 'Flask', lim = 1, all = 2, pass = 0, rarity = 'MAGIC' }); if r.s > top.s then top = { s = r.s, it = make(r.raw), n = b } end end end
    if not top.it then break end; got[top.n] = true; wear(slot, top.it); T.slots[slot].active = true; T.activeItemSet[slot].active = true; sync(); C.tell('flask', i, C.g.flask) end
end
-- Dòng khắc lên amulet
local function anoint() local it = worn('Amulet'); if not it or it.corrupted then return end; it = make(it:BuildRaw()); it.enchantModLines = {}; it:BuildAndParseRaw(); wear('Amulet', it); local base = eval(); local bv, bn = 0.004, nil
  for id, n in pairs(build.spec.nodes) do if n.type == 'Notable' and not n.alloc and not n.ascendancyName and n.modList and n.recipe and #n.recipe > 0 and good(n) then local dear = C.grade ~= 'max' and (table.concat(n.recipe, ' '):find('Golden') or table.concat(n.recipe, ' '):find('Prismatic') or table.concat(n.recipe, ' '):find('Opalescent')); if not dear then local v = eval({ addNodes = { [n] = true } }) - base; if v > bv or v == bv and bn and n.dn < bn then bv, bn = v, n.dn end end end end
  if bn then it = make(it:BuildRaw()); it.enchantModLines = { { enchant = true, line = 'Allocates ' .. bn } }; it:BuildAndParseRaw(); wear('Amulet', it) end end

-- Charge chỉ được tính khi nhân vật có nguồn tạo ra ngay trên boss
local CH = { Power = { 'usePowerCharges', 'power charge' }, Frenzy = { 'useFrenzyCharges', 'frenzy charge' }, Endurance = { 'useEnduranceCharges', 'endurance charge' } }
local function yields(l, k) l = l:lower(); return l:find(k, 1, true) and (l:find('gain') or l:find('grant')) and not l:find('kill') and not l:find('minion') and not l:find('when you block') and not l:find('retaliat') and not l:find('stun') and not l:find('trap') and not l:find('while channelling') and not l:find('maximum ') and (l:find('hit') or l:find('critical') or l:find('every') or l:find('second') or l:find('detonat') or l:find('mana spent') or l:find('spending')) or false end
local function charges()
  local function scan(k) for _, n in pairs(build.spec.allocNodes) do for _, l in ipairs(n.sd or {}) do if yields(l, k) then return true end end end; for _, s in pairs(build.itemsTab.slots) do local it = build.itemsTab.items[s.selItemId]; if it then for _, g in ipairs({ it.implicitModLines or {}, it.explicitModLines or {} }) do for _, m in ipairs(g) do if yields(m.line, k) then return true end end end end end; return false end
  for _, c in pairs(CH) do local on = scan(c[2]) or nil; if build.configTab.input[c[1]] ~= on then build.configTab.input[c[1]] = on; build.configTab:BuildModList(); sync() end
    if not on and C.round > 1 then build.configTab.input[c[1]] = true; build.configTab:BuildModList(); sync(); local gain = eval(); build.configTab.input[c[1]] = nil; build.configTab:BuildModList(); sync(); gain = gain - eval(); if gain > 0.05 then local left = C.pts - (points()); local bv, bi = 0, nil; build.configTab.input[c[1]] = true; build.configTab:BuildModList(); sync(); local was = eval() - gain
        for id, n in pairs(build.spec.nodes) do if not n.alloc and not n.ascendancyName and n.type == 'Notable' and good(n) and n.path and #n.path > 0 and #n.path <= math.min(5, left) then for _, l in ipairs(n.sd or {}) do if yields(l, c[2]) then local ids = {}; for _, p in ipairs(n.path) do ids[#ids + 1] = p.id end; local v = eval(over(ids)) - was; if v > bv then bv, bi = v, id end end end end end
        if bi then take(bi); sync() else build.configTab.input[c[1]] = nil; build.configTab:BuildModList(); sync() end end end end
end

-- ---------- Vũ khí ----------
local ONE = TWO and { 'One Hand Mace', 'One Hand Sword', 'One Hand Axe', 'Spear', 'Claw', 'Dagger', 'Flail' } or { 'One Handed Sword', 'One Handed Axe', 'One Handed Mace', 'Claw', 'Dagger', 'Sceptre', 'Wand' }
local DUO = TWO and { Bow = 'Quiver', ['Two Hand Mace'] = false, ['Two Hand Sword'] = false, ['Two Hand Axe'] = false, Staff = false, Quarterstaff = false, Crossbow = false, Talisman = false } or { Bow = 'Quiver', ['Two Handed Sword'] = false, ['Two Handed Axe'] = false, ['Two Handed Mace'] = false, Staff = false }
local function kits(e) local W, R = e.weaponTypes, {}; local min = C.isMinion
  if not W then if TWO then return min and { { 'Sceptre', 'Shield' }, { 'Sceptre', 'Focus' }, { 'Wand', 'Focus' }, { 'Staff' } } or { { 'Wand', 'Focus' }, { 'Wand', 'Shield' }, { 'Staff' } } end; return min and { { 'Wand', 'Shield' }, { 'Sceptre', 'Shield' } } or { { 'Wand', 'Shield' }, { 'Sceptre', 'Shield' }, { 'Dagger', 'Shield' }, { 'Staff' } } end
  if TWO and (W.Targe or W.Buckler or W.Shield) and not W.Dagger then for _, t in ipairs({ 'One Hand Mace', 'One Hand Sword', 'One Hand Axe', 'Flail', 'Spear', 'Sceptre' }) do R[#R + 1] = { t, 'Shield' } end; return R end -- skill đánh bằng khiên
  for _, t in ipairs(ONE) do if W[t] then R[#R + 1] = { t, 'Shield' }; R[#R + 1] = { t, t } end end; for t, off in pairs(DUO) do if W[t] then R[#R + 1] = { t, off or nil } end end; if #R == 0 and W.None then R[1] = {} end; table.sort(R, function(a, b) return tostring(a[1]) .. tostring(a[2]) < tostring(b[1]) .. tostring(b[2]) end); return R end
local function arm(kit, quick) wear('Weapon 2', nil); wear('Weapon 1', nil); for i, t in ipairs(kit) do local slot = 'Weapon ' .. i; local B = {}; local L = {}; for nm, b in pairs(BASES) do if kin(b.type) == t and (b.req and b.req.level or 0) <= C.g.lvl then L[#L + 1] = { nm, b.req and b.req.level or 0 } end end; table.sort(L, function(x, y) if x[2] ~= y[2] then return x[2] > y[2] end; return x[1] < y[1] end)
    for k = 1, math.min(1, #L) do wear(slot, make(raw(L[k][1], {}, {}, {}))); local r = rare(slot, L[k][1], {}, { pass = 0 }); wear(slot, make(r.raw)) end end end

-- ---------- Mọi skill dựng được ----------
-- Skill mà số của Path of Building không phải damage duy trì được trên một boss: ghi rõ phần nào được dùng
local PART = { ['Molten Strike of the Zenith'] = 6, ['Molten Strike'] = 3, ['Ice Spear'] = 2, ['Ice Spear of Splitting'] = 2, ['Lancing Steel'] = 1, ['Lancing Steel of Spraying'] = 1, ['Ball Lightning of Orbiting'] = 2, ['Charged Dash'] = 2, ['Charged Dash of Projection'] = 2, ['Dark Bargain'] = 1, ['Searing Bond of Detonation'] = 1, ['Blade Blast'] = false, ['Blade Blast of Unloading'] = false, ['Blade Blast of Dagger Detonation'] = false, ['Somatic Shell'] = 1, ['Raise Zombie of Falling'] = false, ['Explosive Arrow'] = 2,
  -- Damage phụ thuộc con quái hay món đồ người chơi chọn, Path of Building không tự biết
  ['Raise Spectre'] = false, ['Raise Spectre of Transience'] = false, ['Animate Guardian'] = false, ['Animate Guardian of Smiting'] = false, ['Spectre'] = false }
-- Cách đếm chỉ đúng trong trường hợp đẹp nhất: không bao giờ tự chọn
local RARELY = { '^Maximum Hits', '^Max Duration', '^Multi Target', '[Aa]ll waves', '^All explosions', '5th attack', 'Stronger pulse', 'Max Pulse', '%d Stack', '^Magma Balls', 'Max Ruin', '^Blade Hits' }
local function fair(nm) for _, p in ipairs(RARELY) do if (nm or ''):find(p) then return false end end; return true end
function F.skills()
  local L = {}; for id, d in pairs(data.gems) do local e = d.grantedEffect; if e and not e.support and real(d) and d.gemType ~= 'Meta' and not id:find('Vaal') and not d.name:find('^Vaal ') and PART[d.name] ~= false and (has(e, SkillType.Damage) or has(e, SkillType.Attack) or has(e, SkillType.DamageOverTime) or has(e, SkillType.Minion) or has(e, SkillType.CreatesMinion) or e.minionList and #e.minionList > 0 or has(e, SkillType.Spell)) then L[#L + 1] = { id = id, name = d.name, tags = keys(d.tags or {}), tier = d.Tier, color = e.color } end end
  table.sort(L, function(a, b) return a.name < b.name end); return L
end

-- ---------- Dựng ----------
local ROOT = TWO and 'PathOfBuilding2' or 'PathOfBuilding'
local function blank(skill, lvl) local d = data.gems[skill]; local cls = build.spec.tree.classes[TWO and 1 or 0] or build.spec.tree.classes[1]
  loadBuildFromXML(('<?xml version="1.0"?><%s><Build level="%d" targetVersion="%s" bandit="None" className="%s" ascendClassName="None" mainSocketGroup="1" viewMode="TREE" characterLevelAutoMode="false"></Build><Skills activeSkillSet="1"><SkillSet id="1"><Skill enabled="true" label="" mainActiveSkill="1"><Gem enabled="true" level="%d" quality="20" gemId="%s" skillId="%s" nameSpec="%s"/></Skill></SkillSet></Skills><Tree activeSpec="1"><Spec treeVersion="%s" classId="%d" ascendClassId="0" nodes=""></Spec></Tree><Items activeItemSet="1"><ItemSet id="1"></ItemSet></Items><Config activeConfigSet="1"><ConfigSet id="1"><Input name="enemyIsBoss" string="Pinnacle"/><Input name="multiplierRage" number="30"/><Input name="multiplierNearbyRareOrUniqueEnemies" number="1"/><Input name="traumaStacks" number="%d"/>%s</ConfigSet></Config></%s>'):format(ROOT, lvl, TWO and '0_1' or '3_0', cls.name, d.naturalMaxLevel or 20, d.gameId or d.id, d.grantedEffectId, (d.name:gsub("'", '&apos;')), latestTreeVersion, TWO and 1 or 0, C.grade == 'max' and 60 or 30, TWO and not has(d.grantedEffect, SkillType.Melee) and '<Input name="enemyDistance" number="45"/>' or '', ROOT), 'x') end
local ORDER = { { 'Body Armour', 'Body Armour' }, { 'Helmet', 'Helmet' }, { 'Gloves', 'Gloves' }, { 'Boots', 'Boots' }, { 'Amulet', 'Amulet' }, { 'Ring 1', 'Ring' }, { 'Ring 2', 'Ring' }, { 'Belt', 'Belt' } }
local function gear(first) local L = {}; for i, t in ipairs(C.kit) do L[#L + 1] = { 'Weapon ' .. i, t, { type = t } } end; for _, x in ipairs(ORDER) do L[#L + 1] = x end; for i, x in ipairs(L) do if i % 3 == 1 then wipeGlobalCache(); collectgarbage() end; dress(x[1], x[2], x[3]); C.tell('gear', i, #L, x[1]) end end
local function spirit() -- minion giữ Spirit (PoE2): dùng nhiều con nhất mà Spirit cho phép
  if not (TWO and C.isMinion) then return end; local g = build.skillsTab.socketGroupList[1].gemList[1]; if not has(g.gemData.grantedEffect, SkillType.MultipleReservation) then return end; local best = 1; for n = 1, 24 do g.count = n; sync(); if num(now().SpiritUnreserved) < 0 then break end; best = n end; g.count = best; C.count = true; C.minions = best; sync() end
local function text(it) local L = {}; for _, g in ipairs({ it.enchantModLines or {}, it.runeModLines or {}, it.implicitModLines or {}, it.explicitModLines or {} }) do for _, m in ipairs(g) do if it:CheckModLineVariant(m) then L[#L + 1] = m.range and itemLib.applyRange(m.line, m.range, m.valueScalar) or m.line end end end; return L end
F.hurts = function() local r = {}; for _, u in ipairs(stock()) do if hurts(u) then r[#r + 1] = u.name .. ': ' .. hurts(u) end end; return r end
-- Tăng số này mỗi khi sửa luật: kho build bỏ bản cũ dù bản cũ có điểm cao hơn
F.rules = 11; F.learn = TWO and 6 or 4 -- learn: build từ luật nào trở lên còn dùng làm khuôn được
function F.view() local o = now(); local s, d = score(o); local r = { rules = F.rules, from = C and C.from, tree = latestTreeVersion, dps = d, score = s, level = build.characterLevel, cls = build.spec.curClassName, asc = build.spec.curAscendClassName, points = (points()), gear = {}, gems = {}, notes = {}, stats = {} }
  for _, k in ipairs({ 'Life', 'EnergyShield', 'Mana', 'Armour', 'Evasion', 'FireResist', 'ColdResist', 'LightningResist', 'ChaosResist', 'PhysicalMaximumHitTaken', 'FireMaximumHitTaken', 'ColdMaximumHitTaken', 'LightningMaximumHitTaken', 'ChaosMaximumHitTaken', 'TotalEHP', 'EffectiveBlockChance', 'SpellSuppressionChance', 'ManaUnreserved', 'ManaCost', 'LifeCost', 'LifePerSecondCost', 'ManaPerSecondCost', 'SpiritUnreserved', 'Speed', 'CritChance', 'CritMultiplier' }) do if o[k] then r.stats[k] = num(o[k]) end end; r.tough = math.exp(tough(o))
  for nm, s in pairs(build.itemsTab.slots) do local it = build.itemsTab.items[s.selItemId]; if it and (not nm:find('^Jewel') or build.spec.allocNodes[tonumber(nm:match('%d+')) or 0]) then local id = it.rarity == 'UNIQUE' and (it.title or '') .. ', ' .. it.baseName or nil; r.gear[#r.gear + 1] = { slot = nm, name = it.title or it.name or it.baseName, base = it.baseName, unique = id, price = id and C.price and C.price.u and C.price.u[id] and (type(C.price.u[id]) == 'table' and C.price.u[id][1] or C.price.u[id]) or nil, lines = text(it) } end end; table.sort(r.gear, function(a, b) return a.slot < b.slot end)
  for i, g in ipairs(build.skillsTab.socketGroupList) do local L = {}; for _, x in ipairs(g.source and {} or g.gemList) do L[#L + 1] = x.nameSpec end; if #L > 0 then r.gems[#r.gems + 1] = L end end
  local pe = build.calcsTab.mainEnv.player.mainSkill; local pp = pe and pe.activeEffect.grantedEffect.parts; r.part = pp and pe.skillPart and pp[pe.skillPart] and pp[pe.skillPart].name or nil; r.keys = {}; r.ascn = {}; for _, n in pairs(build.spec.allocNodes) do if n.type == 'Keystone' then r.keys[#r.keys + 1] = n.dn elseif n.ascendancyName and n.type == 'Notable' then r.ascn[#r.ascn + 1] = n.dn end end; table.sort(r.keys); table.sort(r.ascn)
  local cfg = build.configTab.input; for k, c in pairs(CH) do if cfg[c[1]] then r.notes[#r.notes + 1] = k:lower() end end; if C.wit then r.notes[#r.notes + 1] = 'wither' end; if C.mine then r.notes[#r.notes + 1] = 'mine' end; if C.totem then r.notes[#r.notes + 1] = 'totem'; r.totems = num(o.ActiveTotemLimit) end; if C.count then r.minions = C.minions elseif C.limit then r.minions = math.min(30, math.max(1, num(o[C.limit]))) end; if o.Rage and o.Rage > 0 then r.notes[#r.notes + 1] = 'rage' end; local e = C and C.skill; if e and ((e.description or ''):lower():find('damages you') or (e.name or ''):find('^Boneshatter')) then r.notes[#r.notes + 1] = 'self' end; table.sort(r.notes); return r end
function F.xml() return build:SaveDB('x') end
local function run(a)
  local d = data.gems[a.skill]; if not d then error('không có skill này') end; local e = d.grantedEffect; C.effect = e.id; C.skill = e; C.mode = nil; BUFF = nil; blank(a.skill, C.g.lvl); rageRule(); gifts(); calcs = build.calcsTab.calcs; reset(); traits()
  C.isMinion = has(e, SkillType.Minion) or has(e, SkillType.CreatesMinion) or e.minionList and #e.minionList > 0 or false; local G1 = build.skillsTab.socketGroupList[1]; local part = PART[d.name]; if part then G1.gemList[1].skillPart = part; G1.gemList[1].skillPartCalcs = part; sync() end
  C.tell('weapon', 0, 1); local K = kits(e); local best; if #K > 1 then for i, k in ipairs(K) do arm(k); local v = eval(); if e.parts and not part and not best then local top, at = -99, 1; for p = 1, #e.parts do if fair(e.parts[p].name) then G1.gemList[1].skillPart = p; sync(); local s = eval(); if s > top then top, at = s, p end end end; G1.gemList[1].skillPart = at; sync(); v = eval() end; if not best or v > best[1] then best = { v, k } end; C.tell('weapon', i, #K) end; C.kit = best[2] else C.kit = K[1] or {} end
  arm(C.kit); C.round = 1; if damage(now()) <= 0 then links(TWO and 5 or 5, true); if damage(now()) <= 0 then error('Path of Building không tính được damage của skill này') end end
  -- Trần damage của PoE1: đánh thường, ném mìn hay dùng totem cần đồ và cây khác hẳn nhau, nên dựng nháp từng cách rồi mới chọn
  if C.grade == 'max' and not TWO and not C.isMinion then local top, win = -999, nil; for _, m in ipairs({ 'Native', 'RemoteMined', 'SummonsTotem' }) do C.mode, C.turned = m, nil; if m ~= 'Native' then blank(a.skill, C.g.lvl); traits(); if part then G1 = build.skillsTab.socketGroupList[1]; G1.gemList[1].skillPart = part; sync() end; arm(C.kit) end; C.tell('mode', 0, 3, m); links(5, false)
      if m == 'Native' or C.turned then gear(true); local x = rank()[1]; if x then seat(x.c, x.a); ascend(8); grow(C.pts, 7) end; charges(); links(5, false); local v = eval(); if v > top then top, win = v, m end end end
    C.mode = win; C.seen = {}; blank(a.skill, C.g.lvl); traits(); if part then build.skillsTab.socketGroupList[1].gemList[1].skillPart = part; sync() end; arm(C.kit) end
  local nl = 5; local native = C.grade ~= 'max'; C.tell('links', 0, 1); links(nl, native); gear(true); spirit(); C.milestone()
  -- Chọn ascendancy: xếp hạng nhanh, rồi trồng cây thật cho các ứng viên đầu
  C.tell('class', 0, 1); local R = rank(); local try = {}; if a.asc then for _, x in ipairs(R) do if x.name == a.asc then try[1] = x end end end; if #try == 0 then for i = 1, math.min(C.tries, #R) do try[i] = R[i] end end; local win
  for i, x in ipairs(try) do C.tell('class', i, #try, x.name); C.sv = 0.06; seat(x.c, x.a); ascend(8); grow(math.floor(C.pts * (#try > 1 and 0.5 or 1)), 7); local v = eval(); if not win or v > win[1] then win = { v, x } end end
  if #try > 1 then seat(win[2].c, win[2].a); ascend(8) end; grow(C.pts, 8); jewels(); C.milestone(); C.seen = {}
  C.tell('auras', 0, 1); auras(TWO and 4 or C.grade == 'start' and 3 or 6); wither(); links(nl, native); flasks(); charges(); C.milestone()
  for rd = 2, C.rounds do C.round = rd; C.tell('round', rd, C.rounds); gear(); spirit(); anoint(); charges(); wipe(); seat(win[2].c, win[2].a); ascend(8); grow(C.pts, 8); if rd == C.rounds then prune(5); grow(C.pts, 8) end; jewels(); links(nl, native); auras(TWO and 4 or C.grade == 'start' and 3 or 6); wither(); flasks(); charges(); C.milestone() end
  -- Lượt cuối: cây và aura đã chốt, chỉnh lại từng món cho khớp (ví dụ đã lấy Chaos Inoculation thì bỏ dòng Life)
  C.round = C.rounds + 1; C.tell('round', C.rounds, C.rounds); gear(); jewels(); links(nl, native); charges(); C.milestone()
  C.tell('done', 1, 1); return true
end
-- ---------- Học từ build có sẵn ----------
-- Lấy cả nhân vật mạnh của một skill khác làm khuôn: thay gem chính, thử lại support, khuôn nào hợp nhất thì chỉnh tiếp từng phần.
-- Bước nào làm nhân vật yếu đi thì quay lại bản trước đó, nên kết quả không bao giờ kém khuôn.
local function rebind() -- đọc lại từ nhân vật vừa mở: nhóm gem nào là aura, là Wither; đang mặc Unique nào; cầm vũ khí gì
  reset(); traits(); C.held, C.aura, C.wit, C.kit = {}, {}, nil, {}; for nm, s in pairs(build.itemsTab.slots) do local it = build.itemsTab.items[s.selItemId]; if it and it.rarity == 'UNIQUE' then C.held[(it.title or '') .. ', ' .. (it.baseName or '')] = nm end end
  for i = 1, 2 do local it = worn('Weapon ' .. i); if it then C.kit[i] = kin(it.base.type) end end
  for i, g in ipairs(build.skillsTab.socketGroupList) do if i > 1 and not g.source then local nm = {}; for _, x in ipairs(g.gemList) do nm[x.nameSpec or ''] = true end; if nm['Wither'] and nm['Spell Totem'] then C.wit = g else C.aura[#C.aura + 1] = g end end end
end
local function reopen(x) loadBuildFromXML(x, 'x'); sync(); rageRule(); sync(); rebind() end
local function guard(f) local was, x = eval(), F.xml(); local ok = pcall(f); if not ok or eval() < was - 1e-6 then reopen(x) end end
local function clustered() for id in pairs(build.spec.allocNodes) do if type(id) == 'number' and id >= 65536 and not TWO then return true end end; return false end
-- Món Unique trong khuôn giờ đã quá giá của hạng này, hoặc không còn ai bán, thì tháo ra để tìm món khác
local function dear() local cap = C.g.uniq and C.g.uniq[TWO and 2 or 1]; if not cap then return end; for _, u in ipairs(stock()) do local slot = C.held[u.id]; if slot then local it = worn(slot); local p = price(u, it and it.variant); if not p or p > cap or hurts(u) then C.held[u.id] = nil; wear(slot, nil) end end end; sync() end
local function refine(a)
  local d = data.gems[a.skill]; if not d then error('không có skill này') end; local e = d.grantedEffect; C.effect = e.id; C.skill = e; BUFF = nil; C.isMinion = has(e, SkillType.Minion) or has(e, SkillType.CreatesMinion) or e.minionList and #e.minionList > 0 or false; C.round = 2
  local top; for i, sd in ipairs(a.seeds) do C.tell('seed', i, #a.seeds, sd.name); wipeGlobalCache(); collectgarbage(); C.mode, C.limit, C.count, C.minions = nil, nil, nil, nil; loadBuildFromXML(sd.xml, 'x'); sync(); rageRule(); local L = build.skillsTab.socketGroupList; local m = build.mainSocketGroup or 1; if m > 1 and L[m] then L[1], L[m] = L[m], L[1]; build.mainSocketGroup = 1 end
    local G = L[1]; local turn; for k = 2, #G.gemList do local x = G.gemList[k]; local t = x.gemData and turns(x.gemData.grantedEffect); if t then turn = t end end; C.mode = turn or 'Native'
    if not sd.own then G.gemList[1] = gem(a.skill, d.naturalMaxLevel or 20); local pt = PART[d.name]; if pt then G.gemList[1].skillPart = pt end; build.skillsTab:ProcessSocketGroup(G) end; sync(); rebind(); dear(); for _, slot in ipairs({ 'Ring 1', 'Ring 2', 'Belt', 'Body Armour' }) do if born(worn(slot)) then wear(slot, nil); sync() end end; for nm in pairs(build.itemsTab.slots) do local it = worn(nm); if it and it.rarity == 'RARE' then mend(nm, room(nm, it.baseName)) end end; trim(); if TWO and C.isMinion then spirit() end
    if not sd.own then links(math.max(5, math.min(5, #G.gemList)), C.grade ~= 'max') end; local v = eval(); if damage(now()) > 0 and (not top or v > top[1]) then top = { v, F.xml(), C.mode, sd.name, C.count, C.minions } end end
  if not top then error('không khuôn nào dùng được cho skill này') end
  C.mode, C.count, C.minions = top[3], top[5], top[6]; reopen(top[2]); C.from = top[4]; C.milestone(); local native = C.grade ~= 'max'; local nl = 5
  for rd = 1, 2 do C.round = rd + 1; C.tell('round', rd, 2); guard(function() charges() end); guard(function() gear() end); if TWO and C.isMinion then guard(spirit) end; C.milestone()
    if not clustered() then guard(function() local n = points(); prune(6); grow(C.pts, 8) end); guard(jewels) else guard(function() grow(C.pts, 8) end) end; C.milestone()
    guard(function() links(nl, native) end); guard(function() auras(TWO and 4 or C.grade == 'start' and 3 or 6) end); if not C.wit then guard(wither) end; guard(anoint); if not TWO then guard(flasks) end; guard(function() charges() end); C.milestone() end
  C.tell('done', 1, 1); return true
end
--- a: { skill, grade, asc, rounds, tries, price = { u, p }, every, seeds = { { name, xml, own } } }
local function setup(a)
  local g = GRADE[a.grade or 'hard']; C = { g = g, grade = a.grade or 'hard', price = a.price, ilvl = math.min(TWO and 82 or 86, g.lvl + 2), chaos = a.grade == 'max' and 0 or 45, clean = g.clean, sv = 0, held = {}, seen = {}, kit = {}, round = 1, rounds = a.rounds or 2, tries = a.tries or 2, every = a.every or 40, pts = g.lvl - 1 + (TWO and 24 or 24), said = {}, best = nil }
  LAW, KIND, HARD = a.law or {}, {}, {}; POOL, BASE = {}, {}; N, TICK = 0, 0; C.tell = function(at, i, n, what) C.said = { at = at, i = i, n = n, what = what } end
  C.milestone = function() local v = F.view(); v.xml = F.xml(); if not C.best or v.score >= C.best.score - 1e-6 then C.best = v; C.fresh = true end end
end
function F.start(a) setup(a)
  C.co = coroutine.create(function() if a.seeds and #a.seeds > 0 then return refine(a) end; return run(a) end); return F.step()
end
-- Sửa một build có sẵn trong kho: gỡ các dòng không thể đi cùng nhau, tính lại. Trả về nil nếu không có gì phải sửa
function F.fix(a) local d = data.gems[a.skill]; setup({ grade = a.grade, price = a.price, law = a.law, every = 1e9 }); C.effect = d.grantedEffect.id; C.skill = d.grantedEffect; C.isMinion = has(C.skill, SkillType.Minion) or has(C.skill, SkillType.CreatesMinion) or C.skill.minionList and #C.skill.minionList > 0 or false; 
  loadBuildFromXML(a.xml, 'x'); sync(); rageRule(); sync(); rebind(); if a.minions and not C.limit then C.minions, C.count = a.minions, true end; local was, n = damage(now()), 0; for nm in pairs(build.itemsTab.slots) do n = n + mend(nm) end; n = n + trim(); if n == 0 then return { n = 0, was = was } end; sync(); local v = F.view(); v.xml = F.xml(); v.n = n; v.was = was; return v end
-- Chạy một đoạn. Trả về đang làm gì, và bản dựng tốt nhất mỗi khi có bản mới.
function F.step() if not C or not C.co then return { off = true } end; local ok, e = coroutine.resume(C.co); local r = { at = C.said.at, i = C.said.i, n = C.said.n, what = C.said.what, evals = N }; if not ok then C.co = nil; r.error = tostring(e):gsub('^.-:%d+: ', ''); r.trace = tostring(e) elseif coroutine.status(C.co) == 'dead' then r.done = true; C.co = nil end; if C.fresh then C.fresh = nil; r.best = C.best end; return r end
-- Cửa cho JavaScript: vào và ra đều là JSON
function forge(s) local J = require('dkjson'); local a = J.decode(s); local r = a.op == 'start' and F.start(a) or F.step(); r.trace = nil; return J.encode(r) end
return 'ok'
