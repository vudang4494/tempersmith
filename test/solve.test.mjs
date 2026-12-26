// Bộ giải "Ép dòng", nhóm mod thật và luật metamod PoE1.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Ctx, Game, rngFrom } from '../web/core.js';
import { blocked, clash, fam } from '../web/families.js';
import { kits, losses } from '../web/meta.js';
import { table } from '../web/prices.js';
import { newCharacter, setLevel } from '../web/profiles.js';
import { poe1 } from '../web/rules-poe1.js';
import { poe2 } from '../web/rules-poe2.js';
import { Force, conflict, linesOf, locate, planOf } from '../web/solve.js';
import { real } from './craft-sim.mjs';

const J = f => JSON.parse(readFileSync(new URL(`../web/${f}`, import.meta.url))), snap = J('prices.json');
const G = { poe1: new Game(J('data/poe1.json'), poe1), poe2: new Game(J('data/poe2.json'), poe2) }, P = { poe1: table(snap.poe1, G.poe1.data), poe2: table(snap.poe2, G.poe2.data) };
const base = (g, n) => G[g].byName.get(n), line = (g, b, re) => linesOf(G[g], base(g, b)).find(l => l.top.m.x.length === 1 && re.test(l.top.m.x[0])), want = (g, b, L) => L.map(([re, T = 1]) => ({ f: line(g, b, re).f, T }));
const solve = (g, b, L, o) => { const F = new Force(G[g], base(g, b), want(g, b, L), P[g], o), sol = F.solve(); return { F, sol }; };
const ALL = /all Spell Skill/, PHYS = /all Physical Spell/, FIRE = /all Fire Spell/, only = id => ({ skip: x => x.startsWith('add:') && !x.endsWith(`:${id}`) });
const ctx = (g, b, il) => new Ctx(G[g], setLevel(newCharacter(g, 'Witch'), 85), base(g, b), il, P[g]);

test('nhóm mod thật: cặp nào đi chung được, cặp nào không', () => {
  const one = (b, x, y) => !!conflict([line('poe1', b, x).top, line('poe1', b, y).top]);
  assert.ok(one('Prophecy Wand', /increased Fire Damage$/, /increased Spell Damage$/), '% Fire và % Spell Damage cùng nhóm'); assert.ok(one('Prophecy Wand', /Fire Damage to Spells/, /Cold Damage to Spells/)); assert.ok(one('Prophecy Wand', FIRE, PHYS));
  assert.ok(!one('Prophecy Wand', ALL, FIRE), 'PoE1: +1 mọi Spell và +1 Fire Spell đi chung được'); const w = r => line('poe2', 'Withered Wand', r).top; assert.ok(conflict([w(/all Spell Skills/), w(/all Chaos Spell/)]), 'PoE2: không đi chung được');
  assert.ok(!conflict([w(/all Chaos Spell/), w(/more Spell Damage$/)]));
});
test('đồ craft ra không bao giờ có hai dòng cùng nhóm', () => {
  const rng = rngFrom(4);
  for (const [g, b] of [['poe1', 'Prophecy Wand'], ['poe1', 'Titan Greaves'], ['poe2', 'Withered Wand'], ['poe2', 'Sapphire Ring']]) { const c = ctx(g, b, 80); for (let i = 0; i < 400; i++) { const st = c.fillRandom({ r: 'R', mods: [] }, 6, {}, rng), F = st.mods.flatMap(fam); assert.equal(new Set(F).size, F.length, b); assert.ok(!c.dist({ ...st, mods: st.mods.slice(0, 3) }).list.some(e => clash(blocked(st.mods.slice(0, 3)), e))); } }
});
test('dòng Desecrated hai kháng và hai chỉ số có trong dữ liệu PoE2', () => {
  for (const re of [/Fire and Chaos Resistances/, /Cold and Chaos Resistances/, /Lightning and Chaos Resistances/, /Strength and Dexterity/]) assert.ok(G.poe2.data.mods.some(m => m.d && re.test(m.x[0])), String(re));
});
test('metamod: đếm đúng giới hạn 3 dòng craft và chỗ trống', () => {
  const w = base('poe1', 'Prophecy Wand'), ids = (have, open) => kits(w, have, open).map(k => k.id);
  assert.ok(ids({ P: 1, S: 0 }, { P: 2, S: 3 }).includes('noAttack+lockP'), 'suffix trống hẳn: đủ chỗ cho Multimod, khoá prefix, Cannot roll Attack');
  assert.ok(!ids({ P: 1, S: 1 }, { P: 2, S: 2 }).includes('noAttack+lockP'), 'có sẵn 1 suffix thì không đủ chỗ');
  assert.ok(ids({ P: 1, S: 2 }, { P: 2, S: 1 }).includes('noAttack')); for (const k of kits(w, { P: 1, S: 0 }, { P: 2, S: 3 }, [{ i: 0, s: 'P', n: 'x' }])) { assert.ok(k.ids.length <= 2, 'Multimod cộng tối đa 2 dòng'); assert.ok(k.need.P + k.need.S < 5, 'phải còn chỗ cho dòng mới'); }
  const both = kits(w, { P: 1, S: 0 }, { P: 2, S: 3 }).find(k => k.id === 'noAttack+lockP'); assert.deepEqual(both.use, [['Divine Orb', 7], ['Sacred Orb', 1]]);
});
test('Harvest xoá một dòng khác: tổng xác suất bằng 1, dòng thừa che cho dòng tốt', () => {
  const w = base('poe1', 'Prophecy Wand'), K = Object.fromEntries(kits(w, { P: 1, S: 2 }, { P: 2, S: 1 }).map(k => [k.id, k]));
  const a = losses(K.noAttack, { P: 1, S: 2 }, 'P'); assert.ok(Math.abs(a.P - 0.25) < 1e-9); assert.ok(Math.abs(a.P + 2 * a.S + 0.25 - 1) < 1e-9);
  assert.ok(losses(K.noAttack, { P: 2, S: 2 }, 'P').P < a.P, 'thêm một prefix thừa thì dòng tốt an toàn hơn'); assert.equal(losses(K.lockP, { P: 1, S: 2 }, 'P').P, 0); assert.ok(losses(K.lockP1, { P: 1, S: 2 }, 'P').P > 0, 'khoá 1 dòng tính theo trường hợp xấu');
});
test('+1 Fire Spell chỉ chắc 100% trên Rune Dagger', () => {
  const f = b => new Force(G.poe1, base('poe1', b), want('poe1', b, [[ALL], [FIRE]]), P.poe1).helpers[0]; assert.ok(f('Platinum Kris').p1 > 0.999); assert.ok(Math.abs(f('Prophecy Wand').p1 - 0.0847) < 0.002); assert.ok(f('Void Sceptre').p1 < 0.1);
});
test('đường tối ưu rẻ hơn công thức khoá prefix, và hai con số khớp với craft thật', () => {
  const L = [[ALL], [PHYS]], a = solve('poe1', 'Prophecy Wand', L), b = solve('poe1', 'Prophecy Wand', L, only('noAttack+lockP')); assert.ok(a.sol.cost < b.sol.cost * 0.75, `${a.sol.cost} so với ${b.sol.cost}`);
  for (const { F, sol } of [a, b]) { const r = real(F, sol, 250); assert.equal(r.bad, 0); assert.ok(Math.abs(r.mean - sol.cost) < Math.max(4 * r.se, sol.cost * 0.05), `craft thật ${r.mean.toFixed(0)} ± ${r.se.toFixed(0)}, bộ giải ${sol.cost.toFixed(0)}`); }
  const p = planOf(a.F, a.sol), h = p.find(q => q.a.kit); assert.equal(h.a.kit.id, 'noAttack'); assert.ok(h.hit > 0.7); assert.ok(p[0].a.id === 'aug' || p[0].a.id === 'alt');
});
test('bộ giải khớp với craft thật ở các món khác', () => {
  for (const [g, b, L] of [['poe1', 'Platinum Kris', [[ALL], [FIRE]]], ['poe1', 'Titan Greaves', [[/Movement Speed/, 2], [/maximum Life$/, 3], [/Fire Resistance/, 3]]], ['poe2', 'Withered Wand', [[/all Chaos Spell/, 2], [/more Spell Damage$/, 3], [/increased Cast Speed/, 3]]], ['poe2', 'Sapphire Ring', [[/Chaos Resistance/, 3], [/maximum Life/, 3]]], ['poe2', 'Emerald', [[/increased Attack Speed$/], [/^\(12-18\)% increased Critical Damage Bonus$/]]]]) {
    const { F, sol } = solve(g, b, L), r = real(F, sol, 400); assert.equal(r.bad, 0, b); assert.ok(Math.abs(r.mean - sol.cost) < Math.max(4 * r.se, sol.cost * 0.06), `${b}: craft thật ${r.mean.toFixed(0)} ± ${r.se.toFixed(0)}, bộ giải ${sol.cost.toFixed(0)}`);
  }
});
test('bớt cách làm thì không bao giờ rẻ hơn; cặp cùng nhóm thì không giải', () => {
  const L = [[/all Chaos Spell/, 2], [/more Spell Damage$/, 3]], a = solve('poe2', 'Withered Wand', L).sol.cost; for (const re of [/^forge/, /^bone/, /^ess/]) assert.ok(solve('poe2', 'Withered Wand', L, { skip: id => re.test(id) }).sol.cost >= a - 1e-6);
  const no = solve('poe2', 'Withered Wand', [[/all Chaos Spell/], [/all Spell Skills/]]); assert.ok(no.F.clash); assert.equal(no.sol, null);
});
test('món đang làm dở: biết bước kế tiếp và còn tốn bao nhiêu', () => {
  const { F, sol } = solve('poe1', 'Prophecy Wand', [[ALL], [PHYS]]), c = ctx('poe1', 'Prophecy Wand', F.ilvl), e = re => c.inst(c.all.find(x => x.l <= F.ilvl && re.test(x.m.x[0])));
  const st = (r, ...R) => ({ r, mods: R.map(e) }), g = locate(F, sol, st('R', ALL, /to maximum Mana$/, /increased Cast Speed$/, /to Intelligence$/)); assert.equal(g.a.kit.id, 'noAttack'); assert.ok(g.left < sol.cost && g.save > 0);
  assert.ok(locate(F, sol, st('R', ALL, PHYS)).done); assert.ok(Math.abs(locate(F, sol, st('R', /to maximum Mana$/, /increased Cast Speed$/)).save) < 5); assert.equal(locate(F, sol, { r: 'R', mods: [{ ...e(ALL), fr: 1 }] }).no, 'fractured');
});
test('jewel: Liquid Emotion chắc chắn ra dòng, nên bộ giải phải dùng tới và rẻ hơn hẳn', () => {
  const L = [[/increased Attack Speed$/], [/^\(12-18\)% increased Critical Damage Bonus$/]], a = solve('poe2', 'Emerald', L), b = solve('poe2', 'Emerald', L, { skip: id => id.startsWith('sure:') }); assert.ok(a.sol.cost < b.sol.cost / 3, `${a.sol.cost} so với ${b.sol.cost}`);
  assert.ok(planOf(a.F, a.sol).some(q => q.a.id.startsWith('sure:')));
});
