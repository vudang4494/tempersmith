// Path of Exile 1: bộ máy phải ra đúng số của Path of Building 2.69.1 gốc, và các việc bench, oil, support phải làm được thật.
// elementalist.xml là nhân vật giả; elementalist.json là số do bản gốc (LuaJIT) tính ra trên chính nhân vật đó.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
import { lua, unpack } from '../web/lua.js'; import * as PL from '../web/plan.js'; import { chores1, filled, room } from '../web/plan-poe1.js'; import { Game } from '../web/core.js'; import { poe1 } from '../web/rules-poe1.js'; import { table } from '../web/prices.js';

const raw = p => readFileSync(new URL(p, import.meta.url)), J = p => JSON.parse(raw(p)), REF = J('elementalist.json'), W = '../web/engine/';
const L = await lua(raw(W + 'lua.wasm'), unpack(new Uint8Array(gunzipSync(raw(W + 'poe1.pack'))))); L.run(raw(W + 'boot.lua'), '=boot'); L.run(raw(W + 'advise.lua'), '=advise');
const ask = async (op, a = {}) => JSON.parse(L.call('advise', JSON.stringify({ op, ...a }))), info = await ask('load', { xml: raw('elementalist.xml').toString() }), base = info.stats, game = new Game(J('../web/data/poe1.json'), poe1), P = table(J('../web/prices.json').poe1, game.data), cost = J('../web/bench-cost.json'), taste = 0.35;
const KEYS = ['Life', 'EnergyShield', 'Mana', 'Armour', 'Evasion', 'TotalEHP', 'PhysicalMaximumHitTaken', 'FireMaximumHitTaken', 'ColdMaximumHitTaken', 'LightningMaximumHitTaken', 'ChaosMaximumHitTaken', 'Str', 'Dex', 'Int'];
const same = (who, a, t) => { for (const k of KEYS) assert.ok(Math.abs(a[k] - (t[k] ?? 0)) <= 1e-6 * Math.max(1, Math.abs(t[k] ?? 0)), `${who}: ${k} ra ${a[k]}, gốc ${t[k]}`); assert.ok(Math.abs(a.dps - t.CombinedDPS) <= 1e-6 * t.CombinedDPS, `${who}: damage ra ${a.dps}, gốc ${t.CombinedDPS}`); };

test('PoE1: nền, tháo từng món, thay đai đều đúng số gốc', async () => {
  same('nền', base, REF.base); const S = Object.keys(REF.none), R = await ask('try', { list: [...S.map(slot => ({ slot, empty: true })), { slot: 'Belt', raw: REF.belt }] }); S.forEach((s, i) => same(`tháo ${s}`, R[i], REF.none[s])); same('thay đai', R[S.length], REF.swap);
});
test('PoE1: chỗ trống prefix, suffix đọc đúng; món Unique hay Corrupted thì không đụng', () => {
  const g = info.gear, r = room(game, g['Ring 1'], 88, P); assert.deepEqual(r.open, { P: 2, S: 2 }); assert.equal(room(game, { ...g['Ring 1'], rarity: 'UNIQUE' }, 88, P), null); assert.equal(room(game, { ...g['Ring 1'], corrupted: true }, 88, P), null);
});
const list = await chores1(ask, info, P, game, cost, { max: 4000 }), good = await PL.measure(ask, list, base, { taste });
test('PoE1: bench chỉ gợi ý dòng craft được trên đúng món đó, có giá theo poedb, không trùng nhóm', () => {
  const B = list.filter(c => c.kind === 'bench'); assert.ok(B.length > 200); for (const c of B) { const m = game.data.bench.find(b => b.x.join('; ') === c.name && b.c.length); assert.ok(m, c.name); assert.ok(c.use.every(([n, q]) => q >= 1 && filled(P)[n] > 0), JSON.stringify(c.use)); }
  const life = B.filter(c => c.slot === 'Belt' && /^\+\(\d+-\d+\) to maximum Life$/.test(c.name)); assert.equal(life.length, 0, 'đai đã có Life thì bench không thêm Life được nữa'); assert.ok(B.some(c => c.slot === 'Ring 1' && /Chaos Resist/.test(c.name)));
});
test('PoE1: kế hoạch hứa bao nhiêu thì làm hết ra bấy nhiêu, không phá kháng, không hụt Mana cho aura', async () => {
  assert.ok(good.length > 40); const R = PL.ladder(good, taste, base, 4000); for (const B of [5, 30, 300]) { const q = PL.rung(R, B), r = await ask('all', { list: PL.bundle(q.list, info.gear) }), g = PL.gain(r, base, taste); assert.equal(PL.broken(r, base), null); assert.ok(q.cost <= B * 1.001); assert.ok(Math.abs(g.dmg - q.dmg) < 0.03 && Math.abs(g.tough - q.tough) < 0.06, `mức ${B}: hứa ${q.dmg.toFixed(3)}/${q.tough.toFixed(3)}, thật ${g.dmg.toFixed(3)}/${g.tough.toFixed(3)}`); }
  assert.ok(PL.rung(R, 30).tough > 0.15, 'nhân vật còn nhiều chỗ trống thì vài chục chaos phải trâu lên rõ');
});
test('PoE1: support gợi ý cùng màu, không đổi cách đánh', async () => {
  const S = await ask('supports', { group: info.main }), names = S.map(s => s.name); for (const n of ['Cast when Damage Taken', 'Cast when Stunned', 'Spell Totem', 'Blastchain Mine', 'Immolate']) assert.ok(!names.includes(n), n); assert.ok(names.includes('Elemental Focus')); const main = info.skills.find(s => s.i === info.main), sup = await PL.supports(ask, info, base, taste); for (const c of sup) assert.equal(c.color, main.gems.find(g => g.name === c.old).color);
});
test('dòng chỉ có tác dụng khi địch ở trạng thái nào đó thì không tính là luôn có', () => {
  for (const x of ['80% increased Critical Strike Chance against Bleeding Enemies', '20% increased Damage with Hits against Ignited or Chilled Enemies', '10% increased Damage if you have Killed Recently', 'Marked Enemy takes 5% increased Damage']) assert.ok(PL.conditional(x), x); for (const x of ['+30% to Fire Resistance', '40% increased Area Damage', '10% increased Effect of your Curses']) assert.ok(!PL.conditional(x), x);
});
test('giá oil thiếu trên chợ được suy từ 3 đổi 1, không bao giờ rẻ hơn thực tế', () => { const p = filled({ 'Azure Oil': 2, 'Opalescent Oil': 40, "Blacksmith's Whetstone": 0.2, 'Orb of Alteration': 0.2, 'Chaos Orb': 1 }); assert.equal(p['Indigo Oil'], 6); assert.equal(p['Clear Oil'], 2); assert.equal(p['Opalescent Oil'], 40); assert.equal(p["Armourer's Scrap"], 0.2); });
