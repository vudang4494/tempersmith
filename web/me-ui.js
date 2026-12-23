// Màn chính: nhân vật của bạn, tiêu bao nhiêu thì mạnh lên bao nhiêu, và làm việc gì trước. Mọi con số do Path of Building tính.
import { E, after, checkPlan, grow, holds, open as openEngine, packed, planKey, replant, saved, scan, setMain, stale, tryAll } from './engine.js';
import { G, GEMS, S, SLOTS, T, char, fmt, givesText, h, openLink, priceSnap, save, unit } from './common.js';
import { SLOT, bundle, conditional, correct, ladder, rung } from './plan.js';
import { say } from './lines-vi.js';
import { gemVi as supVi } from './gem-vi.js';
import { pasteCode } from './live-ui.js';
import { orb } from './stage.js';
import { tradeUrl } from './trade.js';
import { uniqueLine, uniquePane } from './unique-ui.js';
import { treeLine, treePane } from './tree-ui.js';

const NS = 'http://www.w3.org/2000/svg', svg = (t, a = {}, ...k) => { const e = document.createElementNS(NS, t); for (const [n, v] of Object.entries(a)) if (v != null) e.setAttribute(n, v); e.append(...k); return e; };
const P2A = Object.fromEntries(Object.entries(SLOT).map(([a, p]) => [p, a])), slotVi = p => { const q = SLOTS.find(([k]) => k === P2A[p]); return q ? T(q[1], q[2]) : p; };
export const pct1 = x => { const v = (Math.exp(x) - 1) * 100; return `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(Math.abs(v) < 9.95 ? 1 : 0)}%`; };
const big = x => x >= 1e6 ? `${(x / 1e6).toFixed(2)}M` : String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f'), HIT = [['Physical', 'Vật lý', 'Physical'], ['Fire', 'Lửa', 'Fire'], ['Cold', 'Băng', 'Cold'], ['Lightning', 'Sét', 'Lightning'], ['Chaos', 'Chaos', 'Chaos']];
const NEED = { Fire: ['kháng Lửa tụt dưới mức cần', 'fire resistance drops too low'], Cold: ['kháng Băng tụt dưới mức cần', 'cold resistance drops too low'], Lightning: ['kháng Sét tụt dưới mức cần', 'lightning resistance drops too low'], Spirit: ['mất Spirit đang dùng', 'loses Spirit in use'], Speed: ['chạy chậm hơn', 'moves slower'], Aura: ['không đủ Mana để giữ các aura', 'not enough Mana for your auras'], Str: ['thiếu Strength', 'not enough Strength'], Dex: ['thiếu Dexterity', 'not enough Dexterity'], Int: ['thiếu Intelligence', 'not enough Intelligence'] };
export const badText = k => NEED[k] ? T(...NEED[k]) : '';

let fixes = { k: '', n: 0 }, exact = null, exactKey = '', timer = 0, seen = null, drag = false, memo = { k: '' };
const prefs = ch => ch.plan ??= { budget: null, taste: 0.35 };
const top = g => priceSnap(g).divine * 25, X = (b, g) => Math.log(b) / Math.log(top(g)), money = (x, g) => Math.exp(x * Math.log(top(g)));
const start = g => g === 'poe2' ? 60 : 80;
/** Dữ liệu của lần quét: đang chạy, đã lưu, hoặc của lần giá trước. */
function data(ch) { const live = E.scan && holds(ch) ? E.scan : null, old = saved(ch) || stale(ch); return old ? { ...old, live: !!live, scan: live } : live ? { ...live, base: E.info?.stats && { ...E.info.stats, manaF: live.manaF }, live: true } : null; }

function rungs(ch, D) { const p = prefs(ch), k = `${D.good.length}|${p.taste}|${ch.done?.length || 0}`; if (memo.k !== k || memo.g !== D.good) memo = { k, g: D.good, pts: ladder(D.good, p.taste, D.base, top(ch.game)) }; return memo.pts; }

// ---------- Đường tiền và lực ----------
function chart(ch, D, on) {
  const g = ch.game, p = prefs(ch), slim = innerWidth < 820, W = slim ? 400 : 760, H = 222, L = 46, R = 14, TOP = 16, B = 34, pts = rungs(ch, D), hi = Math.max(0.08, ...pts.map(q => Math.max(q.dmg, q.tough))) * 1.12, x = b => L + Math.max(0, X(b, g)) * (W - L - R), y = v => H - B - Math.max(0, v) / hi * (H - TOP - B), path = f => pts.map((q, i) => `${i ? 'L' : 'M'}${x(q.b).toFixed(1)} ${y(f(q)).toFixed(1)}`).join(''), area = f => `${path(f)}L${x(top(g))} ${H - B}L${L} ${H - B}Z`;
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'curve', role: 'img', 'aria-label': T('Tiêu bao nhiêu thì mạnh lên bao nhiêu', 'Power gained for each budget') });
  const step = [0.05, 0.1, 0.2, 0.25, 0.5, 1].find(v => Math.log(1 + v) >= hi / 5) || 1; for (let v = 0; Math.log(1 + v) < hi; v += step) { const yy = y(Math.log(1 + v)); s.append(svg('line', { x1: L, x2: W - R, y1: yy, y2: yy, class: 'grid' }), svg('text', { x: L - 8, y: yy + 4, class: 'ylab' }, v ? `+${Math.round(v * 100)}%` : '0')); }
  const dv = priceSnap(g).divine; for (const [b, t] of [[2, `2 ${unit(g)}`], [10, '10'], [40, '40'], [dv, '1 Divine'], [dv * 5, '5'], [dv * 20, '20 Divine']]) if (b < top(g) && !(slim && (b === 10 || t === '5'))) s.append(svg('text', { x: x(b), y: H - 10, class: 'xlab' }, t), svg('line', { x1: x(b), x2: x(b), y1: H - B, y2: H - B + 5, class: 'tickm' }));
  s.append(svg('path', { d: area(q => q.tough), class: 'at' }), svg('path', { d: area(q => q.dmg), class: 'ad' }), svg('path', { d: path(q => q.tough), class: 'lt' }), svg('path', { d: path(q => q.dmg), class: 'ld' }));
  const mark = svg('g', { class: 'mark' }), ml = svg('line', { y1: TOP - 6, y2: H - B }), md = svg('circle', { r: 6, class: 'cd' }), mt = svg('circle', { r: 6, class: 'ct' }); mark.append(ml, mt, md); s.append(mark);
  const put = (b, sum) => { ml.setAttribute('x1', x(b)); ml.setAttribute('x2', x(b)); md.setAttribute('cx', x(b)); mt.setAttribute('cx', x(b)); md.setAttribute('cy', y(sum.dmg)); mt.setAttribute('cy', y(sum.tough)); };
  const from = e => { const r = s.getBoundingClientRect(), u = ((e.clientX - r.left) / r.width * W - L) / (W - L - R); return Math.max(1, Math.min(top(g), money(Math.max(0, Math.min(1, u)), g))); };
  s.addEventListener('pointerdown', e => { drag = true; s.setPointerCapture(e.pointerId); on(from(e)); }); s.addEventListener('pointermove', e => { if (drag) on(from(e)); }); const up = () => { if (drag) { drag = false; on(null); } }; s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
  return { el: s, put };
}

// ---------- Một việc cần làm ----------
const ICON = { quality: 'scour', rune: 'aug', anoint: 'ess', catalyst: 'fossil', gemq: 'regal', support: 'bone', bench: 'chaos' };
/** Dòng có khoảng số, ví dụ +(15-25): dịch theo số thấp nhất rồi ghi lại đủ khoảng. */
const span = x => { const R = [...x.matchAll(/\((-?[\d.]+)-(-?[\d.]+)\)/g)], full = x.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, '$1–$2'); if (S.lang !== 'vi') return full; let t = say(x, 'vi'); if (t === x) return full; for (const [, a, b] of R) t = t.replace(new RegExp(`(?<![\\d.–])${a.replace('.', '\\.')}(?![\\d.–])`), `${a}–${b}`); return t; };
const viLines = L => (L || []).map(x => say(x, S.lang)).join('. ');
function title(c) {
  const s = c.slot ? slotVi(c.slot) : '', k = c.all?.length > 1 ? `${c.all.length} ` : ''; if (c.kind === 'quality') return T(`Nâng Quality của ${s} từ ${c.from}% lên 20%`, `Raise ${s} quality from ${c.from}% to 20%`);
  if (c.kind === 'rune') return c.fresh ? T(`Đục thêm ${k}lỗ cho ${s}, đặt ${k}${c.name}`, `Add ${k || 'a '}socket${k ? 's' : ''} to ${s} and place ${k}${c.name}`) : c.old ? T(`Đặt ${k}${c.name} vào ${s}, thay ${c.old}`, `Place ${k}${c.name} in ${s} over ${c.old}`) : T(`Đặt ${k}${c.name} vào ${k}lỗ trống của ${s}`, `Place ${k}${c.name} in the open ${s} socket${k ? 's' : ''}`);
  if (c.kind === 'anoint') return c.old ? T(`Khắc ${c.name} lên ${s}, thay ${c.old}`, `Anoint ${s} with ${c.name} over ${c.old}`) : T(`Khắc ${c.name} lên ${s}`, `Anoint ${s} with ${c.name}`);
  if (c.kind === 'bench') return T(`Craft ở bench lên ${s}: ${c.lines.map(span).join('. ')}`, `Bench craft on ${s}: ${c.lines.map(span).join('. ')}`);
  if (c.kind === 'catalyst') return T(`Dùng ${c.name} lên ${s} tới 20%`, `Use ${c.name} on ${s} up to 20%`); if (c.kind === 'gemq') return T(`Nâng Quality skill ${c.name} lên 20%`, `Raise ${c.name} quality to 20%`); return T(`Đổi ${c.old} lấy ${c.name}`, `Swap ${c.old} for ${c.name}`);
}
/** Vì sao món đang có là phí: rune kháng trong khi kháng đã dư. */
function waste(c, base) { if (c.kind !== 'rune' || !c.old) return ''; const e = ['Fire', 'Cold', 'Lightning'].find(k => (c.d?.[k] || 0) < 0); if (!e) return ''; const over = base[e] - base[`${e}Max`], q = HIT.find(x => x[0] === e); return over >= -c.d[e] ? T(`${c.old} đang phí vì kháng ${q[1]} dư ${Math.round(over)}%. `, `${c.old} is wasted: ${q[2].toLowerCase()} resistance is ${Math.round(over)}% over the cap. `) : ''; }
const partly = c => c.part ? T(`Con số bên cạnh chưa tính phần có điều kiện: "${say((c.lines || []).find(conditional) || '', S.lang)}". `, `The gain leaves out the conditional part: "${(c.lines || []).find(conditional) || ''}". `) : '';
function detail(c, base) {
  const w = waste(c, base); if (c.kind === 'quality') return T('Mọi chỉ số gốc của món tăng theo Quality.', 'Raises the base stats of the item.'); if (c.kind === 'gemq' || c.kind === 'catalyst') return T('Làm mạnh thêm thứ đang có, không đổi dòng nào.', 'Strengthens what you have, changes no modifier.');
  if (c.kind === 'bench') { const at = c.side === 'P' ? 'prefix' : 'suffix'; return [partly(c), c.over ? T(`Chiếm 1 ${at}. Phải bỏ dòng craft cũ: ${viLines(c.over)}. Con số đã trừ phần mất đi.`, `Uses a ${at}. Replaces your current craft: ${c.over.join('. ')}. The gain already subtracts it.`) : T(`Món này còn trống ${at}, craft vào là có, không ảnh hưởng dòng khác.`, `This item has an open ${at}; nothing else changes.`)]; }
  if (c.kind === 'anoint') { return [viLines(c.lines), '. ', partly(c), c.was ? T(`Đổi lại mất: ${viLines(c.was)}. `, `You lose: ${c.was.join('. ')}. `) : ''].filter(Boolean); }
  return [w, viLines(c.lines), '. ', partly(c), !w && c.was ? T(` Đổi lại mất: ${viLines(c.was)}.`, ` You lose: ${c.was.join('. ')}.`) : ''];
}
const same = (a, b) => a.kind === 'rune' && b.kind === 'rune' && a.slot === b.slot && a.name === b.name && a.old === b.old && a.fresh === b.fresh;
/** Hai lỗ của cùng một món đặt cùng một rune thì hiện thành một việc. */
const fold = L => { const out = []; for (const c of L) { const o = out.find(x => same(x, c)); if (o) { o.all.push(c); o.dmg += c.dmg; o.tough += c.tough; o.cost += c.cost; o.use = o.use.map(([n, q]) => [n, q + (c.use.find(u => u[0] === n)?.[1] || 0)]); } else out.push({ ...c, all: [c] }); } return out; };
const buy = (c, g) => c.use.length ? c.use.map(([n, q]) => `${q} × ${n}`).join(', ') : c.kind === 'support' ? (c.tier ? T(`Uncut Support Gem bậc ${c.tier}`, `Uncut Support Gem tier ${c.tier}`) : c.name) : '';
const gains = c => [Math.abs(c.dmg) >= 0.001 && h('b', { className: `gd${c.dmg < 0 ? ' minus' : ''}` }, `${pct1(c.dmg)} `, h('span', null, 'damage')), Math.abs(c.tough) >= 0.001 && h('b', { className: `gt${c.tough < 0 ? ' minus' : ''}` }, `${pct1(c.tough)} `, h('span', null, T('độ trâu', 'toughness')))];

// ---------- Trang ----------
export function mePage(o) {
  const ch = char(), g = ch.game; if (!ch.code || !packed(g)) return empty(ch, o);
  const wake = () => openEngine(ch).then(() => { if (saved(ch)) after(ch, prefs(ch).taste, view); else scan(ch, prefs(ch).taste); }, () => {}); if (E.key && !holds(ch) ? E.at !== 'loading' || !E.key.startsWith(`${ch.id}|`) : E.at === 'off' && !(saved(ch) && seen === ch.id)) { seen = ch.id; exactKey = ''; wake(); }
  const D = data(ch), info = holds(ch) ? E.info : null, p = prefs(ch); p.budget ??= start(g);
  if (E.at === 'error' && !D) return h('div', { className: 'me single' }, h('h1', null, T('Không mở được nhân vật này', 'Could not open this character')), h('p', { className: 'lead' }, E.error), h('div', { className: 'acts' }, h('button', { className: 'main', onclick: () => { E.at = 'off'; E.key = null; o.redraw(); } }, T('Thử lại', 'Try again'))), pasteCode(o.redraw));
  const base = D?.base || info?.stats, hero = h('section', { className: 'hero' }), steps = h('ol', { className: 'todo' }), read = h('div', { className: 'read' }), sumLine = h('p', { className: 'sum' }), body = h('div', { className: 'mebody' }), more = h('div', { className: 'more' }); let C = null, list = [];
  const paintSteps = () => {
    list = D && base ? rung(rungs(ch, D), p.budget).list : []; const sum = { dmg: list.reduce((a, c) => a + c.dmg, 0), tough: list.reduce((a, c) => a + c.tough, 0) }, cost = list.reduce((a, c) => a + c.cost, 0), key = JSON.stringify([ch.id, ch.done?.length, list.map(c => c.place + c.name)]);
    C?.put(p.budget, sum); const ex = exactKey === key ? exact : null, v = ex || sum;
    sumLine.replaceChildren(h('b', { className: 'amt' }, list.length ? fmt(cost, g) : T('Chưa có việc nào', 'Nothing yet')), list.length ? h('span', null, T(' thì được ', ' buys '), Math.abs(v.dmg) >= 0.001 ? [h('b', { className: 'gd' }, `${pct1(v.dmg)} damage`), T(' và ', ' and ')] : '', h('b', { className: 'gt' }, T(`${pct1(v.tough)} độ trâu`, `${pct1(v.tough)} toughness`))) : '');
    read.replaceChildren(...stats(base, ex, sum)); const rows = fold(list).map((c, i) => row(c, i, g, base, async b => { b.disabled = true; b.textContent = '…'; try { await finish(ch, c.all, D); } catch (e) { console.warn(e.message); } o.redraw(); })); more.replaceChildren(...(D && base && !D.live ? next(rungs(ch, D), p, list, g, move) : []));
    steps.replaceChildren(...(rows.length ? rows : [h('li', { className: 'none' }, D?.live ? T('Đang thử, kết quả hiện dần ở đây.', 'Testing. Results appear here as they come in.') : T('Với số tiền này chưa có việc nào đáng làm. Kéo vạch sang phải.', 'Nothing is worth doing at this budget. Drag the marker right.'))]));
    if (!ex && list.length && !drag && info && E.at === 'ready') { clearTimeout(timer); timer = setTimeout(async () => { try { const r = await checkPlan(ch, list, bundle(list, info.gear), p.taste, sum), k2 = `${ch.id}|${D.good.length}|${Math.round(p.budget)}|${p.taste}`; fixes = fixes.k === k2 ? fixes : { k: k2, n: 0 };
      if (r.real && !D.live && fixes.n < 5) { fixes.n++; correct(D.good, list, r.real, r);
        memo = { k: '' }; save(); paintSteps(); chartAgain(); return; } exact = r; exactKey = key; paintSteps(); } catch (e) { console.warn(e.message); } }, 220); }
  };
  const move = b => { if (b != null) p.budget = b < 20 ? Math.round(b * 2) / 2 : Math.round(b); else save(); range.value = X(p.budget, g); paintSteps(); };
  const range = h('input', { type: 'range', min: 0, max: 1, step: 0.005, value: X(p.budget, g), 'aria-label': T('Ngân sách', 'Budget'), oninput: e => { drag = true; move(money(+e.target.value, g)); }, onchange: () => { drag = false; move(null); } });
  if (view === 'gear' && base && D?.good?.length) C = chart(ch, D, move);
  const chartAgain = () => { const old = C.el; C = chart(ch, D, move); old.replaceWith(C.el); paintSteps(); };
  const taste = h('div', { className: 'taste', role: 'group', 'aria-label': T('Ưu tiên', 'Priority') }, [[0.15, T('Sống sót', 'Survive')], [0.35, T('Hardcore', 'Hardcore')], [0.65, 'Damage']].map(([v, n]) => h('button', { 'aria-pressed': String(p.taste === v), onclick: () => { p.taste = v; save(); o.redraw(); grow(ch, v); } }, n)));
  const plan = D && base ? rung(rungs(ch, D), p.budget) : null, views = h('nav', { className: 'views', 'aria-label': T('Nâng phần nào', 'What to improve') }, [['gear', T('Đồ và gem', 'Gear and gems'), plan?.list.length ? `${fmt(plan.cost, g)}: ${pct1(plan.dmg)} damage, ${pct1(plan.tough)} ${T('độ trâu', 'toughness')}` : T('đang thử', 'testing')], ['tree', T('Cây passive', 'Passive tree'), treeLine(ch, p.taste)], ['unique', T('Đồ Unique', 'Unique items'), uniqueLine(ch, p.taste)]].map(([k, n, t]) => h('button', { 'aria-current': view === k ? 'true' : null, onclick: () => { view = k; o.redraw(); } }, h('b', null, n), h('span', null, t))));
  hero.append(h('div', { className: 'herot' }, h('div', { className: 'whois' }, h('h1', null, ch.name), h('span', null, `${info?.asc && info.asc !== ch.name ? `${info.asc}, ` : ''}level ${ch.level}`), info ? skillPick(ch, info, o) : ''), taste, h('button', { className: 'quiet', onclick: () => { paste = !paste; o.redraw(); } }, T('Dán mã mới', 'Paste a new code')), h('button', { className: 'quiet', onclick: () => o.go('char') }, T('Sửa', 'Edit'))),
    info?.timeless ? h('p', { className: 'caution' }, T(`Nhân vật này đeo ${info.timeless}. App chưa mang bảng dữ liệu của loại jewel này nên damage và máu tính thiếu phần nó cho; so sánh giữa các việc vẫn đúng.`, `This character wears ${info.timeless}. Its lookup data is not included, so totals miss what it grants; comparisons between steps still hold.`)) : '',
    paste ? h('div', { className: 'pasteb' }, howto(), pasteCode((m, ok) => { paste = !ok; o.redraw(m); })) : '',
    progress(D, ch, o), base ? views : '', base && view === 'gear' ? h('div', { className: 'board' }, h('div', { className: 'plot' }, C ? [C.el, range, h('p', { className: 'keys' }, h('span', { className: 'gd' }, 'Damage'), h('span', { className: 'gt' }, T('Độ trâu', 'Toughness')), h('span', { className: 'dim' }, T('Kéo vạch để đổi ngân sách', 'Drag the marker to change the budget')))] : h('div', { className: 'blank' })), read) : '');
  paintSteps(); const todoCol = h('section', { className: 'col' }, h('div', { className: 'colh' }, h('h2', null, T('Làm theo thứ tự này', 'Do these in order')), h('button', { className: 'small', onclick: e => shop(list, e.currentTarget) }, T('Chép danh sách cần mua', 'Copy shopping list'))), sumLine, steps, more, ch.done?.length ? h('p', { className: 'dim' }, T(`Đã đánh dấu làm xong ${ch.done.length} việc. `, `${ch.done.length} steps marked done. `), h('button', { className: 'link', onclick: () => { ch.done = []; delete S.plans?.[ch.id]; E.key = null; E.opening = null; save(); o.redraw(); } }, T('Bỏ đánh dấu, tính lại', 'Clear and recount'))) : '');
  body.append(todoCol, h('section', { className: 'col2' }, free(ch, D, info, o), slotsPane(ch, D, base, o)));
  return h('div', { className: 'me' }, hero, !base ? '' : view === 'gear' ? body : view === 'unique' ? uniquePane(ch, p.taste, base, { redraw: o.redraw, wear: async x => { await wearUnique(ch, x); } }) : treePane(ch, p.taste, { redraw: o.redraw, replant: async s => { await replant(ch, s); exactKey = ''; after(ch, p.taste, 'tree'); } }));
}
/** Có thêm tiền thì làm gì tiếp: nấc kế tiếp thật sự khác. */
function next(R, p, list, g, move) {
  const now = rung(R, p.budget), mine = new Map(), id = c => `${c.kind}|${c.slot}|${c.name}`, fresh = c => { const n = mine.get(id(c)) || 0; if (n > 0) { mine.set(id(c), n - 1); return false; } return true; }, reset = () => { mine.clear(); for (const c of list) mine.set(id(c), (mine.get(id(c)) || 0) + 1); }, q = R.find(x => x.b > p.budget * 1.25 && worthIt(x, now) && (reset(), x.list.some(fresh))); if (!q) return []; reset(); const add = fold(q.list.filter(fresh));
  return [h('h3', null, T(`Có thêm khoảng ${fmt(q.cost - now.cost, g)} thì làm tiếp`, `With about ${fmt(q.cost - now.cost, g)} more`)), h('ul', null, add.map(c => h('li', null, title(c), ' ', gains(c)))), h('button', { className: 'small', onclick: () => { move(q.b); move(null); } }, T(`Xem kế hoạch ${fmt(q.cost, g)}: ${pct1(q.dmg)} damage, ${pct1(q.tough)} độ trâu`, `See the ${fmt(q.cost, g)} plan: ${pct1(q.dmg)} damage, ${pct1(q.tough)} toughness`))];
}
const worthIt = (x, now) => x.dmg + x.tough > now.dmg + now.tough + 0.05;
let paste = false, slot = null, view = 'gear';
function shop(L, b) { const m = new Map(); for (const c of L) for (const [n, q] of c.use) m.set(n, (m.get(n) || 0) + q); const t = [...m].map(([n, q]) => `${q} × ${n}`).join('\n'), old = b.textContent; navigator.clipboard.writeText(t).then(() => { b.textContent = T('Đã chép', 'Copied'); }, () => { b.textContent = T('Không chép được', 'Could not copy'); }); setTimeout(() => { b.textContent = old; }, 1600); }
/** Đã đổi sang món Unique này: mặc hẳn trong Path of Building rồi quét lại các việc của ô đó. */
async function wearUnique(ch, x) { await tryAll(ch, [{ slot: x.slot, unique: x.key, ...(x.variant && { variant: x.variant }) }], true); ch.done = [...(ch.done || []), { slot: x.slot, unique: x.key, ...(x.variant && { variant: x.variant }) }]; exactKey = ''; delete S.plans?.[ch.id]; save(); scan(ch, prefs(ch).taste); }
/** Đánh dấu đã làm: đổi hẳn trên nhân vật trong Path of Building, các việc còn lại tính tiếp từ đó. */
async function finish(ch, L, D) {
  const info = await openEngine(ch), real = bundle(L, info.gear, true), r = await tryAll(ch, real, true); ch.done = [...(ch.done || []), ...real]; exactKey = ''; const pl = S.plans?.[ch.id]; if (!pl) { save(); return; } pl.trees = null; pl.uniq = null; setTimeout(() => after(ch, prefs(ch).taste, view));
  const gone = new Set(L.map(c => c.place)), rune = L[0].kind === 'rune' ? L[0] : null; pl.base = { ...E.info.stats, manaF: pl.base.manaF }; pl.sup = pl.sup.filter(x => L[0].kind !== 'support'); pl.good = pl.good.filter(x => !gone.has(x.place)); void r;
  if (rune?.fresh) pl.good = pl.good.map(x => x.kind === 'rune' && x.slot === rune.slot && x.fresh ? { ...x, socket: x.socket } : x); save();
}
function row(c, i, g, base, done) {
  return h('li', { className: c.kind }, orb(ICON[c.kind]), h('div', { className: 'tx' }, h('h3', null, title(c)), h('p', null, detail(c, base)), h('p', { className: 'dim' }, buy(c, g))), h('div', { className: 'gn' }, gains(c)), h('div', { className: 'end' }, h('b', { className: 'num' }, c.cost ? fmt(c.cost, g) : T('không tốn orb', 'no orbs')), h('button', { className: 'small', onclick: e => done(e.currentTarget) }, T('Đã làm', 'Done'))));
}
function stats(b, ex, sum) {
  if (!b) return []; const r = (n, a, z, cls = '') => h('div', { className: cls }, h('dt', null, n), h('dd', null, h('span', null, big(a)), z != null && Math.abs(z / Math.max(1, a) - 1) > 0.004 ? [h('i', { 'aria-hidden': 'true' }), h('b', { className: z < a ? 'minus' : '' }, big(z))] : ''));
  const low = HIT.reduce((m, q) => b[`${q[0]}MaximumHitTaken`] < b[`${m[0]}MaximumHitTaken`] ? q : m); const res = ['Fire', 'Cold', 'Lightning', 'Chaos'].map(k => { const v = ex ? ex[k] : b[k], cap = b[`${k}Max`] >= 75 ? b[`${k}Max`] : 75, q = HIT.find(x => x[0] === k); return h('span', { className: `r${k}${v < cap ? ' short' : ''}`, title: T(`Kháng ${q[1]}`, `${q[2]} resistance`) }, h('small', null, T(q[1], q[2])), `${Math.round(v)}%`); });
  return [h('dl', null, b.dps > 0 && r('Damage', b.dps, ex ? ex.dps : b.dps * Math.exp(sum.dmg), 'gd'), r('Life', b.Life, ex?.Life), r('Energy Shield', b.EnergyShield, ex?.EnergyShield)),
    h('h3', null, T('Đòn to nhất chịu được', 'Largest hit you survive')), h('dl', null, HIT.map(q => r(T(q[1], q[2]), b[`${q[0]}MaximumHitTaken`], ex?.[`${q[0]}MaximumHitTaken`], q === low ? 'low' : ''))), h('p', { className: 'resl' }, res)];
}
function skillPick(ch, info, o) { const L = info.skills.filter(s => s.dps > 0 || s.i === info.main).sort((a, b) => b.dps - a.dps); if (!L.length) return ''; return h('label', { className: 'inline' }, T('Đo damage bằng', 'Damage measured on'), h('select', { onchange: async e => { const v = +e.target.value; await setMain(ch, v); exactKey = ''; o.redraw(); scan(ch, prefs(ch).taste); } }, L.map(s => h('option', { value: s.i, selected: s.i === info.main }, `${s.name}, ${big(s.dps)}`)))); }
function progress(D, ch, o) {
  if (E.at === 'loading') { const l = E.load, t = !l || l.at === 'pull' ? T(`Đang tải bộ máy Path of Building${l ? `, ${(l.done / 1048576).toFixed(1)} trên ${(l.total / 1048576).toFixed(1)} MB` : ''}`, `Loading Path of Building${l ? `, ${(l.done / 1048576).toFixed(1)} of ${(l.total / 1048576).toFixed(1)} MB` : ''}`) : l.at === 'boot' ? T('Đang khởi động Path of Building, khoảng 6 giây', 'Starting Path of Building, about 6 seconds') : T('Đang đọc nhân vật', 'Reading the character'); return h('p', { className: 'scan', role: 'status' }, h('progress', { ...(l?.at === 'pull' ? { max: l.total, value: Math.min(l.total, l.done) } : {}) }), t); }
  const s = E.scan; if (s && holds(ch)) { const t = s.at === 'support' ? T(`Đang thử từng support cho skill chính, ${s.done || 0} trên ${s.total || '?'}`, `Trying support gems, ${s.done || 0} of ${s.total || '?'}`) : s.at === 'chores' ? T(`Đang thử từng rune, notable, catalyst trên nhân vật này, ${s.done} trên ${s.total}`, `Trying every rune, notable and catalyst on this character, ${s.done} of ${s.total}`) : T(`Đang thử thay ${s.slot ? slotVi(s.slot) : 'đồ'}, ô ${Math.min(s.total, s.done + 1)} trên ${s.total}`, `Trying new items, slot ${Math.min(s.total, s.done + 1)} of ${s.total}`); return h('p', { className: 'scan', role: 'status' }, h('progress', { max: s.total || 1, value: s.done || 0 }), t); }
  if (!D) return ''; if (E.error) return h('p', { className: 'scan', role: 'alert' }, T(`Chưa quét lại được: ${E.error}. Số bên dưới là của lần quét trước. `, `The scan failed: ${E.error}. The numbers below are from the previous scan. `), h('button', { className: 'link', onclick: () => { Object.assign(E, { at: 'off', key: null, error: null }); exactKey = ''; scan(ch, prefs(ch).taste); } }, T('Thử lại', 'Try again')));
  const old = !saved(ch) && stale(ch), n = S.plans?.[ch.id]?.tried; return h('p', { className: 'scan quietly' }, S.plans?.[ch.id]?.moved ? T('Cây passive đã đổi từ lần quét đồ trước. ', 'The passive tree changed since the last gear scan. ') : old ? old.key.split('|')[5] !== planKey(ch).split('|')[5] ? T('Path of Building đã có bản mới từ lần quét trước. ', 'Path of Building was updated since the last scan. ') : T('Giá đã đổi từ lần quét trước. ', 'Prices changed since the last scan. ') : n ? T(`Đã thử ${n} thay đổi trên đúng nhân vật này. `, `${n} changes tested on this character. `) : '', h('button', { className: 'link', onclick: () => { exactKey = ''; scan(ch, prefs(ch).taste); } }, T('Quét lại', 'Scan again')));
}
function free(ch, D, info, o) {
  const L = [...(D?.sup || [])].sort((a, b) => a.blind - b.blind || b.dmg - a.dmg); if (!L.length) return ''; const c = L[0], sk = info?.skills.find(s => s.i === info.main)?.name || ch.mainSkill, x = GEMS[ch.game]?.get(c.name), old = GEMS[ch.game]?.get(c.old), tell = g => g ? gemLines(g) : '';
  return h('div', { className: `free${c.blind ? ' maybe' : ''}` }, h('h2', null, c.blind ? T('Support nên xem lại', 'A support worth checking') : T('Không tốn orb nào', 'Costs no orbs')), h('p', { className: 'swap' }, h('b', null, title(c)), T(` trong ${sk}: `, ` in ${sk}: `), h('b', { className: 'gd' }, `${pct1(c.dmg)} damage`)),
    x ? h('p', null, h('b', null, `${c.name}: `), tell(x)) : '', c.blind ? h('p', { className: 'caution' }, T(`Path of Building không tính được ${c.old} làm gì cho skill này`, `Path of Building cannot value ${c.old} here`), old ? [': ', tell(old)] : '', T('. Nếu bạn cần đúng tác dụng đó thì giữ lại.', '. Keep it if you rely on that effect.')) : '',
    h('p', { className: 'dim' }, c.tier ? T(`Cần Uncut Support Gem bậc ${c.tier}.`, `Needs an Uncut Support Gem of tier ${c.tier}.`) : T('Cùng màu socket nên gắn thẳng vào được. Tính với gem level 20.', 'Same socket colour, so it fits as is. Assumes a level 20 gem.'), L.length > 1 ? [T(' Cách khác: ', ' Also: '), L.slice(1).map((y, i) => [i ? ', ' : '', `${y.name} ${pct1(y.dmg)}`]), '.'] : ''), h('button', { className: 'small', onclick: async e => { e.currentTarget.disabled = true; await finish(ch, [c], D); o.redraw(); } }, T('Đã đổi', 'Done')));
}
const gemLines = g => (g.l || []).slice(0, 3).map(t => S.lang === 'vi' ? supVi(t, char().game) || t : t).join('. ');
// ---------- Từng ô đồ ----------
function slotsPane(ch, D, base, o) {
  const L = D?.slots?.length ? D.slots : []; if (!L.length) return D ? h('div', { className: 'slots' }, h('h2', null, T('Từng ô đồ', 'Slot by slot')), h('p', { className: 'dim' }, T('Đang chờ quét xong các việc rẻ.', 'Waiting for the cheap steps to finish.'))) : '';
  const by = new Map(L.map(r => [P2A[r.slot], r])), cur = by.get(slot) || [...L].filter(r => r.list?.length).sort((a, b) => val1(b) - val1(a))[0] || L[0], key = P2A[cur.slot];
  return h('div', { className: 'slots' }, h('h2', null, T('Từng ô đồ: giữ hay thay', 'Slot by slot: keep or replace')), h('div', { className: 'doll' }, SLOTS.map(([s, vi, en]) => { const r = by.get(s), b = r?.list?.[0]; return h('button', { className: `cell ${s}${r ? ' worn' : ''}${b ? ' fit' : ''}`, disabled: !r, 'aria-pressed': String(s === key), onclick: () => { slot = s; o.redraw(); } }, h('span', null, T(vi, en)), r ? h('small', null, b ? [pct1(Math.max(b.tough, b.dmg)), h('br'), h('em', null, b.cost != null ? fmt(b.cost, ch.game) : T('nên mua', 'buy it'))] : T('giữ', 'keep')) : ''); })), slotCard(ch, cur, base, o));
}
/** Ô đáng thay nhất: được nhiều trên mỗi đồng, món rẻ tính như ít nhất vài chục Exalted. */
const val1 = r => Math.max(...r.list.map(x => x.sum / ((x.cost ?? 3000) + 40)));
const linesOfIds = (g, ids) => ids.map(i => G[g].mods.get(i)).filter(Boolean);
function slotCard(ch, r, base, o) {
  const g = ch.game, name = slotVi(r.slot), cls = G[g].byName.get(r.base)?.c, find = ids => { const u = tradeUrl(g, priceSnap(g).league, cls, linesOfIds(g, ids)); return u ? h('button', { className: 'small', onclick: () => openLink(u) }, T('Tìm trên trang trade', 'Search trade')) : ''; };
  const val = (r.value || []).filter(v => v.v > 0.004).slice(0, 5), most = Math.max(0.01, ...val.map(v => v.v));
  return h('div', { className: 'slotc' }, h('h3', null, r.list?.length ? T(`${name}: thay được`, `${name}: worth replacing`) : T(`${name}: giữ món đang mặc`, `${name}: keep what you wear`)),
    r.list?.length ? r.list.slice(0, 2).map(x => h('div', { className: 'offer' }, h('p', null, h('b', null, linesOfIds(g, x.ids).map(givesText).join('; ')), T(` trên ${x.base}`, ` on ${x.base}`)), h('p', { className: 'gn' }, gains(x)), h('p', { className: 'dim' }, x.cost != null ? T(`Tự craft trung bình ${fmt(x.cost, g)}, nên thấy bán rẻ hơn thì mua.`, `Crafting averages ${fmt(x.cost, g)}, so buy if one is listed for less.`) : T('Tự craft gần như không ra, nên mua.', 'Nearly impossible to craft, so buy it.')), h('div', { className: 'acts' }, find(x.ids), x.cost != null ? h('button', { className: 'small', onclick: () => o.start(x.base, x.want) }, T('Craft thử trên đe', 'Try it on the anvil')) : '')))
      : r.near ? h('p', { className: 'dim' }, T(`Món mới gần nhất được ${pct1(r.near.tough)} độ trâu nhưng ${badText(r.near.bad)}.`, `The closest new item gives ${pct1(r.near.tough)} toughness but ${badText(r.near.bad)}.`)) : h('p', { className: 'dim' }, T('Không bộ 3 dòng nào hơn món này.', 'No set of 3 modifiers beats it.')),
    val.length ? [h('h4', null, T('Dòng đáng tiền nhất ở ô này', 'Most valuable modifiers here')), h('ol', { className: 'worth' }, val.map(v => h('li', null, h('span', null, givesText(G[g].mods.get(v.id))), h('i', { style: `--v:${(v.v / most * 100).toFixed(0)}%` }), h('b', { className: 'num' }, pct1(v.v)))))] : '');
}
// ---------- Chưa có nhân vật ----------
const howto = () => h('ol', { className: 'howto' }, h('li', null, T('Mở trang nhân vật của bạn trên poe.ninja (Builds, tìm tên tài khoản).', 'Open your character on poe.ninja (Builds, search your account).')), h('li', null, T('Bấm nút copy cạnh "Import code for Path of Building".', 'Press copy next to "Import code for Path of Building".')), h('li', null, T('Dán vào ô dưới đây.', 'Paste it below.')));
function empty(ch, o) {
  const none = ch.code && !packed(ch.game);
  return h('div', { className: 'me' }, h('section', { className: 'hero first' }, h('div', { className: 'intro' }, h('h1', null, T('Nhân vật của bạn nên tiêu tiền vào đâu?', 'Where should your character spend next?')), h('p', { className: 'lead' }, none ? T('Bản này chưa tính được nhân vật Path of Exile 1 bằng Path of Building. Các trang khác vẫn dùng được.', 'This version cannot run Path of Exile 1 characters through Path of Building yet. The other pages still work.') : T('Dán mã nhân vật. App chạy Path of Building ngay trên máy bạn, thử hơn một nghìn thay đổi lên đúng nhân vật đó, rồi xếp việc nào đáng tiền nhất.', 'Paste a character code. The app runs Path of Building on your computer, tries over a thousand changes on that exact character and ranks what is worth paying for.')), howto(), pasteCode(o.redraw, 3)), h('div', { className: 'anvil', 'aria-hidden': 'true' })));
}
