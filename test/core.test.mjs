import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Ctx, Game, pickBases, rngFrom, stopValue } from '../web/core.js';
import { keysOf, mid, template, viLine } from '../web/keys.js';
import { returned } from '../web/luadata.js';
import { looksLikeItem, parseItem, toState } from '../web/parse.js';
import { keepList, linePlan, restartValue, simulate } from '../web/planner.js';
import { fromNinja, hardcoreLeague, table } from '../web/prices.js';
import { CLASSES, SLOTS, newCharacter, slotClass } from '../web/profiles.js';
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
  assert.equal(ways[0].chance, 1); assert.equal(ways[0].use[0][0], 'Greater Essence of the Body', 'bậc cao, giá rẻ phải đứng đầu');
  assert.ok(ways.filter(w => w.id.startsWith('regal')).every(w => w.chance > 0 && w.chance < 0.3));
  const plan = linePlan(ctx, st); assert.ok(plan.steps.length >= 3); assert.ok(plan.end.mods.length > st.mods.length);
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
  assert.ok(sim.score.p50 > naive * 1.5, `${sim.score.p50} so với ${naive}`); assert.ok(Number.isFinite(restartValue(ctx)));
});

test('dừng tối ưu: trường hợp biết trước đáp án', () => { // V đều trên [0,1], c = 0.02 -> W = 1 - sqrt(0.04) = 0.8
  near(stopValue(Array.from({ length: 20001 }, (_, i) => i / 20000), 0.02), 0.8, 0.001);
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
  near(two, ctx.lineScore('+12% to Fire Resistance') + ctx.lineScore('+12% to Cold Resistance'), 1e-9); assert.ok(two < one * 0.7, `${two} so với ${one}`);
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
