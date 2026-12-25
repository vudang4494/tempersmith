import assert from 'node:assert/strict'; import test from 'node:test';
import { Memo, recall } from '../web/memo.js'; import { Guess } from '../web/prior.js'; import { two, pickText, wrap } from '../web/words.js';
const fake = () => { let n = 0; const f = async (op, a) => { if (op === 'uniques') { n += a.names.length; return a.names.flatMap(x => x === 'none' ? [] : [{ name: x, key: `${x},base` }]); } n += (a.list || [1]).length; return a.list.map(x => ({ dps: x.v * 1.23456789012, Life: x.v, ...(a.fast && { fast: 1 }) })); }; Object.defineProperty(f, 'n', { get: () => 3 }); return [f, () => n]; };
test('hỏi lại thì không phải tính lại, kể cả sau khi cất rồi mở', async () => {
  const [f, n] = fake(), shelf = new Map(), store = { get: async k => shelf.get(k) ?? null, put: async (k, v) => { shelf.set(k, v); } }; let M = new Memo('a', store); const ask = recall(f, () => M); assert.equal(ask.n, 3);
  const one = await ask('try', { list: [{ v: 1 }, { v: 2 }] }); assert.equal(n(), 2); one[0].Life = 99; // sửa kết quả không được làm hỏng bảng nhớ
  const again = await ask('try', { list: [{ v: 2 }, { v: 3 }, { v: 1 }] }); assert.equal(n(), 3); assert.deepEqual(again.map(r => r.Life), [2, 3, 1]);
  await ask('try', { list: [{ v: 1 }], fast: true }); assert.equal(n(), 4, 'đo nhanh và đo đủ là hai câu khác nhau'); await ask('try', { list: [{ v: 1 }], fast: false }); assert.equal(n(), 4);
  await ask('uniques', { names: ['x', 'none'] }); await ask('uniques', { names: ['none', 'x'] }); assert.equal(n(), 6, 'tên không có món nào cũng nhớ là không có');
  await M.save(); M = Memo.unpack(await store.get('a'), 'a', store); const back = await ask('try', { list: [{ v: 1 }, { v: 2 }] }); assert.equal(n(), 6); assert.ok(Math.abs(back[1].dps - 2 * 1.23456789012) < 1e-6);
  M = new Memo('b', store); await ask('try', { list: [{ v: 1 }] }); assert.equal(n(), 7, 'nhân vật khác thì tính riêng'); M = null; await ask('try', { list: [{ v: 1 }] }); assert.equal(n(), 8);
});
test('kết quả về sau khi đã đổi nhân vật không lọt vào bảng nhớ mới', async () => {
  let go; const gate = new Promise(r => { go = r; }), A = new Memo('a'), B = new Memo('b'); let M = A; const ask = recall(async (op, a) => { await gate; return a.list.map(x => ({ Life: x.v })); }, () => M), p = ask('try', { list: [{ v: 1 }] }); M = B; go(); await p; assert.equal(A.at.size + B.at.size, 0);
});
test('đoán món hứa hẹn: nhân vật là pha trộn của hai build mẫu', () => {
  // 40 món, 6 build mẫu; nhân vật mới bằng 0,7 lần build 1 cộng 0,3 lần build 4
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, refs = 6, k = {}, truth = {}; for (let i = 0; i < 40; i++) { const v = Array.from({ length: refs * 2 }, () => Math.round((rnd() - 0.3) * 80)); k[`u|m${i}|0|Ring 1`] = v; truth[`u|m${i}|0|Ring 1`] = [0.7 * v[2] + 0.3 * v[8], 0.7 * v[3] + 0.3 * v[9]]; }
  const G = new Guess({ refs, k }, [...Object.keys(k), 'u|moi|0|Ring 1']), done = new Set(), go = L => L.forEach(x => { done.add(x); G.tell(x, truth[x]); }); go(G.probes(10)); go(G.next(8, (_, d, t) => 0.35 * d + 0.65 * t));
  const best = Object.keys(k).sort((a, b) => 0.35 * truth[b][0] + 0.65 * truth[b][1] - 0.35 * truth[a][0] - 0.65 * truth[a][1]).slice(0, 5); assert.ok(best.filter(x => done.has(x)).length >= 4); assert.ok(G.rank('u|moi|0|Ring 1') > G.rank(best[0]), 'món chưa có trong bảng thì thử trước'); G.drop(Object.keys(k).find(x => !done.has(x))); G.next(3, (_, d) => d);
});
test('lời báo hai thứ tiếng', () => { const e = new Error(two('hỏng', 'broken')); assert.equal(pickText(e, 'vi'), 'hỏng'); assert.equal(pickText(e, 'en'), 'broken'); assert.equal(pickText('plain', 'en'), 'plain'); assert.equal(pickText(wrap('không mở được', 'could not open', e), 'en'), 'could not open: broken'); });
