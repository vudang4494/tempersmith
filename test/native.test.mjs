// Dẫn đường trong game: file cho Build Planner của PoE2 phải đúng định dạng GGG công bố và chỉ dùng tên có thật trong game; phần thưởng campaign phải khớp dữ liệu game.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
import { lua, unpack } from '../web/lua.js';
globalThis.window ??= {}; globalThis.document ??= { documentElement: { dataset: {} }, addEventListener() {}, createElement: () => ({ getContext: () => ({ measureText: () => ({ width: 0 }) }) }) }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { planFile, pointNote } = await import('../web/native.js'), { BOONS, boonsLeft, keyOfBoon } = await import('../web/boons.js');
const raw = p => readFileSync(new URL(p, import.meta.url)), L = await lua(raw('../web/engine/lua.wasm'), unpack(new Uint8Array(gunzipSync(raw('../web/engine/poe2.pack'))))); for (const f of ['boot', 'advise']) L.run(raw(`../web/engine/${f}.lua`), `=${f}`);
const ask = (op, a = {}) => JSON.parse(L.call('advise', JSON.stringify({ op, ...a }))), info = ask('load', { xml: raw('knight.xml').toString(), penalty: -60 }), r = ask('ids'), ids = { nodes: new Map(r.nodes), gems: new Map(r.gems), asc: new Map(r.asc) }, names = new Map(ask('names').map(n => [n.i, n]));

test('mọi điểm passive, gem và ascendancy của nhân vật đều có tên riêng của game', () => {
  const on = [...names.values()].filter(n => n.on); assert.ok(on.length > 50); assert.deepEqual(on.filter(n => !ids.nodes.has(n.i)).map(n => n.n), []); assert.ok(ids.asc.get(info.asc), info.asc);
  const G = info.skills.filter(s => !s.given).flatMap(s => s.gems.map(g => g.name)); assert.ok(G.length > 5); assert.deepEqual(G.filter(n => !ids.gems.has(n)), []); for (const id of ids.gems.values()) assert.match(id, /^Metadata\/items\/Gems?\/\w+$/i);
});
const point = (i, n, level, more = {}) => ({ i, n, level, name: 'Điểm {lạ}', k: 's', set: null, attr: null, goal: 'Đích', main: false, drop: [], dmg: 0.2, tough: 0, ...more });
test('file đúng định dạng: điểm lấy ngay thì hiện luôn, điểm sau chỉ hiện khi tới level', () => {
  const free = [...names.values()].filter(n => !n.on && !n.asc && ids.nodes.has(n.i)).slice(0, 3).map(n => n.i), own = [...names.values()].filter(n => n.on && !n.quest).map(n => [n.i, n.set || 0]), skill = info.skills.find(s => s.gems.some(g => g.support)), sup = skill.gems.filter(g => g.support)[0].name, uncut = [...ids.gems].find(([n, id]) => /SupportGem/.test(id) && n !== sup)[0];
  const F = planFile({ who: 'Tên', level: 60, asc: info.asc, own, path: { free: 1, up: [], list: [point(free[0], 1, 60), point(free[1], 2, 61, { set: 1 }), point(free[2], 3, 62)] }, ids, flip: 2,
    skills: [{ name: skill.name, sup: [{ n: sup, to: { n: uncut, dmg: '+4%' } }], miss: [] }, { name: 'Không có gem này', sup: [], miss: [] }], slots: [{ p: 'Weapon 1', it: {}, rank: 1, look: [{ raw: '+(1-2) to maximum Life' }] }, { p: 'Weapon 2', it: {}, look: [{ raw: 'x' }] }, { p: 'Helmet', it: null, look: [], want: { uni: true, name: 'Goldrim' } }, { p: 'Belt', it: {}, held: true, look: [{ raw: 'x' }] }] });
  assert.equal(F.name, 'Tempersmith'); assert.equal(F.passives.length, own.length + 3); const P = F.passives.slice(-3); assert.equal(P[0].id, ids.nodes.get(free[0])); assert.equal(P[0].level_interval, undefined); assert.deepEqual(P[1].level_interval, [61, 100]); assert.equal(P[1].weapon_set, 2, 'set đang đánh là II nên phải ghi set thật trong game'); assert.ok(F.passives.every(p => typeof p === 'string' || typeof p.id === 'string'));
  assert.equal(F.skills.length, 1); assert.equal(F.skills[0].support_skills[0].id, ids.gems.get(uncut)); assert.deepEqual(F.inventory_slots.map(x => x.inventory_id), ['Weapon2', 'Offhand2', 'Helm1']); assert.equal(F.inventory_slots[2].unique_name, 'Goldrim');
  for (const s of JSON.stringify(F).matchAll(/"additional_text":"((?:[^"\\]|\\.)*)"/g)) { const t = JSON.parse(`"${s[1]}"`), open = (t.match(/\{/g) || []).length; assert.equal(open, (t.match(/\}/g) || []).length, t); assert.equal(open, (t.match(/<\w+>/g) || []).length, t); }
});
test('điểm vừa có thêm vừa nằm trong cây thì chỉ ghi một lần', () => { const i = [...names.values()].find(n => n.on && ids.nodes.has(n.i)).i, F = planFile({ own: [[i, 0]], path: { free: 1, up: [], list: [point(i, 1, 1)] }, ids }); assert.equal(F.passives.length, 1); assert.ok(F.passives[0].additional_text); });
test('chữ ở điểm passive: lấy ngay, hay còn mấy level nữa', () => { assert.match(pointNote(point(1, 1, 60), 1), /Take now/); assert.match(pointNote(point(1, 4, 63), 1), /Point 4 from here, level 63/); assert.match(pointNote(point(1, 1, 60, { attr: 'Strength', name: '+5 Strength' }), 1), /Choose Strength/); assert.match(pointNote(point(1, 1, 60, { drop: ['A', 'B'] }), 1), /Refund first: A, B/); });
test('phần thưởng campaign: đúng khu, đúng chỉ số trong file game, đủ 24 điểm passive', () => {
  const A = JSON.parse(raw('../web/areas/poe2.json')).areas; assert.equal(new Set(BOONS.map(keyOfBoon)).size, BOONS.length); assert.equal(BOONS.filter(b => /Passive Skill Points/.test(b.get)).length, 12);
  for (const b of BOONS) { assert.equal(A[b.z]?.a, b.a, b.z); if (!b.node) continue; const n = names.get(b.node); assert.ok(n?.quest, String(b.node)); if (!b.pick) assert.deepEqual(n.sd, [b.get]); }
});
test('phần thưởng đã lấy: đọc từ cây, hoặc người chơi đánh dấu; mã không ghi thì không đoán', () => {
  const on = new Map(BOONS.filter(b => b.node).slice(0, 4).map(b => [b.node, { on: true }])), all = boonsLeft(null, []); assert.equal(all.length, BOONS.length); assert.ok(all.every(b => !b.sure)); const some = boonsLeft(on, ['crowbell']); assert.equal(some.length, BOONS.length - 5); assert.ok(some.filter(b => b.node).every(b => b.sure)); assert.ok(some.filter(b => !b.node).every(b => !b.sure));
});
