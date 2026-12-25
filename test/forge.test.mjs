import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { advise, plan, prepare } from '../web/advice.js';
import { entryOf, otherUse } from '../web/catalog.js';
import { Ctx, Game, rngFrom, untilGood } from '../web/core.js';
import { Gems } from '../web/gems.js';
import { parseItem } from '../web/parse.js';
import { simulate } from '../web/planner.js';
import { table } from '../web/prices.js';
import { newCharacter, setLevel } from '../web/profiles.js';
import { poe1 } from '../web/rules-poe1.js';
import { autoMarks, forge, markKit, markOf, nextTier, poe2, tryForge, upNeeds } from '../web/rules-poe2.js';
import { TRICKS, lockCost } from '../web/tricks.js';

const J = f => JSON.parse(readFileSync(new URL(`../web/${f}`, import.meta.url), 'utf8')), snap = J('prices.json');
const G = { poe1: new Game(J('data/poe1.json'), poe1), poe2: new Game(J('data/poe2.json'), poe2) }, P = { poe1: table(snap.poe1, G.poe1.data), poe2: table(snap.poe2, G.poe2.data) };
const FREE = ['Crimson Iron', 'Scarlet Hide', 'Vermilion Gold', 'Sanguine Iron', 'Incurable Hide', 'Auric Gold', 'Sanguar Resin', 'Sanguar Thread', 'Sanguar Oil', 'Raw Bloodstone'], OWN = { ...P.poe2, ...Object.fromEntries(FREE.map(n => [n, 0])) };
const mk = (base, ilvl, level, prices = P.poe2, cls = 'Witch') => new Ctx(G.poe2, setLevel(newCharacter('poe2', cls), level), G.poe2.byName.get(base), ilvl, prices);
const line = (c, re) => c.all.filter(e => re.test(e.m.x[0]) && !e.d && e.l <= c.ilvl).sort((a, b) => b.l - a.l)[0];
const sceptre = (c, extra = []) => [/^\+2 to Level of all Minion Skills$/, /^Allies in your Presence deal \(35-44\)% increased Damage$/, /Light Radius|Mana Regeneration Rate/, /to Strength$/, ...extra].reduce((s, re) => c.with(s, line(c, re)), { r: 'R', mods: [] });

test('yêu cầu level của dòng được nâng bậc khớp 4 món thật trong game', () => {
  for (const [level, seen] of [[25, 9], [35, 13], [41, 16], [55, 21]]) assert.equal(upNeeds(level), seen);
});

test('nâng bậc vượt giới hạn item level: +2 Minion trên sceptre item level 30 thành +3', () => {
  const c = mk('Rattling Sceptre', 30, 25), s = sceptre(c), m = s.mods[0], n = nextTier(c, m); assert.match(n.m.x[0], /^\+3/); assert.equal(n.l, 55);
  const out = forge(c, s, [markOf(c, m, 'up')]).run(rngFrom(1)); assert.ok(out.mods.some(q => q.m === n.m && q.fr)); assert.equal(out.mods.length, 4);
});

test('vật liệu nào dùng được: item level 35, 64, và món đã Fractured', () => {
  assert.equal(markKit(mk('Rattling Sceptre', 35, 40)).up, 'Sanguar Resin'); assert.equal(markKit(mk('Rattling Sceptre', 36, 40)).up, null);
  assert.deepEqual(markKit(mk('Rattling Sceptre', 64, 60)).swap.map(q => q.n), ['Crimson Iron', 'Sanguine Iron', 'Sovereign Iron']); assert.deepEqual(markKit(mk('Rattling Sceptre', 65, 60)).swap.map(q => q.n), ['Sanguine Iron', 'Sovereign Iron']);
  assert.deepEqual(markKit(mk('Ruby', 82, 80)).swap.map(q => q.n), ['Raw Bloodstone']); assert.equal(markKit(mk('Rattling Sceptre', 64, 60)).blood.length, 0); assert.ok(markKit(mk('Rattling Sceptre', 65, 60)).blood[0].list.length);
  const c = mk('Rattling Sceptre', 30, 25, OWN), s = sceptre(c), locked = { ...s, mods: s.mods.map((m, i) => i ? m : { ...m, fr: 1 }) }; assert.equal(autoMarks(c, locked).length, 0); assert.ok(!c.actions(locked).some(a => a.id === 'forge'));
});

test('rèn: dòng mới cùng bên, bị khoá, dòng giữ lại không đổi; món Magic cũng rèn được', () => {
  const c = mk('Sekhema Sandals', 60, 62, OWN), st = [/increased Movement Speed$/, /to maximum Life$/, /to Fire Resistance$/, /to Intelligence$/].reduce((s, re) => c.with(s, line(c, re)), { r: 'R', mods: [] }), bad = st.mods[3], f = forge(c, st, [markOf(c, bad, 'swap0')]), r = rngFrom(2);
  for (let i = 0; i < 200; i++) { const o = f.run(r); assert.equal(o.mods.length, 4); assert.deepEqual(o.mods.filter(m => !m.fr).map(m => m.id), st.mods.slice(0, 3).map(m => m.id)); const n = o.mods.find(m => m.fr); assert.equal(n.s, bad.s); assert.ok(n.l <= 60); }
  const magic = { r: 'M', mods: [st.mods[3]] }, o = forge(c, magic, [markOf(c, magic.mods[0], 'swap0')]).run(r); assert.equal(o.r, 'M'); assert.equal(o.mods.length, 1); assert.ok(o.mods[0].fr);
});

test('dòng Desecrated đã đánh dấu thì món nhận thêm được một dòng xương', () => {
  const c = mk('Crescent Dagger', 82, 85, OWN, 'Monk'), junk = c.all.find(e => e.g === 'LocalColdDamage' && e.l < 10), s = { r: 'R', mods: [c.inst(line(c, /to \(\d+-\d+\) Fire Damage$/)), c.inst(junk, 'de')] };
  assert.ok(!c.actions(s).some(a => a.id.startsWith('bone'))); const a = c.actions(s).find(q => q.id === 'again'); assert.ok(a); const n = a.run(); assert.ok(n.mods.some(m => m.mk)); assert.ok(c.actions(n).some(q => q.id.startsWith('bone')), 'dùng xương lần hai'); assert.ok(c.actions(n).some(q => q.id === 'forge'), 'vẫn phải rèn');
  assert.equal(c.actions(n).find(q => q.id === 'forge').run(rngFrom(4)).mods.filter(m => m.fr).length >= 1, true);
});

test('món khoá hết chỉ còn một dòng rời: Chaos Orb chỉ trúng dòng đó', () => {
  const c = mk('Sekhema Sandals', 60, 62), id = c.ideal().slice(0, 5), s = { r: 'R', mods: [...id.map(e => c.inst(e, 'fr')), c.inst(c.dist({ r: 'R', mods: id.map(e => c.inst(e)) }, {}).list.sort((a, b) => a.sc - b.sc)[0])] }, a = c.actions(s).find(q => q.id === 'chaos0');
  assert.equal(a.rm.length, 1); assert.equal(a.rm[0].m, s.mods[5]); const r = rngFrom(6); for (let i = 0; i < 100; i++) assert.equal(a.run(r).mods.filter(m => m.fr).length, 5);
});

test('giá trị "đập tới khi ưng" khớp với đập thử thật', () => {
  const c = mk('Sekhema Sandals', 60, 62), d = c.dist({ r: 'R', mods: [] }, {}), cost = 0.8, W = untilGood(d, cost), r = rngFrom(8); let sum = 0; const N = 20000;
  for (let i = 0; i < N; i++) { let v = -1e9, n = 0; while (v < W && n < 5000) { v = c.draw({ r: 'R', mods: [] }, {}, r).sc; n++; } sum += v - cost * n; } assert.ok(Math.abs(sum / N - W) < 0.25, `${sum / N} khác ${W}`);
});

test('craft ngẫu nhiên hàng chục nghìn bước không bao giờ vượt luật game', () => {
  for (const [b, il, lv, cls] of [['Rattling Sceptre', 30, 28, 'Witch'], ['Sekhema Sandals', 60, 62, 'Witch'], ['Crescent Dagger', 82, 85, 'Monk'], ['Distorted Amulet', 33, 30, 'Witch'], ['Ruby', 82, 85, 'Witch']]) { const c = mk(b, il, lv, OWN, cls), r = rngFrom(3);
    for (let i = 0; i < 250; i++) { let s = { r: 'N', mods: [] }, times = 0; for (let k = 0; k < 14; k++) { const L = c.actions(s).filter(a => a.priced); if (!L.length) break; const a = L[Math.floor(r() * L.length)]; if (a.id === 'forge') times++; s = a.run(r); const cap = c.game.rules.caps(s.r, c.base), g = s.mods.filter(m => m.g[0] !== '#').map(m => m.g);
      for (const z of ['P', 'S']) assert.ok(s.mods.filter(m => m.s === z).length <= cap[z], `${b}: ${a.id} làm quá số ${z}`); assert.equal(new Set(g).size, g.length, `${b}: ${a.id} làm trùng nhóm`); assert.ok(times <= 1, 'rèn hai lần'); } } }
});

test('có sẵn vật liệu thì đồ làm ra tốt hơn rõ, cùng chi phí', () => {
  const a = simulate(mk('Rattling Sceptre', 32, 30), 60, 7), b = simulate(mk('Rattling Sceptre', 32, 30, OWN), 60, 7); assert.ok(b.score.p50 > a.score.p50 + 5, `${a.score.p50} -> ${b.score.p50}`);
});

test('lộ trình không bao giờ có hai lần rèn, và rèn là bước cuối', () => {
  for (const [b, il, lv] of [['Rattling Sceptre', 30, 28], ['Sekhema Sandals', 60, 62], ['Vile Robe', 82, 85]]) { const c = mk(b, il, lv, OWN), r = rngFrom(12);
    for (let i = 0; i < 60; i++) { let s = { r: 'R', mods: [] }; for (let k = 0; k < 2 + i % 4; k++) { const e = c.draw(s, {}, r); if (e) s = c.with(s, e); } const L = plan(c, s), at = L.findIndex(q => q.a.id === 'forge'); assert.ok(at < 0 || at === L.length - 1); } }
});

test('đọc món đang có dấu chưa rèn và yêu cầu level ghi trên món', () => {
  const t = 'Item Class: Sceptres\nRarity: Rare\nEntropy Cry\nRattling Sceptre\n--------\nSpirit: 138\n--------\nRequires: Level 21\n--------\nItem Level: 30\n--------\n{ Prefix Modifier "x" (Tier: 2) }\n+3 to Level of all Minion Skills (fractured)', it = parseItem(t, G, 'poe2'); assert.equal(it.req, 21);
  const q = parseItem(t.replace('+3 to Level of all Minion Skills (fractured)', '+2 to Level of all Minion Skills\nGreater Forgemark\nForgemark'), G, 'poe2'), ch = setLevel(newCharacter('poe2', 'Witch'), 30), x = prepare(G.poe2, ch, q, P.poe2), r = advise(x, q); assert.equal(q.marks.length, 2); assert.equal(r.marked, 2); assert.equal(r.mods.length, 1); assert.equal(r.needs, 21);
  const f = tryForge(x.ctx, x.st, []); assert.ok(f.mean > f.now, 'dấu đang chờ phải cho thêm dòng');
});

test('mọi nguyên liệu có giá trên chợ đều được giải thích ở Kho craft', () => {
  const W = new Gems(J('gems/poe2.json')), lineage = { has: n => !!W.get(n)?.li }; assert.ok(lineage.has("Mórrigan's Insight")); // support Lineage có giá nhưng không phải đồ craft
  for (const g of ['poe2', 'poe1']) { const runes = new Set((G[g].data.runes || []).map(r => r.n)), miss = Object.keys(snap[g].p).filter(n => !['Base', 'Bench'].includes(n) && !lineage.has(n) && !runes.has(n) && !entryOf(g, n) && !otherUse(g, n)); assert.deepEqual(miss, []); }
});

test('mẹo đã kiểm: kết luận ghi trong app khớp với phép tính', () => {
  const o = g => ({ game: G[g], ch: setLevel(newCharacter(g, 'Witch'), 85), P: P[g], div: snap[g].divine }), run = (g, id) => TRICKS[g].find(t => t.id === id).run(o(g));
  for (const g of ['poe2', 'poe1']) for (const t of TRICKS[g]) { const r = t.run(o(g)); assert.ok(r.say[0] && r.say[1] && r.rows.length, t.id); assert.ok(!/undefined|NaN|Infinity|\?/.test(JSON.stringify([r.say, r.rows])), `${t.id}: ${r.say[0]}`); }
  const two = run('poe2', 'twice').num; assert.ok(two.mark < two.plain * 0.75, 'dấu mới là thứ tiết kiệm chính'); assert.ok(two.king < two.mark && two.king > two.mark * 0.8, 'xương lần hai chỉ thêm chút ít'); assert.ok(two.light > two.plain);
  const e = run('poe1', 'exact').num; assert.ok(e.a > e.b && e.b / e.a > 0.97, 'item level 76 chỉ kém 75 chút xíu'); assert.ok(e.b > e.z);
  const s = run('poe2', 'sanct').num; assert.ok(Math.abs(s.up - s.down) < 1e-9); assert.ok(run('poe1', 'side').num.one > 0.99); for (const w of run('poe2', 'level').num) assert.ok(w.p > w.top);
  const q = lockCost(o('poe2'), 'Bone Wand', 64, /Level of all Spell Skills$/, 2, /increased Cast Speed$/, 20); assert.ok(q.lock(200) < q.plain(200), 'base đắt thì khoá sớm phải lời');
});
