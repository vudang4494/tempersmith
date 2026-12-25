// Sổ tra đồ Unique theo phiên bản: món nào có trong mùa này, món nào mới, món nào vừa đổi chỉ số, đổi từ gì sang gì, món nào không còn rớt.
// Sổ (web/uniques/<game>.json) do ci/make-uniques.mjs soạn từ kho của Path of Building. Đang có người bán hay không thì đọc từ bảng giá Hardcore: chợ của mùa này bắt đầu từ số 0, nên món nào đang được rao thì chắc chắn có trong bản hiện tại.
import { entry } from './unique.js';

const BOOK = {};
export const book = g => BOOK[g] || null;
export async function loadBook(g) { return BOOK[g] ??= shelve(await (await fetch(new URL(`uniques/${g}.json`, import.meta.url))).json()); }
const minor = v => v.split('.').slice(0, 2).join('.');
/** Gắn tên, base và phiên bản hiện tại vào sổ. */
export function shelve({ v, u }) { const list = Object.entries(u).map(([key, x]) => { const i = key.lastIndexOf(', '); return { ...x, id: key, k: x.k || key, n: key.slice(0, i), b: key.slice(i + 2) }; }); return { v: minor(v), list, at: new Map(list.map(x => [x.id, x])) }; }
/** Những lần đổi, mới nhất trước: { v, was: dòng mất đi, now: dòng thay vào }. */
export const history = x => Object.entries(x.c || {}).map(([v, [was, now]]) => ({ v, was, now })).reverse();
/** Lần đổi chỉ số ngay ở phiên bản đang chơi. */
export const fresh = (x, B) => history(x).find(c => minor(c.v) === B.v) || null;
/** Món ra mắt ở mùa đang chơi. */
export const debut = (x, league) => !!x.lg && !!league && league.endsWith(x.lg) && !/^(?:Hardcore|Standard)$/.test(x.lg);
/** sale: đang có người bán. gone: Path of Building ghi đã ngừng rớt và không ai rao. quiet: vẫn rớt nhưng lúc này không ai rao. blind: không có bảng giá để biết. */
export function status(x, snap) {
  const e = snap?.u && entry(snap.u, x.n, x.b); if (e) return { is: 'sale', cost: e[0], n: e[1] }; if (x.x) return { is: 'gone' };
  return { is: !snap?.u || snap.part?.some(t => KIND[t]?.includes(x.t)) ? 'blind' : 'quiet' };
}
/* Loại giá nào của poe.ninja mang món loại nào: thiếu loại giá đó thì đừng nói là không ai bán */
const KIND = { UniqueJewel: ['Jewel'], UniqueJewels: ['Jewel'], UniqueFlask: ['Flask'], UniqueFlasks: ['Flask'], UniqueTincture: ['Tincture'], UniqueCharms: ['Charm'] };
const NUM = /[+-]?\d+(?:\.\d+)?/g, shape = t => t.replace(/^~/, '').replace(/\(([+-]?[\d.]+)-([+-]?[\d.]+)\)/g, '#').replace(NUM, '#').replace(/[+-]#/g, '#').replace(/\s+/g, ' ').toLowerCase().trim();
/** Ghép dòng cũ với dòng mới cùng kiểu chữ, để thấy ngay số nào đổi: [[cũ, mới]], một bên trống là dòng bị bỏ hay dòng thêm. */
export function pairs({ was, now }) { const left = [...now], out = was.map(a => { const i = left.findIndex(b => shape(b) === shape(a)); return [a, i < 0 ? null : left.splice(i, 1)[0]]; }); return [...out, ...left.map(b => [null, b])]; }
const span = t => [...t.replace(/^~/, '').matchAll(/\(([+-]?[\d.]+)-([+-]?[\d.]+)\)|[+-]?\d+(?:\.\d+)?/g)].map(m => m[1] != null ? [+m[1], +m[2]] : [+m[0], +m[0]]);
/** Dòng thật trên món đồ có khớp với dòng mẫu không: cùng chữ, số nằm trong khoảng. */
export function fits(line, mould, loose = false) { if (shape(line) !== shape(mould)) return false; if (loose) return true; const A = span(line), B = span(mould); return A.length === B.length && A.every(([v], i) => { const [lo, hi] = B[i][0] <= B[i][1] ? B[i] : [B[i][1], B[i][0]], e = 1e-6 + Math.max(0.5, Math.abs(hi) * 0.001) * (Number.isInteger(v) && !Number.isInteger(lo) ? 1 : 0); return v >= lo - e && v <= hi + e; }); }
/** Món đang mặc là bản của phiên bản cũ: trả về phiên bản đã đổi nó và các dòng không còn nữa. Món Corrupted hay có catalyst thì số đã bị nhân lên, chỉ xét chữ. */
export function legacy(x, lines, { loose = false } = {}) {
  const H = history(x), old = []; let v = null; for (const l of lines) { if (x.l.some(m => fits(l, m, loose))) continue; const c = H.find(c => c.was.some(m => fits(l, m, loose))); if (c) { old.push(l); v ??= c.v; } } return old.length ? { v, old } : null;
}
/** Tìm món Unique trong sổ theo tên và base ghi trên đồ (bỏ Foulborn). */
export const lookup = (B, name, base) => { const n = name?.split(', ')[0].replace(/^Foulborn /, ''); return B?.at.get(`${n}, ${base}`) || B?.list.find(x => x.n === n) || null; };
