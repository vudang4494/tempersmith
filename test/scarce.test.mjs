// Món Rare khó kiếm tới đâu, +Level skill đáng bao nhiêu, và con Rare nào thì đừng lao vào.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
import { Game } from '../web/core.js'; import { familiesOf } from '../web/families.js'; import { lua, unpack } from '../web/lua.js'; import { LEVEL, explicit, levels, lines } from '../web/levels.js'; import { REACT, rares } from '../web/rares.js'; import { poe1 } from '../web/rules-poe1.js'; import { poe2 } from '../web/rules-poe2.js'; import { scarce, survey, totals } from '../web/scarce.js'; import { conflict } from '../web/solve.js';
const raw = p => readFileSync(new URL(p, import.meta.url)), J = p => JSON.parse(raw(p)), G = { poe1: new Game(J('../web/data/poe1.json'), poe1), poe2: new Game(J('../web/data/poe2.json'), poe2) }, B = (g, n) => G[g].byName.get(n);
const top = (g, base, re) => G[g].pool(B(g, base)).filter(e => !e.d && re.test(e.m.x[0])).sort((a, b) => a.T - b.T)[0];

test('nhóm mod lấy từ file game: các cặp không bao giờ nằm chung một món', () => {
  assert.ok(conflict([top('poe2', 'Lunar Amulet', /all Spell Skills/), top('poe2', 'Lunar Amulet', /all Projectile Skills/)])); assert.ok(conflict([top('poe2', 'Acrid Wand', /all Spell Skills/), top('poe2', 'Acrid Wand', /all Fire Spell Skills/)]));
  assert.ok(conflict([top('poe1', 'Prophecy Wand', /increased Spell Damage$/), top('poe1', 'Prophecy Wand', /increased Fire Damage$/)])); assert.equal(conflict([top('poe2', 'Lunar Amulet', /all Spell Skills/), top('poe2', 'Lunar Amulet', /increased Spell Damage$/)]), null);
  for (const g of ['poe1', 'poe2']) for (const m of G[g].data.mods) assert.ok(familiesOf(g, m.g).length > 0);
});
test('món Rare: dễ kiếm, rất hiếm, và món không thể có', () => {
  const at = (slot, base, L) => scarce(G.poe2, slot, B('poe2', base), L); assert.equal(at('Ring 1', 'Sapphire Ring', ['+92 to maximum Life', '+22% to Fire Resistance', '+18 to Strength']).at, 'easy');
  assert.equal(at('Amulet', 'Lunar Amulet', ['+3 to Level of all Spell Skills', '(39-44)% increased maximum Energy Shield', '(35-41)% increased Spell Damage', '(35-40)% increased Critical Hit Chance', '+(165-179) to maximum Mana', '(7-8)% increased maximum Mana']).at, 'wild');
  const no = at('Amulet', 'Lunar Amulet', ['+2 to Level of all Spell Skills', '+2 to Level of all Projectile Skills']); assert.equal(no.at, 'never'); assert.equal(no.pair.length, 2); assert.equal(scarce(G.poe1, 'Ring 1', B('poe1', 'Ruby Ring'), ['+80 to maximum Life', '+40% to Cold Resistance']), null);
});
test('đọc đồ Rare trong mã Path of Building: bỏ implicit, rune và dòng khắc', () => {
  const S = survey(G.poe2, `<Item id="1">\nRarity: RARE\nX\nLunar Amulet\nItem Level: 82\nImplicits: 2\n{enchant}Allocates Lightning Rod\n{range:0.5}+(20-30) to maximum Energy Shield\n{range:0.5}+2 to Level of all Spell Skills\n{range:0.5}+2 to Level of all Projectile Skills\n</Item><Slot itemId="1" name="Amulet"/>`); assert.equal(S.Amulet.at, 'never'); assert.deepEqual(totals(S), { rr: [0, 0, 0, 0], never: true });
});
test('+Level: chỉ những ô ra được dòng này mới được nói tới', () => {
  for (const b of ['Sapphire Ring', 'Plate Belt', 'Sekhema Sandals', 'Feathered Raiment']) assert.equal(lines(G.poe2, B('poe2', b), 90).length, 0, b); assert.ok(lines(G.poe2, B('poe2', 'Lunar Amulet'), 90).length >= 4); assert.equal(lines(G.poe2, B('poe2', 'Lunar Amulet'), 90)[0].tiers[0].T, 1); assert.ok(lines(G.poe2, B('poe2', 'Lunar Amulet'), 40)[0].tiers[0].T > 1, 'level 40 chưa đeo được bậc cao nhất');
  assert.ok(LEVEL.test('+(2-3) to Level of all Melee Skills')); assert.ok(LEVEL.test('+1 to Level of all Spell Skill Gems')); assert.deepEqual(explicit('Rarity: RARE\nX\nY\nImplicits: 1\n+3 to Level of all Attack Skills\n{rune}+1 to Level of all Spell Skills\n{range:0.5}+2 to Level of all Melee Skills'), ['+2 to Level of all Melee Skills']);
});
test('+Level đo trên nhân vật thật bằng Path of Building', async () => {
  const L = await lua(raw('../web/engine/lua.wasm'), unpack(new Uint8Array(gunzipSync(raw('../web/engine/poe2.pack'))))); for (const f of ['boot', 'advise']) L.run(raw(`../web/engine/${f}.lua`), `=${f}`); const ask = async (op, a = {}) => JSON.parse(L.call('advise', JSON.stringify({ op, ...a }))), info = await ask('load', { xml: raw('witch.xml').toString(), main: 'Summon Infernal Hound' }), r = await levels(ask, info, G.poe2, info.stats, () => 7);
  assert.ok(r.one > 0.01, `+1 level chỉ được ${r.one}`); assert.ok(r.never.includes('Belt') && r.never.includes('Boots')); const am = r.rows.find(x => x.slot === 'Amulet'); assert.ok(am && /Minion/.test(am.line), JSON.stringify(r.rows)); for (const x of r.rows) if (x.to > x.have) { assert.equal(x.cost, 7); assert.ok(x.gain > 0 || x.other.length, x.slot); }
  const [now] = await ask('try', { list: [{ slot: 'Belt', lines: [] }] }); assert.ok(Math.abs(now.dps - info.stats.dps) <= 1e-6 * info.stats.dps, 'đo xong phải trả nhân vật về như cũ');
});
test('con Rare: mỗi dòng Extra bớt số đòn chịu được, loại yếu nhất đứng đầu', () => {
  const D = J('../web/areas/poe2.json'), R = J('../web/maps/poe2.json').rares, st = { PhysicalMaximumHitTaken: 4000, FireMaximumHitTaken: 12000, ColdMaximumHitTaken: 12000, LightningMaximumHitTaken: 12000, ChaosMaximumHitTaken: 3000 }, r = rares(st, D, 79, R); assert.deepEqual(R, { gain: { fire: 0.4, cold: 0.4, lightning: 0.4, chaos: 0.4 }, crit: 300 });
  assert.equal(r.order[0], 'chaos'); r.hits.forEach((x, i) => { if (i) assert.ok(x < r.hits[i - 1]); assert.ok(r.crit[i] < x); }); assert.ok(r.most < 4 && r.most >= 0); assert.ok(r.crit[r.most + 1] < REACT); const big = Object.fromEntries(Object.entries(st).map(([k, v]) => [k, v * 6])); assert.equal(rares(big, D, 79, R).most, 4); assert.equal(rares(Object.fromEntries(Object.entries(st).map(([k, v]) => [k, v / 4])), D, 79, R).most, -1);
});
