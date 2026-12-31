// Đồ đang mặc, nhìn theo ô: ô nào nên đổi trước, dòng nào đáng tìm ở ô đó, chuỗi dán vào ô tìm của vendor hay stash để đúng món tự sáng lên.
import { G, ML, S, SLOTS, T, givesText, priceSnap } from './common.js';
import { E, holds, uniqTable } from './engine.js';
import { pct1 } from './me-ui.js';
import { heldBack, wearsOf } from './unique.js';
import { modLines, wearing } from './doll.js';
import { rarityOf } from './art.js';
import { glue } from './lines-gram.js';
import { say } from './lines-vi.js';
import { SLOT } from './plan.js';
import { upgradeUrl } from './trade.js';

// ---------- Chuỗi tìm trong game ----------
export const MAX = 250; // ô tìm của PoE2 nhận tối đa chừng này chữ
const NUMS = /[+-]?\(?-?[\d.]+(?:-[\d.]+\))?%?/g;
/** Phần chữ của một dòng mod mà game chắc chắn in ra trên món, bỏ hết con số: "+(120-139) to maximum Life" thành "to maximum life". */
export const wordOf = x => x.split(NUMS).map(t => t.replace(/[^a-z' ]+/gi, ' ').replace(/\s+/g, ' ').trim().toLowerCase()).sort((a, b) => b.length - a.length)[0] || '';
/** "một trong các dòng này". Chuỗi dài quá thì bỏ dần từ cuối. */
export function anyOf(words) { let L = [...new Set(words.filter(w => w.length > 3))]; L = L.filter(w => !L.some(o => o !== w && w.includes(o))); while (L.length && L.join('|').length + 2 > MAX) L.pop(); return L.length ? `"${L.join('|')}"` : ''; }

/** Phải có cả hai dòng đứng đầu. Dòng nào nằm gọn trong dòng kia thì không tính là hai. */
export function twoOf(words) { const a = words[0], b = words.find(w => w !== a && !w.includes(a) && !a.includes(w)); return a && b ? `"${a}" "${b}"` : ''; }

// ---------- Từng ô ----------
export const WEAK = 0.045, POOR = 0.1; // từ mức này thì ô đó đáng đổi, và đáng đổi gấp [giả định]
const NAME = new Map(SLOTS.map(([k, vi, en]) => [k, [vi, en]]));
/** Các dòng đáng tiền nhất ở một ô: mỗi loại dòng một lần, dòng ghép hai chỉ số thì bỏ vì tìm theo chữ không ra, dòng chỉ có từ essence hay desecrated thì bỏ vì vendor không bán. */
export function worthOf(r, g, most = 4) {
  const seen = new Set(), out = []; for (const v of [...(r?.value || []), ...(r?.weigh || [])].sort((a, b) => b.v - a.v)) { const m = G[g].mods.get(v.id); if (!m || m.d || !m.w?.some(q => q[1] > 0) || m.x.length !== 1 || !(v.v > 0.008) || seen.has(m.g)) continue; seen.add(m.g); out.push({ m, v: v.v }); if (out.length >= most) break; } return out;
}
const mix = (c, t) => t * c.dmg + (1 - t) * c.tough;
/** Món đang mặc kém món tốt cùng level bao nhiêu. Có món cụ thể tính được thì lấy nó, không thì cộng ba dòng đáng nhất rồi trừ phần món đang mặc cho. */
export function gapOf(r, L, t) { const known = Math.max(0, ...(r?.list || []).map(c => mix(c, t)), r?.near ? mix(r.near, t) : 0), sum = L.slice(0, 3).reduce((a, x) => a + x.v, 0) - (r?.par ?? 0); return Math.max(known, sum > 0 ? sum * 0.7 : 0); } // ba dòng cùng lúc hiếm khi lên hết mức cao [giả định]
/** Mọi ô, theo thứ tự như trong game. steps: các việc đã xếp ở bảng (rune, quality, món nên thay). want: đồ của build đang theo { ô: { name, lines } }. */
export function outfitOf(ch, P, { steps = [], want = {} } = {}) {
  const g = ch.game, D = P.D, W = wearing(ch), t = P.p.taste, held = holds(ch) && E.info?.gear ? heldBack(wearsOf(E.info), uniqTable(g)) : {}, two = W['Weapon 1'] && !W['Weapon 2'], out = [];
  for (const [s, p] of Object.entries(SLOT)) {
    if (/^Flask|^Charm/.test(p)) continue; const it = W[p]; if (!it && p === 'Weapon 2' && two && !want[p]) continue; const r = D?.slots?.find(x => x.slot === p) || S.plans?.[ch.id]?.slots?.find(x => x.slot === p), /* đang quét lại thì tạm dùng số của lần quét trước, không để trống */ L = worthOf(r, g), uni = it && rarityOf(it) === 'unique', gap = held[p] ? 0 : it ? gapOf(r, L, t) : 0.2, cls = r && G[g].byName.get(r.base)?.c;
    const rows = held[p] || !cls ? [] : (r.weigh || r.value || []).map(v => ({ m: G[g].mods.get(v.id), v: v.v })).filter(v => v.m), up = rows.length ? upgradeUrl(g, priceSnap(g).league, cls, rows, { worn: ch.worn?.[s] || '', par: r.par, max: P.p.budget || 0 }) : null, words = L.map(x => wordOf(x.m.x[0])); if (p === 'Boots') words.unshift('movement speed');
    out.push({ p, s, name: T(...(NAME.get(s) || [p, p])), it: it ? { name: uni ? it.name : it.base, base: uni ? it.base : '', r: rarityOf(it), pic: { item: { name: it.name, base: it.base, rarity: it.rarity } }, lines: glue(it.lines || modLines(it.text)).slice(0, 7).map(x => say(x, ML())) } : null, gap, known: !!r, held: !!held[p],
      look: L.map(x => ({ t: givesText(x.m), raw: x.m.x[0], v: pct1(x.v), w: x.v })), copy: anyOf(words.slice(0, 5)), both: twoOf(words), url: up?.url || null, todo: steps.filter(c => c.slot === p).map(c => c.id), want: want[p] || null });
  }
  const order = out.filter(x => x.gap >= WEAK || !x.it).sort((a, b) => b.gap - a.gap); order.slice(0, 3).forEach((x, i) => { x.rank = i + 1; }); return out;
}
/** Một chuỗi cho cả người: các dòng đáng nhất ở mấy ô yếu nhất. Dán một lần rồi xem hết tab của vendor. */
export function vendorAll(slots) { const m = new Map(); for (const x of slots) for (const [i, w] of (x.copy ? x.copy.slice(1, -1).split('|') : []).entries()) { const v = (x.look[i]?.w || 0.03) * (x.rank ? 2 : 1); m.set(w, Math.max(m.get(w) || 0, v)); } return anyOf([...m].sort((a, b) => b[1] - a[1]).slice(0, 7).map(x => x[0])); }
/** Kháng đang thiếu bao nhiêu để đầy. */
export const lacking = b => ['Fire', 'Cold', 'Lightning'].map(k => ({ k, v: Math.round((b[`${k}Max`] || 75) - b[k]) })).filter(x => x.v > 0);
