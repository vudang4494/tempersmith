// Khung của app: ít mục, mỗi trang đúng một chỗ. Muốn thêm trang thì phải tìm chỗ cho nó trong các mục đang có.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
globalThis.window ??= {}; globalThis.document ??= { documentElement: { dataset: {} }, addEventListener() {}, createElement: () => ({ getContext: () => ({ measureText: () => ({ width: 0 }) }) }) }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { AREAS } = await import('../web/menu.js'); const { setView } = await import('../web/me-ui.js');
const pages = [...readFileSync(new URL('../web/ui.js', import.meta.url), 'utf8').match(/WIDE = \[(.*?)\]/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]).concat('item', 'slot', 'char');
const ch = { id: 'x', game: 'poe2', code: 'mã', plan: {} };

test('không quá năm mục lớn, mỗi mục không quá bốn trang con', () => { const A = AREAS(ch, 'me'); assert.ok(A.filter(a => !a.hidden).length <= 5); for (const a of A) assert.ok(a.subs.length <= 4, a.name); });
test('trang nào cũng thuộc đúng một mục', () => { assert.ok(pages.length >= 14, `đọc được ${pages.length} trang`); setView('gear'); for (const p of pages) assert.equal(AREAS(ch, p).filter(a => a.on).length, 1, p); });
test('mỗi góc nhìn của nhân vật cũng chỉ có một chỗ', () => { for (const v of ['gear', 'tree', 'unique']) { setView(v); assert.equal(AREAS(ch, 'me').flatMap(a => a.subs).filter(s => s[1]).length, 1, v); } setView('gear'); });
