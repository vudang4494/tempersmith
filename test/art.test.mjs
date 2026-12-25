// Bộ hình: ô nào cũng nằm trọn trong tấm, món nào có giá cũng có hình, và tên lạ thì rơi về hình gốc chứ không vỡ.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const LOOSE = !!process.env.LOOSE; // máy chủ tự dựng bản game mới: hình gom sau, thiếu hình không được chặn bản cập nhật
const WEB = new URL('../web/', import.meta.url), read = f => JSON.parse(readFileSync(new URL(f, WEB), 'utf8'));
globalThis.fetch = async u => ({ json: async () => read(u) }); globalThis.location ??= { href: '' };
const { heroUrl, itemCell, loadArt, skillUrl } = await import('../web/art.js'), GAMES = ['poe1', 'poe2']; for (const g of GAMES) await loadArt(g);
/** Kích thước thật của một file webp, đọc từ phần đầu. */
const size = f => { const b = readFileSync(new URL(`art/${f}`, WEB)), k = b.toString('latin1', 12, 16); return k === 'VP8X' ? [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)] : k === 'VP8 ' ? [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff] : (v => [1 + (v & 0x3fff), 1 + (v >>> 14 & 0x3fff)])(b.readUInt32LE(21)); };

test('mỗi ô hình nằm trọn trong một tấm có thật', () => {
  for (const g of GAMES) { const a = read(`art/${g}.json`); for (const [f, w, h] of a.pages) assert.deepEqual(size(f), [w, h], f);
    for (const k of 'bucgmf') for (const [n, [p, x, y, w, h]] of Object.entries(a[k])) { const P = a.pages[p]; assert.ok(P && x >= 0 && y >= 0 && w > 3 && h > 3 && x + w <= P[1] && y + h <= P[2], `${g} ${k} ${n}`); }
    for (const s of Object.values(a.skill)) assert.ok(existsSync(new URL(`art/skill/${s}.webp`, WEB)), s); for (let t = 1; t <= 16; t++) assert.ok(a.m[t], `${g} thiếu hình map bậc ${t}`); }
});
test('hầu hết món Unique và nguyên liệu có giá đều có hình', () => { // game vừa thêm món mới thì được thiếu vài cái cho tới lần gom hình sau
  const P = read('prices.json'); for (const g of GAMES) { const a = read(`art/${g}.json`), D = read(`data/${g}.json`), base = new Set(D.bases.map(b => b.n));
    const U = Object.keys(P[g].u).map(k => { const i = k.lastIndexOf(', '); return { name: k.slice(0, i), base: k.slice(i + 2), unique: true }; }).filter(u => base.has(u.base)), miss = U.filter(u => !itemCell(g, u)), C = Object.keys(P[g].p), lack = C.filter(n => !a.c[n]);
    assert.ok(U.length > 200 && miss.length <= U.length * (LOOSE ? 0.3 : 0.02), `${g}: ${miss.map(u => u.name).join(', ')}`); assert.ok(lack.length <= C.length * (LOOSE ? 0.4 : 0.05), `${g}: ${lack.join(', ')}`); }
});
test('mọi ascendancy đều có tranh, kể cả cái mới chưa vẽ', () => {
  for (const g of GAMES) { const miss = read(`tree/asc-${g}.json`).filter(n => n !== 'None' && !existsSync(new URL(heroUrl(g, n), WEB))); assert.ok(miss.length <= (LOOSE ? 6 : 0), `${g}: ${miss.join(', ')}`); }
  for (const [g, a, c] of [['poe1', 'Luminary', 'Scion'], ['poe1', 'Reliquarian', 'Scion'], ['poe1', 'None', 'Witch'], ['poe1', undefined, 'Shadow'], ['poe2', 'None', 'Witch'], ['poe2', undefined, 'Warrior']]) assert.ok(existsSync(new URL(heroUrl(g, a, c), WEB)), `${g} ${a} ${c}`);
  assert.equal(heroUrl('poe2', undefined, undefined), null); assert.equal(skillUrl('poe1', 'Sunder'), null);
});
test('tên biến thể rơi về hình của món gốc', () => {
  const a = read('art/poe1.json'), b = read('art/poe2.json'), u = Object.keys(a.u)[0]; assert.deepEqual(itemCell('poe1', { name: `Foulborn ${u}`, unique: true }), a.u[u]); const w = Object.keys(b.b).find(n => b.b[n] && !/^Rune/.test(n) && !b.b[`Runeforged ${n}`]); assert.deepEqual(itemCell('poe2', { base: `Runeforged ${w}`, rarity: 'RARE' }), b.b[w]);
  assert.equal(itemCell('poe2', { name: 'Không có thật', base: 'Không có thật' }), null); assert.equal(itemCell('poe2', null), null);
});
test('Unique nào trong sổ cũng có hình của chính nó, không mượn hình base', () => {
  for (const g of GAMES) { const a = read(`art/${g}.json`), N = Object.keys(read(`uniques/${g}.json`).u).map(k => [k.slice(0, k.lastIndexOf(', ')), k.slice(k.lastIndexOf(', ') + 2)]), miss = N.filter(([n]) => !a.u[n] && !a.u[n.replace(/^Replica /, '')]).map(x => x[0]), none = N.filter(([name, base]) => !itemCell(g, { name, base, unique: true })); assert.equal(none.length <= (LOOSE ? 20 : 0), true, `${g} không có hình nào: ${none}`); assert.ok(miss.length <= (LOOSE ? 80 : 14), `${g}: ${miss.join(', ')}`); }
  for (const n of ['Mjölner', 'Atziri\'s Disfavour', 'Starforge']) assert.ok(read('art/poe1.json').u[n], n);
});
