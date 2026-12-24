import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Ctx, Game, pickBases, rngFrom, stopValue } from '../web/core.js';
import { isPenalty, keyName, keysOf, mid, template, viLine } from '../web/keys.js';
import { returned } from '../web/luadata.js';
import { looksLikeItem, parseItem, toState } from '../web/parse.js';
import { advise, compare, prepare, resOf } from '../web/advice.js';
import { CATALOG, entryOf, fits, rowsOf } from '../web/catalog.js';
import { catalysts, eldritch } from '../web/finish.js';
import { keepList, restartValue, route, simulate } from '../web/planner.js';
import { fromNinja, hardcoreLeague, table } from '../web/prices.js';
import { CLASSES, SLOTS, newCharacter, slotClass, weights } from '../web/profiles.js';
import { poe1 } from '../web/rules-poe1.js';
import { poe2 } from '../web/rules-poe2.js';

const J = f => JSON.parse(readFileSync(new URL(`../web/${f}`, import.meta.url), 'utf8')), snap = J('prices.json');
const G = { poe1: new Game(J('data/poe1.json'), poe1), poe2: new Game(J('data/poe2.json'), poe2) };
const make = (g, cls, base, ilvl, o = {}) => new Ctx(G[g], { ...newCharacter(g, cls), level: 80, budget: 200, ...o }, G[g].byName.get(base), ilvl, table(snap[g], G[g].data));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} khác ${b} (cho phép ${tol})`);
const pick = (ctx, re, T) => ctx.all.find(e => re.test(e.m.x.map(template).join(' / ')) && (!T || e.T === T));
const item = (...l) => l.join('\n');

test('đọc Lua: chuỗi, số âm, chú thích, bảng lồng', () => {
  const r = returned('-- x\nreturn {\n ["a"] = { "một \\"hai\\"", -1.5, b = true, --[[ bỏ ]] c = { 1, 2 }, }, }');
  assert.deepEqual(r, { a: { 1: 'một "hai"', 2: -1.5, b: true, c: { 1: 1, 2: 2 } } });
});

test('PoE2: tổng pool khớp số cộng đồng công bố (giày Evasion level 82, đã có Life và % Evasion)', () => {
  const b = G.poe2.bases.find(x => x.c === 'Boots' && x.g.includes('dex_armour') && !x.f), sum = f => G.poe2.pool(b).filter(e => !e.d && e.l <= 82 && f(e)).reduce((a, e) => a + e.w, 0);
  assert.equal(sum(e => e.s === 'P' && !['IncreasedLife', 'LocalEvasionRatingIncreasePercent'].includes(e.g)), 28000);
  assert.equal(sum(e => e.s === 'S' && !['FireResistance', 'ColdResistance'].includes(e.g)), 53550);
});

test('PoE2: pool prefix One Hand Mace lệch dưới 1% so với số công bố', () => {
  const b = G.poe2.bases.find(x => x.c === 'One Hand Mace' && !x.f), P = G.poe2.pool(b).filter(e => !e.d && e.s === 'P' && e.l <= 82);
  for (const [min, want] of [[0, 44655], [35, 18355], [50, 11455]]) near(P.filter(e => e.l >= min).reduce((a, e) => a + e.w, 0), want, want * 0.01, `min ${min}`);
});

test('PoE2: mức mod tối thiểu vẫn giữ bậc cao nhất của loại mod thấp', () => {
  const ctx = make('poe2', 'Witch', 'Bound Sandals', 80), st = { r: 'R', mods: [] }, L = ctx.dist(st, { min: 50 }).list;
  assert.ok(L.length > 5); for (const e of L) if (e.l < 50) assert.equal(e.T, Math.min(...ctx.normal.filter(x => x.f === e.f).map(x => x.T)));
  assert.ok(L.some(e => e.l < 50), 'phải còn loại mod mà bậc cao nhất dưới 50');
});

test('không bao giờ ra mod trùng nhóm hoặc quá số prefix/suffix', () => {
  for (const [g, c, b] of [['poe2', 'Witch', 'Vile Robe'], ['poe1', 'Witch', "Occultist's Vestment"]]) {
    const ctx = make(g, c, b, 82), rng = rngFrom(1);
    for (let i = 0; i < 300; i++) {
      let st = { r: 'R', mods: [] }; for (let e; (e = ctx.draw(st, {}, rng));) st = ctx.with(st, e);
      assert.equal(st.mods.length, 6); assert.equal(new Set(st.mods.map(m => m.g)).size, 6); assert.equal(st.mods.filter(m => m.s === 'P').length, 3);
    }
  }
});

test('xác suất tính bằng công thức khớp với gieo thử', () => {
  const ctx = make('poe2', 'Witch', 'Vile Robe', 80), life = pick(ctx, /^# to maximum Life$/), st = { r: 'R', mods: [ctx.inst(pick(ctx, /Fire Resistance/))] }, rng = rngFrom(2), want = e => e.f === life.f;
  for (const o of [{}, { sides: 'P' }, { min: 35 }, { desec: true, pick: 3 }]) {
    let hit = 0; const N = 20000;
    for (let i = 0; i < N; i++) { if (!o.pick) { hit += want(ctx.draw(st, o, rng)); continue; } const s = ctx.dist(st, o).pP > rng() ? 'P' : 'S'; let ok = false; for (let k = 0; k < 3; k++) ok ||= want(ctx.draw({ r: 'R', mods: st.mods }, { ...o, pick: 0, sides: s }, rng)); hit += ok; }
    near(ctx.pAdd(st, o, want), hit / N, 0.012, JSON.stringify(o));
  }
});

test('ví dụ chính: đồ Magic 2 dòng, muốn Life thì Essence of the Body là cách chắc chắn', () => {
  const ctx = make('poe2', 'Witch', 'Vile Robe', 80), st = { r: 'M', mods: [ctx.inst(pick(ctx, /^#% increased Energy Shield$/, 2)), ctx.inst(pick(ctx, /Fire Resistance/, 2))] };
  const ways = ctx.waysFor(st, pick(ctx, /^# to maximum Life$/).f);
  assert.equal(ways[0].chance, 1); assert.equal(ways[0].use[0][0], 'Greater Essence of the Body', 'bậc cao, giá rẻ phải đứng đầu, dù Lesser rẻ hơn nữa');
  assert.ok(ways.filter(w => w.id.startsWith('regal')).every(w => w.chance > 0 && w.chance < 0.3));
});

test('đồ hỏng (Corrupted) được nhận ra, đồ không phải item bị bỏ qua', () => {
  assert.equal(parseItem('xin chào', G, 'poe2'), null); assert.ok(!looksLikeItem('Rarity: x'));
  const it = parseItem(item('Item Class: Rings', 'Rarity: Rare', 'Doom Loop', 'Prismatic Ring', '--------', 'Requires: Level 35', '--------', 'Item Level: 70', '--------', '{ Prefix Modifier "X" (Tier: 1) — Life }', '+100(90-104) to maximum Life', '--------', 'Corrupted'), G, 'poe1');
  assert.equal(it.game, 'poe2'); assert.deepEqual(it.flags, ['corrupted']);
});

test('PoE2: đọc đồ có chú thích (Ctrl+Alt+C), kể cả Fractured và Desecrated', () => {
  const it = parseItem(item('Item Class: Amulets', 'Rarity: Rare', 'Brood Locket', 'Gold Amulet', '--------', 'Requires: Level 60', '--------', 'Item Level: 81', '--------', '{ Implicit Modifier }', '18(12-20)% increased Rarity of Items found', '--------',
    '{ Prefix Modifier "Gentian" (Tier: 6) — Mana }', '+90(90-104) to maximum Mana', '{ Fractured Suffix Modifier "of the Ice" (Tier: 2) — Elemental, Cold, Resistance }', '+37(36-40)% to Cold Resistance', '{ Desecrated Suffix Modifier "of Amanamu" (Tier: 1) — Chaos, Resistance }', '+17(13-17)% to Fire and Chaos Resistances', '--------', 'Fractured Item'), G, 'poe2');
  const ctx = new Ctx(G.poe2, newCharacter('poe2', 'Witch'), it.base, it.ilvl, table(snap.poe2, G.poe2.data)), { st } = toState(ctx, it);
  assert.equal(it.implicits.length, 1); assert.equal(st.mods.length, 3); assert.equal(st.mods[0].m.g, 'IncreasedMana');
  assert.ok(st.mods[1].fr && st.mods[1].s === 'S'); assert.ok(st.mods[2].de);
  for (const a of ctx.actions(st)) if (a.rm) assert.ok(a.rm.every(r => !r.m.fr), 'không hành động nào xoá được dòng Fractured');
  assert.ok(!ctx.actions(st).some(a => a.id.startsWith('bone')), 'đã có dòng Desecrated thì không dùng xương nữa');
  assert.ok(!ctx.actions(st).some(a => a.id.startsWith('forge')), 'đã có dòng Fractured thì không rèn được');
});

test('PoE2: đọc đồ copy thường (Ctrl+C), tự đoán prefix/suffix', () => {
  const it = parseItem(item('Item Class: Rings', 'Rarity: Rare', 'Rune Loop', 'Prismatic Ring', '--------', 'Requires: Level 45', '--------', 'Item Level: 79', '--------', '+8% to all Elemental Resistances (implicit)', '--------', '+95 to maximum Life', '+12 to Strength', '+15% to Cold Resistance'), G, 'poe2');
  const ctx = new Ctx(G.poe2, newCharacter('poe2', 'Witch'), it.base, it.ilvl, table(snap.poe2, G.poe2.data)), { st, unsure } = toState(ctx, it);
  assert.equal(unsure, 0); assert.deepEqual(st.mods.map(m => m.s), ['P', 'S', 'S']);
});

test('PoE1: nhận đúng game theo định dạng, đọc influence và dòng craft bench', () => {
  const it = parseItem(item('Item Class: Gloves', 'Rarity: Rare', 'Gale Grip', 'Fingerless Silk Gloves', '--------', 'Energy Shield: 70', '--------', 'Requirements:', 'Level: 70', 'Int: 159', '--------', 'Sockets: W-W-W-W', '--------', 'Item Level: 84', '--------', '{ Prefix Modifier "Athlete\'s" (Tier: 1) — Life }', '+95(90-99) to maximum Life', '{ Master Crafted Suffix Modifier "of Craft" (Rank: 1) — Fire }', '+18(16-20)% to Fire Resistance (crafted)', '--------', 'Shaper Item'), G, 'poe2');
  assert.equal(it.game, 'poe1'); assert.deepEqual(it.influences, ['shaper']);
  const ctx = new Ctx(G.poe1, newCharacter('poe1', 'Witch'), it.base, it.ilvl, table(snap.poe1, G.poe1.data), it.influences), { st } = toState(ctx, it);
  assert.equal(st.mods.length, 2); assert.ok(st.mods[1].cr); assert.ok(!ctx.actions(st).some(a => a.id.startsWith('bench')), 'chỉ một dòng craft');
  assert.ok(ctx.all.length > G.poe1.pool(it.base).length, 'influence mở thêm mod');
});

test('mọi class, mọi ô đồ của cả hai game đều có base và chạy được', () => {
  for (const g of ['poe1', 'poe2']) for (const cls of Object.keys(CLASSES[g])) for (const [slot] of SLOTS) {
    const ch = newCharacter(g, cls), c = slotClass(ch, slot); if (!c) continue; const base = pickBases(G[g], ch, c, slot)[0]; assert.ok(base, `${g} ${cls} ${slot} ${c}`);
    const ctx = new Ctx(G[g], ch, base, 70, table(snap[g], G[g].data)), ideal = ctx.ideal(); assert.ok(ideal.length >= 4, `${g} ${cls} ${slot}: ${ideal.length} dòng hợp nhất`);
    assert.ok(Number.isFinite(poe2.id === g ? poe2.start(ctx).W : poe1.start(ctx).W));
  }
});

test('mô phỏng: chi phí trong ngân sách, kết quả tốt hơn khi ngân sách lớn hơn', () => {
  for (const [g, b] of [['poe2', 'Vile Robe'], ['poe1', "Occultist's Vestment"]]) {
    const lo = simulate(make(g, 'Witch', b, 80, { budget: 40 }), 120), hi = simulate(make(g, 'Witch', b, 80, { budget: 600 }), 120);
    assert.ok(lo.cost.p50 <= 60 && hi.cost.p50 <= 900, `${g} ${lo.cost.p50} ${hi.cost.p50}`); assert.ok(hi.score.p50 > lo.score.p50, `${g} ${lo.score.p50} ${hi.score.p50}`);
  }
});

test('làm theo gợi ý tốt hơn hẳn đập Exalted ngẫu nhiên với cùng số tiền', () => {
  const ctx = make('poe2', 'Witch', 'Vile Robe', 80, { budget: 100 }), rng = rngFrom(9), sim = simulate(ctx, 150); let naive = 0; const N = 400;
  for (let i = 0; i < N; i++) { let st = { r: 'R', mods: [] }; for (let e; (e = ctx.draw(st, {}, rng));) st = ctx.with(st, e); naive += ctx.sum(st) / N; }
  assert.ok(sim.score.p50 > naive * 1.35, `${sim.score.p50} so với ${naive}`); assert.ok(Number.isFinite(restartValue(ctx)));
});

test('dừng tối ưu: trường hợp biết trước đáp án', () => { // V đều trên [0,1], c = 0.02 -> W = 1 - sqrt(0.04) = 0.8
  near(stopValue(Array.from({ length: 20001 }, (_, i) => i / 20000), 0.02).W, 0.8, 0.001);
});

test('giá poe.ninja: quy đổi đúng, thiếu dữ liệu thì báo lỗi chứ không đoán', () => {
  const items = Array.from({ length: 12 }, (_, i) => ({ id: `x${i}`, name: `Item ${i}` })), lines = items.map((x, i) => ({ id: x.id, primaryValue: (i + 1) / 100 }));
  const j = { core: { primary: 'divine', rates: { exalted: 100, chaos: 20 } }, items, lines }, r = fromNinja('L', [j], snap.poe2);
  assert.ok(r.guess.includes('Chaos Orb') && !r.guess.includes('Item 0'), 'món không có giá mới phải bị đánh dấu ước tính');
  assert.equal(hardcoreLeague([{ id: 'Conquerors of Wraeclast' }, { id: 'HC SSF Conquerors of Wraeclast' }, { id: 'HC Conquerors of Wraeclast' }, { id: 'Hardcore' }]), 'HC Conquerors of Wraeclast');
  near(r.p['Item 0'], 1, 1e-9); near(r.divine, 100, 1e-9); assert.throws(() => fromNinja('L', [{ core: {}, lines: [] }], snap.poe2));
});

test('phân loại dòng mod', () => {
  assert.deepEqual(keysOf('+35% to Fire Resistance'), ['fireRes']); assert.deepEqual(keysOf('40% increased Evasion and Energy Shield'), ['evasion', 'es']);
  assert.equal(viLine('+35% to Fire Resistance'), 'Kháng Lửa: +35%'); near(mid('+(10-20) to Strength'), 15, 0);
});

test('dòng gây hại bị trừ điểm, không được coi là tốt (Rune of the Prism giảm 10% kháng tối đa)', () => {
  const ctx = make('poe2', 'Witch', 'Vile Robe', 80), rune = G.poe2.data.runes.find(r => r.n === 'Rune of the Prism');
  assert.ok(ctx.lineScore(rune.x[0]) < 0, rune.x[0]); assert.ok(ctx.lineScore('15% less maximum Life') <= 0); assert.ok(ctx.lineScore('+20% to all Elemental Resistances') > 0);
  assert.deepEqual(keysOf('5% of Damage is taken from Mana before Energy Shield').includes('es'), false);
});

test('dòng kháng kép tính như hai dòng kháng, không được coi là một dòng tối đa', () => {
  const ctx = make('poe1', 'Witch', "Occultist's Vestment", 86), one = ctx.lineScore('+45% to Fire Resistance'), two = ctx.lineScore('+12% to Fire and Cold Resistances');
  near(two, ctx.lineScore('+24% to Fire Resistance'), 1e-9); assert.ok(two < one * 0.7, `${two} so với ${one}`);
  assert.equal(viLine('+12% to Fire and Cold Resistances'), 'Kháng Lửa và Băng: +12%');
});

test('ngân sách lớn: không lặp xoá dòng, không hỏng, tiêu nhiều hơn thì đồ tốt hơn', () => {
  for (const [slot, cls] of [['boots', 'Boots'], ['offhand', 'Focus']]) {
    let last = 0;
    for (const budget of [100, 1000, 5000]) {
      const ch = { ...newCharacter('poe2', 'Witch'), level: 80, budget }, ctx = new Ctx(G.poe2, ch, pickBases(G.poe2, ch, cls, slot)[0], 82, table(snap.poe2, G.poe2.data)), r = simulate(ctx, 60);
      assert.ok(r, `${slot} ${budget}: không ra kết quả`); assert.ok(r.cost.p90 <= budget, `${slot} ${budget}: tốn ${r.cost.p90}`);
      assert.ok(r.score.p10 > r.score.p50 * 0.75, `${slot} ${budget}: lần kém ${r.score.p10}, giữa ${r.score.p50}`); assert.ok(r.score.p50 > last, `${slot} ${budget}: ${r.score.p50} không hơn ${last}`); last = r.score.p50;
    }
  }
});

test('một nhóm mod chỉ ra một lần: giá trị lượt quay thứ 2, thứ 3 khớp lấy mẫu', () => {
  for (const [cls, name] of [['Witch', 'Sekhema Sandals'], ['Warrior', 'Heavy Belt']]) for (const side of 'PS') {
    const ctx = make('poe2', cls, name, 82), rng = rngFrom(4), N = 60000, sum = [0, 0, 0], d = ctx.dist({ r: 'R', mods: [] });
    for (let i = 0; i < N; i++) { let st = { r: 'R', mods: [] }; for (let k = 0; k < 3; k++) { const e = ctx.draw(st, { sides: side }, rng); sum[k] += e.sc; st = ctx.with(st, e); } }
    for (let k = 0; k < 3; k++) near(ctx.later(d, side, k), sum[k] / N, 0.2, `${name} ${side}${k}`);
  }
});

test('danh sách giữ/bỏ ở bước Magic khớp quyết định tính chính xác', () => {
  for (const base of ['Sekhema Sandals', 'Tasalian Focus', 'Heavy Belt']) for (const budget of [100, 1000]) { const k = keepList(make('poe2', 'Witch', base, 82, { budget })); assert.ok(k.first.length && k.both.length && k.fit > 0.75, `${base} ${budget}: ${k.fit}`); }
});

// ---------- Lời khuyên: mỗi test là một tình huống lúc chơi ----------
const LINE = (g, base, ilvl, list) => { const b = G[g].byName.get(base), pool = G[g].pool(b); return list.flatMap(([re, T]) => { const c = pool.filter(e => re.test(e.m.x.join(' / ')) && e.l <= ilvl && !e.d).sort((a, x) => a.T - x.T), e = c.find(x => x.T === T) || c[0]; assert.ok(e, `${base} ${re}`); return [`{ ${e.s === 'P' ? 'Prefix' : 'Suffix'} Modifier "${e.m.a}" (Tier: ${e.T}) }`, ...e.m.x.map(x => x.replace(/\(([\d.]+)-([\d.]+)\)/g, (_, p, q) => `${Math.round((+p + +q) / 2)}(${p}-${q})`))]; }); };
const text = (g, cls, rarity, base, ilvl, list, extra = []) => item(`Item Class: ${cls}`, `Rarity: ${rarity}`, ...(rarity === 'Rare' ? ['Doom Shell', base] : [rarity === 'Magic' ? `Hot ${base} of Ice` : base]), '--------', ...(g === 'poe2' ? ['Requires: Level 1'] : ['Requirements:', 'Level: 1']), '--------', ...extra, `Item Level: ${ilvl}`, '--------', ...LINE(g, base, ilvl, list));
const ask = (g, cls, o, txt, worn) => { const ch = { ...newCharacter(g, cls), ...o }, it = parseItem(txt, G, g), x = prepare(G[g], ch, it, table(snap[g], G[g].data), worn && parseItem(worn, G, g)); return { x, it, r: advise(x, it) }; };
const LIFE = /^\+\(\d+-\d+\) to maximum Life$/, FIRE = /^\+\(\d+-\d+\)% to Fire Res/, COLD = /^\+\(\d+-\d+\)% to Cold Res/, ES = /^\(\d+-\d+\)% increased Energy Shield$/, FLAT = /^\+\(\d+-\d+\) to maximum Energy Shield$/, MS = /Movement Speed$/, JUNK = /Stun Threshold$/;

test('áo Magic 2 dòng thiếu Life: dòng 3 là Essence of the Body, dòng 4 có cả Exalted và xương Abyss kèm tỉ lệ', () => {
  const { r } = ask('poe2', 'Witch', { level: 65, budget: 100 }, text('poe2', 'Body Armours', 'Magic', 'Vile Robe', 80, [[ES, 3], [FIRE, 3]]));
  assert.equal(r.status, 'go'); assert.equal(r.steps[0].from, 3); assert.equal(r.steps[0].use[0][0], 'Greater Essence of the Body'); assert.ok(r.steps[0].sure);
  const four = [r.steps[1], r.steps[1].other].map(s => s.use.at(-1)[0]); assert.ok(four.includes('Exalted Orb') && four.includes('Preserved Rib'), four.join()); assert.ok(r.steps[1].chance > 0.1 && r.steps[1].targets.length === 3);
});

test('đồ level thấp được chấm theo đúng item level, không báo 0% dòng tốt', () => {
  const { r } = ask('poe2', 'Witch', { level: 44, budget: 10 }, text('poe2', 'Boots', 'Magic', 'Straw Sandals', 45, [[MS, 9]]));
  assert.equal(r.good, 1); assert.equal(r.status, 'go'); assert.ok(r.steps[0].chance > 0.05, `${r.steps[0].chance}`); assert.ok(r.steps.every(s => s.cost <= 10));
});

test('cung Physical của Ranger được chấm theo Physical dù nhân vật để Elemental', () => {
  const { r, x } = ask('poe2', 'Ranger', { level: 80, budget: 300 }, text('poe2', 'Bows', 'Rare', 'Gemini Bow', 82, [[/^\(\d+-\d+\)% increased Physical Damage$/, 2], [/Attack Speed$/, 2]]));
  assert.equal(x.style, 'attack_phys'); assert.equal(r.note, 'style'); assert.equal(r.good, 2); assert.notEqual(r.status, 'drop');
});

test('đồ của class khác vẫn được chấm, có ghi chú', () => {
  const { r } = ask('poe2', 'Witch', {}, text('poe2', 'Bows', 'Rare', 'Gemini Bow', 82, [[/^\(\d+-\d+\)% increased Physical Damage$/, 1], [/Attack Speed$/, 1]])); assert.equal(r.note, 'foreign'); assert.equal(r.good, 2);
});

test('đồ đầy, 5 dòng tốt 1 dòng rác: dừng, và chỉ cách nhắm đúng dòng rác', () => {
  const { r } = ask('poe2', 'Witch', { level: 80, budget: 300 }, text('poe2', 'Body Armours', 'Rare', 'Sacramental Robe', 82, [[LIFE, 2], [ES, 2], [FLAT, 3], [FIRE, 2], [COLD, 2], [JUNK, 1]]));
  assert.equal(r.status, 'stop'); assert.equal(r.good, 5); assert.equal(r.bad, 1); assert.ok(r.repairs.length && r.repairs[0].aim === 1, 'cách đầu tiên phải trúng dòng rác'); assert.ok(r.repairs.every(s => s.cost <= 300));
});

test('đồ rác: bảo bỏ', () => { assert.equal(ask('poe2', 'Witch', { level: 80 }, text('poe2', 'Body Armours', 'Rare', 'Sacramental Robe', 82, [[/Thorns/, 1], [JUNK, 1], [/Attribute Req/, 1], [/to Intelligence$/, 1]])).r.status, 'drop'); });

test('nhập kháng thật: thiếu Kháng Sét thì Kháng Sét lên đầu, dư Kháng Lửa thì dòng Kháng Lửa thành vô dụng', () => {
  const t = text('poe2', 'Boots', 'Rare', 'Sekhema Sandals', 82, [[MS, 1], [LIFE, 3], [ES, 3], [FIRE, 3]]), { r, x } = ask('poe2', 'Witch', { level: 80, stats: { fire: 110, cold: 75, light: 20 } }, t);
  const w = r.wants.filter(q => q.e.s === 'S'); assert.match(w[0].e.m.x[0], /Lightning/); assert.equal(r.mods.find(q => /Fire/.test(q.m.m.x[0])).grade, 'bad'); assert.ok(x.ctx.w.lightRes > x.ctx.w.coldRes * 3);
});

test('món đang mặc được trừ ra khi tính kháng còn thiếu, và so sánh với món mới', () => {
  const old = text('poe2', 'Rings', 'Rare', 'Prismatic Ring', 75, [[FIRE, 1]]), neu = text('poe2', 'Rings', 'Rare', 'Prismatic Ring', 75, [[FIRE, 1], [LIFE, 2]]), worn = parseItem(old, G, 'poe2'); assert.ok(resOf(worn).fireRes >= 35);
  const a = ask('poe2', 'Witch', { stats: { fire: 75, cold: 75, light: 75 } }, neu), b = ask('poe2', 'Witch', { stats: { fire: 75, cold: 75, light: 75 } }, neu, old); assert.ok(b.x.ctx.w.fireRes > a.x.ctx.w.fireRes * 3, 'bỏ nhẫn cũ ra thì lại thiếu Kháng Lửa');
  const c = compare(b.x, b.it, worn); assert.ok(c.diff > 5); assert.equal(compare(b.x, b.it, parseItem(text('poe2', 'Belts', 'Rare', 'Heavy Belt', 75, [[LIFE, 1]]), G, 'poe2')), null);
});

test('muốn một dòng: không bao giờ gợi ý cách vừa đắt vừa kém, hay vượt ngân sách', () => {
  for (const budget of [10, 100, 1000]) { const { r, x } = ask('poe2', 'Witch', { level: 80, budget }, text('poe2', 'Body Armours', 'Rare', 'Sacramental Robe', 82, [[LIFE, 2], [JUNK, 1], [/to Intelligence$/, 3]]));
    for (const w of r.wants) { assert.ok(w.ways.length <= 3); for (const a of w.ways) { assert.ok(a.cost <= budget * 1.5); assert.ok(!w.ways.some(b => b !== a && b.cost < a.cost && b.chance > a.chance && b.a.lose < a.a.lose), a.a.id); } }
    for (const s of r.steps) for (const t of s.targets) { const w = r.wants.find(q => q.e.f === t.e.f), same = w?.ways.find(q => q.a.id === s.a.id); if (same && s === r.steps[0]) near(same.chance, t.p, 1e-9, 'cùng một dòng, cùng một cách thì chỉ có một tỉ lệ'); }
    assert.ok(x.ctx.goodSc > 0); }
});

test('PoE1: Exalted trước, bench sau cùng để chọn đúng dòng còn thiếu; giày thiếu Kháng Sét thì bench Kháng Sét', () => {
  const t = text('poe1', 'Boots', 'Rare', 'Warlock Boots', 86, [[MS, 1], [LIFE, 2], [FLAT, 3], [FIRE, 2], [COLD, 2]]), { r } = ask('poe1', 'Witch', { level: 85, budget: 100, stats: { fire: 75, cold: 75, light: 30 } }, t, t); // chính đôi giày đang mặc
  assert.equal(r.steps[0].use[0][0], 'Bench'); assert.match(r.steps[0].gives.x[0], /Lightning/);
});

test('mức cần người chơi tự chọn thắng mặc định', () => {
  const t = text('poe2', 'Rings', 'Normal', 'Prismatic Ring', 75, []), a = ask('poe2', 'Witch', { want: { rarity: 3, life: 0 } }, t).r.wants.map(w => w.e.m.x[0]); assert.match(a[0], /Rarity/); assert.ok(!a.some(x => LIFE.test(x)));
});

test('trả lời đủ nhanh để hiện ngay sau khi copy', () => {
  const t0 = performance.now(); ask('poe2', 'Witch', { level: 80 }, text('poe2', 'Body Armours', 'Rare', 'Sacramental Robe', 82, [[LIFE, 2], [ES, 2]])); assert.ok(performance.now() - t0 < 1500);
});

test('chấm hai nhân vật trên cùng một base không ghi đè điểm của nhau', () => {
  const b = G.poe2.byName.get('Gemini Bow'), P = table(snap.poe2, G.poe2.data), one = style => new Ctx(G.poe2, { ...newCharacter('poe2', 'Ranger'), style }, b, 82, P), snapOf = c => c.all.map(e => e.sc).join();
  const phys = one('attack_phys'), before = snapOf(phys); one('attack_ele'); assert.equal(snapOf(phys), before);
});

// ---------- Hệ craft mở rộng ----------
const ctxOf = (g, cls, base, o = {}, ilvl = 82) => { const ch = { ...newCharacter(g, cls), ...o }; return new Ctx(G[g], ch, G[g].byName.get(base), ilvl, table(snap[g], G[g].data)); };
const put = (ctx, r, ...groups) => groups.reduce((st, [g, T = 1]) => ctx.with(st, ctx.all.filter(e => e.g === g && !e.d && e.l <= ctx.ilvl && e.m.x.length === 1).sort((a, b) => a.T - b.T)[T - 1]), { r, mods: [] });
const act = (ctx, st, id) => ctx.actions(st).find(a => a.id === id || id instanceof RegExp && id.test(a.id));

test('orb Greater, Perfect không được gợi ý cho món có item level thấp hơn mức tối thiểu', () => {
  const low = ctxOf('poe2', 'Witch', 'Vile Robe', {}, 30), high = ctxOf('poe2', 'Witch', 'Vile Robe', {}, 80);
  for (const r of ['N', 'M', 'R']) for (const a of low.actions({ r, mods: [] })) for (const [n] of a.use) assert.ok(!/^(Greater|Perfect) .*Orb/.test(n), `item level 30 mà gợi ý ${n}`);
  assert.ok(act(high, { r: 'R', mods: [] }, 'ex50PS'));
});
test('không gợi ý dòng chắc chắn làm món đòi level cao hơn nhân vật', () => {
  const st = c => put(c, 'R', ['IncreasedMana', 3], ['Intelligence', 3]), low = ctxOf('poe2', 'Sorceress', 'Bone Wand', { level: 30 }), high = ctxOf('poe2', 'Sorceress', 'Bone Wand', { level: 80 });
  assert.ok(act(high, st(high), /^pess:Perfect Essence/)); for (const a of low.actions(st(low))) if (a.sure) assert.ok(a.gives.l * 0.8 < 31, `${a.id} đòi level ${a.gives.l * 0.8}`);
});
test('món 3 dòng tốt không bị bảo đập lại khi chỉ hơn chút ít', () => {
  const ctx = ctxOf('poe1', 'Witch', 'Vaal Regalia'), st = put(ctx, 'R', ['IncreasedLife', 2], ['FireResistance', 2], ['ColdResistance', 2], ['LightningResistance', 2]), a = ctx.best(st); assert.ok(!a?.all, a?.id);
});
test('dòng có điều kiện ghi rõ điều kiện và không được chấm như dòng thường', () => {
  assert.equal(viLine('(10-15)% increased Attack Speed while missing Runic Ward'), 'Tốc độ đánh: tăng 10 đến 15% (khi Runic Ward chưa đầy)'); assert.equal(viLine('(10-15)% increased Attack Speed'), 'Tốc độ đánh: tăng 10 đến 15%');
  assert.match(viLine("(20-30)% increased Critical Strike Chance if you haven't dealt a Critical Strike Recently"), /chưa đánh chí mạng/);
  const ctx = ctxOf('poe2', 'Ranger', 'Polished Bracers'); assert.ok(ctx.lineScore('12% increased Attack Speed while missing Runic Ward') < 0.4 * ctx.lineScore('12% increased Attack Speed'));
});
test('Alloy: đúng dòng cho đúng lớp đồ, xoá 1 thêm 1, omen chọn bên', () => {
  const ctx = ctxOf('poe2', 'Witch', 'Bound Sandals'), st = put(ctx, 'R', ['IncreasedLife'], ['FireResistance'], ['ColdResistance']), a = act(ctx, st, /^pess:Mystic Alloy.PS$/);
  assert.match(a.gives.x[0], /to Spirit/); assert.equal(a.rm.length, 3); const next = a.run(() => 0.1); assert.equal(next.mods.length, 3); assert.ok(next.mods.some(m => m.m === a.gives));
  assert.ok(act(ctx, st, /^pess:Mystic Alloy.P$/).rm.every(q => q.m.s === 'P')); assert.ok(!ctx.actions(next).some(b => /^pess:/.test(b.id)), 'mỗi món chỉ 1 dòng Crafted');
  assert.ok(!act(ctxOf('poe2', 'Witch', 'Vile Robe'), { r: 'R', mods: st.mods.slice(0, 1) }, /Mystic Alloy/), 'Mystic Alloy không dùng cho áo');
});
test('Liquid Emotion cho jewel, theo đúng loại jewel', () => {
  const ctx = ctxOf('poe2', 'Warrior', 'Ruby'), st = { r: 'R', mods: [ctx.inst(ctx.normal[0])] }, a = act(ctx, st, /^pess:Diluted Liquid Ire/); assert.match(a.gives.x[0], /increased Armour/);
});
test('xương Abyss: omen của vị chúa và Abyssal Echoes khớp lấy mẫu', () => {
  const ctx = ctxOf('poe2', 'Ranger', 'Gemini Bow'), st = { r: 'R', mods: [] }, d = ctx.dist(st, { desec: true }), rng = rngFrom(3);
  for (const o of [{ desec: true, pick: 3 }, { desec: true, pick: 3, lord: 'ulaman_mod' }, { desec: true, pick: 3, echo: true }]) {
    let s = 0; for (let i = 0; i < 20000; i++) s += ctx.draw(st, o, rng).sc; near(s / 20000, ctx.bestOf(d, o).mean, 0.35);
  }
  const p = o => ctx.pAdd(st, { desec: true, pick: 3, ...o }, e => e.good); assert.ok(p({ echo: true }) > p({})); near(p({ echo: true }), 1 - (1 - p({})) ** 2, 0.06);
  assert.ok(!act(ctxOf('poe2', 'Witch', 'Vile Robe'), { r: 'R', mods: [] }, /ulaman/), 'omen của vị chúa không dùng cho giáp');
});
test('Flux đổi kháng sang nguyên tố khác cùng bậc, không đổi khi vô ích', () => {
  const ch = { ...newCharacter('poe2', 'Witch'), stats: { fire: 120, cold: 0, light: 75 } }, P = { ...table(snap.poe2, G.poe2.data), 'Chilling Flux': 2, 'Blazing Flux': 2 }, ctx = new Ctx(G.poe2, ch, G.poe2.byName.get('Vile Robe'), 82, P), st = put(ctx, 'R', ['IncreasedLife'], ['FireResistance', 3]);
  const a = act(ctx, st, 'flux:Cold'); assert.match(a.gives.x[0], /Cold Resistance/); assert.ok(a.net > 0); assert.ok(!act(ctx, put(ctx, 'R', ['ColdResistance', 3]), 'flux:Fire'), 'đổi kháng đang thiếu sang kháng đã dư là vô ích');
});
test('fossil nhân đúng 10 lần tỉ lệ, chặn đúng loại; Harvest chắc chắn đúng loại dòng', () => {
  const P = { ...table(snap.poe1, G.poe1.data), 'Pristine Fossil': 1, 'Primitive Chaotic Resonator': 0.5 }, ctx = new Ctx(G.poe1, newCharacter('poe1', 'Witch'), G.poe1.byName.get('Vaal Regalia'), 86, P), e = { r: 'R', mods: [] };
  const plain = ctx.dist(e, {}), life = t => t.includes('life'), W = (d, f) => d.list.filter(x => f(x.m.k || [])).reduce((a, x) => a + x.w, 0), mul = { id: 't', f: t => (life(t) ? 10 : 1) * (t.includes('defences') ? 0 : 1) }, d = ctx.dist(e, { mul });
  near(W(d, t => life(t) && !t.includes('defences')) / W(plain, t => life(t) && !t.includes('defences')), 10, 1e-9); assert.equal(W(d, t => t.includes('defences')), 0);
  const M = poe1.methods(ctx), h = M.find(m => m.id.startsWith('harvest:')); if (h) { const tag = h.id.slice(8), rng = rngFrom(2); for (let i = 0; i < 50; i++) assert.ok(h.roll(rng).mods.some(m => m.m.k?.includes(tag))); }
  assert.ok(M.some(m => m.id === 'fossil:Pristine'));
});
test('rút trọn món Rare cùng phân bố với rút từng dòng', () => {
  const ctx = ctxOf('poe1', 'Witch', 'Vaal Regalia'), rng = rngFrom(8), n = 6000, count = f => { let c = 0; for (let i = 0; i < n; i++) if (f().mods.some(m => m.g === 'IncreasedLife')) c++; return c / n; };
  near(count(() => ctx.fillRandom({ r: 'R', mods: [] }, 5, {}, rng)), count(() => { let st = { r: 'R', mods: [] }; while (st.mods.length < 5) st = ctx.with(st, ctx.draw(st, {}, rng)); return st; }), 0.025);
});
test('PoE1: khoá bên, 3 dòng bench, orb Eldritch, Veiled, influence làm đúng việc của nó', () => {
  const P = { ...table(snap.poe1, G.poe1.data), 'Eldritch Exalted Orb': 5, "Shaper's Exalted Orb": 5, 'Veiled Exalted Orb': 5 }, ctx = new Ctx(G.poe1, { ...newCharacter('poe1', 'Witch'), budget: 5000 }, G.poe1.byName.get('Vaal Regalia'), 86, P), st = put(ctx, 'R', ['IncreasedLife'], ['IncreasedMana', 9], ['FireResistance'], ['Intelligence', 8]);
  const lock = act(ctx, st, 'lockP').run(); assert.ok(lock.mods.every(m => m.s === 'P') && lock.mods.length === 2); assert.deepEqual(act(ctx, st, 'lockP').use, [['Divine Orb', 2], ['Orb of Scouring', 1]], 'khoá đúng 2 dòng'); assert.deepEqual(act(ctx, put(ctx, 'R', ['IncreasedLife'], ['IncreasedMana', 9], ['LocalEnergyShield', 5], ['Intelligence', 8]), 'lockP').use.slice(0, 2), [['Divine Orb', 4], ['Blessed Orb', 4]], 'đủ 3 prefix thì phải khoá cả bên');
  const multi = act(ctx, put(ctx, 'R', ['IncreasedLife'], ['FireResistance']), 'multi'), m = multi.run(); assert.equal(m.mods.length, 5); assert.equal(multi.also.length, 1); assert.ok(!act(ctx, m, /^bench/));
  const rng = rngFrom(4); for (let i = 0; i < 20; i++) { assert.equal(act(ctx, st, 'eexS').run(rng).mods.at(-1).s, 'S'); const v = act(ctx, st, 'veilex').run(rng); assert.equal(v.mods.length, 4); assert.ok(v.mods.at(-1).m.v); assert.ok(act(ctx, st, 'inf:shaper').run(rng).mods.at(-1).m.w.some(([t, n]) => t === 'body_armour_shaper' && n)); }
  assert.ok(!act(new Ctx(G.poe1, newCharacter('poe1', 'Witch'), G.poe1.byName.get('Vaal Regalia'), 86, P, ['shaper']), st, 'eexS'), 'món có influence không dùng được orb Eldritch');
});
test('giá trị app tính khớp với kết quả làm thử, cả hai game', () => {
  for (const [g, cls, base, groups] of [['poe2', 'Witch', 'Vile Robe', [['IncreasedLife', 3], ['FireResistance', 2]]], ['poe1', 'Witch', 'Vaal Regalia', [['IncreasedLife', 3], ['FireResistance', 2], ['ColdResistance', 3]]]]) {
    const ctx = ctxOf(g, cls, base), st = put(ctx, 'R', ...groups), a = ctx.best(st), r = route(ctx, st, 250, 6, -1e9); near(a.q, r.net, 5); near(G[g].rules.start(ctx).W, restartValue(ctx), 9);
  }
});
test('lộ trình không bao giờ lặp qua lặp lại cùng một việc', () => {
  const ctx = ctxOf('poe1', 'Witch', 'Amethyst Ring', { budget: 400 }), rng = rngFrom(9);
  for (let i = 0; i < 30; i++) { let st = poe1.newItem(ctx, rng).st, n = 0; const seen = new Set(); for (; n < 15; n++) { const a = ctx.best(st); if (!a || a.all) break; st = a.run(rng); const k = st.mods.map(m => m.id).sort().join(); assert.ok(!seen.has(k) || a.rm, 'quay lại món cũ'); seen.add(k); } assert.ok(n < 12, 'quá nhiều bước'); }
});
test('hoàn thiện: catalyst đúng loại, implicit Eldritch cộng đủ tỉ lệ, dòng có lý do đi kèm', () => {
  const ring = ctxOf('poe2', 'Witch', 'Sapphire Ring'), st = put(ring, 'R', ['IncreasedLife'], ['FireResistance'], ['LightningResistance']); assert.equal(catalysts(ring, st)[0].name, 'Flesh Catalyst'); assert.deepEqual(catalysts(ctxOf('poe2', 'Witch', 'Vile Robe'), st), []);
  for (const e of eldritch(ctxOf('poe1', 'Witch', 'Vaal Regalia'))) { assert.ok(e.best.length); assert.ok(e.best.every(b => b.chance > 0 && b.chance < 0.5)); }
});
test('ví dụ của người chơi vẫn được làm tiếp khi đã nhập kháng: món mới chỉ hơn vài điểm thì không đáng bỏ', () => {
  const txt = 'Item Class: Body Armours\nRarity: Magic\nSeething Vile Robe of the Furnace\n--------\nItem Level: 80\n--------\n{ Prefix Modifier "Seething" (Tier: 3) }\n86(80-91)% increased Energy Shield\n{ Suffix Modifier "of the Furnace" (Tier: 3) }\n+33(31-35)% to Fire Resistance', it = parseItem(txt, G, 'poe2');
  const r = advise(prepare(G.poe2, { ...newCharacter('poe2', 'Witch'), stats: { fire: 52, cold: 58, light: 41, chaos: 12 } }, it, table(snap.poe2, G.poe2.data)), it); assert.equal(r.status, 'go'); assert.match(r.steps[0].a.use[0][0], /Essence of the Body/); assert.ok(r.why.some(w => w.k === 'must')); assert.ok(r.why.some(w => w.k === 'window'));
});
test('Kho craft: mọi mục có đủ chữ hai thứ tiếng, nguồn, và bảng không rỗng', () => {
  for (const [g, base] of [['poe2', 'Vile Robe'], ['poe2', 'Sapphire Ring'], ['poe2', 'Gemini Bow'], ['poe2', 'Ruby'], ['poe1', 'Vaal Regalia'], ['poe1', 'Amethyst Ring']]) {
    const cls = base === 'Gemini Bow' ? 'Ranger' : 'Witch', ctx = ctxOf(g, cls, base), P = table(snap[g], G[g].data), ids = new Set();
    for (const s of CATALOG[g]) for (const i of s.items) { assert.ok(!ids.has(i.id), `trùng ${i.id}`); ids.add(i.id); for (const k of ['d', 'full', 'from']) assert.ok(i[k]?.length === 2 && i[k].every(x => x.length > 2), `${i.id}.${k}`); if (fits(i, ctx.base.c)) for (const r of rowsOf(i, ctx, P)) assert.ok(r.n, i.id); }
    for (const i of ['essence', 'alloy', 'bone', 'forge', 'blood', 'pessence']) { const it = CATALOG[g].flatMap(s => s.items).find(x => x.id === i); if (it && fits(it, ctx.base.c)) assert.ok(rowsOf(it, ctx, P).length, `${i} rỗng trên ${base}`); }
  }
  for (const [g, n, id] of [['poe2', 'Greater Essence of the Body', 'essence'], ['poe2', 'Perfect Essence of the Body', 'pessence'], ['poe2', 'Preserved Rib', 'bone'], ['poe2', 'Incurable Hide', 'forge'], ['poe2', 'Mystic Alloy', 'alloy'], ['poe1', 'Aberrant Fossil', 'fossil'], ['poe1', 'Wild Crystallised Lifeforce', 'harvest'], ['poe1', "Shaper's Exalted Orb", 'inf']]) assert.equal(entryOf(g, n)?.id, id, n);
});

test('gần như mọi dòng mod đều được nhận ra và có tên', () => {
  for (const [g, most] of [['poe2', 40], ['poe1', 45]]) { const d = JSON.parse(readFileSync(new URL(`../web/data/${g}.json`, import.meta.url), 'utf8')), miss = new Set(); let n = 0; for (const m of d.mods) for (const x of m.x) { const ks = keysOf(x); if (!ks.length) { n++; miss.add(x); } for (const k of ks) for (const l of ['vi', 'en']) assert.ok(keyName(k, l) && keyName(k, l) !== k, k); } assert.ok(n <= most, `${g}: ${n} dòng chưa nhận ra: ${[...miss].slice(0, 5)}`); }
  assert.deepEqual(keysOf('Remnants can be collected from 45% further away'), ['remnant']); assert.deepEqual(keysOf('12% increased Damage with Spears'), ['wpn_spear']); assert.equal(keyName('wpn_spear'), '% damage với Spear'); assert.equal(isPenalty('-6 Physical Damage taken from Attack Hits'), false); assert.equal(isPenalty('10% reduced maximum Life'), true);
});
test('damage với một loại vũ khí chỉ có giá trị với người cầm vũ khí đó', () => {
  const bow = newCharacter('poe2', 'Ranger'), mace = newCharacter('poe2', 'Warrior'); assert.ok(weights(bow).bowDmg > 20); assert.ok(!weights(bow).wpn_mace); assert.ok(weights(mace).wpn_mace > 20); assert.equal(weights(mace).bowDmg, 0);
});

test('dòng nói về quái không bị đọc nhầm thành phòng thủ của mình', () => {
  const k = x => keysOf(x).join();
  assert.equal(k('Hits with this Weapon Penetrate (15-25)% Lightning Resistance'), 'penW_lightning'); assert.equal(k('Attacks with this Weapon Penetrate (14-16)% Chaos Resistance'), 'penW_chaos'); assert.equal(k('Damage Penetrates 8% Fire Resistance'), 'pen_fire'); assert.equal(k('Damage Penetrates (4-6)% Elemental Resistances'), 'pen');
  assert.equal(k('(86-99)% increased Damage against Enemies with Fully Broken Armour'), 'brokenArm'); assert.equal(k('Companions have (2-3)% increased maximum Life'), 'companion'); assert.equal(k('(15-25)% increased Spell Damage while on Full Energy Shield'), 'spellDmg'); assert.equal(k('Gain (6-12)% of Maximum Mana as Armour'), 'manaArm');
  assert.equal(k('+(41-45)% to Fire Resistance'), 'fireRes'); assert.equal(k('(56-67)% increased Armour'), 'armour'); assert.equal(k('(20-30)% increased Global Armour, Evasion and Energy Shield'), 'armour,evasion,es'); assert.equal(viLine('Hits with this Weapon Penetrate 20% Lightning Resistance'), 'Đòn đánh xuyên kháng Sét: 20%');
});
