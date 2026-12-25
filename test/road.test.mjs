import assert from 'node:assert/strict'; import test from 'node:test'; import { readFileSync } from 'node:fs';
import { HITS, Pack, climb, endures } from '../web/plan.js'; import { arrange, capOf, guard, needOf, road, weakest } from '../web/road.js'; import { blows, levelOf } from '../web/maps.js';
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
  const far = R.find(x => !x.ok && x.cost != null), A = arrange(far.list, base, foes, 'poe1', far.t, Pack); assert.equal(A.length, far.list.length); assert.ok(Math.abs(A[A.length - 1].hits1 - Math.min(...endures(new Pack(base, far.list), blows(foes, levelOf('poe1', far.t))))) < 1e-9);
  assert.ok(road(good, base, foes, 'poe1', 1000, undefined, { [far.t]: 1.3 })[far.t - 1].cost !== far.cost, 'thử cả bộ thấy yếu hơn thì phải nhắm cao hơn');
});
test('chỗ yếu nhất và mức cần có', () => { assert.equal(weakest(guard(base, foes, 'poe1', 16)).t, 'Physical'); const L = Array.from({ length: 100 }, (_, i) => 0.5 + i / 200); assert.ok(needOf(L) > 2.2 && needOf(L) < 2.4); assert.equal(needOf([]), null); });
