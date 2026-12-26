import assert from 'node:assert/strict'; import test from 'node:test'; import { readFileSync } from 'node:fs';
import { HITS, Pack, climb, endures } from '../web/plan.js'; import { ACTS, NEED_ACT, actOf, ahead, arrange, capOf, drain, guard, needOf, penaltyAt, prowl, road, shift, weakest } from '../web/road.js'; import { because, died, entered, judge, over, placeOf, undie } from '../web/diary.js'; import { blows, levelOf } from '../web/maps.js';
const foes = JSON.parse(readFileSync(new URL('../web/areas/poe1.json', import.meta.url))), B = blows(foes, levelOf('poe1', 16));
// nhân vật mỏng về vật lý: 1,7 đòn boss ở bậc 16, các loại khác 5 đòn
const base = { Fire: 90, Cold: 90, Lightning: 90, Chaos: 40, FireMax: 75, ColdMax: 75, LightningMax: 75, ChaosMax: 75, Str: 100, Dex: 100, Int: 100, ReqStr: 90, ReqDex: 0, ReqInt: 0, Mana: 500, TotalEHP: 60000, ...Object.fromEntries(HITS.map((h, i) => [`${h}MaximumHitTaken`, B[i] * (i ? 5 : 1.7)])) };
const item = (name, slot, cost, s, o = {}) => ({ kind: 'swap', place: `w:${slot}`, slot, name, cost, dmg: 0, x: 0, s, d: {}, ...o });
const good = [item('giáp dày', 'Body Armour', 200, [0.3, 0.1, 0.1, 0.1, 0]), item('mũ vật lý', 'Helmet', 20, [0.12, 0, 0, 0, 0]), item('khiên lửa', 'Weapon 2', 1, [0, 0.9, 0, 0, 0]), item('nhẫn thủng kháng', 'Ring 1', 2, [0.5, 0, 0, 0, 0], { d: { Fire: -40 } }), item('đai mất damage', 'Belt', 2, [0.5, 0, 0, 0, 0], { dmg: -0.3 }), item('giày', 'Boots', 60, [0.15, 0, 0, 0, 0])];
test('đường lên bậc cao: chỉ mua thứ vá đúng chỗ yếu nhất, không làm thủng kháng hay mất damage', () => {
  const L = climb(good, base, B, 1000); assert.ok(L.length >= 3); for (let i = 1; i < L.length; i++) { assert.ok(L[i].hits > L[i - 1].hits); assert.ok(L[i].cost >= L[i - 1].cost); }
  const all = new Set(L.flatMap(x => x.list.map(c => c.name))); assert.ok(all.has('mũ vật lý') && all.has('giáp dày')); assert.ok(!all.has('nhẫn thủng kháng'), 'kháng không được tụt dưới trần'); assert.ok(!all.has('đai mất damage')); assert.ok(!all.has('khiên lửa'), 'đã chịu 5 đòn Lửa thì không cần thêm');
});
test('từng bậc map: giá không giảm khi lên bậc, và cả bộ đủ mức cần', () => {
  const R = road(good, base, foes, 'poe1', 1000); assert.equal(R.length, capOf('poe1')); let paid = 0; for (const x of R) { if (x.ok) { assert.ok(x.now >= x.need); continue; } if (x.cost == null) continue; assert.ok(x.cost >= paid, `bậc ${x.t}`); paid = x.cost; const P = new Pack(base, x.list); assert.ok(Math.min(...endures(P, blows(foes, levelOf('poe1', x.t)))) >= x.need * 0.999); }
  const far = R.find(x => !x.ok && x.cost != null), A = arrange(far.list, base, blows(foes, levelOf('poe1', far.t))); assert.equal(A.length, far.list.length); assert.ok(Math.abs(A[A.length - 1].hits1 - Math.min(...endures(new Pack(base, far.list), blows(foes, levelOf('poe1', far.t))))) < 1e-9);
  assert.ok(road(good, base, foes, 'poe1', 1000, undefined, { [far.t]: 1.3 })[far.t - 1].cost !== far.cost, 'thử cả bộ thấy yếu hơn thì phải nhắm cao hơn');
});
test('chỗ yếu nhất và mức cần có', () => { assert.equal(weakest(guard(base, B)).t, 'Physical'); const L = Array.from({ length: 100 }, (_, i) => 0.5 + i / 200); assert.ok(needOf(L) > 2.2 && needOf(L) < 2.4); assert.equal(needOf([]), null); });

const D2 = JSON.parse(readFileSync(new URL('../web/areas/poe2.json', import.meta.url))), of = { poe1: foes, poe2: D2 };
test('campaign: chặng nào cũng có trong dữ liệu, level tăng dần, kháng bị trừ đúng theo act', () => {
  for (const g of ['poe1', 'poe2']) { const L = ACTS[g].map(([k, n]) => [of[g].areas[k], n]); for (const [a, n] of L) assert.ok(a && !a.m && a.b[n], g); for (let i = 1; i < L.length; i++) assert.ok(L[i][0].l > L[i - 1][0].l && L[i][0].a >= L[i - 1][0].a); }
  assert.deepEqual([1, 5, 6, 10, 11].map(a => penaltyAt('poe1', a)), [0, 0, -30, -30, -60]); assert.deepEqual([1, 2, 4, 6].map(a => penaltyAt('poe2', a)), [0, -10, -30, -50]);
});
test('đang ở act nào: theo log trước, rồi tới lựa chọn của người chơi, sau cùng là level', () => {
  assert.equal(actOf('poe2', D2, { level: 47 }), 4); assert.equal(actOf('poe2', D2, { level: 90 }), 0); assert.equal(actOf('poe1', foes, { level: 67 }), 10); assert.equal(actOf('poe1', foes, { level: 67, act: 0 }), 0);
  const log = { id: 'G3_1', l: 33, log: true }; assert.equal(actOf('poe2', D2, { level: 47, act: 5, area: log }), 3); const map = Object.keys(D2.areas).find(k => D2.areas[k].m && !/Hideout/.test(k)); assert.equal(actOf('poe2', D2, { level: 64, area: { id: map, l: 65, log: true } }), 0);
  const L = ahead('poe2', D2, { level: 47 }); assert.equal(L[0].act, 4); assert.ok(L.every(x => x.blow.length === 5 && x.blow.every(v => v > 0))); assert.equal(ahead('poe2', D2, { level: 90 }).length, 0);
});
test('con đường có campaign: từng chặng dùng đúng mức kháng của act đó, rồi mới tới map', () => {
  const low = { ...base, Fire: 60, Cold: 95, Lightning: 60, ...Object.fromEntries(HITS.map((h, i) => [`${h}MaximumHitTaken`, i ? 3000 : 900])) }, legs = ahead('poe1', foes, { level: 44 }), R = road(good, low, foes, 'poe1', 1000, undefined, {}, { legs, pen: penaltyAt('poe1', 5) });
  assert.equal(R.length, legs.length + 5); assert.equal(R[0].leg.id, '1_5_8'); assert.equal(R[0].by, 0); const six = R.find(x => x.leg?.act === 6); assert.equal(six.by, -30); assert.equal(six.base.Fire, 30); assert.ok(six.base.FireMaximumHitTaken < low.FireMaximumHitTaken); assert.ok(Math.abs(six.base.ColdMaximumHitTaken / low.ColdMaximumHitTaken - 0.25 / 0.35) < 1e-9, 'kháng dư phải chịu phần trừ trước'); assert.equal(R[R.length - 1].by, -60); assert.equal(R[0].need, NEED_ACT);
  for (const x of R) if (x.cost != null && !x.ok) assert.ok(Math.min(...endures(new Pack(x.base, x.list), x.blow)) >= x.need * 0.999); assert.ok(prowl('poe1', foes, R[0].leg, low).every((x, i, L) => x.x > 0 && (!i || L[i - 1].x >= x.x)));
  assert.equal(shift(base, 0, 'poe1'), base); assert.ok(road(good, low, foes, 'poe1', 1000, undefined, {}, { legs, more: 1.15 })[0].need > NEED_ACT * 1.14);
});
test('nhật ký: đếm map theo bậc, chết ở nơi app xếp là đủ trâu thì đòi cao hơn, bỏ ghi nhận thì trả lại', () => {
  const map = 'MapWorldsArcade' in foes.areas ? 'MapWorldsArcade' : Object.keys(foes.areas).find(k => /^MapWorlds/.test(k) && foes.areas[k].m), ch = { id: 'a', game: 'poe1', level: 80, area: { id: map, l: 70, log: true } }; assert.equal(placeOf('poe1', foes, ch.area).t, 3); assert.equal(placeOf('poe2', D2, { id: 'MapHideoutPrison_Claimable', l: 65 }), null);
  for (let i = 0; i < 4; i++) entered(ch, foes); assert.equal(ch.runs.n[3], 4); assert.equal(over(ch, 2), 3); assert.equal(over(ch, 3), null);
  const strong = { ...base, ...Object.fromEntries(HITS.map(h => [`${h}MaximumHitTaken`, 1e6])) }, S = { plans: { a: { base: strong } } }, d = died(S, ch, foes); assert.ok(d.raised && d.shot.ok && d.shot.t === 3); assert.ok(Math.abs(S.margin.poe1 - 1.15) < 1e-9); undie(S, ch); assert.equal(S.margin.poe1, undefined); assert.equal(ch.deaths.length, 0);
  S.plans.a.base = { ...strong, FireMaximumHitTaken: 10 }; const e = died(S, ch, foes); assert.ok(!e.raised && e.shot.type === 'Fire' && !S.margin.poe1); for (let i = 0; i < 9; i++) { S.plans.a.base = strong; died(S, ch, foes); } assert.ok(S.margin.poe1 <= 1.6);
  const act = judge('poe1', foes, { id: '1_5_8', l: 45 }, strong, -60); assert.equal(act.act, 5); assert.ok(act.ok); assert.equal(judge('poe1', foes, { id: 'không có' }, strong, -60), null);
});
test('chết vì gì: chỉ chết vì một đòn mới đòi trâu hơn, đổi ý thì mức cũng đổi theo', () => {
  const map = Object.keys(foes.areas).find(k => /^MapWorlds/.test(k) && foes.areas[k].m), ch = { id: 'a', game: 'poe1', level: 90, area: { id: map, l: 70 } }, strong = { ...base, ...Object.fromEntries(HITS.map(h => [`${h}MaximumHitTaken`, 1e6])) }, S = { plans: { a: { base: strong } } };
  assert.ok(died(S, ch, foes).raised); because(S, ch, 'dot'); assert.equal(S.margin.poe1, undefined); assert.equal(ch.deaths[0].why, 'dot'); because(S, ch, 'hit'); assert.ok(Math.abs(S.margin.poe1 - 1.15) < 1e-9); because(S, ch, 'hit'); assert.ok(Math.abs(S.margin.poe1 - 1.15) < 1e-9); undie(S, ch); assert.equal(S.margin.poe1, undefined);
});
test('mất máu từ từ: tự hồi trừ vào Bleed, số cũ chưa có thì bỏ qua', () => {
  const st = { Life: 4000, regen: 200, PhysicalDot: 1, FireDot: 0.25, ColdDot: 0.25, LightningDot: 0.25, ChaosDot: 0.5 }; assert.equal(drain({ Life: 4000 }, 1000, 'poe1'), null);
  const a = drain(st, 1000, 'poe1'), b = drain(st, 1000, 'poe2'); assert.equal(a.bleed, (700 - 200) * 5); assert.equal(b.bleed, (300 - 200) * 5); assert.equal(a.share, 0.625); assert.equal(a.hold.find(q => q.t === 'Fire').v, 800); assert.equal(drain({ ...st, regen: 900 }, 1000, 'poe1').bleed, 0); const w = { ...st, EnergyShield: 4000, regen: 0, regenES: 100 }; assert.equal(drain(w, 1000, 'poe2').share, 1500 / 4000, 'PoE2: Bleed bỏ qua Energy Shield'); assert.equal(drain(w, 1000, 'poe1').share, 3000 / 8000); assert.ok(drain({ ...st, regen: -50 }, 1000, 'poe1').hold.every(q => q.v === 0));
});
