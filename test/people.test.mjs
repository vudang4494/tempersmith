// Nhiều người, nhiều nhân vật: ai cũng tự đưa nhân vật của mình vào bằng mã, link hay file, và mang danh sách sang máy khác.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { decode, encode, looksLikeCode, read } from '../web/pob.js';
globalThis.window ??= {}; globalThis.document ??= { documentElement: { dataset: {} }, addEventListener() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {} }; const web = p => new URL(`../web/${p}`, import.meta.url), real = globalThis.fetch;
globalThis.fetch = async p => { const f = String(p); try { return new Response(readFileSync(web(f))); } catch { return new Response('', { status: 404 }); } };
const C = await import('../web/common.js'), A = await import('../web/add-ui.js'); await C.load(); const xml = f => readFileSync(new URL(f, import.meta.url), 'utf8');

test('file .xml thành mã ngắn rồi đọc lại vẫn nguyên', async () => { const x = xml('witch.xml').trim(), c = await encode(x); assert.ok(looksLikeCode(c) && c.length < x.length); assert.equal(await decode(c), x); });
test('lần đầu mở: một người trống; nhân vật thật đầu tiên thay chỗ người trống', async () => {
  assert.equal(C.S.chars.length, 1); assert.ok(C.S.chars[0].blank); await A.take(xml('elementalist.xml')); assert.equal(C.S.chars.length, 1); assert.equal(C.char().game, 'poe1'); assert.ok(looksLikeCode(C.char().code));
  await A.take(await encode(xml('witch.xml'))); assert.equal(C.S.chars.length, 2); assert.equal(C.char().game, 'poe2');
});
test('nhân vật mẫu dùng được ngay', async () => { const s = JSON.parse(readFileSync(web('samples.json'))); assert.equal(read(s.poe1).game, 'poe1'); assert.equal(read(s.poe2).game, 'poe2'); });
test('lưu danh sách rồi nạp ở máy khác: đủ người, không trùng, không ghi đè', async () => {
  const t = A.packAll(), n = JSON.parse(t).chars.length; assert.equal(n, 2); assert.ok(!/"plans"|"deaths"/.test(t)); await assert.rejects(async () => A.takeAll(t)); C.S.chars = []; C.S.cur = null; C.ensure(); assert.match(await A.take(t), /2/); assert.equal(C.S.chars.length, 2); assert.ok(!C.S.chars.some(c => c.blank)); assert.equal(new Set(C.S.chars.map(c => c.id)).size, 2);
  assert.throws(() => A.takeAll('{"tempersmith":1,"chars":[{"game":"poe9","code":"x"}]}')); assert.throws(() => A.takeAll('{"tempersmith":1'));
});
test('dán nhầm thì nói rõ, link lạ thì không nhận', async () => {
  await assert.rejects(() => A.take('Rarity: RARE\nA\nB'), /món đồ|item/); await assert.rejects(() => A.take('chào'), /mã|code/); for (const u of ['https://pobb.in/abc', 'https://maxroll.gg/poe2/pob/x1', 'https://pob.codes/b/a-b']) assert.ok(A.LINK.test(u), u); for (const u of ['https://pobb.in.evil.com/a', 'https://poe.ninja/pob/a', 'javascript:alert(1)', 'https://example.com/pob/a']) assert.ok(!A.LINK.test(u), u); globalThis.fetch = real;
});
