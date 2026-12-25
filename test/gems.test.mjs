import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EXACT } from '../web/gem-vi-lines.js';
import { gemVi, skillVi } from '../web/gem-vi.js';
import { GROUPS, Gems, gemText, kindNames, matches } from '../web/gems.js';

const G = Object.fromEntries(['poe1', 'poe2'].map(g => [g, new Gems(JSON.parse(readFileSync(new URL(`../web/gems/${g}.json`, import.meta.url), 'utf8')))]));
const P2 = G.poe2, P1 = G.poe1, get = (w, ...n) => n.map(x => { const g = w.get(x); assert.ok(g, `không có gem ${x}`); return g; });
const near = (a, b, d = 0.011) => assert.ok(Math.abs(a - b) <= d, `${a} khác ${b}`);

test('mọi dòng support của hai game đều có tiếng Việt, không còn câu thừa', () => {
  const key = l => l.replace(/[+-]?\d[\d.,]*/g, '#').replace(/\+#/g, '#').toLowerCase(), used = new Set(), miss = [], LOOSE = process.env.LOOSE ? 12 : 0; // bản game mới do máy chủ tự dựng: câu chưa dịch hiện tiếng Anh, không vì thế mà chặn cả bản cập nhật
  for (const w of Object.values(G)) for (const s of w.supports) { assert.ok(s.l.length, `${s.n} không có dòng nào`); for (const l of s.l) { used.add(key(l)); const v = gemVi(l, w.game); if (!v) { miss.push(`${s.n}: ${l}`); continue; } assert.ok(!/[{}]|undefined|NaN|\?/.test(v), `${s.n}: ${v}`); } }
  const idle = Object.keys(EXACT).filter(k => !used.has(k)); if (LOOSE) { console.log('chưa dịch:', miss, 'câu thừa:', idle); assert.ok(miss.length <= LOOSE && idle.length <= 4 * LOOSE, miss.join('\n')); } else { assert.deepEqual(miss, []); assert.deepEqual(idle, []); }
  assert.equal(gemVi('Remnants from Supported Skills have 40% increased effect'), 'Remnant có tác dụng mạnh hơn 40%'); assert.match(gemVi('Minions from Supported Skills take 30% more Damage'), /nhận thêm 30% damage/);
  assert.match(gemVi('Supported Skills deal 20% more Damage with Hits against Enemies that are on Low Life', 'poe1'), /50% Life/); assert.equal(skillVi('Storm radius is 3 metres'), 'Bán kính bão: 3 m');
});
test('mỗi con số trong câu gốc của nhóm viết tay đều được dùng', () => {
  for (const [k, v] of Object.entries(EXACT)) { const n = (k.match(/#/g) || []).length, use = new Set([...v.matchAll(/\{(\d)\}/g)].map(m => +m[1])); for (const i of use) assert.ok(i >= 1 && i <= n, `${k} dùng {${i}}`); if (!/^\+?#? ?(to |supported spells echo)/.test(k)) assert.ok(use.size >= Math.min(n, 1), k); }
});
test('biểu thức loại skill đọc đúng thứ tự', () => {
  const has = new Set(['A', 'B']); assert.ok(matches(['A', 'C'], has)); assert.ok(!matches(['A', 'C', 'AND'], has)); assert.ok(matches(['A', 'C', 'NOT', 'AND'], has)); assert.ok(!matches([], has));
});
test('Remnant Resonance: gắn được cho skill tạo Remnant, gần như vô ích với Infusion', () => {
  const [m, fs, lb, fb, loy, rr, ab] = get(P2, 'Demon Magus', 'Firestorm', 'Living Bomb', 'Frost Bomb', 'Loyalty', 'Remnant Resonance', 'Abundant Remnants II');
  assert.ok(P2.fits(rr, lb).ok); assert.ok(P2.fits(rr, fb).ok); assert.equal(P2.fits(rr, fs).why, 'need'); assert.deepEqual(kindNames(P2.fits(rr, fs).types), ['tạo Remnant']);
  const c = P2.check(m, [fs, lb, fb, loy, rr]), r = c.sups.find(s => s.sup === rr); assert.deepEqual(r.on.map(j => j.skill.n), ['Living Bomb', 'Frost Bomb']); assert.ok(r.on.every(j => j.kind === 'useless')); assert.ok(c.warn.some(w => w[3] === rr && /trễ 5 giây/.test(w[1])));
  assert.ok(c.sups.find(s => s.sup === loy).self); assert.ok(!P2.check(m, [fs, lb, fb, loy, ab]).warn.length); assert.notEqual(P2.judge(rr, get(P2, 'Mana Remnants')[0]).kind, 'useless');
  const f = c.flow.find(x => x.r === 'fire'); assert.deepEqual([f.make.map(s => s.n), f.use.map(s => s.n)], [['Living Bomb'], ['Firestorm']]);
});
test('Demon Magus chỉ nhận Spell tự cast', () => {
  const [m] = get(P2, 'Demon Magus'); for (const n of ['Firestorm', 'Living Bomb', 'Frost Bomb', 'Elemental Weakness', 'Comet', 'Snap']) assert.ok(P2.holds(m, get(P2, n)[0]), n);
  for (const n of ['Raise Zombie', 'Grim Feast', 'Blasphemy', 'Lightning Arrow', 'Mana Remnants']) assert.ok(!P2.holds(m, get(P2, n)[0]), n);
  const top = P2.inside(m, get(P2, 'Firestorm')).slice(0, 5); assert.ok(top.every(t => t.feeds.length)); assert.ok(top.some(t => t.s.n === 'Living Bomb'));
});
test('mức tăng damage khớp với công cụ logic đã kiểm', () => {
  const up = (w, s, a) => w.power(get(w, a)[0], [get(w, s)[0]]).sure;
  near(up(P2, 'Concentrated Area', 'Firestorm'), 1.3); near(up(P2, 'Elemental Focus', 'Firestorm'), 1.25); near(up(P2, 'Pure Brutality', 'Earthquake'), 1.3); near(up(P2, 'Heavy Swing', 'Earthquake'), 1.215);
  near(up(P1, 'Brutality', 'Boneshatter'), 1.39); near(up(P1, 'Melee Physical Damage', 'Boneshatter'), 1.34, 0.02); near(up(P1, 'Multistrike', 'Boneshatter'), 1.41, 0.02);
});
test('support tắt mất nguồn sức mạnh của skill thì bị cảnh báo', () => {
  const [fs] = get(P2, 'Firestorm'), bad = P2.list(fs).filter(j => j.sup.l.some(l => /cannot consume .*Infusions/i.test(l))); assert.ok(bad.length); assert.ok(bad.every(j => j.notes.some(n => n[0] === 'bad')));
  assert.equal(P2.judge(get(P2, 'Lightning Exposure')[0], fs).kind, 'useless'); assert.equal(P2.judge(get(P2, 'Concentrated Area')[0], get(P2, 'Elemental Weakness')[0]).kind, 'useless'); assert.notEqual(P2.judge(get(P2, 'Aftershock II')[0], get(P2, 'Earthquake')[0]).kind, 'useless');
});
test('không gợi ý support đã bỏ khỏi game ở 1.0, đủ support mới', () => {
  for (const n of ['Alignment II', 'Bleed I', 'Poison II', 'Pin III', 'Remnant Potency III', 'Cold Penetration', "Brutus' Brain", "Catha's Brilliance", 'Volatility']) assert.equal(P2.get(n), null, n);
  get(P2, 'Abundant Remnants II', 'Elemental Penetration', 'Imminent Doom', 'Impaling Blade III', 'Puppet Master II', 'Vampirism', "Solerai's Spite", "Darktongue's Reproach");
});
test('gem trùng tên: lấy bản người chơi tự gắn được', () => { for (const n of ['Spark', 'Ember Fusillade', 'Decompose']) assert.ok(!get(P2, n)[0].set.has('Triggered'), n); assert.equal(new Set(P2.skills.map(s => s.n)).size, P2.skills.length); });
test('hai support cùng loại không gắn chung', () => {
  const [fs, a, b] = get(P2, 'Firestorm', 'Magnified Area I', 'Magnified Area II'); assert.ok(P2.check(fs, [a, b]).warn.some(w => /cùng loại/.test(w[1]))); assert.ok(!P2.check(fs, [a]).warn.length);
});
test('gợi ý ô trống không kèm tác hại đã biết và không trùng loại', () => {
  for (const [w, n] of [[P2, 'Firestorm'], [P2, 'Lightning Arrow'], [P2, 'Raise Zombie'], [P1, 'Boneshatter'], [P1, 'Spark']]) { const [s] = get(w, n), parts = []; while (parts.length < 5) { const g = w.suggest(s, parts, 1).list[0]; if (!g) break; parts.push(g.sup); } assert.equal(parts.length, 5, n); assert.equal(w.check(s, parts).warn.length, 0, n); assert.ok(w.power(s, parts).sure > 1.8, n); }
  const [m, fs] = get(P2, 'Demon Magus', 'Firestorm'); assert.equal(P2.suggest(m, [fs]).on, fs); assert.equal(P2.suggest(m, []).on, null);
});
test('mọi skill của hai game đều chấm được, không có số hỏng', () => {
  for (const w of Object.values(G)) for (const s of w.skills) for (const j of w.list(s)) { assert.ok(GROUPS[j.kind], j.kind); assert.ok(Number.isFinite(j.p.sure) && j.p.sure >= 0 && j.p.sure < 4 && j.p.max < 6 && (j.p.max >= 0.5 || j.kind === 'useless' || /totem|trap|mine/i.test(j.sup.n) || j.sup.n === 'Earthbreaker'), `${s.n} + ${j.sup.n}: ${j.p.sure}..${j.p.max}`); for (const n of j.notes) assert.ok(!/undefined|NaN/.test(n[1] + n[2]), n[1]); }
});
test('đọc gem copy từ game', () => {
  assert.deepEqual(gemText('Item Class: Support Gems\r\nRarity: Gem\r\nRemnant Resonance\r\n--------\r\nSupport, Remnant\r\nLevel: 1'), { name: 'Remnant Resonance', level: 1 }); assert.deepEqual(gemText('Rarity: Gem\nDemon Magus\n--------\nMeta\nLevel: 14 (Max)'), { name: 'Demon Magus', level: 14 });
  assert.deepEqual(gemText('Item Class: Uncut Support Gems\nRarity: Currency\nUncut Support Gem (Level 4)\n--------'), { name: 'Uncut Support Gem', level: 4, uncut: 'support' }); assert.equal(gemText('Item Class: Uncut Skill Gems\nRarity: Currency\nUncut Skill Gem\n--------\nLevel: 19').level, 19);
  assert.equal(gemText('Item Class: Rings\nRarity: Rare\nDoom Loop'), null); assert.equal(gemText('Item Class: Stackable Currency\nRarity: Currency\nChaos Orb'), null); assert.equal(gemText('Item Class: Jewels\nRarity: Magic\nEmerald'), null);
  assert.equal(P1.get('Multistrike Support').n, 'Multistrike'); assert.equal(P1.get('Superior Fireball').n, 'Fireball'); assert.equal(P2.get('không có'), null);
});
test('gem chưa cắt: chỉ gợi ý support trong bậc cắt được', () => { const [fs] = get(P2, 'Firestorm'); for (const t of [1, 2, 3, 4, 5]) { const L = P2.suggest(fs, [], 4, t).list; assert.ok(L.length, t); assert.ok(L.every(q => q.sup.T <= t)); } });
test('support biến skill thành totem, trap hay mine không bị gọi là vô ích', () => {
  const T = P1.supports.filter(s => ['SummonsTotem', 'Trapped', 'RemoteMined'].some(t => s.a.includes(t))); assert.ok(T.length >= 5); let n = 0;
  for (const s of T) for (const k of P1.skills) if (P1.fits(s, k).ok) { const j = P1.judge(s, k); assert.notEqual(j.kind, 'useless', `${s.n} trên ${k.n}`); assert.ok(j.notes.some(q => /Đổi cách đánh/.test(q[1]))); n++; }
  assert.ok(n > 100); const [totem, burst] = get(P1, 'Spell Totem', 'Storm Burst'); assert.ok(!P1.check(burst, [totem]).warn.some(w => /vô ích/.test(w[1])));
});
