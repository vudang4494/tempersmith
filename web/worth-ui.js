// Phần "Để bán": món vừa copy đáng khoảng bao nhiêu, làm thêm một phát gì thì trung bình lời nhất, và mở trang trade đúng các dòng đó.
import { ask } from './jobs.js';
import { G, S, T, fmt, givesText, market, priceKey, priceSnap, L } from './common.js';
import { STYLES } from './profiles.js';
import { tradeUrl } from './trade.js';
import { listed } from './worth.js';

const memo = new Map(), NAMED = /Wand|Staff|Sceptre|Focus|Quiver|TrapTool|Bow|Axe|Sword|Mace|Claw|Dagger|Spear|Flail|Crossbow|Talisman/;
const usable = d => d && !d.error && ['Normal', 'Magic', 'Rare'].includes(d.it.rarity) && !d.it.flags.includes('corrupted') && !d.it.flags.includes('unidentified') && d.it.ilvl > 0;
function entry(d) {
  if (!usable(d)) return null; const g = d.it.game, k = `${priceKey(g)}|${S.lang}|${d.text}`; if (memo.has(k)) return memo.get(k); if (memo.size > 40) memo.clear(); const e = { v: 'wait' }; memo.set(k, e);
  e.p = ask('worth', g, { text: d.text, P: market(g) }, 'sell').then(w => pack(w, g, d)).catch(x => { console.warn(x.message); return null; }).then(v => e.v = v); return e;
}
/** Kết quả gọn, gửi được sang cửa sổ khác. 'wait': đang tính, xong thì gọi done. null: loại món này không tính. */
export function sellOf(d, done) { const e = entry(d); if (e?.v === 'wait') e.p.then(done); return e ? e.v : null; }
export const sellSoon = d => entry(d)?.p || Promise.resolve(null);
const name = (g, id) => givesText(G[g].mods.get(id));
function pack(w, g, d) {
  if (w.no) return null; const league = priceSnap(g).league, url = ids => tradeUrl(g, league, w.cls, ids.map(i => G[g].mods.get(i))) || null; if (w.none) return { none: true, g };
  const keep = w.keep.map(q => q.id), who = NAMED.test(w.cls) && STYLES[w.style] ? L(STYLES[w.style].n) : null, act = o => ({ use: o.use.map(([n, q]) => [n, q]), cost: o.cost ? fmt(o.cost, g) : T('miễn phí', 'free'), p: o.p, sure: o.sure || o.p > 0.995, ev: fmt(Math.max(0.1, o.ev), g), good: o.ev > 0, gain: o.ev, risk: o.loss > 0, hits: o.hits.slice(0, 3).map(q => ({ name: name(g, q.id), p: q.p, to: q.after, after: fmt(q.after, g) })) });
  const top = w.next[0], more = w.next.find(o => o !== top && o.ev > 0 && o.cost < top.cost * 0.5); return { g, now: fmt(w.now, g), value: w.now, who, keep: keep.map(i => name(g, i)), craft: w.say === 'craft' ? act(top) : null, cheap: w.say === 'craft' && more ? act(more) : null, url: url(keep), after: w.say === 'craft' && top.hits[0] ? { name: name(g, top.hits[0].id), url: url([...keep.slice(0, 2), top.hits[0].id]) } : null, name: d.it.name };
}
export { listed };
