// Phần "Để bán": món vừa copy đáng khoảng bao nhiêu, làm thêm một phát gì thì trung bình lời nhất, và mở trang trade đúng các dòng đó.
import { ask } from './jobs.js';
import { G, S, T, fmt, givesText, h, market, priceKey, priceSnap, L } from './common.js';
import { coinPic, itemPic } from './art.js';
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
  const keep = w.keep.map(q => q.id), who = NAMED.test(w.cls) && STYLES[w.style] ? L(STYLES[w.style].n) : null, act = o => ({ use: o.use.map(([n, q]) => [n, q]), cost: o.cost ? fmt(o.cost, g) : T('miễn phí', 'free'), p: o.p, sure: o.sure || o.p > 0.995, ev: fmt(Math.max(0.1, o.ev), g), good: o.ev > 0, risk: o.loss > 0, hits: o.hits.slice(0, 3).map(q => ({ name: name(g, q.id), p: q.p, after: fmt(q.after, g) })) });
  const top = w.next[0], more = w.next.find(o => o !== top && o.ev > 0 && o.cost < top.cost * 0.5); return { g, now: fmt(w.now, g), value: w.now, who, keep: keep.map(i => name(g, i)), craft: w.say === 'craft' ? act(top) : null, cheap: w.say === 'craft' && more ? act(more) : null, url: url(keep), after: w.say === 'craft' && top.hits[0] ? { name: name(g, top.hits[0].id), url: url([...keep.slice(0, 2), top.hits[0].id]) } : null, name: d.it.name };
}
const pc = p => p > 0.995 ? '100%' : `${(p * 100).toFixed(p < 0.0995 ? 1 : 0)}%`, tools = u => u.map(([n, q]) => `${q > 1 ? `${+q.toFixed(1)} ` : ''}${n}`).join(' + ');
/** Dùng chung cho bảng cạnh chuột, bảng cạnh game và cửa sổ chính. link(url): mở trang trade. */
export function sellView(s, link) {
  if (!s) return ''; if (s === 'wait') return h('section', { className: 'sell wait' }, h('p', { className: 'dim' }, T('Đang tính món này đáng bao nhiêu…', 'Working out what this item is worth…'))); if (s.none) return h('section', { className: 'sell none' }, h('p', null, h('b', null, T('Không đáng bán. ', 'Not worth selling. ')), h('span', { className: 'dim' }, T('Chưa có dòng nào ở bậc mà người mua trả tiền.', 'No modifier is at a tier buyers pay for.'))));
  const c = s.craft; return h('section', { className: 'sell' }, h('header', null, h('h2', null, T('Để bán: khoảng ', 'To sell: about '), h('b', null, s.now)), h('p', { className: 'dim' }, s.who ? T(`Hợp người chơi ${s.who}. `, `For ${s.who}. `) : '', T('Đáng tiền nhờ ', 'Valued for '), s.keep.join('; '), '.')),
    c ? h('div', { className: 'do' }, h('span', { className: 'pics' }, c.use.slice(0, 3).map(([n]) => coinPic(s.g, n) || '')), h('div', null, h('b', null, T('Làm thêm: ', 'Craft on: '), tools(c.use)), h('p', null, c.sure ? T('Chắc chắn ra. ', 'Guaranteed. ') : [h('b', { className: 'num' }, pc(c.p)), T(' ra dòng bán được. ', ' for a modifier that sells. ')], T('Trung bình lời ', 'Average gain '), h('b', { className: 'gain' }, c.ev), '. ', c.sure ? '' : c.risk ? T('Có thể mất một dòng tốt.', 'May remove a good modifier.') : T('Trượt thì các dòng cũ vẫn còn.', 'A miss keeps your modifiers.')), ''), h('b', { className: 'cost num' }, c.cost), h('ul', null, c.hits.map(q => h('li', null, h('span', null, q.name), h('span', { className: 'num dim' }, pc(q.p)), h('b', { className: 'num' }, `→ ${q.after}`)))))
      : h('p', { className: 'do no' }, h('b', null, T('Bán luôn. ', 'Sell it now. ')), T('Không cách craft thêm nào trung bình có lời.', 'No further craft pays off on average.')),
    s.cheap ? h('p', { className: 'dim' }, T('Ít tiền thì: ', 'On a budget: '), `${tools(s.cheap.use)}, ${s.cheap.cost}, `, pc(s.cheap.p), T(', trung bình lời ', ', average gain '), s.cheap.ev, '.') : '',
    s.url ? h('div', { className: 'acts' }, h('button', { className: 'main small', onclick: () => link(s.url) }, T('Xem giá đang rao', 'See live listings')), s.after?.url ? h('button', { className: 'small', title: s.after.name, onclick: () => link(s.after.url) }, T('Giá nếu craft trúng', 'Listings if it hits')) : '') : '',
    h('p', { className: 'tiny' }, T('Con số là tiền craft trung bình để ra lại món như vậy, không phải giá rao.', 'Values are the average cost to craft such an item, not asking prices.')));
}
/** Giá ở chợ của Unique, orb, rune… */
export function priceView(x, g, link) {
  if (!x) return ''; const src = x.mk ? T(`Hardcore, theo giao dịch thật GGG công bố`, 'Hardcore, from real trades GGG publishes') : T(`Hardcore, theo poe.ninja`, 'Hardcore, from poe.ninja'), m = x.mk, c = m?.sell; if (x.unknown) return h('section', { className: 'sell' }, h('header', null, h('h2', null, T('Chưa giám định, có thể là:', 'Unidentified, could be:'))), h('ul', { className: 'could' }, x.all.map(q => h('li', null, itemPic(g, { name: q.name, base: x.base, unique: true }) || '', h('span', null, q.name), h('b', { className: 'num' }, fmt(q.each, g))))), h('p', { className: 'tiny' }, src));
  return h('section', { className: 'sell price' }, h('header', null, h('h2', null, T('Giá: ', 'Price: '), h('b', null, fmt(x.each * x.stack, g))), h('p', { className: 'dim' }, x.stack > 1 ? T(`${x.stack} cái, mỗi cái ${fmt(x.each, g)}. `, `${x.stack} at ${fmt(x.each, g)} each. `) : '', x.n != null ? T(`${x.n} món đang rao. `, `${x.n} listed. `) : '', m ? [m.n ? T(`${m.n} cái đã đổi trong 24 giờ`, `${m.n} traded in 24 hours`) : T('24 giờ qua không ai đổi', 'none traded in 24 hours'), m.change && Math.abs(m.change - 1) >= 0.12 ? T(`, ${m.change > 1 ? 'tăng' : 'giảm'} ${Math.round(Math.abs(m.change - 1) * 100)}% so với hôm qua (tính bằng Divine)`, `, ${m.change > 1 ? 'up' : 'down'} ${Math.round(Math.abs(m.change - 1) * 100)}% since yesterday (in Divine)`) : '', '. '] : '', src)),
    c ? h('div', { className: 'do' }, h('span', { className: 'pics' }, coinPic(g, c.cur) || ''), h('div', null, h('b', null, T(`Bán lấy ${c.cur}, đừng lấy ${c.main}`, `Sell for ${c.cur}, not ${c.main}`)), h('p', null, T(`Được khoảng ${c.more} mỗi cái thay vì ${c.less}. Đặt lệnh `, `About ${c.more} each instead of ${c.less}. Set the order to `), h('b', null, c.order), '.')), h('b', { className: 'cost num gain' }, `+${Math.round((c.gain - 1) * 100)}%`)) : '', x.url ? h('div', { className: 'acts' }, h('button', { className: 'main small', onclick: () => link(x.url) }, T('Xem giá đang rao', 'See live listings'))) : '');
}
export { listed };
