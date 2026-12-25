// Loot trên màn hình đáng bao nhiêu: danh sách tên để nhận mặt chữ, giá từng nhãn, và chỗ đặt thẻ giá. Chỉ là phép tính.
const WORLD = ['Gold', 'Waypoint', 'Stash', 'Guild Stash', 'Checkpoint', 'Portal', 'Map Device', 'Breach Splinter', 'Precursor Tablet', 'Breach Precursor Tablet', 'Irradiated Precursor Tablet', 'Ritual Precursor Tablet', 'Delirium Precursor Tablet', 'Expedition Precursor Tablet', 'Overseer Precursor Tablet'];
/** Mọi cái tên có thể gặp trên mặt đất. Phải có cả món không có giá: thiếu chúng thì cái tên lạ sẽ bị khớp vào tên gần giống nhất. */
export function names(snap, bases, traded) { const S = new Set([...WORLD, ...Object.values(traded || {}), ...Object.keys(snap.p || {}), ...bases]); for (const k of Object.keys(snap.u || {})) for (const n of k.split(', ')) S.add(n); for (const n of ['Base', 'Bench']) S.delete(n); return [...S].filter(n => n.length > 2); }
/** Chữ màu nâu cam của đồ Unique, kể cả khi loot filter làm nó sáng hơn. */
export const brown = ([r, g, b]) => r > 110 && r / Math.max(g, 1) > 1.4 && r / Math.max(g, 1) < 2.6 && g / Math.max(b, 1) > 1.45;
/** Giá từng nhãn. Trả về [{ …nhãn, each, total, kind: 'stack' | 'unique' | 'maybe', low (giá thấp nhất khi chưa biết là món nào), of (số món có thể), names }], món không có giá thì bỏ. */
export function appraise(found, snap) {
  const byBase = new Map(), byName = new Map(); for (const [k, x] of Object.entries(snap.u || {})) { const i = k.lastIndexOf(', '), n = k.slice(0, i), b = k.slice(i + 2), q = { name: n, each: x[0], n: x[1] }; if (!(q.each > 0)) continue; if (!byBase.has(b)) byBase.set(b, []); byBase.get(b).push(q); const o = byName.get(n); if (!o || o.each > q.each) byName.set(n, q); }
  return found.map(f => {
    const each = snap.p?.[f.n], tint = brown(f.color); if (byName.has(f.n) && !(each > 0)) { const q = byName.get(f.n); return { ...f, kind: 'unique', each: q.each, total: q.each, few: q.n < 5, names: [q.name] }; }
    if (each > 0) return { ...f, kind: 'stack', each, total: each * f.q }; if (!tint || !byBase.has(f.n)) return null;
    const L = [...new Map(byBase.get(f.n).sort((a, b) => a.each - b.each).map(q => [q.name, q])).values()].sort((a, b) => b.each - a.each); return { ...f, kind: L.length > 1 ? 'maybe' : 'unique', each: L[0].each, total: L.length > 1 ? L[L.length - 1].each : L[0].each, low: L[L.length - 1].each, of: L.length, few: L[0].n < 5, names: L.slice(0, 4).map(q => q.name) };
  }).filter(Boolean);
}
/** Giá Divine ở hai nguồn lệch nhau chút ít nên gần một Divine thì coi là một Divine. */
export const NEAR = 0.97;
/** Mức đáng nhặt: 3 từ một Divine, 2 từ một phần mười Divine, 1 từ một đơn vị (Exalted hoặc Chaos), 0 là lẻ. Unique chưa giám định thì xét món đắt nhất nó có thể là. */
export const grade = (x, divine) => { const v = x.kind === 'maybe' ? x.each : x.total; return v >= divine * NEAR ? 3 : v >= divine / 10 ? 2 : v >= 1 ? 1 : 0; };
/** Chỗ đặt thẻ rộng w cao h cho nhãn b: bên phải, không được thì bên trái, rồi trên, dưới; chỗ nào cũng vướng thì đè lên đuôi nhãn. all: mọi nhãn trên màn hình, put: các thẻ đã đặt. */
export function spot(b, w, h, W, H, all, put, gap = 4) {
  const y = Math.round(b.y + (b.h - h) / 2), hit = (x, y) => x < 0 || y < 0 || x + w > W || y + h > H || [...all, ...put].some(o => o !== b && x < o.x + o.w && x + w > o.x && y < o.y + o.h - 2 && y + h > o.y + 2);
  for (const [x, z] of [[b.x + b.w + gap, y], [b.x - gap - w, y], [b.x + b.w - w, b.y - h - gap], [b.x + b.w - w, b.y + b.h + gap]]) if (!hit(x, z)) return { x: Math.round(x), y: Math.round(z), w, h }; return { x: Math.min(W - w, Math.max(0, Math.round(b.x + b.w - w * 0.6))), y: Math.min(H - h, Math.max(0, y)), w, h };
}
/** Gộp kết quả của các khúc ảnh đọc song song: một nhãn nằm ở chỗ hai khúc chồng nhau thì giữ lần đọc chắc hơn. */
export function merge(parts) { const out = []; for (const x of parts.flat().sort((a, b) => b.v - a.v)) if (!out.some(o => x.x < o.x + o.w && x.x + x.w > o.x && x.y + x.h * 0.4 < o.y + o.h && x.y + x.h * 0.6 > o.y)) out.push(x); return out.sort((a, b) => a.y - b.y || a.x - b.x); }
