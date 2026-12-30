// Nhân vật với đồ đang mặc, xếp như bảng đồ trong game và vẽ bằng hình thật của từng món. Rê vào món nào thì hiện bảng của món đó, kèm món nên thay.
import { G, ML, SLOTS, T, bar, h, wornItem } from './common.js';
import { hint, itemPic, rarityOf } from './art.js';
import { E, holds } from './engine.js';
import { say } from './lines-vi.js';
import { SLOT } from './plan.js';
import { itemText } from './pob.js';

/** Các dòng mod trong chữ của một món, bỏ phần tên, chỉ số gốc và nhãn. */
export function modLines(text) {
  const P = (text || '').split(/\n-{4,}\n/), at = P.findIndex(s => /^Item Level:/m.test(s)); return P.slice(at < 0 ? 1 : at + 1).flatMap(s => s.split('\n')).map(l => l.replace(/ \((?:implicit|rune|enchant|crafted|fractured|desecrated|augmented)\)$/, '').trim()).filter(l => l && !/^(?:\{|Corrupted$|Mirrored$|Sanctified$|Unidentified$|Requires|Sockets:|Quality|Rune |Note:)/.test(l));
}
/** Đồ đang mặc theo tên ô của Path of Building: từ bộ máy nếu đang mở đúng nhân vật, không thì từ mã đã dán. */
export function wearing(ch) {
  const g = ch.game, out = {}, cls = n => G[g].byName.get(n)?.c; if (holds(ch) && E.info?.gear) { for (const [p, x] of Object.entries(E.info.gear)) out[p] = { name: x.name?.split(', ')[0], base: x.base, rarity: x.rarity, text: itemText(x.raw, g, cls) }; for (const x of E.info.jewels || []) if (x.name) out[x.slot] = { name: x.name.split(', ')[0], base: x.base, rarity: x.rarity, text: itemText(x.raw, g, cls) }; return out; }
  for (const [s, p] of Object.entries(SLOT)) { const it = wornItem(ch, s); if (it && !it.error) out[p] = { name: it.name, base: it.base.n, rarity: it.rarity, text: ch.worn[s] }; } return out;
}
/** Bảng của một món như trong game: tên trong khung, hình lớn, rồi các dòng. */
export function itemCard(g, it, lines, { head = '', foot = '', most = 9, art = true } = {}) {
  const r = rarityOf(it), kind = /unique|rare|magic|normal/.test(r) ? r : 'rare', L = lines.slice(0, most); return h('div', { className: `icard r-${kind}` }, head ? h('p', { className: 'ihd' }, head) : '', bar(g, kind, it.name || it.base, it.base !== it.name ? it.base : ''), art ? h('div', { className: 'iart' }, itemPic(g, it)) : '', L.length ? h('ul', null, L.map(l => h('li', null, say(l, ML())))) : '', lines.length > most ? h('p', { className: 'dim' }, T(`và ${lines.length - most} dòng nữa`, `and ${lines.length - most} more`)) : '', foot);
}
/** Ổ jewel nằm ở các ô bỏ trống giữa các món. */
const FREE = ['1 / 3', '1 / 6', '2 / 6', '2 / 3', '3 / 3', '5 / 3', '5 / 6'];
const PLACE = new Map(SLOTS.map(([k, vi, en]) => [k, [vi, en]]));
/** marks: ô (tên của Path of Building) -> { n: số thứ tự việc, pic, text, card: bảng của món nên thay }. pick(ô): bấm vào ô. */
export function doll(ch, W, { marks = new Map(), chosen = null, pick = () => {}, sockets = null, wset = 0, sets = [], onSet = () => {} } = {}) {
  const g = ch.game, two = W['Weapon 1'] && !W['Weapon 2'];
  const cell = ([s, p]) => {
    const it = W[p], m = marks.get(p), name = s === 'jewel' ? T('Jewel trên cây', 'Jewel on the tree') : T(...PLACE.get(s)); if (!it && s === 'offhand' && two) return null;
    const b = h('button', { 'data-slot': p, className: `slot ${s} ${it ? `r-${rarityOf(it)}` : 'bare'}${m ? ' todo1' : ''}`, 'aria-pressed': String(chosen === p), 'aria-label': `${name}: ${it?.name || T('trống', 'empty')}${m ? `. ${m.text}` : ''}`, onclick: () => pick(p) }, it && itemPic(g, it) || h('span', { className: 'nm' }, s === 'jewel' ? '' : it?.name || (wset > 1 && p.startsWith('Weapon') ? T('Để trống', 'Empty') : name)), m ? h('i', { className: `badge2${m.fresh ? ' new1' : ''}` }, m.n) : '');
    return chosen === p ? b : it ? hint(b, () => { const mine = itemCard(g, it, it.lines || modLines(it.text), { head: it.lines ? name : `${T('Đang mặc', 'Equipped')}, ${name.toLowerCase()}` }), next = m?.card?.(); return [h('div', { className: 'pair' }, mine, next || ''), m && !next ? h('p', { className: 'inote' }, h('b', null, `${m.n}. `), m.text) : '']; }) : m?.card ? hint(b, () => [h('div', { className: 'pair' }, m.card())]) : b;
  };
  /* Weapon Set I và II như trong game: bấm để xem tay cầm gì ở set kia */
  const flip = wset ? h('div', { className: 'wtabs', role: 'group', 'aria-label': 'Weapon Set' }, sets.map(([n, name]) => h('button', { 'aria-pressed': String(wset === n), title: `Weapon Set ${name}`, onclick: () => onSet(n) }, name))) : '';
  return h('div', { className: 'inv' }, Object.entries(SLOT).map(cell), flip, (sockets || []).slice().sort((a, b) => !a.name - !b.name || a.id - b.id).slice(0, FREE.length).map((j, i) => { const b = cell(['jewel', j.slot]); b.style.gridArea = FREE[i]; return b; }));
}
