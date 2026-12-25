// Hình gốc của game (thuộc Grinding Gear Games): đồ, orb, rune, gem, map, tranh ascendancy và tranh skill. Bảng art/<game>.json do ci/make-art.py tạo, cho biết hình nào nằm ở tấm nào, ô nào; trình duyệt chỉ tải tấm đang cần.
const A = {}, NS = 'http://www.w3.org/2000/svg', NONE = { pages: [], b: {}, u: {}, c: {}, g: {}, m: {}, f: {}, skill: {} };
export async function loadArt(g) { if (!A[g]) try { A[g] = await (await fetch(`art/${g}.json`)).json(); } catch { A[g] = NONE; } }
const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), first = (o, L) => { for (const n of L) if (n && o[n]) return o[n]; return null; };
/** Một hình trong tấm, vẽ bằng SVG để co giãn theo CSS mà không méo. Trang trí nên trình đọc màn hình bỏ qua: tên món luôn có chữ bên cạnh. */
export function pic(g, cell, cls = '') {
  if (!cell) return null; const [p, x, y, w, h] = cell, [file, W, H] = A[g].pages[p], el = (n, a, ...k) => { const e = document.createElementNS(NS, n); for (const [q, v] of Object.entries(a)) e.setAttribute(q, v); e.append(...k); return e; };
  // Khung svg bên trong cắt đúng ô, nếu không thì món bên cạnh trong tấm sẽ lẹm vào khi khung ngoài khác tỉ lệ
  return el('svg', { viewBox: `0 0 ${w} ${h}`, class: `pic ${cls}`, 'aria-hidden': 'true' }, el('svg', { width: w, height: h, viewBox: `${x} ${y} ${w} ${h}`, overflow: 'hidden' }, el('image', { href: `art/${file}`, width: W, height: H })));
}
const bare = n => n?.replace(/ \([^)]*\)$/, '').replace(/^Superior /, '');
/** Ô hình của một món: Unique theo tên, món khác theo base. Bản Foulborn, Replica chưa có hình riêng thì dùng hình của món gốc. */
export function itemCell(g, it) { const a = A[g]; if (!a || !it) return null; const n = it.name?.split(', ')[0], uni = it.unique || /^(?:UNIQUE|RELIC)$/i.test(it.rarity || ''); return uni && first(a.u, [n, n?.replace(/^(?:Foulborn|Replica) /, '')]) || first(a.b, [it.base, bare(it.base), it.base?.replace(/^(?:Runemastered|Runeforged) /, '')]); }
export const itemPic = (g, it, cls) => pic(g, itemCell(g, it), cls);
export const coinPic = (g, n, cls) => { const a = A[g]; return a && pic(g, first(a.c, [n, n?.replace(/^(?:Lesser|Greater|Perfect) /, '')]) || first(a.g, [n]) || first(a.b, [n]), cls); };
/** Ô hình của một orb để vẽ lên canvas. */
export const coinCell = (g, n) => { const a = A[g], q = a && (first(a.c, [n]) || first(a.b, [n])); if (!q) return null; const [p, x, y, w, h] = q; return { src: `art/${a.pages[p][0]}`, x, y, w, h }; };
export const gemPic = (g, n, cls) => { const a = A[g]; if (!a || !n) return null; const L = [n, n.replace(/^(?:Awakened|Greater|Vaal) /, '')], w = n.split(' of '); for (let k = w.length - 1; k > 0; k--) L.push(w.slice(0, k).join(' of ')); return pic(g, first(a.g, L), cls); };
export const mapPic = (g, t, cls) => pic(g, A[g]?.m[t], cls), framePic = (g, k, cls) => pic(g, A[g]?.f[k], cls);
const ALIAS = { Reliquarian: 'Ascendant', Luminary: 'Ascendant' }, CLASS = { poe1: { Marauder: 'juggernaut', Duelist: 'slayer', Ranger: 'deadeye', Shadow: 'assassin', Witch: 'necromancer', Templar: 'inquisitor', Scion: 'ascendant' }, poe2: {} };
/** Tranh lớn của ascendancy. Ascendancy mới chưa có tranh thì mượn tranh cùng class. Chưa có ascendancy thì PoE2 có tranh class, PoE1 mượn một ascendancy của class đó. */
export const heroUrl = (g, asc, cls) => { const n = asc && asc !== 'None' ? ALIAS[asc] || asc : cls; return n ? `art/hero/${g}-${CLASS[g][n] || slug(n)}.webp` : null; };
/** Tranh minh hoạ của skill, chỉ PoE2 có. */
export const skillUrl = (g, n) => { const k = A[g]?.skill[n]; return k ? `art/skill/${k}.webp` : null; };
/** Màu viền theo độ hiếm. */
export const rarityOf = it => it?.unique || /^(?:UNIQUE|RELIC)$/i.test(it?.rarity || '') ? 'unique' : (it?.rarity || 'rare').toLowerCase();

// ---------- Bảng chi tiết hiện khi rê chuột vào món đồ ----------
let tip = null, on = null;
/** Rê chuột hoặc tab tới thì hiện nội dung make() cạnh phần tử, giống bảng đồ trong game. */
export function hint(el, make) {
  const show = () => { on = el; tip ??= document.body.appendChild(Object.assign(document.createElement('div'), { className: 'hovercard', role: 'tooltip' })); const n = make(); if (!n) return; tip.replaceChildren(...[n].flat(9).filter(Boolean)); tip.hidden = false; const r = el.getBoundingClientRect(), t = tip.getBoundingClientRect(), W = innerWidth, H = innerHeight; const x = r.right + 12 + t.width < W ? r.right + 12 : r.left - 12 - t.width > 0 ? r.left - 12 - t.width : Math.max(8, Math.min(W - t.width - 8, r.left)); tip.style.left = `${x}px`; tip.style.top = `${Math.max(8, Math.min(H - t.height - 8, r.top + r.height / 2 - t.height / 2))}px`; };
  const hide = () => { if (on === el && tip) { tip.hidden = true; on = null; } }; el.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') show(); }); el.addEventListener('pointerleave', hide); el.addEventListener('focus', () => { if (el.matches(':focus-visible')) show(); }); el.addEventListener('blur', hide); el.addEventListener('click', hide); return el;
}
/** Vẽ lại trang thì phần tử đang được rê có thể đã mất: cất bảng đi. */
export const unhint = () => { if (tip && on && !on.isConnected) { tip.hidden = true; on = null; } };
