// Cái đe: craft thử món đồ ngay trong app bằng tỉ lệ thật. Mỗi nhát được chấm so với cách tốt nhất, và đo xem mình đang may hay xui.
import { coinPic, itemPic } from './art.js';
import { L, S, T, char, famName, fmt, givesText, h, line, pct, priceSnap, unit, useName } from './common.js';
import { big, helpName, kitText, lifeText, many, use1 } from './force-text.js';

/** Hình nguyên liệu trong orbs.webp: 4 hàng, 4 cột. */
const AT = { trans: [0, 0], aug: [1, 0], alt: [2, 0], regal: [3, 0], ex: [0, 1], chaos: [1, 1], annul: [2, 1], scour: [3, 1], ess: [0, 2], fossil: [1, 2], harvest: [2, 2], bench: [3, 2], omen: [0, 3], bone: [1, 3], forge: [2, 3], base: [3, 3] };
/* Hình gốc của game; món nào game đó không có thì dùng hình vẽ của app */
const REAL = { trans: 'Orb of Transmutation', aug: 'Orb of Augmentation', alt: 'Orb of Alteration', regal: 'Regal Orb', ex: 'Exalted Orb', chaos: 'Chaos Orb', annul: 'Orb of Annulment', scour: 'Orb of Scouring', ess: { poe1: 'Deafening Essence of Greed', poe2: 'Greater Essence of the Body' }, fossil: 'Pristine Fossil', harvest: 'Vivid Crystallised Lifeforce', omen: 'Omen of Whittling', bone: 'Preserved Jawbone', forge: 'Sanguar Resin' };
export const orb = (k, cls = '', name = '') => { const g = char().game, r = REAL[k], p = name && coinPic(g, name) || coinPic(g, r?.[g] || (typeof r === 'string' ? r : '')); return p ? h('i', { className: `orb real ${cls}`, 'aria-hidden': 'true' }, p) : drawn(k, cls); };
const drawn = (k, cls = '') => h('i', { className: `orb ${cls}`, 'aria-hidden': 'true', style: `--x:${(AT[k] || AT.base)[0]};--y:${(AT[k] || AT.base)[1]}` });
/** Loại của một thao tác, để gộp các biến thể và chọn hình. */
export const kindOf = a => { const k = a.id.split(':')[0]; return k === 'add' ? 'harvest' : k.startsWith('wipe') ? 'bench' : k.startsWith('ex') ? 'ex' : /^(trans|aug|regal|chaos|annul|forge)/.exec(k)?.[1] || k; };
const NAME = { trans: 'Orb of Transmutation', aug: 'Orb of Augmentation', alt: 'Orb of Alteration', regal: 'Regal Orb', ex: 'Exalted Orb', chaos: 'Chaos Orb', annul: 'Orb of Annulment', scour: 'Orb of Scouring', ess: 'Essence', fossil: 'Fossil', harvest: 'Harvest', bench: 'Bench', bone: 'Desecrate', forge: 'Forgemark', base: 'Base' };
/** Nguyên liệu chính của một nhát, để lấy đúng hình. */
const main = a => a.use?.find(([n]) => !/^Omen/.test(n))?.[0] || '';
/** Tên ngắn trên nút. */
export function strikeName(a) {
  if (a.kit) return T(`Harvest: thêm ${a.tag}`, `Harvest: add ${a.tag}`); if (a.id.startsWith('harvest:')) return T(`Harvest: đập lại, có ${a.id.slice(8)}`, `Harvest reforge: ${a.id.slice(8)}`); if (a.id.startsWith('wipe')) return T(`Khoá ${a.lock === 'P' ? 'prefix' : 'suffix'}, xoá ${a.lock === 'P' ? 'suffix' : 'prefix'}`, `Lock ${a.lock === 'P' ? 'prefixes' : 'suffixes'}, scour`);
  if (a.id === 'base') return T('Lấy base trắng khác', 'Take another base'); if (a.id === 'scour') return T('Scouring, làm lại', 'Scouring, start over'); return useName(a.use.filter(([n]) => !/^Omen/.test(n)));
}
const withText = a => { const om = a.use.filter(([n]) => /^Omen/.test(n)).map(([n]) => n); return a.kit?.names.length ? T(`Bench trước: ${kitText(a.kit).join(', ')}`, `Bench first: ${kitText(a.kit).join(', ')}`) : om.length ? T(`kèm ${om.join(', ')}`, `with ${om.join(', ')}`) : ''; };

/** Con số thật của một dòng vừa ra: rút trong khoảng của nó, giữ nguyên cho tới khi dòng đó mất. */
const rolled = new WeakMap(), roll = x => x.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, (_, a, b) => { const d = (a.split('.')[1] || '').length, v = +a + Math.random() * (b - a); return d ? v.toFixed(d) : Math.round(v); });
const textOf = m => { if (!rolled.has(m)) rolled.set(m, (m.txt || m.e.m.x.map(roll)).map(x => line(x.replace(/(\d)\([^)]*\)/g, '$1'))).join(', ')); return rolled.get(m); };

// ---------- Tia lửa ----------
function sparks(root, y, hot) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const c = root.querySelector('canvas'); if (!c) return; const w = c.width = c.clientWidth, H = c.height = c.clientHeight, x = c.getContext('2d'), n = hot ? 90 : 26, P = Array.from({ length: n }, () => { const a = -Math.PI * (0.08 + 0.84 * Math.random()), v = (hot ? 5 : 3) * (0.4 + Math.random()); return { x: w / 2 + (Math.random() - 0.5) * w * 0.5, y, vx: Math.cos(a) * v * 1.6, vy: Math.sin(a) * v, l: 1, d: 0.014 + Math.random() * 0.03 }; });
  const id = c.dataset.run = String(Math.random()); const step = () => { if (c.dataset.run !== id || !c.isConnected) return; x.clearRect(0, 0, w, H); let live = 0; x.lineCap = 'round'; for (const p of P) { if (p.l <= 0) continue; live++; const ox = p.x, oy = p.y; p.x += p.vx; p.y += p.vy; p.vy += 0.16; p.vx *= 0.985; p.l -= p.d; x.strokeStyle = `rgba(255,${Math.round(120 + 110 * p.l)},${Math.round(40 + 90 * p.l)},${Math.max(0, p.l)})`; x.lineWidth = 0.6 + 1.6 * p.l; x.beginPath(); x.moveTo(ox - p.vx, oy - p.vy); x.lineTo(p.x, p.y); x.stroke(); } if (live) requestAnimationFrame(step); else x.clearRect(0, 0, w, H); }; requestAnimationFrame(step);
}

/** Biểu đồ chi phí của các lần làm thử, vạch của mình nằm ở đâu. */
function spread(A, g) {
  const D = A.all, R0 = L => L[L.length >> 1] / (L.reduce((a, x) => a + x, 0) / L.length), hi = D[Math.floor(D.length * 0.96)] || 1, me = A.spent + (A.left || 0) * R0(D), n = 30, B = new Array(n).fill(0); for (const v of D) if (v <= hi) B[Math.min(n - 1, Math.floor(v / hi * n))]++; const top = Math.max(...B), at = Math.min(1, me / hi);
  return h('div', { className: 'spread', role: 'img', 'aria-label': T(`Tổng dự kiến ${fmt(me, g)}`, `Projected total ${fmt(me, g)}`) }, h('div', { className: 'bins' }, B.map((v, i) => h('i', { className: (i + 0.5) / n <= at ? 'on' : '', style: `height:${Math.max(2, v / top * 100)}%` })), h('u', { style: `left:${at * 100}%` })), h('div', { className: 'axis num' }, h('span', null, '0'), h('span', null, fmt(hi, g))));
}

const open = { more: null }; let live = null;
/** Phím cách đánh một nhát ở bất cứ đâu trên trang Lò rèn, trừ khi đang gõ chữ hay đang chọn nút khác. */
document.addEventListener('keydown', e => { if (e.key !== ' ' && e.code !== 'Space' || !live?.root.isConnected || e.ctrlKey || e.altKey || e.target.closest?.('input, select, textarea, button, a, summary')) return; e.preventDefault(); live.key(); });
/** R: kết quả của bộ giải kèm R.anvil. o: { g, base, extra (nút bên dưới), onReal (bỏ món thật) }. */
export function stage(R, o) {
  const A = R.anvil, { g } = o, root = h('section', { className: 'stage-forge', tabIndex: 0, 'aria-label': T('Cái đe', 'The anvil') }); let auto = null, burst = null;
  const hit = m => { if (!m || A.done) return; open.more = null; A.strike(m); burst = A.last; paint(); };
  const stop = () => { clearTimeout(auto); auto = null; };
  const run = () => { if (auto) { stop(); paint(); return; } let k = 1; const tick = () => { if (!root.isConnected) return stop(); for (let i = 0; i < k && !A.done; i++) { const m = A.best(); if (!m) break; A.strike(m); } k = Math.min(4000, Math.ceil(k * 1.18)); burst = A.last; if (A.done || !A.best()) { stop(); paint(); return; } auto = setTimeout(tick, 70); paint(); }; auto = setTimeout(tick, 0); };
  const again = () => { stop(); A.reset(); burst = null; paint(); };
  const key = () => { if (!auto) A.done ? again() : hit(A.best()); }; root.addEventListener('keydown', e => { if (e.target === root && e.key === 'Enter') { e.preventDefault(); key(); } });

  function tray(M) {
    const by = new Map(); for (const m of M) { const k = kindOf(m.a); if (!by.has(k)) by.set(k, []); by.get(k).push(m); } const list = [...by].sort((a, b) => b[1][0].best - a[1][0].best || a[1][0].extra - b[1][0].extra);
    const note = m => m.best ? T('rẻ nhất lúc này', 'cheapest now') : m.extra < A.left * 0.005 ? T('ngang nhau', 'about equal') : T(`phí ${fmt(m.extra, g)}`, `wastes ${fmt(m.extra, g)}`);
    const row = (m, k, more) => h('li', { className: `mv${m.best ? ' best' : m.extra > A.left * 0.25 ? ' poor' : ''}` }, h('button', { onclick: () => hit(m), disabled: !!auto, title: L([m.a.vi, m.a.en]) }, orb(k, '', main(m.a)), m.a.use.some(([n]) => /^Omen/.test(n)) && orb('omen', 'tag-omen', m.a.use.find(([n]) => /^Omen/.test(n))[0]), h('span', null, h('b', null, strikeName(m.a)), withText(m.a) && h('small', null, withText(m.a)), h('small', { className: 'judge' }, note(m))), h('em', { className: 'num' }, fmt(m.a.cost, g))), more > 0 && h('button', { className: 'more', 'aria-expanded': String(open.more === k), onclick: () => { open.more = open.more === k ? null : k; paint(); } }, open.more === k ? T('Thu gọn', 'Less') : T(`${more} kiểu khác`, `${more} more`)));
    return h('ul', { className: 'tray' }, list.map(([k, V]) => [row(V[0], k, V.length - 1), open.more === k && V.slice(1, 9).map(m => row(m, k, 0))]));
  }
  function plate() {
    const it = A.item, F = R.F, s = A.state, cap = F.cap, now = it.r === 'R' ? F.cap : it.r === 'M' ? F.magic : { P: 0, S: 0 }, last = burst, side = q => {
      const goals = F.goal.map((e, i) => i).filter(i => F.side[i] === q), mine = it.L.filter(m => m.e.s === q), used = new Set(), rows = [];
      for (const i of goals) { const m = mine.find(x => F.cls.get(x.e) === `h${i}`) || mine.find(x => F.cls.get(x.e) === `b${i}`); if (m) used.add(m); rows.push([m, i]); } for (const m of mine) if (!used.has(m)) rows.push([m, -1]); while (rows.length < cap[q]) rows.push([null, -1]);
      // món đang đầy dòng thừa thì chỗ chờ dòng cần không có thật: bớt các ô chờ cho đúng số chỗ
      while (rows.length > cap[q]) { const x = rows.findLastIndex(r => !r[0]); if (x < 0) break; rows.splice(x, 1); }
      return h('div', { className: 'half' }, h('h3', null, q === 'P' ? 'Prefix' : 'Suffix', h('span', { className: 'num' }, `${mine.length}/${now[q] || cap[q]}`)), h('ol', null, rows.map(([m, i], x) => { const c = m && F.cls.get(m.e), good = c?.[0] === 'h', jam = c?.[0] === 'b' && i >= 0, help = c?.[0] === 'x', shut = !m && x >= now[q]; return h('li', { className: `slot ${m ? good ? 'gold' : jam ? 'jam' : 'iron' : i >= 0 ? 'want' : 'void'}${shut ? ' shut' : ''}${m && last?.added.includes(m) ? ' fresh' : ''}` }, m ? h('b', null, textOf(m)) : i >= 0 ? h('span', null, T('cần ', 'needs '), givesText(F.goal[i].m)) : h('span', null, T('trống', 'open')), jam && h('small', null, T('bậc thấp, đang chắn chỗ', 'too low, blocks the family')), help && h('small', null, T('chắn nhóm giúp mình', 'blocks a family for you')), m && good && h('small', null, T('dòng cần', 'wanted'))); })));
    };
    const pre = it.L.find(m => m.e.s === 'P'), suf = it.L.find(m => m.e.s === 'S'), name = it.r === 'M' ? `${pre?.e.m.a ? `${pre.e.m.a} ` : ''}${F.base.n}${suf?.e.m.a ? ` ${suf.e.m.a}` : ''}` : F.base.n;
    return h('div', { className: `item r${it.r}${A.done ? ' finished' : ''}${last?.failed ? ' broken' : ''}` }, h('header', null, h('span', { className: 'onit' }, itemPic(g, { base: F.base.n, rarity: { N: 'NORMAL', M: 'MAGIC', R: 'RARE' }[it.r] }) || ''), h('h2', null, name), h('p', null, `${{ N: T('Trắng', 'Normal'), M: 'Magic', R: 'Rare' }[it.r]}, item level ${F.ilvl}`)), side('P'), side('S'), last?.failed && h('p', { className: 'crack' }, T('Rèn trượt, món đã khoá. Lấy base khác.', 'The reforge missed and the item is locked. Take another base.')));
  }
  function action(M) {
    if (A.done) { const l = A.luck(); return h('div', { className: 'act' }, h('p', { className: 'win' }, h('b', null, T('Xong!', 'Done!')), ' ', T(`${big(A.n)} nhát, hết ${fmt(A.spent, g)}. ${l >= 0.5 ? `May hơn ${pct(l)} số lần làm món này.` : `Xui hơn ${pct(1 - l)} số lần làm món này.`}`, `${big(A.n)} strikes for ${fmt(A.spent, g)}. ${l >= 0.5 ? `Luckier than ${pct(l)} of runs.` : `Unluckier than ${pct(1 - l)} of runs.`}`)), h('div', { className: 'btns' }, h('button', { className: 'main strike', onclick: again }, T('Làm lại từ đầu', 'Start again')))); }
    const m = M[0]; if (!m) return h('p', { className: 'none' }, T('Món này không đi tiếp được bằng các nguyên liệu đang có giá.', 'No way forward with priced materials.')); const o1 = A.odds(m.a), say = [o1.end > 0.004 ? T(`${pct(o1.end)} xong luôn`, `${pct(o1.end)} finishes it`) : o1.hit > 0 && T(o1.hit > 0.004 ? `${pct(o1.hit)} ra dòng cần` : `1 trên ${many(1 / o1.hit)} ra dòng cần`, o1.hit > 0.004 ? `${pct(o1.hit)} for a wanted line` : `1 in ${many(1 / o1.hit)} hits`), o1.lose > 0.004 && T(`${pct(o1.lose)} mất dòng tốt`, `${pct(o1.lose)} to lose a good line`)].filter(Boolean).join(', ');
    return h('div', { className: 'act' }, h('div', { className: 'btns' }, h('button', { className: 'main strike', disabled: !!auto, onclick: () => hit(m) }, orb(kindOf(m.a), '', main(m.a)), h('span', null, strikeName(m.a), h('small', null, say || L([m.a.vi, m.a.en])))), h('button', { className: 'auto', onclick: run }, auto ? T('Dừng', 'Stop') : T('Tự rèn tới xong', 'Forge to the end')), A.n > 0 && h('button', { className: 'quiet', onclick: again }, T('Làm lại', 'Reset'))), h('p', { className: 'dim how' }, m.a.kit ? [T('Trong game: ', 'In game: '), withText(m.a) && `${withText(m.a)}. `, T('Rồi dùng ', 'Then use '), lifeText(m.a)] : [L([m.a.vi, m.a.en]), withText(m.a) ? `, ${withText(m.a)}` : '', '. ', T('Phím cách để đánh.', 'Space to strike.')]));
  }
  function ledger() {
    const l = A.luck(), lost = A.log.slice(0, 5), what = q => q.failed ? T('trượt', 'missed') : [q.added.length && T(`ra ${q.added.map(m => famName(m.e)).join(', ')}`, `got ${q.added.map(m => famName(m.e)).join(', ')}`), q.lost.length && q.lost.length < 4 && !/^(alt|chaos|ess|fossil|harvest:|scour|base)/.test(q.a.id) && T(`mất ${q.lost.map(m => famName(m.e)).join(', ')}`, `lost ${q.lost.map(m => famName(m.e)).join(', ')}`)].filter(Boolean).join(', ') || T('xoá trắng', 'wiped');
    return h('div', { className: 'ledger' }, h('dl', null, h('div', null, h('dt', null, T('Đã tiêu', 'Spent')), h('dd', null, A.spent ? fmt(A.spent, g) : `0 ${unit(g)}`)), h('div', null, h('dt', null, T('Còn khoảng', 'About to go')), h('dd', null, A.done ? T('xong', 'done') : Number.isFinite(A.left) ? fmt(A.left, g) : '?'))), spread(A, g),
      h('p', null, A.spent > R.sol.cost * 0.03 ? l >= 0.5 ? T(`Đang may hơn ${pct(l)} số lần làm món này.`, `Luckier than ${pct(l)} of runs so far.`) : T(`Đang xui hơn ${pct(1 - l)} số lần làm món này.`, `Unluckier than ${pct(1 - l)} of runs so far.`) : T(`Một nửa số lần xong dưới ${fmt(R.trial.p50, g)}, 9 trên 10 lần dưới ${fmt(R.trial.p90, g)}.`, `Half of all runs finish under ${fmt(R.trial.p50, g)}, 9 in 10 under ${fmt(R.trial.p90, g)}.`)),
      A.n > 0 && h('p', { className: A.waste > A.spent * 0.05 ? 'warn' : 'dim' }, T(`${big(A.right)} trên ${big(A.n)} nhát đúng cách rẻ nhất${A.waste > 0.5 ? `, phí ${fmt(A.waste, g)} vì chọn khác` : ''}.`, `${big(A.right)} of ${big(A.n)} strikes were the cheapest choice${A.waste > 0.5 ? `, ${fmt(A.waste, g)} wasted` : ''}.`)),
      lost.length > 0 && h('ol', { className: 'log' }, lost.map(q => h('li', null, orb(kindOf(q.a), '', main(q.a)), h('span', null, what(q))))), o.extra);
  }
  function paint() {
    const M = A.moves(), keep = document.activeElement === root || root.contains(document.activeElement), y = root.querySelector('.tray')?.scrollTop || 0;
    root.replaceChildren(h('canvas', { 'aria-hidden': 'true' }), h('div', { className: 'tray-box' }, h('h3', null, T('Trên bàn thợ', 'On the bench')), A.done ? h('p', { className: 'dim' }, T('Món đã xong.', 'The item is finished.')) : tray(M)), h('div', { className: 'anvil' }, plate(), action(M)), ledger());
    if (keep) root.focus({ preventScroll: true }); const t = root.querySelector('.tray'); if (t) t.scrollTop = y;
    if (burst && !(auto && Math.random() > 0.35)) { const f = root.querySelector('.fresh'), b = root.getBoundingClientRect(), hot = burst.added.some(m => R.F.cls.get(m.e)?.[0] === 'h') || A.done; const yy = f ? f.getBoundingClientRect().top - b.top + 14 : root.clientHeight * 0.45; requestAnimationFrame(() => sparks(root, yy, hot)); } burst = null;
  }
  live = { root, key }; root.addEventListener('focusin', () => { live = { root, key }; }); paint(); return root;
}
