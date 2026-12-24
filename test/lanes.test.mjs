// Chia việc cho nhiều bộ máy: kết quả phải y hệt khi làm một mình, và bộ máy phụ hỏng thì không mất phần nào.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { crew, share, spread } from '../web/lanes.js'; import { lua, unpack } from '../web/lua.js';
const raw = p => readFileSync(new URL(p, import.meta.url)), W = '../web/engine/';
test('chia đều, giữ thứ tự, không bỏ sót', () => { assert.deepEqual(share([1, 2, 3, 4, 5, 6, 7], 3), [[1, 2, 3], [4, 5], [6, 7]]); assert.deepEqual(share([1], 4), [[1]]); assert.deepEqual(share([], 3), []); for (let n = 1; n < 30; n++) for (let k = 1; k < 6; k++) assert.deepEqual(share([...Array(n).keys()], k).flat(), [...Array(n).keys()]); });
test('máy ít RAM thì chạy ít bộ máy, không bao giờ quá bốn', () => { assert.equal(crew(16, 4), 2); assert.equal(crew(1, 8), 1); assert.equal(crew(4, 8), 3); assert.equal(crew(32, 8), 4); });
test('gộp kết quả đúng thứ tự; bộ máy phụ chết giữa chừng thì bộ máy chính làm thay', async () => {
  const self = async (op, a) => a.list.map(x => x * 2), good = { ask: self }, dead = { ask: async () => { throw new Error('chết'); } }, L = [...Array(11).keys()]; for (const W of [[], [good], [good, dead, good]]) { const f = spread(self, () => W); assert.deepEqual(await f('try', { list: L }), L.map(x => x * 2)); assert.equal(f.n, W.length + 1); }
  let one = 0; const f = spread(async () => { one++; return 'gốc'; }, () => [good]); assert.equal(await f('all', { list: [1, 2] }), 'gốc'); assert.equal(one, 1); // việc làm nhân vật thay đổi thì không chia
});
test('bản sao của bộ máy đang mở nhân vật ra đúng số của bộ máy gốc', async () => {
  const wasm = raw(W + 'lua.wasm'), A = await lua(wasm, unpack(new Uint8Array(gunzipSync(raw(W + 'poe2.pack'))))); A.run(raw(W + 'boot.lua'), '=boot'); A.run(raw(W + 'advise.lua'), '=advise'); const ask = (L, op, a = {}) => L.call('advise', JSON.stringify({ op, ...a })), info = JSON.parse(ask(A, 'load', { xml: raw('witch.xml').toString() })), q = { list: Object.keys(info.gear).map(slot => ({ slot, empty: true })) };
  const im = A.image(), B = await lua(wasm, () => null, () => {}, im), want = ask(A, 'try', q); assert.equal(ask(B, 'try', q), want);
  const bytes = new Uint8Array(im.mem), stream = new ReadableStream({ start(c) { for (let i = 0; i < bytes.length; i += 9_000_001) c.enqueue(bytes.subarray(i, i + 9_000_001)); c.close(); } }), C = await lua(wasm, () => null, () => {}, { stream, size: bytes.length, sp: im.sp }); assert.equal(ask(C, 'try', q), want);
  await assert.rejects(lua(wasm, () => null, () => {}, { stream: new Blob([new Uint8Array(10)]).stream(), size: bytes.length, sp: im.sp }), /bị hỏng/);
});
