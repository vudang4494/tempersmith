// Trang "Mẹo, đã kiểm": mẹo của streamer và người chơi, kèm kết luận tính lại từ dữ liệu và giá hiện tại.
import { G, L, T, char, h, priceKey, priceSnap, prices } from './common.js';
import { TRICKS, judge } from './tricks.js';

const TAG = { yes: ['Đúng', 'True', 'good'], part: ['Nói quá', 'Overstated', 'mid'], when: ['Tuỳ lúc', 'Depends', 'mid'], no: ['Sai', 'False', 'bad'], dead: ['Hết tác dụng', 'Outdated', 'bad'] }, done = new Map();
const text = x => Array.isArray(x) ? L(x) : x;
export function tricksPage(redraw) {
  const ch = char(), g = ch.game, key = JSON.stringify([ch.id, ch.level, ch.style, ch.budget, priceKey(g)]), list = TRICKS[g]; if (!done.has(key)) { if (done.size > 6) done.clear(); done.set(key, new Map()); }
  const R = done.get(key), next = list.find(t => !R.has(t.id));
  if (next) setTimeout(() => { if (R.has(next.id)) return; const have = prices(g), P = { ...have }; for (const n in P) if (P[n] === 0 && priceSnap(g).p[n]) P[n] = priceSnap(g).p[n]; try { R.set(next.id, judge(next, { game: G[g], ch, P, div: priceSnap(g).divine })); } catch (e) { console.error(e); R.set(next.id, null); } redraw(); }, 15);
  return h('div', { className: 'single tricks' }, h('header', { className: 'ihead' }, h('div', null, h('h1', null, T('Mẹo craft, đã kiểm', 'Crafting tricks, checked')), h('p', { className: 'dim' }, T('Lời trong clip chỉ là giả thuyết. Mỗi mẹo ở đây được tính lại bằng dữ liệu mod của game và giá Hardcore hiện tại, nên kết luận có thể đổi khi giá đổi.', 'What a video says is only a claim. Each one is recalculated from game data and current Hardcore prices, so a verdict can change when prices do.')))),
    list.map(t => { const r = R.get(t.id), [vi, en, cls] = TAG[t.v]; return h('article', { className: `trick ${cls}` }, h('div', { className: 'thead' }, h('h2', null, L(t.t)), h('b', { className: 'tag' }, T(vi, en))), h('div', { className: 'tbody' },
      h('div', null, h('p', null, r === undefined ? T('Đang tính…', 'Working it out…') : r ? L(r.say) : T('Không tính được với dữ liệu hiện có.', 'Could not be calculated with the current data.')), h('p', { className: 'dim' }, h('b', null, T('Bằng chứng: ', 'Evidence: ')), L(t.seen)), r?.note && h('p', { className: 'dim' }, L(r.note)), h('p', { className: 'dim' }, T('Nguồn: ', 'Source: '), t.by)),
      r?.rows?.length > 0 && h('div', { className: 'scrollx' }, r.unit && h('p', { className: 'dim' }, L(r.unit)), h('table', { className: 'mats' }, h('tbody', null, r.rows.map(([n, x]) => h('tr', null, h('th', null, L(n)), h('td', { className: 'num r' }, text(x))))))))); }));
}
