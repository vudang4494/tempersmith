// Trang "Lò rèn": chọn loại đồ và 1 đến 3 dòng, đánh thử trên đe, xem công thức rẻ nhất và theo dõi món đang làm dở trong game.
import { G, L, S, T, analyse, art, char, famName, fmt, full, givesText, h, head, market, openLink, planStamp, priceKey, priceSnap, save, seg, unit, useName } from './common.js';
import { Ctx } from './core.js';
import { Anvil, fromReal } from './craft.js';
import { clash, fam } from './families.js';
import { kitText, lifeText, lineName, reasons, stepOf, use1, whenText } from './force-text.js';
import { best } from './hunt-ui.js';
import { ask } from './jobs.js';
import { isGuess } from './prices.js';
import { SLOTS, slotClass } from './profiles.js';
import { Force, linesOf, locate, planOf } from './solve.js';
import { stage } from './stage.js';
import { tradeUrl } from './trade.js';

const MAX = 3, HIDE = /^(Flask|Tincture|Charm|Grasping|Fishing|Trinket|Heist|Relic|Expedition)/, SKIP = new Set(['Unarmed']);
const WEARABLE = c => c && !HIDE.test(c) && !SKIP.has(c);
let filter = '';

/** Mỗi loại đồ chỉ cần vài base đại diện: các base có cùng pool mod thì tỉ lệ như nhau. Lấy base cao nhất nhân vật dùng được. */
const repsMemo = new Map();
export function reps(game, cls, level) {
  const k = `${game.id}|${cls}|${level}`; if (repsMemo.has(k)) return repsMemo.get(k);
  const by = new Map(); for (const b of game.basesOf(cls)) { if (b.f || /^(Runemastered|Runeforged)/.test(b.n) || (b.m || []).some(x => /Modifiers? allowed/.test(x)) || b.c === 'Amulet' && /Talisman$/.test(b.n)) continue; const L = linesOf(game, b); if (L.length < 6) continue; const key = L.map(l => l.f + l.tiers.map(e => e.w).join()).sort().join('|'); const cur = by.get(key), lv = b.r.level || 1, ok = lv <= level, cl = cur && (cur.r.level || 1), cok = cur && cl <= level; if (!cur || ok && (!cok || lv > cl) || !ok && !cok && lv < cl) by.set(key, b); }
  const out = [...by.values()].sort((a, b) => a.n < b.n ? -1 : 1); repsMemo.set(k, out); return out;
}
export const classesOf = game => [...new Set(game.bases.filter(b => !b.h && WEARABLE(b.c)).map(b => b.c))].filter(c => reps(game, c, 100).length).sort();

const ctxMemo = new Map();
/** Điểm từng dòng theo nhân vật, chỉ để xếp dòng hợp lên trước. */
export function scoring(ch, base) { const k = JSON.stringify([ch.id, ch.level, ch.style, ch.def, ch.want, base.n, planStamp(ch)]); if (!ctxMemo.has(k)) { if (ctxMemo.size > 8) ctxMemo.clear(); ctxMemo.set(k, new Ctx(G[ch.game], full(ch), base, 86, market(ch.game))); } return ctxMemo.get(k); }
const goalOf = ch => (S.force ??= {})[ch.id];
function state(ch) {
  const g = G[ch.game], cur = goalOf(ch); if (cur && g.byName.get(cur.base)) return cur;
  const cls = slotClass(ch, S.slot || 'weapon') || 'Body Armour', base = reps(g, cls, ch.level)[0] || reps(g, 'Body Armour', ch.level)[0], c = scoring(ch, base), pick = c.ideal(86).slice(0, 2);
  return S.force[ch.id] = { cls: base.c, base: base.n, want: pick.map(e => ({ f: e.f, T: Math.min(3, e.nT) })), pin: false };
}

// ---------- Tính ----------
const solved = new Map(), LIMIT = { poe1: 86, poe2: 82 };
/** Các cách khác đem ra so. Mỗi dòng: [tên, regex các thao tác bị cấm, base khác]. */
function rivals(game, F, plan, st) {
  const ids = plan.map(q => q.a.id), has = re => ids.some(i => re.test(i)), out = [];
  if (game.id === 'poe1') {
    if (has(/^add:/)) out.push([T('Khoá cả một bên trước khi dùng Harvest', 'Lock a whole side before the Harvest craft'), '^add:(?!.*lock[PS](\\+|$))'], [T('Không dùng Harvest thêm dòng', 'Without the Harvest add craft'), '^aug\\+$']);
    if (has(/^fossil/)) out.push([T('Không dùng Fossil', 'Without fossils'), '^fossil']); if (has(/^ess/)) out.push([T('Không dùng Essence', 'Without essences'), '^ess']);
    if (!has(/^alt/) || plan.length > 3) out.push([T('Chỉ đập Chaos Orb rồi sửa', 'Chaos Orbs only, then fix'), '^(alt|fossil|ess|harvest)']);
  } else {
    if (has(/^forge/)) out.push([T('Không dùng Forgemark', 'Without Forgemarks'), '^forge']); if (has(/^bone/)) out.push([T('Không dùng xương Abyss', 'Without Abyss bones'), '^bone']);
    if (has(/^ess/)) out.push([T('Không dùng Essence', 'Without essences'), '^ess']); out.push([T('Chỉ dùng orb thường, không Omen, xương hay Forgemark', 'Plain orbs only, no omens, bones or Forgemarks'), '^(bone|forge|ex2|ess)|^(ex|chaos|annul)\\d*[PS]$']);
  }
  const me = game.byName.get(st.base); if (me.p) for (const c of classesOf(game)) { if (c === me.c) continue; const b = reps(game, c, char().level).find(x => { const L = new Set(linesOf(game, x).map(l => l.f)); return x.p && st.want.every(w => L.has(w.f)); }); if (b) out.push([T(`Làm trên ${c} (${b.n})`, `On a ${c} (${b.n})`), null, b.n]); }
  return out;
}
/** Giải ở luồng riêng để tìm item level rẻ nhất, rồi dựng lại đúng mô hình đó ở đây để đánh thử từng nhát. */
function work(ch, redraw) {
  const st = state(ch), g = G[ch.game], key = JSON.stringify([ch.game, ch.level, st.base, st.want, st.real, priceKey(ch.game)]); let R = solved.get(key); if (R) return R;
  if (solved.size > 20) solved.clear(); solved.set(key, R = { wait: true, rows: [] }); if (!st.want.length) { R.wait = false; R.none = true; return R; }
  const P = market(ch.game), live = () => solved.get(key) === R;
  (async () => {
    const d = st.real ? analyse(st.real, null, ch) : null, real = d && !d.error && d.it.base.n === st.base ? d : null; let ilvl = real?.it.ilvl;
    if (!ilvl) { try { const c = await ask('cheapest', ch.game, { base: st.base, want: st.want, P, max: LIMIT[ch.game] }); ilvl = c.ilvl; R.tried = c.tried; } catch (e) { console.error(e); } }
    if (!live()) return;
    try { const F = new Force(g, g.byName.get(st.base), st.want, P, { ilvl: ilvl || 0 }), sol = F.solve(); Object.assign(R, { F, sol, plan: sol && planOf(F, sol), trial: sol && F.trial(sol) });
      if (sol) { const item = real && fromReal(F, real.x.st), s = item && locate(F, sol, real.x.st); R.real = item && !s.no || !real ? item : null; if (real && !R.real) R.noReal = true; if (R.real && !s.done) R.trial = F.trial(sol, 800, 3, F.idx.get(F.key(s.s))); R.anvil = new Anvil(F, sol, R.trial.all, Math.random, R.real); } } catch (e) { console.error(e); R.err = true; }
    R.wait = false; redraw(); if (!R.sol || st.real) return; const todo = rivals(g, R.F, R.plan, st); R.rows = todo.map(([n]) => ({ n })); redraw(true);
    for (let i = 0; i < todo.length && live(); i++) { try { R.rows[i].cost = (await ask('cheapest', ch.game, { base: todo[i][2] || st.base, want: st.want, P, skip: todo[i][1], max: LIMIT[ch.game], ms: 1500 })).cost; } catch { R.rows[i].cost = null; } redraw(true); }
  })();
  return R;
}

// ---------- Trang ----------
let picking = false;
/** Chỉ con số của dòng một chỉ số; dòng nhiều chỉ số giữ nguyên chữ. */
const bare = m => m.x.length === 1 ? givesText(m).replace(/^[^:]*: /, '') : givesText(m);
const slotNameOf = (ch, s) => T(SLOTS.find(x => x[0] === s)?.[1] || s, SLOTS.find(x => x[0] === s)?.[2] || s).replace(/ \d$/, '');
/** Đặt mục tiêu mới cho cái đe. real: văn bản món đồ thật đang làm dở. */
export function aim(ch, base, want, real = null) { S.force ??= {}; S.force[ch.id] = { ...(S.force[ch.id]?.pin && !real ? { pin: false } : {}), cls: G[ch.game].byName.get(base).c, base, want, ...(real && { real, pin: true }) }; picking = false; }
export function forcePage(redraw, go) {
  const ch = char(), g = ch.game, game = G[g], st = state(ch), base = game.byName.get(st.base), all = linesOf(game, base), by = new Map(all.map(l => [l.f, l])); st.want = st.want.filter(w => by.has(w.f)); const set = () => { if (st.real) { delete st.real; } save(); redraw(); };
  const c = scoring(ch, base), sc = l => Math.max(...l.tiers.map(e => c.score(e.m))), picked = st.want.map(w => by.get(w.f)), used = new Set(picked.flatMap(l => fam(l.top))), R = work(ch, redraw), q = filter.trim().toLowerCase(), cap = game.rules.caps('R', base);
  const room = s => picked.filter(l => l.s === s).length < cap[s], choosing = picking || !st.want.length;
  const row = l => { const on = st.want.some(w => w.f === l.f), foe = !on && clash(used, l.top) && picked.find(p => fam(p.top).some(f => fam(l.top).includes(f))), off = !on && (foe || !room(l.s) || st.want.length >= MAX); return h('button', { className: `fline${foe ? ' foe' : ''}`, 'aria-pressed': String(on), disabled: !!off, title: l.top.m.x.join(' / '), onclick: () => { if (on) st.want = st.want.filter(w => w.f !== l.f); else st.want.push({ f: l.f, T: l.tiers.length > 4 ? l.tiers[1].T : l.top.T }); set(); } }, h('span', null, givesText(l.top.m)), foe && h('small', null, T(`cùng nhóm với ${famName(foe.top)}, không đi chung được`, `same family as ${famName(foe.top)}, never together`))); };
  const col = s => { const list = all.filter(l => l.s === s && (!q || `${givesText(l.top.m)} ${l.top.m.x.join(' ')}`.toLowerCase().includes(q))).sort((a, b) => st.want.some(w => w.f === b.f) - st.want.some(w => w.f === a.f) || sc(b) - sc(a)); return h('section', null, h('h3', null, s === 'P' ? 'Prefix' : 'Suffix', ' ', h('span', { className: 'dim num' }, `${picked.filter(l => l.s === s).length}/${cap[s]}`)), h('div', { className: 'flines' }, list.length ? list.map(row) : h('p', { className: 'dim' }, T('Không có dòng nào khớp.', 'Nothing matches.')))); };
  const classes = classesOf(game), bases = reps(game, base.c, ch.level); if (!bases.includes(base)) bases.unshift(base);
  const goal = w => { const l = by.get(w.f); return h('li', null, h('b', null, famName(l.top)), l.tiers.length > 1 ? h('select', { 'aria-label': T('Nhận từ bậc', 'Accept from tier'), onchange: e => { w.T = +e.target.value; set(); } }, l.tiers.map(e => h('option', { value: e.T, selected: e.T === w.T }, T(`từ ${bare(e.m)}, bậc ${e.T}`, `from ${bare(e.m)}, tier ${e.T}`)))) : h('span', { className: 'num' }, bare(l.top.m)), h('button', { className: 'x', 'aria-label': T('Bỏ dòng này', 'Remove'), onclick: () => { st.want = st.want.filter(x => x !== w); set(); } }, art('close'))); };
  const bar = h('div', { className: 'fbar' }, h('div', { className: 'what-item' }, h('select', { 'aria-label': T('Loại đồ', 'Item type'), onchange: e => { const b = reps(game, e.target.value, ch.level)[0], L = new Set(linesOf(game, b).map(l => l.f)); Object.assign(st, { cls: b.c, base: b.n, want: st.want.filter(w => L.has(w.f)) }); set(); } }, classes.map(k => h('option', { value: k, selected: k === base.c }, k))),
      h('select', { 'aria-label': 'Base', onchange: e => { st.base = e.target.value; set(); } }, bases.map(b => h('option', { value: b.n, selected: b === base }, b.n)))), h('ul', { className: 'goals' }, st.want.map(goal)), h('button', { className: choosing ? 'add on' : 'add', 'aria-expanded': String(choosing), onclick: () => { picking = !choosing; redraw(); } }, choosing && st.want.length ? T('Xong, rèn thôi', 'Done, forge it') : T('Thêm hoặc đổi dòng', 'Add or change lines')));
  const pickBox = choosing && h('div', { className: 'fpickbox' }, h('label', { className: 'inline' }, T(`Chọn 1 đến ${MAX} dòng muốn có`, `Pick 1 to ${MAX} modifiers`), h('input', { id: 'ffind', className: 'wide', value: filter, placeholder: T('Tìm: Spell, Life, kháng', 'Find: Spell, Life, resistance'), oninput: e => { filter = e.target.value; const p = e.target.selectionStart; redraw(); const i = document.getElementById('ffind'); i?.focus(); i?.setSelectionRange(p, p); } })), h('div', { className: 'fcols' }, col('P'), col('S')));
  return h('div', { className: 'forge-page' }, h('div', { className: 'bench-bg' }, bar, pickBox, choosing ? '' : view(R, st, g, ch, base, set), ideas(ch, go)), !choosing && R.sol && h('div', { className: 'single force' }, result(R, st, g, ch, () => { save(); redraw(); })));
}
/** Cái đe, hoặc lý do chưa có cái đe. Giữ nguyên khi trang vẽ lại, để món đang đánh dở không mất. */
function view(R, st, g, ch, base, set) {
  if (R.wait) return h('div', { className: 'stage-forge idle' }, h('p', { className: 'wait' }, T('Đang tính mọi đường craft trên mọi item level…', 'Working through every route at every item level…')));
  if (R.err || !R.sol) return h('div', { className: 'stage-forge idle' }, h('p', { className: 'none' }, T('Không có cách nào với các nguyên liệu đang có giá. Bỏ bớt dòng hoặc nhận bậc thấp hơn.', 'No route with the materials that have a price. Drop a modifier or accept a lower tier.')));
  const url = tradeUrl(g, priceSnap(g).league, base.c, R.F.want.map((w, i) => R.F.desecPool.filter(e => e.f === w.f && e.T <= w.T).sort((a, b) => b.T - a.T)[0]?.m || R.F.goal[i].m)), mine = R.anvil.first, left = R.left ??= mine ? R.anvil.left : R.sol.cost;
  const extra = h('div', { className: 'buy' }, h('h3', null, T('Mua hay craft?', 'Buy or craft?')), h('p', null, T('Thấy ai bán món có đủ các dòng này dưới ', 'If someone sells one with these lines under '), h('b', null, left > 0 ? fmt(left, g) : '0'), mine ? T(' thì mua, đắt hơn thì craft tiếp món của bạn.', ', buy it. Above that, keep crafting yours.') : T(' thì mua, đắt hơn thì craft.', ', buy it. Above that, craft.')), url && h('button', { onclick: () => openLink(url) }, T('Tìm món này trên trang trade', 'Search the trade site')));
  if (R.noReal || st.real) extra.prepend(h('p', { className: R.noReal ? 'warn' : 'dim' }, R.noReal ? T('Món thật có dòng Fractured hoặc influence nên chưa đưa lên đe được. Đang bắt đầu từ base trắng.', 'The real item has a Fractured or influenced modifier, so this starts from a white base.') : T(`Đang rèn tiếp món thật của bạn, còn khoảng ${fmt(left, g)}.`, `Working on your real item, about ${fmt(left, g)} to go.`), st.real && [' ', h('button', { className: 'link', onclick: set }, T('Làm từ base trắng', 'Start from a white base'))]));
  return R.stage && R.stage.dataset.lang === S.lang ? (R.extra.replaceWith(extra), R.extra = extra, R.stage) : (R.extra = extra, R.stage = Object.assign(stage(R, { g, extra }), {}), R.stage.dataset.lang = S.lang, R.stage);
}
/** Vài món đáng craft nhất do máy săn tìm được, bấm là lên đe. */
function ideas(ch, go) {
  const L = best(ch).slice(0, 3); if (!L.length) return ''; const g = ch.game;
  return h('div', { className: 'ideas' }, h('h3', null, T(`Đáng craft nhất cho ${ch.name}`, `Best crafts for ${ch.name}`)), h('div', null, L.map(r => h('button', { onclick: () => { aim(ch, r.base, r.best.want); go('force'); } }, h('b', null, slotNameOf(ch, r.slot)), h('span', null, r.best.ids.map(i => famName({ m: G[g].mods.get(i) })).join(', ')), h('em', { className: 'num' }, fmt(r.best.cost, g))))), h('button', { className: 'link', onclick: () => go('tips') }, T('Xem hết', 'See all')));
}
/** Giá theo item level: mỗi cột một mức đã tính. */
function levelChart(R, g) {
  const D = R.tried || [], hi = Math.max(...D.map(x => x[1])), lo = Math.min(...D.map(x => x[1])); if (D.length < 3 || hi < lo * 1.08) return null;
  return h('section', { className: 'box' }, h('h2', null, T('Giá theo item level', 'Cost by item level')), h('div', { className: 'ilv' }, D.map(([l, c]) => h('div', { className: l === R.F.ilvl ? 'on' : '', title: `item level ${l}: ${fmt(c, g)}` }, h('i', { style: `height:${Math.max(4, c / hi * 100)}%` }), h('span', { className: 'num' }, l)))), h('p', { className: 'dim' }, T(`Rẻ nhất ở item level ${R.F.ilvl}: ${fmt(lo, g)}. Chọn sai có thể tốn tới ${fmt(hi, g)}.`, `Cheapest at item level ${R.F.ilvl}: ${fmt(lo, g)}. A wrong pick costs up to ${fmt(hi, g)}.`)));
}
function result(R, st, g, ch, set) {
  const { F, sol, trial: t } = R, most = Math.max(...R.plan.filter(q => !/^(scour|base)$/.test(q.a.id)).map(q => q.cost)), plan = R.plan.map(q => ({ ...q, big: q.cost === most })), main = plan.filter(q => q.cost > sol.cost * 0.004 || q.n > 0.3), rare = plan.filter(q => !main.includes(q)), why = reasons(R, g), guess = [...new Set(plan.flatMap(q => q.a.use.map(([n]) => n)))].filter(n => !/^(Base|Bench)$/.test(n) && isGuess(priceSnap(g), n) && plan.some(q => q.cost > sol.cost * 0.03 && q.a.use.some(([x]) => x === n)));
  const bar = (n, cost, me) => h('tr', { className: me ? 'me' : '' }, h('th', null, n), h('td', { className: 'num r' }, cost === undefined ? '…' : cost === null ? T('không làm được', 'not possible') : fmt(cost, g)), h('td', { className: 'num r dim' }, me || !cost ? '' : cost < sol.cost * 0.97 ? T('rẻ hơn', 'cheaper') : cost < sol.cost * 1.05 ? T('ngang nhau', 'about equal') : T(`gấp ${+(cost / sol.cost).toFixed(1)} lần`, `${+(cost / sol.cost).toFixed(1)}×`)));
  return h('div', { className: 'fout' }, h('header', { className: 'ihead' }, h('div', null, h('h1', null, T('Công thức để làm trong game', 'The recipe, for doing it in game')), h('p', { className: 'dim' }, T('App ghép mọi thao tác craft lại rồi giải ra cách rẻ nhất, không chép công thức của ai.', 'Every crafting step combined and solved for the cheapest route, not copied from anyone.')))), h('dl', { className: 'facts' }, [[T('Trung bình tốn', 'Average cost'), fmt(sol.cost, g)], [T('Một nửa số lần dưới', 'Half finish under'), fmt(t.p50, g)], [T('10 lần thì 9 lần dưới', '9 in 10 under'), fmt(t.p90, g)], [T('Item level của base', 'Base item level'), F.ilvl]].map(([a, b]) => h('div', null, h('dt', null, a), h('dd', null, b)))),
    h('div', { className: 'pinrow' }, h('button', { className: st.pin ? '' : 'main', 'aria-pressed': String(!!st.pin), onclick: () => { st.pin = !st.pin; set(); } }, st.pin ? T('Đang theo dõi, bấm để thôi', 'Tracking, click to stop') : T('Theo dõi khi craft', 'Track while crafting')), h('p', { className: 'dim' }, T(`Bật lên thì mỗi lần copy một ${F.base.c}, bảng cạnh chuột nói đúng bước kế tiếp và món đó đang đáng giá bao nhiêu.`, `When on, copying any ${F.base.c} in game shows the next step and what that item is worth so far.`))),
    h('div', { className: 'cols' }, h('section', null, h('h2', null, T('Làm theo thứ tự', 'In order')), h('ol', { className: 'blade full' }, seg('raw', 1, head(T(`${F.base.n} trắng, item level ${F.ilvl}`, `White ${F.base.n}, item level ${F.ilvl}`), ''), h('p', null, T(`Cần ít nhất item level ${F.need}. ${F.ilvl > F.need ? `Mức ${F.ilvl} rẻ nhất vì có thêm bậc cao cho dòng cần.` : 'Cao hơn vẫn làm được nhưng thêm dòng khác tranh chỗ.'}`, `Needs item level ${F.need} at least. ${F.ilvl > F.need ? `Level ${F.ilvl} is cheapest because it adds higher tiers of the wanted lines.` : 'Higher works but adds competing modifiers.'}`))), main.map((q, i) => stepOf(F, q, i + 2, g, main.find(x => x.a.kit)?.when))),
        rare.length > 0 && h('details', null, h('summary', null, T('Các bước hiếm khi cần', 'Steps rarely needed')), h('ul', { className: 'frare' }, rare.map(q => h('li', null, h('b', null, q.a.kit ? `Harvest ${q.a.tag}${q.a.kit.names.length ? ` (${kitText(q.a.kit).join(', ')})` : ''}` : use1(q)), ': ', whenText(F, q.when)))))),
      h('div', null, levelChart(R, g), why.length > 0 && h('section', { className: 'box' }, h('h2', null, T('Vì sao đi đường này', 'Why this route')), h('ul', { className: 'fwhy' }, why.map(x => h('li', null, x)))),
        R.rows.length > 0 && h('section', { className: 'box' }, h('h2', null, T('So với cách khác', 'Against other routes')), h('table', { className: 'mats frivals' }, h('tbody', null, bar(T('Cách ở bên', 'The route shown'), sol.cost, true), R.rows.map(r => bar(r.n, r.cost)))), h('p', { className: 'dim' }, T('Mỗi dòng là một cách khác cũng đã được làm tối ưu trong giới hạn của nó.', 'Each row is the best possible route under that restriction.'))),
        h('p', { className: 'dim fnote' }, T(`Tính bằng giá Hardcore, đơn vị ${unit(g)}, không kể tiền base${g === 'poe2' ? ' đặc biệt' : ''}. ${g === 'poe1' ? 'Tỉ lệ mod là số thật của game.' : 'Tỉ lệ mod PoE2 là số cộng đồng ước tính, vì game không công bố.'}`, `Hardcore prices in ${unit(g)}. ${g === 'poe1' ? 'Modifier weights are the real game values.' : 'PoE2 weights are community estimates.'}`), guess.length ? T(` Chưa có giá mới cho ${guess.join(', ')}, đang dùng giá cũ.`, ` No fresh price for ${guess.join(', ')}; an older one is used.`) : ''))));
}

// ---------- Theo dõi món đang làm ----------
const tracked = new Map();
/** Món vừa copy so với mục tiêu đang theo dõi. null: không liên quan. 'wait': đang tính. */
export function track(d, done) {
  const st = (S.force || {})[d.ch?.id], it = d.it; if (!st?.pin || d.error || it.base.c !== G[it.game].byName.get(st.base)?.c || d.ch.game !== it.game || !['Normal', 'Magic', 'Rare'].includes(it.rarity) || d.r.blocked) return null;
  const key = JSON.stringify([it.base.n, it.ilvl, st.want, priceKey(it.game), d.text]); if (tracked.has(key)) return tracked.get(key);
  setTimeout(() => { if (tracked.has(key)) return; let v = null; try { if (tracked.size > 30) tracked.clear(); const g = G[it.game], L = new Set(linesOf(g, it.base).map(l => l.f)); if (!st.want.every(w => L.has(w.f))) v = { no: 'base' }; else { const F = new Force(g, it.base, st.want, market(it.game), { ilvl: it.ilvl || 0 }); if (F.need > (it.ilvl || 0)) v = { no: 'ilvl', need: F.need, F }; else if (d.x.ctx.inf.length) v = { no: 'inf', F }; else { const sol = F.solve(); v = { F, sol, ...(sol ? locate(F, sol, d.x.st) : { no: 'none' }) }; } } } catch (e) { console.error(e); } tracked.set(key, v); done(); }, 30);
  return 'wait';
}
/** Thẻ mục tiêu. data-on: món này đang được theo dõi thật, nên gợi ý chung phải nhường chỗ. */
export function trackCard(d, done) {
  const v = track(d, done); if (!v) return null; const g = d.it.game, box = (...k) => h('section', { className: 'track-goal', 'data-on': '1' }, ...k); if (v === 'wait') return box(h('p', { className: 'dim' }, T('Đang so với mục tiêu…', 'Checking against your goal…')));
  const goal = v.F && h('p', { className: 'dim' }, T('Mục tiêu: ', 'Goal: '), v.F.goal.map((_, i) => lineName(v.F, i)).join(' + ')); const say = { base: T('Base này không ra được các dòng của mục tiêu.', 'This base cannot roll the goal modifiers.'), ilvl: T(`Item level không đủ, cần từ ${v.need}.`, `Item level too low, needs ${v.need}.`), inf: T('Món có influence nên không dùng được craft Harvest này. Chọn món không influence.', 'Influenced items cannot use the Harvest add craft.'), fractured: T('Món có dòng Fractured, phần theo dõi chưa tính được.', 'Fractured items are not tracked yet.') };
  if (v.no) return h('section', { className: 'track-goal' }, h('h2', null, say[v.no] || T('Chưa tính được cho món này.', 'Could not work this one out.')), goal); if (v.done) return box(h('h2', null, T('Xong: đủ các dòng của mục tiêu', 'Done: every goal modifier is here')), goal);
  const a = v.a, worth = v.save, fresh = v.sol.cost;
  return box(h('h2', null, a.kit ? T(`Harvest: thêm dòng loại ${a.tag}`, `Harvest: add a ${a.tag} modifier`) : a.id === 'base' || a.id === 'scour' ? T('Bỏ, làm lại từ base trắng', 'Start over from a white base') : useName(a.use)), a.kit?.names.length ? h('p', null, T('Craft bench trước: ', 'Bench first: '), h('b', null, kitText(a.kit).join(', ')), '. ', lifeText(a)) : a.kit ? h('p', null, lifeText(a)) : h('p', null, `${L([a.vi, a.en])}.`), v.crafted && h('p', null, T('Gỡ dòng craft đang có trước.', 'Remove the crafted modifier first.')),
    h('p', null, T(`Còn khoảng ${fmt(v.left, g)} nữa là xong, làm từ đầu hết ${fmt(fresh, g)}.`, `About ${fmt(v.left, g)} to go, against ${fmt(fresh, g)} from scratch.`), worth > fresh * 0.02 ? T(` Món này đang đáng giá khoảng ${fmt(worth, g)}.`, ` This item is worth about ${fmt(worth, g)} as it is.`) : ''), goal);
}
