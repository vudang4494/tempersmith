// Trang Dựng từ số 0: lọc, xếp, gom món giống nhau, và kho build gom mảnh cho bản web.
import { test } from 'node:test'; import assert from 'node:assert/strict';
globalThis.window ??= {}; globalThis.document ??= { documentElement: { dataset: {} }, addEventListener() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { counts, large, models, pack, picks, shown } = await import('../web/new-ui.js'), { shard } = await import('../web/build-data.js'), { S } = await import('../web/common.js'); S.lang = 'vi';
const b = (n, asc, dps, x = {}) => ({ n, asc, cls: 'Witch', dps, tough: 1e4, score: Math.log(dps), cost: 5, tags: ['spell'], uni: [], main: [n], notes: [], ...x });
const L = [b('Spark', 'Hierophant', 4e6, { uni: ['Void Battery'] }), b('Fireball', 'Elementalist', 2e6, { cost: 0, uni: ['Void Battery', 'Void Battery'] }), b('Cyclone', 'Slayer', 1e6, { tags: ['attack', 'melee'], tough: 9e4 }), b('Spark', 'Inquisitor', 1e5, { mine: true })], V = { find: '', style: '', asc: '', sort: 'score' };
test('tìm theo skill, ascendancy hay Unique; bản tự dựng luôn đứng đầu', () => {
  assert.deepEqual(shown(L, V).map(x => x.asc), ['Inquisitor', 'Hierophant', 'Elementalist', 'Slayer']); assert.deepEqual(shown(L, { ...V, find: 'spark hiero' }).map(x => x.asc), ['Hierophant']); assert.equal(shown(L, { ...V, find: 'void battery' }).length, 2);
  assert.deepEqual(shown(L, { ...V, style: 'melee' }).map(x => x.n), ['Cyclone']); assert.equal(shown(L, { ...V, sort: 'tough' })[1].n, 'Cyclone'); assert.equal(shown(L, { ...V, sort: 'cost' })[1].n, 'Fireball');
});
test('gợi ý: vài build, mỗi build một lý do, không trùng skill hay ascendancy', () => {
  const N = ['Arc', 'Spark', 'Bane', 'Cyclone', 'Cleave', 'Raise Zombie', 'Holy Flame Totem', 'Ice Nova', 'Ice Nova of Frostbolts'], A = ['Hierophant', 'Inquisitor', 'Occultist', 'Slayer', 'Champion', 'Necromancer', 'Chieftain', 'Elementalist', 'Assassin'], M = N.map((n, i) => b(n, A[i], (9 - i) * 1e6, { score: 30 - i, tough: 1e4 + i * 2000, tags: i === 5 ? ['minion', 'spell'] : i === 6 ? ['totem', 'spell'] : i === 3 || i === 4 ? ['attack'] : ['spell'], uni: i % 2 ? ['Headhunter'] : [], ...(i === 5 && { minions: 8 }) }));
  const P = picks(M); assert.ok(P.length >= 5 && P.length <= 7); assert.equal(P[0].b.n, 'Arc'); assert.equal(P.find(p => p.why === 'minion').b.n, 'Raise Zombie'); assert.equal(new Set(P.map(p => p.b.asc)).size, P.length); assert.equal(new Set(P.map(p => p.b.n.split(' of ')[0])).size, P.length); assert.deepEqual(picks([]), []);
  // build chịu dưới mức đòn boss map cần có, hay damage quá thấp, thì không được gợi ý dù điểm cao
  const Q = picks(M.concat(M.map((x, i) => ({ ...x, n: `${x.n} B`, asc: `${x.asc} B`, hits: 2.6 }))).map((x, i) => i < M.length ? { ...x, hits: 1.8, score: 99 } : x)); assert.ok(Q.length > 0 && Q.every(p => p.b.hits === 2.6 && p.b.dps >= 2.5e6), JSON.stringify(Q.map(p => [p.b.n, p.b.hits])));
});
test('jewel giống hệt nhau gom lại, vũ khí đứng đầu', () => {
  const J = s => ({ slot: s, name: 'Rare Jewel', base: 'Crimson Jewel', lines: ['a'] }), G = pack([{ slot: 'Belt', name: 'x', base: 'y', lines: [] }, J('Jewel 1'), J('Jewel 2'), { slot: 'Weapon 1', name: 'w', base: 'w', lines: [] }, { slot: 'Flask 1', name: 'f', base: 'f', lines: [] }]);
  assert.deepEqual(G.map(x => [x.slot, x.n]), [['Weapon 1', 1], ['Belt', 1], ['Jewel 1', 2], ['Flask 1', 1]]);
});
test('nói rõ damage đếm những gì', () => { assert.equal(counts(b('x', 'y', 1)), 'Tính trên Pinnacle Boss.'); assert.match(counts(b('x', 'y', 1, { notes: ['rage', 'totem'], totems: 3, minions: 8 })), /Rage, 8 minion cùng đánh, 3 totem\.$/); assert.equal(large(1.084e9), '1.08 tỷ'); assert.equal(large(18.4e6), '18.4 triệu'); });
test('mảnh kho build luôn từ 0 đến 15', () => { for (const f of ['SkillGemCyclone', 'A', '']) assert.ok(shard(f) >= 0 && shard(f) < 16); });
test('khuôn để dựng lại: đúng ascendancy muốn chơi, cùng kiểu skill, build của chính skill đó đứng trước', () => {
  const M = [{ ...b('Arc', 'Hierophant', 9e6), id: 'arc' }, { ...b('Spark', 'Hierophant', 1e6), id: 'spark' }, { ...b('Cyclone', 'Hierophant', 9e7, { tags: ['attack'] }), id: 'cy' }, { ...b('Bane', 'Occultist', 2e6), id: 'bane' }], me = { ...b('Spark', 'Inquisitor', 1), id: 'spark' };
  assert.deepEqual(models(M, me, 'Hierophant').map(x => x.id), ['spark', 'arc']); assert.deepEqual(models(M, me, 'Slayer'), []); assert.deepEqual(models(M, me, '').map(x => x.id), ['spark', 'arc', 'bane']);
});
