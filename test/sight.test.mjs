// Bộ đọc nhãn loot: tìm đúng nhãn trên cảnh giả, không nhận nhầm tên, và giá đúng.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FLOOR, scene } from '../ci/scene.mjs';
import { Sight } from '../web/sight.js';
import { NEAR, appraise, brown, grade, merge, names, spot } from '../web/loot.js';

const J = f => JSON.parse(readFileSync(new URL(`../web/${f}`, import.meta.url))), glyphs = J('glyphs.json'), snap = g => J('prices.json')[g], list = g => names(snap(g), J(`data/${g}.json`).bases.map(b => b.n), J('market.json')[g]?.ids);
const eyes = new Map(), eye = g => eyes.get(g) || eyes.set(g, new Sight(glyphs, list(g))).get(g);
const read = (g, labels, o = {}) => { const s = scene(labels, o); return { s, got: eye(g).read(s.D, s.W, s.H) }; }, say = r => r.q > 1 ? `${r.q}x ${r.n}` : r.n;

test('đọc đúng mọi nhãn trên cảnh giả, ở bốn cỡ màn hình', () => {
  for (const [W, H] of [[1280, 720], [1920, 1080], [2560, 1440], [3440, 1440]]) {
    const L = FLOOR(W, H), { got } = read('poe2', L, { W, H, seed: W }); assert.deepEqual(got.map(say).sort(), L.map(b => b.t).sort(), `${W}x${H}`);
    for (const b of L) { const r = got.find(x => say(x) === b.t); assert.ok(Math.abs(r.x + r.w / 2 - b.x - b.w / 2) < 6 && Math.abs(r.y + r.h / 2 - b.y - b.h / 2) < 6, `${b.t} lệch chỗ`); }
  }
});
test('các tên chỉ khác một chữ số không bị lẫn', () => {
  const T = ['Uncut Skill Gem (Level 18)', 'Uncut Skill Gem (Level 19)', 'Uncut Skill Gem (Level 20)', 'Uncut Spirit Gem (Level 19)', 'Uncut Support Gem (Level 4)', 'Greater Exalted Orb', 'Perfect Exalted Orb', 'Exalted Orb', 'Greater Regal Orb', 'Regal Orb'], L = T.map((t, i) => ({ t, x: 200 + i % 2 * 800, y: 80 + (i >> 1) * 170, px: 34, style: ['solid', 'rim', 'plain'][i % 3] }));
  const { got } = read('poe2', L, { beams: 0, seed: 5 }); assert.deepEqual(got.map(say).sort(), T.slice().sort());
});
test('PoE1: orb, essence, chồng hai chữ số', () => {
  const have = new Set(list('poe1')), T = ['Chaos Orb', 'Divine Orb', 'Orb of Regret', 'Exalted Orb', 'Deafening Essence of Woe', 'Deafening Essence of Greed'].filter(t => have.has(t)); assert.ok(T.length >= 5);
  const L = T.map((t, i) => ({ t: i === 1 ? `12x ${t}` : t, x: 300 + i % 2 * 600, y: 150 + (i >> 1) * 200, px: 30, style: i % 2 ? 'plain' : 'solid' })), { got } = read('poe1', L, { beams: 2, seed: 9 }); assert.deepEqual(got.map(say).sort(), L.map(b => b.t).sort());
});
test('chữ lạ và cảnh trống thì không đoán bừa', () => {
  assert.deepEqual(read('poe2', [], { seed: 3 }).got, []); const L = ['Pearl Ring of Eviction', 'Behemoth Guide', 'Doom Shelter', 'Vudang Was Here', 'Exalted Chicken'].map((t, i) => ({ t, x: 300, y: 120 + i * 150, px: 34, style: i % 2 ? 'solid' : 'plain' }));
  assert.deepEqual(read('poe2', L, { seed: 4 }).got.map(say), []);
});
test('đọc theo từng khúc ngang rồi gộp thì giống đọc cả ảnh', () => {
  const W = 1920, H = 1080, L = FLOOR(W, H), s = scene(L, { W, H, seed: 8 }), lap = 76, parts = [0, 1, 2].map(i => { const a = Math.max(0, Math.floor(H * i / 3) - (i ? lap : 0)), b = Math.min(H, Math.floor(H * (i + 1) / 3) + (i < 2 ? lap : 0)); return eye('poe2').read(s.D.slice(a * W * 4, b * W * 4), W, b - a, { tall: H }).map(r => ({ ...r, y: r.y + a })); });
  assert.deepEqual(merge(parts).map(say).sort(), L.map(b => b.t).sort());
});
test('giá: chồng nhân số lượng, Unique chưa giám định thì nêu khoảng giá, món không có giá thì bỏ', () => {
  const P = { divine: 100, p: { 'Chaos Orb': 6, 'Divine Orb': 99 }, u: { 'Rich, Heavy Belt': [5000, 9], 'Poor, Heavy Belt': [2, 40], 'Lone, Ruby Ring': [30, 3] } }, U = [175, 96, 37], f = (n, o = {}) => ({ n, q: 1, x: 0, y: 0, w: 9, h: 9, color: [10, 10, 10], ...o });
  const R = appraise([f('Chaos Orb', { q: 3 }), f('Divine Orb'), f('Heavy Belt', { color: U }), f('Heavy Belt'), f('Ruby Ring', { color: U }), f('Lone'), f('Waypoint')], P);
  assert.deepEqual(R.map(x => [x.n, x.kind, x.total]), [['Chaos Orb', 'stack', 18], ['Divine Orb', 'stack', 99], ['Heavy Belt', 'maybe', 2], ['Ruby Ring', 'unique', 30], ['Lone', 'unique', 30]]);
  assert.deepEqual([R[2].low, R[2].each, R[2].of, R[2].names[0], R[3].few], [2, 5000, 2, 'Rich', true]); assert.deepEqual(R.map(x => grade(x, 100)), [2, 3, 3, 2, 2]); assert.ok(NEAR < 1);
});
test('màu chữ Unique không lẫn với các độ hiếm khác', () => { for (const c of [[175, 96, 37], [255, 128, 64]]) assert.ok(brown(c), c); for (const c of [[200, 200, 200], [136, 136, 255], [255, 255, 119], [170, 158, 130], [27, 162, 155], [20, 8, 4], [214, 176, 122], [201, 28, 28]]) assert.ok(!brown(c), c); });
test('thẻ giá không đè lên nhãn hay thẻ khác và không ra ngoài màn hình', () => {
  const W = 1920, H = 1080, all = [], put = []; for (let i = 0; i < 12; i++) all.push({ x: 300 + i * 37, y: 200 + i * 50, w: 220, h: 48 }); all.push({ x: 1720, y: 900, w: 195, h: 48 }, { x: 5, y: 5, w: 180, h: 40 });
  for (const b of all) { const r = spot(b, 110, 34, W, H, all, put); assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= W && r.y + r.h <= H); for (const o of [...all, ...put]) assert.ok(!(r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h - 2 && r.y + r.h > o.y + 2), 'đè lên nhau'); put.push(r); }
});
test('danh sách tên có đủ món của sàn, Unique và base', () => { const L = new Set(list('poe2')); for (const n of ['Divine Orb', 'Heavy Belt', 'Uncut Skill Gem (Level 19)', 'Waypoint']) assert.ok(L.has(n), n); assert.ok(!L.has('Bench') && !L.has('Base')); assert.ok(eye('poe2').all.length >= L.size * 0.99, 'thiếu chữ trong phông'); });
