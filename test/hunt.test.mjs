// Máy săn, cái đe, item level rẻ nhất, link trade.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Ctx, Game, rngFrom } from '../web/core.js';
import { Anvil, Smith, fromReal } from '../web/craft.js';
import { fam } from '../web/families.js';
import { CHAINS, reach, sureHarvest, sureLords, swaps, upgrade } from '../web/hunt.js';
import { fromNinja, table } from '../web/prices.js';
import { newCharacter, setLevel } from '../web/profiles.js';
import { poe1 } from '../web/rules-poe1.js';
import { poe2 } from '../web/rules-poe2.js';
import { Force, cheapest, linesOf } from '../web/solve.js';
import { least, middle, tradeUrl, upgradeUrl } from '../web/trade.js';
import { real } from './craft-sim.mjs';

const J = f => JSON.parse(readFileSync(new URL(`../web/${f}`, import.meta.url))), snap = J('prices.json');
const G = { poe1: new Game(J('data/poe1.json'), poe1), poe2: new Game(J('data/poe2.json'), poe2) }, P = { poe1: table(snap.poe1, G.poe1.data), poe2: table(snap.poe2, G.poe2.data) };
const base = (g, n) => G[g].byName.get(n), want = (g, b, L) => L.map(([re, T = 1]) => ({ f: linesOf(G[g], base(g, b)).find(l => l.top.m.x.length === 1 && re.test(l.top.m.x[0])).f, T }));

test('dòng Attack trên vũ khí caster PoE1 chỉ có nửa trọng số', () => {
  const w = n => G.poe1.pool(base('poe1', n)).find(e => /^\(40-49\)% increased Physical Damage$/.test(e.m.x[0]) && e.m.x.length === 1).w; assert.equal(w('Prophecy Wand'), 500); assert.equal(w('Platinum Kris'), 500); assert.equal(w('Void Sceptre'), 500); assert.equal(w('Ambusher'), 1000); assert.equal(w('Imperial Claw'), 1000);
});
test('chọn item level: không bao giờ đắt hơn mức thấp nhất, và khớp craft thật', () => {
  for (const [g, b, L] of [['poe2', 'Hallowed Sceptre', [[/all Minion/, 2], [/increased Spirit/, 2]]], ['poe2', 'Withered Wand', [[/all Chaos Spell/, 2], [/more Spell Damage$/, 2]]], ['poe1', 'Prophecy Wand', [[/all Spell Skill/], [/all Physical Spell/]]]]) {
    const W = want(g, b, L), low = new Force(G[g], base(g, b), W, P[g]).solve(), c = cheapest(G[g], base(g, b), W, P[g], { ms: 20000 }); assert.ok(c.sol.cost <= low.cost * 1.001); assert.ok(c.tried.every(([, x]) => x >= c.sol.cost * 0.998)); if (g === 'poe2') assert.ok(c.sol.cost < low.cost * 0.75, `${b}: ${c.sol.cost} so với ${low.cost}`);
    const r = real(c.F, c.sol, 300); assert.equal(r.bad, 0); assert.ok(Math.abs(r.mean - c.sol.cost) < Math.max(4 * r.se, c.sol.cost * 0.06), `${b}: craft thật ${r.mean.toFixed(0)} ± ${r.se.toFixed(0)}, bộ giải ${c.sol.cost.toFixed(0)}`); }
  const W = want('poe2', 'Hallowed Sceptre', [[/all Minion/, 2], [/increased Spirit/, 2]]); assert.ok(cheapest(G.poe2, base('poe2', 'Hallowed Sceptre'), W, P.poe2, { max: 78 }).F.ilvl <= 78);
});
test('cái đe: đánh theo cách rẻ nhất thì ra đúng chi phí đã tính, chọn khác thì bị tính phí', () => {
  const c = cheapest(G.poe2, base('poe2', 'Sapphire Ring'), want('poe2', 'Sapphire Ring', [[/Chaos Resistance/, 3], [/maximum Life/, 3]]), P.poe2), t = c.F.trial(c.sol); let sum = 0; const n = 300, rng = rngFrom(9);
  for (let i = 0; i < n; i++) { const A = new Anvil(c.F, c.sol, t.all, rng); assert.ok(Math.abs(A.luck() - 0.5) < 0.06); while (!A.done) A.strike(A.best()); assert.equal(A.waste, 0); assert.equal(A.right, A.n); sum += A.spent; const F = A.item.L.flatMap(m => fam(m.e)); assert.equal(new Set(F).size, F.length); }
  assert.ok(Math.abs(sum / n - c.sol.cost) < c.sol.cost * 0.2, `${sum / n} so với ${c.sol.cost}`);
  const A = new Anvil(c.F, c.sol, t.all, rng); A.strike(A.best()); const M = A.moves(); assert.equal(M[0].extra, 0); assert.ok(M.every((m, i) => !i || m.extra >= M[1].extra - 1e-9)); const bad = M[M.length - 1]; if (bad.extra > 0) { A.strike(bad); assert.ok(A.waste > 0); } A.reset(); assert.equal(A.spent, 0);
});
test('cái đe nhận món đồ thật và biết còn bao nhiêu', () => {
  const b = base('poe1', 'Prophecy Wand'), F = new Force(G.poe1, b, want('poe1', 'Prophecy Wand', [[/all Spell Skill/], [/all Physical Spell/]]), P.poe1, { ilvl: 80 }), sol = F.solve(), x = new Ctx(G.poe1, setLevel(newCharacter('poe1', 'Witch'), 90), b, 80, P.poe1), m = re => x.inst(x.all.find(e => e.l <= 80 && re.test(e.m.x[0])));
  const it = fromReal(F, { r: 'R', mods: [m(/all Spell Skill/), m(/to maximum Mana$/), m(/increased Cast Speed$/)] }), A = new Anvil(F, sol, F.trial(sol).all, rngFrom(2), it); assert.equal(A.item.L.length, 3); assert.ok(A.left < sol.cost); const s = A.state; assert.deepEqual([s.t[0], s.P, s.S], [1, 1, 1]);
  assert.equal(fromReal(F, { r: 'R', mods: [{ ...m(/to maximum Mana$/), fr: 1 }] }), null); const w = new Smith(F, rngFrom(3)); assert.equal(w.strike(F.A[F.start][0], w.blank()).r !== 'N', true);
});
test('Harvest chắc 100%: +1 level gem trên Amulet, Movement Speed trên giày; thử lại bằng craft thật', () => {
  const b = base('poe1', 'Blue Pearl Amulet'), L = sureHarvest(G.poe1, b, P.poe1), f = re => L.find(r => re.test(G.poe1.mods.get(r.id).x[0]));
  const light = f(/all Lightning Skill Gems/), chaos = f(/all Chaos Skill Gems/); assert.deepEqual([light.side, light.block, light.p], ['P', ['attack'], 1]); assert.deepEqual([chaos.side, chaos.block, chaos.p], ['P', [], 1]);
  const speed = sureHarvest(G.poe1, base('poe1', 'Titan Greaves'), P.poe1).find(r => r.name === 'Speed'); assert.ok(speed.p === 1 && !speed.block.length && /Movement Speed/.test(G.poe1.mods.get(speed.id).x[0]));
  const F = new Force(G.poe1, b, want('poe1', 'Blue Pearl Amulet', [[/all Lightning Skill Gems/]]), P.poe1, { ilvl: 84 }), w = new Smith(F, rngFrom(8)), suf = w.pool.filter(e => e.s === 'S'), kit = { need: { P: 0, S: 0 }, lock: { P: 0, S: 0 }, block: ['attack'], help: [] };
  for (let i = 0; i < 200; i++) { const it = w.blank('R'); while (it.L.length < 3) w.add(it, { side: 'S', src: suf }); const out = w.strike({ id: 'add:lightning:x', kit }, it); assert.ok(out.L.some(m => /all Lightning Skill Gems/.test(m.e.m.x[0])), 'suffix đầy và chặn Attack thì luôn ra +1 Lightning'); assert.equal(out.L.length, 3); }
});
test('omen vị chúa: chỉ vũ khí và trang sức, tối đa 2 kết quả', () => {
  assert.equal(sureLords(G.poe2, base('poe2', 'Feathered Raiment'), P.poe2).length, 0); const L = sureLords(G.poe2, base('poe2', 'Withered Wand'), P.poe2), one = L.find(r => r.p === 1); assert.ok(one && /Invocated Spells/.test(G.poe2.mods.get(one.ids[0]).x[0])); assert.ok(L.every(r => r.ids.length <= 2 && r.cost > 0));
});
test('nên craft gì trước: trong ngân sách, item level vừa sức, có lãi điểm', () => {
  const ch = { ...setLevel(newCharacter('poe2', 'Witch'), 85), budget: 120 }, r = upgrade(G.poe2, ch, 'ring', P.poe2); assert.ok(r.best.cost <= 120 && r.best.gain > 5 && r.best.want.length >= 2); assert.ok(r.best.ilvl <= reach(ch)); assert.equal(upgrade(G.poe2, ch, 'ring', P.poe2, { now: 100 }).none, true);
});
test('đổi 3 lấy 1: chỉ tính lãi khi có người mua bán', () => {
  const s = { p: { 'Liquid Despair': 58, 'Concentrated Liquid Fear': 199, 'Lesser Essence of Ice': 0.3, 'Essence of Ice': 10 }, vol: { 'Liquid Despair': 60, 'Concentrated Liquid Fear': 30 } }, L = swaps(s); assert.equal(L[0].to, 'Concentrated Liquid Fear'); assert.ok(!L[0].thin && Math.abs(L[0].gain - 25) < 1e-9); assert.ok(L.find(x => x.to === 'Essence of Ice').thin); assert.ok(!Object.values(CHAINS).flat(2).some(n => /Perfect/.test(n)));
  const j = { core: { primary: 'divine', items: [{ id: 'exalted', name: 'Exalted Orb' }], rates: { exalted: 100 } }, items: [{ id: 'd', name: 'Liquid Despair' }, ...Array.from({ length: 12 }, (_, i) => ({ id: `x${i}`, name: `X${i}` }))], lines: [{ id: 'd', primaryValue: 0.5, volumePrimaryValue: 2 }, ...Array.from({ length: 12 }, (_, i) => ({ id: `x${i}`, primaryValue: 1 }))] }, o = fromNinja('HC', [j], { ...snap.poe2, guess: [] }); assert.deepEqual(o.vol, { 'Liquid Despair': 96 }); /* 4 món mỗi giờ */ assert.equal(o.p['Liquid Despair'], 50);
});
test('link trade: đúng league, đúng dòng, đúng mức tối thiểu', () => {
  assert.deepEqual(['Adds (34-51) to (58-86) Physical Damage', '+(8-12) to Strength', '35% increased Movement Speed', '(10-15)% reduced Attribute Requirements'].map(least), [46, 8, 35, null]);
  const b = base('poe2', 'Sapphire Ring'), m = G.poe2.pool(b).find(e => /to maximum Life$/.test(e.m.x[0]) && e.T === 2).m, u = new URL(tradeUrl('poe2', 'HC Conquerors of Wraeclast', 'Ring', [m])), q = JSON.parse(u.searchParams.get('q')); assert.equal(u.host, 'www.pathofexile.com'); assert.equal(decodeURIComponent(u.pathname), '/trade2/search/poe2/HC Conquerors of Wraeclast'); assert.equal(q.query.filters.type_filters.filters.category.option, 'accessory.ring'); assert.match(q.query.stats[0].filters[0].id, /^explicit\.stat_\d+$/); assert.ok(q.query.stats[0].filters[0].value.min > 50);
  assert.equal(tradeUrl('poe1', 'Hardcore Covens', 'Wand', [{ x: ['x'], h: [] }]), null); const no = G.poe2.data.mods.filter(x => !x.j && !x.e && !x.d && !x.h).length; assert.ok(no < 60, `${no} mod không có mã trade`);
});
test('link tìm món hơn: trọng số theo mức giúp nhân vật, chỉ hiện món hơn món đang mặc, trong ngân sách', () => {
  assert.deepEqual(['Adds (34-52) to (58-86) Physical Damage', '+(8-12) to Strength', '35% increased Movement Speed', '(10-15)% reduced Attribute Requirements', 'Cannot be Frozen'].map(middle), [57.5, 10, 35, null, null]);
  const pool = G.poe2.pool(base('poe2', 'Sapphire Ring')), pick = re => pool.find(e => e.T === 2 && e.m.x.length === 1 && re.test(e.m.x[0])).m, life = pick(/to maximum Life$/), fire = pick(/to Fire Resistance$/), rows = [{ m: life, v: 0.05 }, { m: fire, v: 0.02 }];
  const r = upgradeUrl('poe2', 'HC X', 'Ring', rows, { worn: 'Rarity: Rare\nA\nSapphire Ring\n--------\n+60 to maximum Life\n+20% to Fire Resistance (rune)', max: 250 }), q = JSON.parse(new URL(r.url).searchParams.get('q')), g = q.query.stats[0], w = g.filters.map(f => f.value.weight);
  assert.equal(g.type, 'weight'); assert.deepEqual(q.sort, { 'statgroup.0': 'desc' }); assert.equal(q.query.filters.trade_filters.filters.price.max, 250); assert.ok(Math.abs(w[0] * middle(life.x[0]) - 50) < 0.5, 'dòng ở mức giữa thì điểm bằng phần mạnh lên'); assert.ok(Math.abs(g.value.min - (w[0] * 60 + w[1] * 20)) <= 1, 'mức sàn là điểm của món đang mặc');
  assert.equal(upgradeUrl('poe2', 'HC X', 'Ring', rows.slice(0, 1)), null); assert.equal(upgradeUrl('poe2', null, 'Ring', rows), null);
});
