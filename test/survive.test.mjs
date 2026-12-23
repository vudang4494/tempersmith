import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { deflateSync } from 'node:zlib';
import { advise, compare, prepare } from '../web/advice.js';
import { Ctx, Game, pickBases, rngFrom } from '../web/core.js';
import { Gems } from '../web/gems.js';
import { parseItem } from '../web/parse.js';
import { decode, itemText, looksLikeCode, maxFrom, ownerOf, read, statsFrom, tuneFrom } from '../web/pob.js';
import { table } from '../web/prices.js';
import { CLASSES, budgetFor, newCharacter, setLevel, slotClass } from '../web/profiles.js';
import { poe1 } from '../web/rules-poe1.js';
import { poe2 } from '../web/rules-poe2.js';
import * as V from '../web/survive.js';

const J = f => JSON.parse(readFileSync(new URL(`../web/${f}`, import.meta.url), 'utf8')), snap = J('prices.json');
const G = { poe1: new Game(J('data/poe1.json'), poe1), poe2: new Game(J('data/poe2.json'), poe2) }; for (const g in G) G[g].foes = J(`areas/${g}.json`);
const near = (a, b, d) => assert.ok(Math.abs(a - b) <= d, `${a} khác ${b}`);
const hero = (g, stats, o = {}) => ({ ...newCharacter(g, 'Witch'), level: 60, stats, ...o }), S0 = { life: 2000, es: 1000, armour: 5000, evasion: 0, fire: 75, cold: 60, light: 90, chaos: 0 };

test('công thức chịu đòn đúng theo từng game', () => {
  near(V.reduction(5000, 1000, 'poe2'), 1 / 3, 1e-9); near(V.reduction(5000, 1000, 'poe1'), 0.5, 1e-9); assert.equal(V.reduction(1e9, 100, 'poe2'), 0.9); // A / (A + 10D) và A / (A + 5D), trần 90%
  const s = V.sheetOf(hero('poe2', S0)); near(V.maxHit(s, 'fire', 'poe2'), 12000, 1); near(V.maxHit(s, 'cold', 'poe2'), 7500, 1); near(V.maxHit(s, 'lightning', 'poe2'), 12000, 1); // dư kháng không thêm gì
  near(V.maxHit(s, 'chaos', 'poe2'), 2500, 1); near(V.maxHit(s, 'chaos', 'poe1'), 2000, 1); // Chaos trừ Energy Shield gấp đôi ở PoE2, đi xuyên qua ở PoE1
  assert.equal(V.maxHit({ ...s, life: 1 }, 'chaos', 'poe1'), Infinity);
  for (const g of ['poe1', 'poe2']) for (const t of V.TYPES) for (const armour of [0, 3000, 90000]) { const q = { ...s, armour }; near(V.lost(q, V.maxHit(q, t, g), { [t]: 1 }, g), 1, 1e-6); } // đòn đúng bằng mức tối đa thì vừa hết máu
});
test('Evasion làm đòn ít trúng hơn, không làm đòn nhỏ lại', () => {
  const a = V.sheetOf(hero('poe2', S0)), b = { ...a, evasion: 8000 }, F = V.foes(G.poe2.foes, hero('poe2', S0)); assert.equal(V.maxHit(a, 'physical', 'poe2'), V.maxHit(b, 'physical', 'poe2')); assert.ok(V.toughness(b, F, 'poe2') > V.toughness(a, F, 'poe2'));
  assert.equal(V.hitChance(0, 500, 'poe2'), 1); for (const g of ['poe1', 'poe2']) { const h = V.hitChance(1e7, 500, g); assert.ok(h >= 0.05 && h < 0.2, `${g} ${h}`); }
});
test('mức tham chiếu: boss pinnacle level 82 của PoE2 khoảng 4.200, khớp số người chơi 1.0 ghi lại', () => {
  const F = V.foes(G.poe2.foes, hero('poe2', S0, { area: { id: '', l: 82 } })), boss = F.hits.find(h => h.boss && h.t === 'fire').d; near(boss * 2, 4244, 5); near(F.hits.reduce((a, h) => a + h.f, 0), 1, 1e-9);
});
test('dữ liệu khu và quái: đủ level, đủ tên, damage hợp lý ở cả hai game', () => {
  for (const g in G) { const D = G[g].foes; assert.equal(D.dmg.length, 100); assert.ok(Object.keys(D.areas).length > 250);
    for (const [id, a] of Object.entries(D.areas)) { assert.ok(a.l >= 1 && a.l <= 100 && a.n, id); for (const i of a.q) assert.ok(D.mon[i], id); }
    for (const l of [20, 50, 80]) { const X = { atk: [], spell: [] }; for (const a of Object.values(D.areas)) { const F = V.foes({ ...D, areas: { x: a } }, hero(g, S0, { area: { id: 'x', l } })); for (const h of F.hits) if (!h.boss && !h.est) X[h.atk ? 'atk' : 'spell'].push(h.d / D.dmg[l - 1]); } const m = v => v.sort((a, b) => a - b)[v.length >> 1]; near(m(X.atk), m(X.spell), 0.9); } } // hai công thức tính riêng phải ra cùng cỡ
  const w = V.foes(G.poe2.foes, hero('poe2', S0, { area: { id: 'G4_1_2', l: 47 } })); assert.equal(w.area.n, 'Volcanic Warrens'); assert.ok(w.hits.some(h => h.who === 'Molten Imp' && h.m.fire === 1)); assert.ok(V.killers(V.sheetOf(hero('poe2', S0)), w, 'poe2').length === 5);
});
test('các dòng trên đồ cộng đúng chỗ', () => {
  const o = V.linesGive(['+50 to maximum Life', '+20% to Fire and Cold Resistances', '+10% to all Elemental Resistances', '(20-30)% increased maximum Life', '+1% to all maximum Elemental Resistances', '+12% to Chaos Resistance', '+30 to Strength', '+40 to maximum Energy Shield', '-7% to Lightning Resistance']);
  assert.deepEqual([o.life, o.lifePct, o.fire, o.cold, o.light, o.chaos, o.str, o.es, o.max.fire, o.max.chaos], [50, 25, 30, 30, 3, 12, 30, 40, 1, undefined]);
  assert.equal(V.linesGive(['+40 to maximum Energy Shield', '50% increased Energy Shield'], true).es, 0); // trên giáp thì tính ở defOf
  const base = { c: 'Helmet', d: { ar: 0, ev: 0, es: 100 } }; near(V.defOf(base, ['+20 to maximum Energy Shield', '50% increased Energy Shield']).es, 216, 0.01);
  const it = parseItem('Item Class: Helmets\nRarity: Rare\nDoom Veil\nHexer\'s Robe\n--------\nEnergy Shield: 1,171 (augmented)\n--------\nRequires: Level 40\n--------\nSockets: S\n--------\nItem Level: 50\n--------\n+8% to Fire Resistance (rune)\n--------\n+85 to maximum Life\n+28% to Lightning Resistance', G, 'poe2'), c = V.itemGives(it); assert.deepEqual([c.es, c.life, c.light, c.fire], [1171, 85, 28, 8]);
  const s = V.sheetOf(hero('poe2', S0)), m = { life: 1, es: 1, armour: 1, evasion: 1 }, back = V.put(V.put(s, c, 1, m, 'poe2'), c, -1, m, 'poe2'); for (const k of ['life', 'es', 'fire', 'light']) near(back[k], s[k], 1e-6);
});
test('chỗ yếu nhất kéo giá trị dòng vá nó lên đầu, kháng đã dư thì gần như vô giá trị', () => {
  const hole = V.defend(hero('poe2', { ...S0, armour: 0, fire: 75, cold: 75, light: -30 }), G.poe2.foes); assert.equal(Object.entries(hole).sort((a, b) => b[1] - a[1])[0][0], 'lightRes'); assert.ok(hole.fireRes < hole.lightRes * 0.2);
  const full = V.defend(hero('poe2', { life: 2500, es: 0, armour: 0, evasion: 0, fire: 110, cold: 110, light: 110, chaos: 60 }), G.poe2.foes); assert.ok(full.life > full.fireRes * 5); assert.equal(V.defend(hero('poe2', { life: 2500 }), G.poe2.foes), null); // thiếu kháng thì không đoán
  const gear = V.linesGive(['+45% to Fire Resistance']), short = V.defend(hero('poe2', { ...S0, fire: 80, cold: 80, light: 80 }), G.poe2.foes, { gear }), none = V.defend(hero('poe2', { ...S0, fire: 80, cold: 80, light: 80 }), G.poe2.foes); assert.ok(short.fireRes > none.fireRes * 3); // tháo món cho 45% Lửa thì món thay phải bù lại
});
test('không khuyên đổi món làm thiếu kháng hơn, nhưng cho lấy chỗ dư đắp chỗ thiếu', () => {
  assert.ok(V.breaksCap({ fire: 75, cold: 75, light: 75 }, { fire: 40, cold: 75, light: 75 }, 80)); assert.ok(!V.breaksCap({ fire: 110, cold: 75, light: 20 }, { fire: 80, cold: 75, light: 50 }, 80)); assert.ok(!V.breaksCap({ fire: 52, cold: 31, light: 8 }, { fire: 40, cold: 31, light: 36 }, 47));
});
test('trọng số theo chỉ số nhân vật đi vào lời khuyên và so sánh món đồ', () => {
  const ch = { ...hero('poe2', { life: 980, es: 420, armour: 0, evasion: 0, fire: 60, cold: 60, light: 0, chaos: 0 }), level: 47, area: { id: 'G4_1_2', l: 47 } }, P = table(snap.poe2, G.poe2.data);
  const item = (life, el) => parseItem(`Item Class: Body Armours\nRarity: Rare\nA\nHexer's Robe\n--------\nEnergy Shield: 121\n--------\nRequires: Level 25\n--------\nItem Level: 50\n--------\n{ Prefix Modifier "x" (Tier: 6) }\n+${life} to maximum Life\n{ Suffix Modifier "y" (Tier: 4) }\n+28% to ${el} Resistance`, G, 'poe2');
  const a = item(60, 'Fire'), b = item(60, 'Lightning'), x = prepare(G.poe2, ch, b, P, a); assert.ok(x.ctx.guarded); const v = compare(x, b, a); assert.ok(v.diff > 0, `${v.diff}`); assert.ok(v.take.by.find(q => q[0] === 'lightning')[1] > 0.2); assert.ok(v.take.by.find(q => q[0] === 'fire')[1] < 0);
});
test('thước đo theo nhân vật: món nhặt từ Act cũ không được khen với nhân vật level cao', () => {
  const P = table(snap.poe2, G.poe2.data), base = G.poe2.byName.get("Hexer's Robe"), low = { ...newCharacter('poe2', 'Witch'), level: 30, budget: 3 }, high = { ...low, level: 85, budget: 100 }; const a = new Ctx(G.poe2, low, base, 32, P), b = new Ctx(G.poe2, high, base, 32, P), life = a.all.filter(e => e.f.startsWith('IncreasedLife') && e.l <= 32).sort((x, y) => y.l - x.l)[0];
  assert.equal(b.ref, 82); assert.ok(a.score(life.m) > b.score(life.m) * 1.3); assert.ok(b.fresh >= b.game.rules.start(b).W);
});
test('còn chỗ trống và đã có 2 dòng tốt thì không khuyên bước có thể xoá dòng tốt, trừ khi lời hơn hẳn', () => {
  const rng = rngFrom(21), P = table(snap.poe2, G.poe2.data); let n = 0;
  for (const cls of ['Witch', 'Sorceress', 'Ranger', 'Warrior']) for (const slot of ['body', 'helmet', 'boots', 'amulet']) { const ch = { ...newCharacter('poe2', cls), level: 60, budget: 100 }, base = pickBases(G.poe2, ch, slotClass(ch, slot), slot, 1)[0], ctx = new Ctx(G.poe2, ch, base, 62, P);
    for (let i = 0; i < 2; i++) { const st = ctx.fillRandom({ r: 'R', mods: [] }, 3 + i, {}, rng), a = ctx.best(st), good = st.mods.filter(m => m.sc >= ctx.goodSc); if (!a || a.all || good.length < 2) continue; n++; const hurts = (a.rm || []).some(r => r.m.sc >= ctx.goodSc); if (hurts) { const safe = ctx.actions(st).find(b => b.priced && !b.all && b.net > 0.05 && !(b.rm || []).some(r => r.m.sc >= ctx.goodSc)); assert.ok(a.net >= 8 || safe && a.q - safe.q >= 8, `${cls} ${slot}: ${a.id} ${a.net}`); } } }
  assert.ok(n >= 3, `chỉ có ${n} ca`);
});
test('ngân sách đi theo level, trừ khi người chơi tự đặt', () => {
  assert.deepEqual([30, 50, 70, 90].map(l => budgetFor('poe2', l)), [3, 10, 40, 100]); const c = setLevel(newCharacter('poe2', 'Witch'), 32); assert.deepEqual([c.level, c.budget], [32, 3]); c.ownBudget = true; c.budget = 25; assert.equal(setLevel(c, 90).budget, 25); assert.equal(setLevel(c, 'x').level, 1);
});
test('gem: support không phải đổi gì đứng trước, cái phải đổi thì ghi rõ giá', () => {
  for (const g in G) { const w = new Gems(J(`gems/${g}.json`)); let n = 0, paid = 0; for (const s of w.skills) { if (!w.view(s).hits || s.no) continue; const L = w.suggest(s, [], 3).list; if (!L.length) continue; n++; if (L[0].cost.length) paid++; for (const q of L) assert.ok(!q.sup.l.some(l => /\btrigger|while dead/i.test(l)), `${s.n}: ${q.sup.n}`); } assert.ok(n > 300 && paid / n < 0.02, `${g} ${paid}/${n}`); }
  const w = new Gems(J('gems/poe2.json')), L = w.suggest(w.get('Firestorm'), [], 3).list, c = L.find(q => q.sup.n === 'Concentrated Area'); assert.ok(L[0].cost.length === 0 && L.indexOf(c) === 2 && /less Area/.test(c.cost[0])); assert.equal(w.safe(w.get('Boneshatter'), [])?.n, 'Life Leech III'); assert.equal(w.safe(w.get('Firestorm'), []), null); // hút Life của PoE2 chỉ tính damage vật lý của đòn đánh
});

const XML = `<?xml version="1.0"?><PathOfBuilding2><Build level="52" className="Witch" ascendClassName="Demon Magus" mainSocketGroup="2"><PlayerStat stat="Life" value="1204.4"/><PlayerStat stat="EnergyShield" value="610"/><PlayerStat stat="Armour" value="0"/><PlayerStat stat="Evasion" value="33"/><PlayerStat stat="FireResist" value="78"/><PlayerStat stat="FireResistOverCap" value="12"/><PlayerStat stat="ColdResist" value="40"/><PlayerStat stat="LightningResist" value="-5"/><PlayerStat stat="ChaosResist" value="0"/><PlayerStat stat="PhysicalMaximumHitTaken" value="2721"/><PlayerStat stat="FireMaximumHitTaken" value="8247"/></Build>
<Items activeItemSet="2"><Item id="1">
Rarity: RARE
Dread &amp; Coat
Hexer&apos;s Robe
Energy Shield: 171
Unique ID: abc
Item Level: 50
Quality: 10
Sockets: S S
Rune: Desert Rune
LevelReq: 40
Implicits: 1
{enchant}{rune}+12% to Fire Resistance
{tags:life}{range:0.5}+(80-90) to maximum Life
{fractured}+28% to Lightning Resistance
Corrupted
<ModRange range="0.5" id="1"/></Item><Item id="2">
Rarity: MAGIC
Ruby Ring of the Drake
Item Level: 20
Implicits: 1
+20% to Fire Resistance
+11% to Fire Resistance
</Item><ItemSet id="1"><Slot name="Ring 1" itemId="0"/></ItemSet><ItemSet id="2"><Slot name="Body Armour" itemId="1"/><Slot name="Ring 2" itemId="2"/><Slot name="Flask 1" itemId="2"/></ItemSet></Items>
<Skills activeSkillSet="1"><SkillSet id="1"><Skill enabled="false"><Gem nameSpec="Comet" enabled="true"/></Skill><Skill enabled="true"><Gem nameSpec="Demon Magus" enabled="true"/><Gem nameSpec="Firestorm" enabled="true"/><Gem nameSpec="Loyalty" enabled="false"/></Skill></SkillSet></Skills></PathOfBuilding2>`;
test('mã Path of Building: đọc đủ level, chỉ số, đồ, gem; mã hỏng thì báo lỗi', async () => {
  const code = deflateSync(XML).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'); assert.ok(looksLikeCode(code)); assert.ok(!looksLikeCode('Rarity: Rare\nX')); assert.equal(await decode(` ${code}\n`), XML);
  const b = read(XML); assert.deepEqual([b.game, b.level, b.cls, b.asc, Object.keys(b.items), b.groups], ['poe2', 52, 'Witch', 'Demon Magus', ['body', 'ring2'], [['Demon Magus', 'Firestorm']]]);
  assert.deepEqual(statsFrom(b.stat), { life: 1204, es: 610, armour: 0, evasion: 33, fire: 90, cold: 40, light: -5, chaos: 0 }); assert.deepEqual(maxFrom(b.stat), { fire: 78 });
  const it = parseItem(itemText(b.items.body, 'poe2'), G, 'poe1'); assert.equal(it.game, 'poe2'); assert.deepEqual([it.name, it.base.n, it.ilvl, it.quality, it.sockets, it.runes, it.flags], ['Dread & Coat', "Hexer's Robe", 50, 10, 2, 1, ['corrupted']]); const c = V.itemGives(it); assert.deepEqual([c.life, c.light, c.fire, c.es], [85, 28, 12, 171]); assert.ok(it.loose.find(l => l.fr));
  const ring = parseItem(itemText(b.items.ring2, 'poe2'), G, 'poe2'); assert.equal(ring.base.c, 'Ring'); assert.equal(V.itemGives(ring).fire, 31);
  const ch = hero('poe2', statsFrom(b.stat), { maxRes: maxFrom(b.stat) }), t = tuneFrom(b.stat, ch); near(t.physical, 1.5, 0.01); assert.equal(t.fire, undefined); near(V.maxHit(V.sheetOf({ ...ch, tune: t }), 'physical', 'poe2'), 2721, 2);
  await assert.rejects(decode(code.slice(0, 300))); assert.equal(read('<html></html>'), null);
});
test('mọi class ở cả hai game: có chỉ số thì lời khuyên vẫn chạy, không ra số hỏng', () => {
  const rng = rngFrom(3); for (const g in G) for (const cls of Object.keys(CLASSES[g])) { const ch = { ...newCharacter(g, cls), level: 70, stats: { life: 1800, es: 300, armour: 800, evasion: 900, fire: 60, cold: 75, light: 20, chaos: -10 } }, base = pickBases(G[g], ch, 'Gloves', 'gloves', 1)[0], ctx = new Ctx(G[g], ch, base, 70, table(snap[g], G[g].data)); assert.ok(ctx.guarded); assert.ok(Object.values(ctx.w).every(Number.isFinite)); const st = ctx.fillRandom({ r: 'R', mods: [] }, 4, {}, rng), r = advise({ ctx, st, unsure: 0, note: null, style: ch.style }, { flags: [], rarity: 'Rare', base, quality: 0, influences: [] }); assert.ok(['go', 'stop', 'drop', 'reroll'].includes(r.status)); assert.ok(Number.isFinite(r.score)); }
});

test('dán mã nhân vật thứ hai cùng class: không ghi đè nhân vật đang có', () => {
  const it = (n, r = 'Rare', b = 'Iron Ring') => `Item Class: Rings\nRarity: ${r}\n${n}\n${b}\n--------\nItem Level: 80`, W = (...L) => Object.fromEntries(L.map((x, i) => [`s${i}`, x])), A = { id: 'a', game: 'poe1', cls: 'Templar', level: 95, code: 'x', worn: W(it('Doom Loop'), it('Rage Grip'), it('Astramentis', 'Unique')) }, B = { id: 'b', game: 'poe1', cls: 'Templar', level: 94, code: 'y', worn: W(it('Hate Coil'), it('Blood Turn'), it('Astramentis', 'Unique')) };
  const at = (cs, worn, level, cur, cls = 'Templar', game = 'poe1') => ownerOf(cs, { game, cls, level, worn }, cur)?.id ?? null;
  assert.equal(at([A], B.worn, 94, A), null, 'chỉ chung một món Unique thì là người khác'); assert.equal(at([A, B], B.worn, 95, A), 'b', 'đang mở A mà dán mã của B thì vào B'); assert.equal(at([A, B], W(it('Doom Loop'), it('New Ring')), 96, B), 'a', 'thay gần hết đồ vẫn nhận ra');
  assert.equal(at([A], A.worn, 60, A), null, 'level tụt nhiều: nhân vật làm lại sau khi chết'); assert.equal(at([A], A.worn, 93, A), 'a', 'poe.ninja chậm một hai level'); assert.equal(at([A], A.worn, 95, A, 'Witch'), null); assert.equal(at([A], A.worn, 95, A, 'Templar', 'poe2'), null);
  const blank = { id: 'n', game: 'poe1', cls: 'Templar', level: 1, worn: {} }; assert.equal(at([A, blank], B.worn, 94, blank), 'n', 'nhân vật trống đang mở thì điền vào đó');
});
test('mã bị ngắt dòng hay kèm ngoặc vẫn nhận; chữ thường, link và món đồ thì không', async () => {
  const xml = `<PathOfBuilding2>${Array.from({ length: 400 }, (_, i) => `<a n="${i * 7919 % 1000}"/>`).join('')}</PathOfBuilding2>`, code = deflateSync(Buffer.from(xml)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'), cut = `"${code.replace(/.{76}/g, '$&\n')}"`; assert.ok(looksLikeCode(code) && looksLikeCode(cut)); assert.equal(await decode(cut), xml);
  for (const t of ['xin chào', 'https://poe.ninja/poe2/builds/x/character/a/b', 'some words '.repeat(60), `Item Class: Rings\nRarity: Rare\n${'line '.repeat(80)}`]) assert.ok(!looksLikeCode(t), t.slice(0, 30));
});
test('Quality mỗi viên theo item level, đồ Unique 1%', async () => {
  const { perUse, uses } = await import('../web/quality.js'); for (const [l, v] of [[52, 5.0008], [53, 4.8271], [54, 4.659]]) near(perUse(l), v, 1e-4); // ba hàng của bảng trên poewiki
  assert.equal(perUse(10), 20); assert.equal(perUse(100), 1); assert.equal(uses(0, 80, true), 20); assert.equal(uses(0, 1), 1); assert.equal(uses(20, 80), 0); let last = 0; for (let l = 1; l <= 100; l++) { const n = uses(0, l); assert.ok(n >= last && n <= 20); last = n; }
  const rng = rngFrom(7), f = perUse(80); let sum = 0; for (let i = 0; i < 20000; i++) { let q = 0; while (q < 20) { q += Math.floor(f) + (rng() < f % 1); sum++; } } near(uses(0, 80), sum / 20000, 1);
});
