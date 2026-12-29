// Các chỗ Path of Building tính sai so với game mà gói của app đã vá (ci/engine/fixes.py), và luật của bộ dựng nhân vật (web/engine/forge.lua).
// Kiểm bằng kết quả, nên khi bản gốc tự sửa thì test vẫn đúng. Nhân vật mìn lấy từ ci/seeds: Burning Arrow + Locus Mine do chính app dựng ra.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { lua, unpack } from '../web/lua.js';
const raw = p => readFileSync(new URL(p, import.meta.url)), W = '../web/engine/', open = async g => { const L = await lua(raw(W + 'lua.wasm'), unpack(new Uint8Array(gunzipSync(raw(`${W}${g}.pack`))))); for (const f of ['boot', 'advise', 'forge']) L.run(raw(`${W}${f}.lua`), '=' + f); return L; };
const L = await open('poe1'), J = s => JSON.parse(L.run(`local r = (function() ${s} end)(); return require('dkjson').encode(r)`));
const mods = l => J(`local m = modLib.parseMod(${JSON.stringify(l)}) or {}; local r = {}; for i, x in ipairs(m) do r[i] = { name = x.name, type = x.type, tag = x[1] and (x[1].var or x[1].type) or nil } end; return { list = r }`).list;

test('Original Sin 3.30 đưa Chaos Resistance của địch về 0, không phải của mình', () => { assert.equal(mods('Chaos Resistance of Enemies within 6 metres is 0')[0].name, 'EnemyModifier'); });
test('Rage chỉ tính khi vũ khí đúng loại; implicit Exarch của 3.30 đọc được', () => {
  assert.equal(mods('Gain 2 Rage on Melee Hit')[0].tag, 'UsingMeleeWeapon'); assert.equal(mods('Gain 2 Rage on Hit with Axes')[0].tag, 'UsingAxe'); assert.equal(mods('Gain 2 Rage on Attack Hit')[0].name, 'Condition:CanGainRage');
  assert.equal(mods('While a Pinnacle Atlas Boss is in your Presence, Gain 4 Rage on Attack Hit')[0].name, 'Condition:CanGainRage');
});
test('Barrage Support và Locus Mine: trừ đủ 30% fewer Projectiles, mìn không lặp theo Echoing Shrine', () => {
  const x = JSON.parse(L.call('advise', JSON.stringify({ op: 'load', xml: raw('../ci/seeds/poe1.max.Burning%20Arrow.xml').toString() }))); assert.ok(x.stats.Mana > 1000); const o = J(`local e = build.calcsTab.mainEnv.player.mainSkill; local o = build.calcsTab.mainOutput; return { mult = e.skillData.dpsMultiplier, total = o.TotalDPS, rep = o.Repeats, taken = e.enemyMod }`);
  const n = J(`local e = build.calcsTab.mainEnv.player.mainSkill; return { base = e.skillModList:Sum('BASE', e.skillCfg, 'ProjectileCount'), more = e.skillModList:More(e.skillCfg, 'ProjectileCount') }`); assert.ok(n.more < 0.75); assert.equal(o.mult, Math.floor(n.base * n.more + 1e-4)); assert.equal(o.rep, 1); assert.ok(o.total > 1.05e9 && o.total < 1.12e9, `${o.total}`);
});
test('bộ dựng: base Energy Shield không nhận craft Evasion, mỗi dòng đều có tỉ lệ ra, không trùng nhóm khi ghép', () => {
  const S = J(`local L = FORGE.skills(); local r = {}; for i, s in ipairs(L) do r[i] = s.name end; return r`); assert.ok(S.length > 400, `${S.length}`); for (const n of ['Lightning Arrow', 'Cyclone', 'Fireball', 'Righteous Fire']) assert.ok(S.includes(n), n); for (const n of ['Vaal Fireball', 'Raise Spectre', 'Blade Blast']) assert.ok(!S.includes(n), n);
  const r = J(`local id; for i, d in pairs(data.gems) do if d.name == 'Fireball' and not d.grantedEffect.support then id = i end end; local s = FORGE.start({ skill = id, grade = 'hard', every = 5 }); local P = FORGE.pool('Vaal Regalia', {}); local L = {}; for i, m in ipairs(P) do L[i] = { t = table.concat(m.lines, ' / '), craft = m.craft } end; local a = FORGE.step(); return { at = s.at, evals = a.evals, err = a.error or s.error, L = L }`);
  assert.equal(r.err, undefined); assert.ok(r.evals >= 5); assert.ok(r.L.length > 40); assert.ok(!r.L.some(m => m.craft && /increased (Armour|Evasion)|to (Armour|Evasion Rating)$/.test(m.t)), 'craft sai loại base'); assert.ok(r.L.some(m => m.t.includes('maximum Life')));
});
test('bộ dựng: hạng Hardcore tránh món và support tự hại; Rage không tính nguồn lúc có lúc không', () => {
  const H = J(`return FORGE.hurts()`); for (const n of ['Abyssus', 'Doedre\'s Elixir', 'Coward\'s Chains']) assert.ok(H.some(x => x.startsWith(n + ':')), n); for (const n of ['Headhunter', 'Bottled Faith', 'Mageblood']) assert.ok(!H.some(x => x.startsWith(n + ':')), n);
  const B = J(`local r = {}; for _, d in pairs(data.gems) do if d.grantedEffect.support and FORGE.bleeds(d.grantedEffect) then r[#r + 1] = d.name end end; return r`); assert.ok(B.includes('Sacrifice') && B.includes('Trauma') && !B.includes('Lifetap') && !B.includes('Brutality'));
  J(`local id; for i, d in pairs(data.gems) do if d.name == 'Lightning Arrow' and not d.grantedEffect.support then id = i end end; FORGE.start({ skill = id, every = 5 }); return { 1 }`); assert.ok(!mods('Gain 3 Rage on Melee Hit').some(m => m.name === 'Condition:CanGainRage')); assert.ok(mods('Gain 3 Rage on Attack Hit').some(m => m.name === 'Condition:CanGainRage'));
});
test('PoE2: lấy đủ phần thưởng campaign, 110 Spirit, không tính vào điểm passive', async () => {
  const M = await open('poe2'), r = JSON.parse(M.run(`local id; for i, d in pairs(data.gems) do if d.name == 'Comet' and not d.grantedEffect.support then id = i end end; local s = FORGE.start({ skill = id, every = 5 }); local n = 0; for _, q in pairs(build.spec.allocNodes) do if q.isQuestReward then n = n + 1 end end; return require('dkjson').encode({ err = s.error, n = n, spirit = build.calcsTab.mainOutput.Spirit, used = (build.spec:CountAllocNodes()) })`)); assert.equal(r.err, undefined); assert.equal(r.n, 19); assert.equal(r.used, 0); assert.ok(r.spirit >= 110, `${r.spirit}`);
});
test('PoE2: đồ Rare thường không có dòng riêng của Genesis Tree; nhân vật mẫu lỡ đeo thì nhận ra', async () => {
  const M = await open('poe2'), r = JSON.parse(M.run(`local id; for i, d in pairs(data.gems) do if d.name == 'Ball Lightning' and not d.grantedEffect.support then id = i end end; FORGE.start({ skill = id, grade = 'max', every = 5 })
    local r = { lines = {}, born = {} }; for _, b in ipairs({ 'Plate Belt', 'Heavy Belt', 'Sapphire Ring', 'Biostatic Ring', 'Bloodstone Amulet' }) do local t = {}; for _, m in ipairs(FORGE.pool(b)) do t[#t + 1] = m.lines[1] end; r.lines[b] = t end
    local function one(base, ...) return FORGE.born(new('Item'):Item(table.concat({ 'Rarity: RARE', 'X', base, 'Item Level: 82', 'Implicits: 0', ... }, '\\n'))) and 1 or 0 end
    r.born = { one('Plate Belt', '+2 to Level of all Minion Skills'), one('Sapphire Ring', '+1 to Level of all Spell Skills'), one('Plate Belt', '+120 to maximum Life', '+35% to Fire Resistance'), one('Sapphire Ring', '+90 to maximum Mana', '30% increased Lightning Damage') }; return require('dkjson').encode(r)`));
  const level = b => r.lines[b].filter(x => /Level of all/.test(x)); for (const b of ['Plate Belt', 'Heavy Belt', 'Sapphire Ring', 'Biostatic Ring']) { assert.ok(r.lines[b].length > 10, b); assert.deepEqual(level(b), [], b); }
  assert.ok(level('Bloodstone Amulet').length >= 4); assert.deepEqual(r.born, [1, 1, 0, 0]);
});
test('PoE2: bộ dựng không ghép hai dòng cùng nhóm, và món Rare không khó kiếm hơn đồ người chơi Hardcore đang mặc', async () => {
  const M = await open('poe2'), law = JSON.stringify(JSON.parse(raw('../web/engine/rules.json')).poe2), r = JSON.parse(M.run(`local J = require('dkjson'); local id; for i, d in pairs(data.gems) do if d.name == 'Ball Lightning' and not d.grantedEffect.support then id = i end end; FORGE.start({ skill = id, grade = 'hard', every = 5, law = J.decode([==[${law}]==]) })
    local r = { items = {}, fixed = {} }; local co = coroutine.create(function() for _, q in ipairs({ { 'Amulet', 'Lunar Amulet' }, { 'Weapon 1', 'Acrid Wand' }, { 'Ring 1', 'Sapphire Ring' } }) do local x = FORGE.rare(q[1], q[2], {}, { pass = 0 }); local o = { slot = q[1], h = 0, tops = 0, lines = {} }; for _, m in ipairs(x.S) do o.h = o.h + m.h; if m.top then o.tops = o.tops + 1 end; for _, l in ipairs(m.lines) do o.lines[#o.lines + 1] = l end end; r.items[#r.items + 1] = o end
    local function put(...) FORGE.wear('Amulet', new('Item'):Item(table.concat({ 'Rarity: RARE', 'X', 'Lunar Amulet', 'Item Level: 82', 'Implicits: 0', ... }, '\\n'))); local n = FORGE.mend('Amulet'); local t = {}; for _, m in ipairs(build.itemsTab.items[build.itemsTab.slots.Amulet.selItemId].explicitModLines) do t[#t + 1] = m.line end; r.fixed[#r.fixed + 1] = { n = n, lines = t } end
    put('+2 to Level of all Spell Skills', '+2 to Level of all Projectile Skills', '(35-41)% increased Spell Damage'); put('+3 to Level of all Spell Skills', '(35-41)% increased Spell Damage') end); while coroutine.status(co) ~= 'dead' do local ok, e = coroutine.resume(co); if not ok then error(e) end end; return J.encode(r)`));
  const { REAL, TOPS } = await import('../web/scarce.js'); for (const x of r.items) { const slot = x.slot.replace(/^Ring \d/, 'Ring'); assert.ok(x.lines.length >= 4, x.slot); assert.ok(x.lines.filter(l => /Level of all/.test(l)).length <= 1, `${x.slot}: ${x.lines}`); assert.ok(x.h <= REAL[slot][1] + 1e-6, `${x.slot} khó ${x.h}`); assert.ok(x.tops <= TOPS[1], `${x.slot}: ${x.tops} dòng bậc cao`); }
  assert.equal(r.fixed[0].n, 1); assert.equal(r.fixed[0].lines.length, 2); assert.equal(r.fixed[1].n, 0);
});
test('skill chỉ hiện damage trung bình (Sunder): app đo DPS, nên tốc độ đánh và vũ khí thứ hai có giá trị', async () => {
  const M = await open('poe2'), r = JSON.parse(M.run(`local id; for i, d in pairs(data.gems) do if d.name == 'Sunder' and not d.grantedEffect.support then id = i end end; local s = FORGE.start({ skill = id, every = 5 }); build.calcsTab:BuildOutput(); local o, e = build.calcsTab.mainOutput, build.calcsTab.mainEnv.player.mainSkill
    return require('dkjson').encode({ err = s.error, per = e.skillData.perUse and true or false, avg = e.skillData.showAverage or false, all = o.CombinedDPS, hit = o.AverageDamage, total = o.TotalDPS })`));
  assert.equal(r.err, undefined); assert.ok(r.per); assert.equal(r.avg, false); assert.ok(r.total > 0 && r.all >= r.total * 0.999, JSON.stringify(r)); assert.ok(Math.abs(r.all / r.hit - 1) > 0.05, 'vẫn đang lấy damage một đòn');
});
test('đếm đủ minion và totem; Raging Spirits có 40% more tốc độ đánh', async () => {
  const M = await open('poe2'), r = JSON.parse(M.run(`local id; for i, d in pairs(data.gems) do if d.name == 'Raging Spirits' and not d.grantedEffect.support then id = i end end; local s = FORGE.start({ skill = id, every = 5 }); build.calcsTab:BuildOutput(); local o, m = build.calcsTab.mainOutput, build.calcsTab.mainEnv.player.mainSkill.minion
    return require('dkjson').encode({ err = s.error, n = o.ActiveMinionLimit, more = m and m.modDB:More({ flags = ModFlag.Attack }, 'Speed') or 0 })`));
  assert.equal(r.err, undefined); assert.ok(r.n >= 10, `${r.n}`); assert.ok(r.more >= 1.39, `${r.more}`);
  const T = JSON.parse(L.run(`local id; for i, d in pairs(data.gems) do if d.name == 'Holy Flame Totem' and not d.grantedEffect.support then id = i end end; local s = FORGE.start({ skill = id, every = 5 }); build.calcsTab:BuildOutput(); local o = build.calcsTab.mainOutput; return require('dkjson').encode({ err = s.error, n = o.Bodies, lim = o.ActiveTotemLimit })`));
  assert.equal(T.err, undefined); assert.ok(T.n >= 1 && T.n === T.lim, JSON.stringify(T));
  const x = JSON.parse(L.call('advise', JSON.stringify({ op: 'load', xml: raw('./elementalist.xml').toString() }))); assert.equal(x.stats.n, 1);
});
test('nhiều con cùng đánh: đòn trúng cộng dồn, Ignite và Decay thì không, Poison PoE1 có', async () => {
  for (const g of ['poe1', 'poe2']) { const L = await lua(raw('../web/engine/lua.wasm'), unpack(new Uint8Array(gunzipSync(raw(`../web/engine/${g}.pack`))))); L.run(raw('../web/engine/boot.lua'), '=boot'); L.run(raw('../web/engine/advise.lua'), '=advise');
    const n = s => +L.run(`return tostring(${s})`); assert.equal(n('crowd({}, 4, 100)'), 400); assert.equal(n('crowd({ DotShare = 0.5, DotStack = 0, DotRoom = 10 }, 4, 100)'), 250); assert.equal(n('crowd({ DotShare = 0.5, DotStack = 1, DotRoom = 10 }, 4, 100)'), 400); assert.equal(n('crowd({ DotShare = 0.5, DotStack = 1, DotRoom = 2 }, 4, 100)'), 300); assert.equal(n('crowd({ DotShare = 1, DotStack = 0, DotRoom = 1 }, 1, 100)'), 100); }
});
test('Knight để Squire đánh: không lấy damage của chính Knight làm thước đo, trừ khi người chơi tự chọn skill', async () => {
  const K = await open('poe2'), ask = a => JSON.parse(K.call('advise', JSON.stringify(a))), xml = raw('./knight.xml').toString(), x = ask({ op: 'load', xml }); assert.equal(x.asc, 'Knight'); assert.equal(x.squire, true); assert.equal(x.stats.dps, 0); assert.ok(x.stats.Str > 700);
  const mine = x.skills.find(s => s.dps > 0); assert.ok(mine, 'vẫn phải liệt kê skill của Knight'); assert.ok(ask({ op: 'main', i: mine.i }).dps > 0); assert.equal(ask({ op: 'main', i: mine.i, none: true }).dps, 0);
  assert.ok(ask({ op: 'load', xml, main: mine.name }).stats.dps > 0, 'đã chọn skill thì mở lại vẫn đo skill đó');
  const off = ask({ op: 'load', xml: xml.replace(/\b52006,/, '') }); assert.ok(!off.squire); assert.ok(off.stats.dps > 0);
});
