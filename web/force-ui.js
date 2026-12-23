// Trang "Ép dòng": chọn loại đồ và 1 đến 3 dòng, app tìm cách craft rẻ nhất, so với các cách khác và theo dõi món đang làm dở.
import { G, L, S, T, char, famName, fmt, full, givesText, h, head, market, pct, priceKey, priceSnap, save, seg, unit, useName } from './common.js';
import { Ctx } from './core.js';
import { clash, fam } from './families.js';
import { isGuess } from './prices.js';
import { slotClass } from './profiles.js';
import { Force, linesOf, locate, planOf } from './solve.js';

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
const classesOf = game => [...new Set(game.bases.filter(b => !b.h && WEARABLE(b.c)).map(b => b.c))].filter(c => reps(game, c, 100).length).sort();

const ctxMemo = new Map();
/** Điểm từng dòng theo nhân vật, chỉ để xếp dòng hợp lên trước. */
function scoring(ch, base) { const k = JSON.stringify([ch.id, ch.level, ch.style, ch.def, ch.want, base.n]); if (!ctxMemo.has(k)) { if (ctxMemo.size > 8) ctxMemo.clear(); ctxMemo.set(k, new Ctx(G[ch.game], full(ch), base, 86, market(ch.game))); } return ctxMemo.get(k); }
const goalOf = ch => (S.force ??= {})[ch.id];
function state(ch) {
  const g = G[ch.game], cur = goalOf(ch); if (cur && g.byName.get(cur.base)) return cur;
  const cls = slotClass(ch, S.slot || 'weapon') || 'Body Armour', base = reps(g, cls, ch.level)[0] || reps(g, 'Body Armour', ch.level)[0], c = scoring(ch, base), pick = c.ideal(86).slice(0, 2);
  return S.force[ch.id] = { cls: base.c, base: base.n, want: pick.map(e => ({ f: e.f, T: Math.min(3, e.nT) })), pin: false };
}

// ---------- Tính ----------
const solved = new Map();
const kitText = kit => kit.names.map((n, i) => T(n, kit.en[i]));
/** Các cách khác đem ra so. Mỗi dòng: [tên, kiểu bỏ qua thao tác, base khác]. */
function rivals(game, F, plan, st) {
  const ids = plan.map(q => q.a.id), has = re => ids.some(i => re.test(i)), out = [];
  if (game.id === 'poe1') {
    if (has(/^add:/)) { const fullLock = id => id.startsWith('add:') && !/lock[PS](\+|$)/.test(id); out.push([T('Khoá cả một bên trước khi dùng Harvest', 'Lock a whole side before the Harvest craft'), fullLock], [T('Không dùng Harvest thêm dòng', 'Without the Harvest add craft'), id => id === 'aug+']); }
    if (has(/^fossil/)) out.push([T('Không dùng Fossil', 'Without fossils'), id => /^fossil/.test(id)]); if (has(/^ess/)) out.push([T('Không dùng Essence', 'Without essences'), id => /^ess/.test(id)]);
    if (!has(/^alt/) || plan.length > 3) out.push([T('Chỉ đập Chaos Orb rồi sửa', 'Chaos Orbs only, then fix'), id => /^(alt|fossil|ess|harvest)/.test(id)]);
  } else {
    if (has(/^forge/)) out.push([T('Không dùng Forgemark', 'Without Forgemarks'), id => /^forge/.test(id)]); if (has(/^bone/)) out.push([T('Không dùng xương Abyss', 'Without Abyss bones'), id => /^bone/.test(id)]);
    if (has(/^ess/)) out.push([T('Không dùng Essence', 'Without essences'), id => /^ess/.test(id)]); out.push([T('Chỉ dùng orb thường, không Omen, xương hay Forgemark', 'Plain orbs only, no omens, bones or Forgemarks'), id => /^(bone|forge|ex2|ess)/.test(id) || /^(ex|chaos|annul)\d*[PS]$/.test(id)]);
  }
  const me = game.byName.get(st.base); if (me.p) for (const c of classesOf(game)) { if (c === me.c) continue; const b = reps(game, c, char().level).find(x => { const L = new Set(linesOf(game, x).map(l => l.f)); return x.p && st.want.every(w => L.has(w.f)); }); if (b) out.push([T(`Làm trên ${c} (${b.n})`, `On a ${c} (${b.n})`), null, b]); }
  return out;
}
function work(ch, redraw) {
  const st = state(ch), g = G[ch.game], key = JSON.stringify([ch.game, ch.level, st.base, st.want, priceKey(ch.game)]); let R = solved.get(key); if (R) return R;
  if (solved.size > 20) solved.clear(); solved.set(key, R = { wait: true, rows: [] }); if (!st.want.length) { R.wait = false; R.none = true; return R; }
  const P = market(ch.game), one = (base, skip) => { const F = new Force(g, base, st.want, P, skip ? { skip } : {}); return { F, sol: F.solve() }; };
  setTimeout(() => {
    try { const { F, sol } = one(g.byName.get(st.base)); Object.assign(R, { F, sol, plan: sol && planOf(F, sol), trial: sol && F.trial(sol) }); } catch (e) { console.error(e); R.err = true; }
    R.wait = false; redraw(); if (!R.sol) return; const todo = rivals(g, R.F, R.plan, st); R.rows = todo.map(([n]) => ({ n })); let i = 0;
    const next = () => { if (i >= todo.length || solved.get(key) !== R) return; const [, skip, b] = todo[i]; try { const x = one(b || g.byName.get(st.base), skip); R.rows[i].cost = x.sol ? x.sol.cost : null; } catch { R.rows[i].cost = null; } i++; redraw(); setTimeout(next, 20); }; setTimeout(next, 30);
  }, 20);
  return R;
}

// ---------- Chữ ----------
const lineName = (F, i) => givesText(F.goal[i].m), and = L => L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} ${T('và', 'and')} ${L[L.length - 1]}`, span = ([a, b]) => a === b ? `${a}` : T(`${a} đến ${b}`, `${a} to ${b}`);
const helpName = (F, i) => { const e = F.pool.find(q => fam(q).includes(F.helpers[i].f)); return e ? famName(e) : F.helpers[i].f; };
/** "Khi đang Rare, đã có A, chưa có B, kèm 1 prefix và 2 suffix thừa". */
function whenText(F, w) {
  const short = i => famName(F.goal[i]); if (w.r === 'N') return T('Base trắng', 'White base'); const parts = [w.mixed ? T('Khi đang Magic hoặc Rare', 'While Magic or Rare') : w.r === 'M' ? T('Khi đang Magic', 'While Magic') : T('Khi đang Rare', 'While Rare')];
  if (w.need.length) parts.push(T(`đã có ${and(w.need.map(short))}`, `with ${and(w.need.map(short))}`)); const miss = w.miss.filter(i => !w.stuck.includes(i)); if (miss.length && w.need.length + miss.length + w.stuck.length > 0) parts.push(T(`chưa có ${and(miss.map(short))}`, `missing ${and(miss.map(short))}`));
  if (w.need.length + miss.length + w.stuck.length < F.goal.length) parts.push(T(`đã có ${span(w.hits)} trên ${F.goal.length} dòng cần`, `with ${span(w.hits)} of ${F.goal.length} wanted modifiers`));
  if (w.stuck.length) parts.push(T(`đang vướng dòng cùng nhóm với ${and(w.stuck.map(short))}`, `blocked by a modifier of the same family as ${and(w.stuck.map(short))}`)); if (w.help.length) parts.push(T(`đã có sẵn dòng ${and(w.help.map(i => helpName(F, i)))} để chặn nhóm`, `with a natural ${and(w.help.map(i => helpName(F, i)))} modifier as a blocker`));
  if (w.r === 'R' && w.P[1] + w.S[1] > 0) parts.push(T(`dòng thừa: ${span(w.P)} prefix, ${span(w.S)} suffix`, `spare modifiers: ${span(w.P)} prefix, ${span(w.S)} suffix`)); return `${parts.join(', ')}.`;
}
const NB = '\u00a0', big = n => Math.round(n).toLocaleString('en').replace(/,/g, NB), use1 = q => q.a.id === 'base' ? T('Bỏ, lấy base trắng khác', 'Drop it, take another base') : q.a.id === 'scour' ? T('Orb of Scouring, làm lại', 'Orb of Scouring, start over') : useName(q.a.id === 'alt' ? [['Orb of Alteration', 1]] : q.a.use.filter(([n]) => !/Lifeforce$/.test(n) && !(q.a.kit?.ids.length && /Divine|Sacred Orb|Blessed|Exalted|Scouring|^Bench$/.test(n)))), many = n => n < 1.5 ? +n.toFixed(1) : n < 10 ? +n.toFixed(1) : big(n);
const lifeText = a => `${a.use.filter(([n]) => /Lifeforce$/.test(n)).map(([n, x]) => `${big(x)}${NB}${n}`).join(' + ')}.`;
function stepOf(F, q, i, g, aim) {
  const a = q.a, add = a.id.startsWith('add:'), title = add ? T(`Harvest: thêm dòng loại ${a.tag}`, `Harvest: add a ${a.tag} modifier`) : use1(q);
  const body = [h('p', null, whenText(F, q.when))];
  if (add) { const K = kitText(a.kit); body.push(h('p', null, K.length ? [T('Craft tạm ở bench trước: ', 'First craft at the bench: '), h('b', null, K.join(', ')), '. '] : '', T('Rồi dùng ', 'Then use '), h('b', null, `"Add a new ${a.tag} modifier and remove another random modifier"`), T(` (${a.use.filter(([n]) => /Lifeforce$/.test(n)).map(([n, x]) => `${big(x)}${NB}${n}`).join(' + ')}).`, ` (${a.use.filter(([n]) => /Lifeforce$/.test(n)).map(([n, x]) => `${x.toLocaleString('en')} ${n}`).join(' + ')}).`), K.length ? T(' Xong thì gỡ dòng craft bằng Orb of Scouring ở bench.', ' Then remove the crafted modifiers at the bench with an Orb of Scouring.') : '')); }
  else if (!/^(scour|base)$/.test(a.id)) body.push(h('p', { className: 'dim' }, `${L([a.vi, a.en])}.`, aim && /^(ex|annul)$/.test(a.id) ? T(` Mục đích là về ${span(aim.P)} prefix và ${span(aim.S)} suffix thừa, lúc craft Harvest lời nhất.`, ` The aim is ${span(aim.P)} spare prefix and ${span(aim.S)} spare suffix, the best shape for the Harvest craft.`) : ''));
  if (/^forge/.test(a.id)) body.push(h('p', { className: 'dim' }, T(`${pct(a.win)} đủ hết các dòng cần.`, `${pct(a.win)} to complete the goal.`)));
  else if (q.hit > 0.004 || q.lose > 0.004) body.push(h('p', { className: 'dim' }, [q.hit > 0.004 && T(`${pct(q.hit)} ra dòng cần`, `${pct(q.hit)} for a wanted modifier`), q.lose > 0.004 && T(`${pct(q.lose)} mất một dòng đang có`, `${pct(q.lose)} to lose one you have`)].filter(Boolean).join(', '), '.')); else if (q.hit > 0) body.push(h('p', { className: 'dim' }, T(`Khoảng 1 trên ${many(1 / q.hit)} lần ra dòng cần.`, `About 1 in ${many(1 / q.hit)} hits a wanted modifier.`)));
  return seg(q.big ? 'hot' : 'raw', i, head(title, T(`${many(q.n)} lần, ${fmt(q.cost, g)}`, `${many(q.n)}×, ${fmt(q.cost, g)}`)), ...body);
}
/** Vì sao đường này hơn: chỉ nói điều thật sự có trong cách vừa tìm được. */
function reasons(R, g) {
  const out = [], add = R.plan.find(q => q.a.kit && q.cost > R.sol.cost * 0.05), F = R.F;
  if (add) { const k = add.a.kit, w = add.when;
    if (k.block.length) out.push(T(`Dòng "${k.names.find(n => /Cannot roll/.test(n))}" loại các dòng ${k.block.includes('attack') ? 'Attack' : 'Caster'} khỏi pool, nên craft Harvest chỉ còn rất ít kết quả.`, `"${k.names.find(n => /Cannot roll/.test(n))}" takes every ${k.block.includes('attack') ? 'Attack' : 'Caster'} modifier out of the pool, leaving the Harvest craft very few outcomes.`));
    if (k.help.length || w.help.length) { const i = k.help[0] ?? w.help[0]; out.push(T(`Dòng ${helpName(F, i)} chỉ để chiếm chỗ của nhóm mod nặng nhất: có nó rồi thì cả nhóm đó không ra nữa.`, `${helpName(F, i)} is only there to occupy the heaviest modifier family, so nothing from that family can roll.`)); }
    if (w.S[1] + w.P[1] > 0 && !k.lock.P && !k.lock.S) out.push(T('Các dòng thừa đang che cho dòng tốt: Harvest xoá ngẫu nhiên một dòng khác, càng nhiều dòng thừa thì dòng tốt càng khó bị trúng. Cách này rẻ hơn trả tiền khoá cả bên.', 'Spare modifiers shield the good ones: the craft removes another modifier at random, so more spares means less risk. That is cheaper than paying to lock a side.')); }
  const f = R.plan.find(q => /^forge/.test(q.a.id)); if (f) out.push(T('Forgemark thay dòng thừa bằng dòng mới cùng bên mà không đụng tới dòng tốt, nên dùng ở bước cuối.', 'A Forgemark swaps spare modifiers on the same side without touching the good ones, so it goes last.'));
  if (F.ilvl < 82) out.push(T(`Dùng base item level ${F.ilvl}, đừng lấy base cao nhất: item level càng cao thì càng nhiều dòng tranh chỗ. Đổi lại các dòng khác cũng bị giới hạn theo.`, `Use an item level ${F.ilvl} base, not the highest: a higher level only adds competing modifiers. The other lines are capped too.`));
  if (g === 'poe1' && R.plan.some(q => q.a.kit?.ids.some(x => /^(noAttack|noCaster|lock)/.test(x)) || /^wipe/.test(q.a.id))) out.push(T('Công thức bench loại này ở 3.30 phải mở trong Nightmare Map (Tier 17). Chưa mở thì nhờ người khác craft hộ.', 'Since 3.30 these bench recipes are unlocked in Nightmare Maps (Tier 17).')); return out;
}

// ---------- Trang ----------
export function forcePage(redraw) {
  const ch = char(), g = ch.game, game = G[g], st = state(ch), base = game.byName.get(st.base), all = linesOf(game, base), by = new Map(all.map(l => [l.f, l])); st.want = st.want.filter(w => by.has(w.f)); const set = () => { save(); redraw(); };
  const c = scoring(ch, base), sc = l => Math.max(...l.tiers.map(e => c.score(e.m))), picked = st.want.map(w => by.get(w.f)), used = new Set(picked.flatMap(l => fam(l.top))), R = work(ch, redraw), q = filter.trim().toLowerCase(), cap = game.rules.caps('R', base);
  const room = s => picked.filter(l => l.s === s).length < cap[s];
  const row = l => { const on = st.want.some(w => w.f === l.f), foe = !on && clash(used, l.top) && picked.find(p => fam(p.top).some(f => fam(l.top).includes(f))), off = !on && (foe || !room(l.s) || st.want.length >= MAX); return h('button', { className: `fline${foe ? ' foe' : ''}`, 'aria-pressed': String(on), disabled: !!off, title: l.top.m.x.join(' / '), onclick: () => { if (on) st.want = st.want.filter(w => w.f !== l.f); else st.want.push({ f: l.f, T: l.tiers.length > 4 ? l.tiers[1].T : l.top.T }); set(); } }, h('span', null, givesText(l.top.m)), foe && h('small', null, T(`cùng nhóm với ${famName(foe.top)}, không đi chung được`, `same family as ${famName(foe.top)}, never together`))); };
  const col = s => { const list = all.filter(l => l.s === s && (!q || `${givesText(l.top.m)} ${l.top.m.x.join(' ')}`.toLowerCase().includes(q))).sort((a, b) => st.want.some(w => w.f === b.f) - st.want.some(w => w.f === a.f) || sc(b) - sc(a)); return h('section', null, h('h2', null, s === 'P' ? 'Prefix' : 'Suffix', ' ', h('span', { className: 'dim num' }, `${picked.filter(l => l.s === s).length}/${cap[s]}`)), h('div', { className: 'flines' }, list.length ? list.map(row) : h('p', { className: 'dim' }, T('Không có dòng nào khớp.', 'Nothing matches.')))); };
  const classes = classesOf(game), bases = reps(game, base.c, ch.level); if (!bases.includes(base)) bases.unshift(base);
  return h('div', { className: 'single force' }, h('header', { className: 'ihead' }, h('div', null, h('h1', null, T('Ép đúng dòng mình muốn', 'Force the modifiers you want')), h('p', { className: 'dim' }, T(`Chọn loại đồ và 1 đến ${MAX} dòng. App ghép mọi thao tác craft của ${g === 'poe1' ? 'Path of Exile 1' : 'Path of Exile 2'} lại rồi giải ra cách rẻ nhất, không chép công thức của ai.`, `Pick an item and 1 to ${MAX} modifiers. The app combines every crafting step in ${g === 'poe1' ? 'Path of Exile 1' : 'Path of Exile 2'} and solves for the cheapest route.`)))),
    h('div', { className: 'pick' }, h('div', { className: 'inline' }, h('label', { className: 'inline' }, T('Loại đồ', 'Item'), h('select', { onchange: e => { const b = reps(game, e.target.value, ch.level)[0], L = new Set(linesOf(game, b).map(l => l.f)); Object.assign(st, { cls: b.c, base: b.n, want: st.want.filter(w => L.has(w.f)) }); set(); } }, classes.map(k => h('option', { value: k, selected: k === base.c }, k)))),
      h('label', { className: 'inline' }, 'Base', h('select', { onchange: e => { st.base = e.target.value; set(); } }, bases.map(b => h('option', { value: b.n, selected: b === base }, b.n))))), h('label', { className: 'inline' }, T('Tìm dòng', 'Find'), h('input', { id: 'ffind', className: 'wide', value: filter, placeholder: T('Spell, Life, kháng', 'Spell, Life, resistance'), oninput: e => { filter = e.target.value; const p = e.target.selectionStart; redraw(); const i = document.getElementById('ffind'); i?.focus(); i?.setSelectionRange(p, p); } }))),
    st.want.length > 0 && h('ul', { className: 'fwant' }, st.want.map(w => { const l = by.get(w.f); return h('li', null, h('b', null, famName(l.top)), h('label', { className: 'inline' }, h('span', { className: 'dim' }, T('nhận từ', 'accept from')), h('select', { onchange: e => { w.T = +e.target.value; set(); } }, l.tiers.map(e => h('option', { value: e.T, selected: e.T === w.T }, `${givesText(e.m)}${l.tiers.length > 1 ? T(`, bậc ${e.T}`, `, tier ${e.T}`) : ''}`)))), h('button', { className: 'quiet', 'aria-label': T('Bỏ dòng này', 'Remove'), onclick: () => { st.want = st.want.filter(x => x !== w); set(); } }, T('Bỏ', 'Remove'))); })),
    h('div', { className: 'fcols' }, col('P'), col('S')), result(R, st, g, ch, set));
}
function result(R, st, g, ch, set) {
  if (R.none) return h('p', { className: 'none' }, T('Chọn ít nhất một dòng ở trên.', 'Pick at least one modifier above.')); if (R.wait) return h('p', { className: 'dim wait' }, T('Đang giải…', 'Solving…'));
  if (R.err || !R.sol) return h('p', { className: 'none' }, T('Không có cách nào với các nguyên liệu đang có giá. Bỏ bớt dòng hoặc nhận bậc thấp hơn.', 'No route with the materials that have a price. Drop a modifier or accept a lower tier.'));
  const { F, sol, trial: t } = R, most = Math.max(...R.plan.filter(q => !/^(scour|base)$/.test(q.a.id)).map(q => q.cost)), plan = R.plan.map(q => ({ ...q, big: q.cost === most })), main = plan.filter(q => q.cost > sol.cost * 0.004 || q.n > 0.3), rare = plan.filter(q => !main.includes(q)), why = reasons(R, g), guess = [...new Set(plan.flatMap(q => q.a.use.map(([n]) => n)))].filter(n => isGuess(priceSnap(g), n) && plan.some(q => q.cost > sol.cost * 0.03 && q.a.use.some(([x]) => x === n)));
  const bar = (n, cost, me) => h('tr', { className: me ? 'me' : '' }, h('th', null, n), h('td', { className: 'num r' }, cost === undefined ? '…' : cost === null ? T('không làm được', 'not possible') : fmt(cost, g)), h('td', { className: 'num r dim' }, me || !cost ? '' : cost < sol.cost * 0.97 ? T('rẻ hơn', 'cheaper') : cost < sol.cost * 1.05 ? T('ngang nhau', 'about equal') : T(`gấp ${+(cost / sol.cost).toFixed(1)} lần`, `${+(cost / sol.cost).toFixed(1)}×`)));
  return h('div', { className: 'fout' }, h('dl', { className: 'facts' }, [[T('Trung bình tốn', 'Average cost'), fmt(sol.cost, g)], [T('Một nửa số lần dưới', 'Half finish under'), fmt(t.p50, g)], [T('10 lần thì 9 lần dưới', '9 in 10 under'), fmt(t.p90, g)], [T('Item level của base', 'Base item level'), F.ilvl]].map(([a, b]) => h('div', null, h('dt', null, a), h('dd', null, b)))),
    h('div', { className: 'pinrow' }, h('button', { className: st.pin ? '' : 'main', 'aria-pressed': String(!!st.pin), onclick: () => { st.pin = !st.pin; set(); } }, st.pin ? T('Đang theo dõi, bấm để thôi', 'Tracking, click to stop') : T('Theo dõi khi craft', 'Track while crafting')), h('p', { className: 'dim' }, T(`Bật lên thì mỗi lần copy một ${F.base.c}, bảng cạnh chuột nói đúng bước kế tiếp và món đó đang đáng giá bao nhiêu.`, `When on, copying any ${F.base.c} in game shows the next step and what that item is worth so far.`))),
    h('div', { className: 'cols' }, h('section', null, h('h2', null, T('Làm theo thứ tự', 'In order')), h('ol', { className: 'blade full' }, seg('raw', 1, head(T(`${F.base.n} trắng, item level ${F.ilvl}`, `White ${F.base.n}, item level ${F.ilvl}`), ''), h('p', null, F.ilvl < 84 ? T(`Cần ít nhất item level ${F.need}. Cao hơn vẫn làm được nhưng khó ra hơn.`, `Needs item level ${F.need} at least. Higher works but hits less often.`) : T('Dòng đã chọn chỉ ra từ item level này.', 'The chosen modifiers start at this level.'))), main.map((q, i) => stepOf(F, q, i + 2, g, main.find(x => x.a.kit)?.when))),
        rare.length > 0 && h('details', null, h('summary', null, T('Các bước hiếm khi cần', 'Steps rarely needed')), h('ul', { className: 'frare' }, rare.map(q => h('li', null, h('b', null, q.a.kit ? `Harvest ${q.a.tag}${q.a.kit.names.length ? ` (${kitText(q.a.kit).join(', ')})` : ''}` : use1(q)), ': ', whenText(F, q.when)))))),
      h('div', null, why.length > 0 && h('section', { className: 'box' }, h('h2', null, T('Vì sao đi đường này', 'Why this route')), h('ul', { className: 'fwhy' }, why.map(x => h('li', null, x)))),
        h('section', { className: 'box' }, h('h2', null, T('So với cách khác', 'Against other routes')), h('table', { className: 'mats frivals' }, h('tbody', null, bar(T('Cách ở bên', 'The route shown'), sol.cost, true), R.rows.map(r => bar(r.n, r.cost)))), h('p', { className: 'dim' }, T('Mỗi dòng là một cách khác cũng đã được làm tối ưu trong giới hạn của nó.', 'Each row is the best possible route under that restriction.'))),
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
