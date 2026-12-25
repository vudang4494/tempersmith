// Forgemark trên giao diện: chọn dấu cho từng dòng, xem trước kết quả; bảng mọi cách craft; mẹo nâng bậc cho từng ô đồ.
import { gradeOf } from './advice.js';
import { CATALOG, fits, rowsOf } from './catalog.js';
import { isLocked } from './core.js';
import { L, S, T, famName, fmt, givesText, h, has, modText, pct, prices, short, toggleHave, useCoins, useName } from './common.js';
import { autoMarks, forge, markKit, markOf, nextTier, tryForge, upNeeds } from './rules-poe2.js';

const picked = new Map(), tried = new Map(); // món đồ -> dấu người chơi tự chọn; bộ dấu -> kết quả rèn thử
const DEAD = r => r.blocked || r.status === 'blocked';

/** Trạng thái Forgemark của món đang xem. null: không áp dụng (PoE1, đồ trắng, Unique, Corrupted). */
export function forgeState(d) {
  const { it, r, x } = d; if (it.game !== 'poe2' || DEAD(r) || x.st.r === 'N') return null; const { ctx, st } = x;
  if (isLocked(st)) return { locked: true, loose: st.mods.filter(m => !m.fr).length };
  const auto = autoMarks(ctx, st), worth = auto.length > 0, plan = worth ? auto : autoMarks(ctx, st, true), key0 = d.text, own = picked.get(key0);
  const id = x => x.k === 'swap' ? `swap${x.i}` : x.k === 'blood' ? `blood|${x.n}` : 'up', keys = new Map(plan.map(x => [x.m, id(x)])); if (own) for (const [i, k] of own) keys.set(st.mods[i], k);
  const marks = [...keys].map(([m, k]) => k === 'keep' || !m ? null : markOf(ctx, m, k)).filter(Boolean), open = r.open.P + r.open.S;
  const tk = JSON.stringify([key0, marks.map(x => [st.mods.indexOf(x.m), id(x)]), ctx.lambda, S.have?.poe2]); if (!tried.has(tk)) { if (tried.size > 80) tried.clear(); tried.set(tk, marks.length || r.marked ? tryForge(ctx, st, marks) : null); }
  return { ctx, st, kit: markKit(ctx), keys, marks, own: !!own, worth, open: st.r === 'R' ? open : 0, res: tried.get(tk), magic: st.r === 'M' };
}
const count = (marks, k) => marks.filter(x => x.k === k).length;
const what = marks => [count(marks, 'up') && T(`nâng bậc ${count(marks, 'up')} dòng`, `raise ${count(marks, 'up')}`), count(marks, 'swap') && T(`đổi ${count(marks, 'swap')} dòng`, `replace ${count(marks, 'swap')}`), count(marks, 'blood') && T('1 dòng Bloodforged', '1 Bloodforged')].filter(Boolean).join(', ');

/** Dòng đáng nâng bậc nhất của món này (chỉ có với item level 35 trở xuống). */
function bestUp(ctx, st) {
  const kit = markKit(ctx); if (!kit.up || isLocked(st)) return null;
  return st.mods.map(m => ({ m, e: nextTier(ctx, m) })).filter(q => q.e && upNeeds(q.e.l) <= ctx.ch.level && gradeOf(ctx, { sc: q.e.sc }) !== 'bad').sort((a, b) => b.e.sc - a.e.sc)[0] || null;
}
/** Một câu trả lời: rèn ngay, để cuối, hay chưa đáng. */
function advice(d, f) {
  const g = 'poe2', up = f.res && f.res.mean - f.res.now, mats = f.marks?.length ? fmt(f.res.cost, g) : '';
  if (f.locked) return ['stop', T('Món này đã rèn rồi', 'Already reforged'), f.loose === 1 ? T('Chỉ còn 1 dòng rời, các dòng khác đã khoá. Đập Chaos Orb lên dòng đó tới khi ưng, không sợ mất dòng nào.', 'Only one modifier is loose and the rest are locked. Use Chaos Orbs on it until you like the result; nothing else can be lost.') : T('Món có dòng Fractured thì không đánh dấu được nữa. Bù lại, các dòng đã khoá không bao giờ mất.', 'An item with a Fractured modifier cannot be marked again. In return, locked modifiers can never be lost.')];
  if (d.r.marked) return ['go', T(`Đang có ${d.r.marked} dấu chưa rèn`, `${d.r.marked} mark(s) waiting`), T('Rèn được đúng một lần. Đánh dấu hết các dòng còn dở rồi mới bấm Reforge.', 'You can reforge only once. Mark every other weak modifier before pressing Reforge.')];
  if (!f.marks.length) return ['stop', T('Không có dòng nào cần đánh dấu', 'Nothing to mark'), T('Mọi dòng đang có đều tốt hơn một dòng ngẫu nhiên. Bạn vẫn tự chọn được ở dưới.', 'Every modifier beats a random one. You can still choose below.')];
  if (f.open > 0 && d.r.steps[0]?.a.id !== 'forge') return [f.worth ? 'go' : 'stop', T('Để tới bước cuối', 'Save it for last'), T(`Mỗi món chỉ rèn được một lần. Lấp ${f.open} chỗ trống trước, dòng nào ra dở thì đánh dấu luôn một thể.`, `An item can be reforged only once. Fill the ${f.open} open slot(s) first, then mark whatever came out badly.`)];
  if (f.worth) return ['go', T('Nên rèn', 'Worth reforging'), [T(`${what(f.marks)}, vật liệu ${mats}. Trung bình thêm ${up.toFixed(0)} điểm.`, `${what(f.marks)}, materials ${mats}. Adds ${up.toFixed(0)} points on average.`), f.open > 0 ? T(` ${f.open} chỗ còn trống không đáng tiền lấp ở ngân sách này.`, ` The ${f.open} open slot(s) are not worth filling at this budget.`) : '']];
  return ['stop', T('Mua vật liệu thì chưa đáng', 'Not worth buying for'), T(`Tốn ${mats} để được trung bình ${up >= 0 ? 'thêm' : 'bớt'} ${Math.abs(up).toFixed(0)} điểm, quá đắt so với ngân sách ${fmt(d.ch.budget, g)}. Nếu bạn nhặt được sẵn thì bấm "Tôi có" ở dưới, app tính lại.`, `${mats} for ${up.toFixed(0)} points on average is too much for a ${fmt(d.ch.budget, g)} budget. If you already own them, press "I have it" below.`)];
}
/** Dòng đó sẽ thành gì. */
function becomes(f, m) {
  const x = f.marks.find(q => q.m === m), { ctx, st } = f, n = !x && f.kit.up && nextTier(ctx, m); if (n) return [T('Giữ nguyên. Nâng bậc thì thành ', 'Unchanged. Raising it gives '), h('b', null, givesText(n.m)), n.l > ctx.ilvl ? T(', vượt giới hạn item level của món này', ', beyond this item level') : '', T(`, mặc từ level ${upNeeds(n.l)}.`, `, wearable from level ${upNeeds(n.l)}.`)];
  if (!x) return T('Giữ nguyên, không khoá.', 'Unchanged, not locked.');
  if (x.k === 'up') return [T('Chắc chắn thành ', 'Becomes '), h('b', null, givesText(x.e.m)), T(`. Mặc được từ khoảng level ${upNeeds(x.e.l)}`, `. Wearable from about level ${upNeeds(x.e.l)}`), x.e.l > ctx.ilvl ? T(`, dù dòng này bình thường cần item level ${x.e.l}.`, `, although it normally needs item level ${x.e.l}.`) : '.'];
  if (x.k === 'blood') return [T(`Ra 1 trong ${x.list.length} dòng Bloodforged, chưa ai đo được tỉ lệ từng dòng: `, `One of ${x.list.length} Bloodforged modifiers, odds not measured: `), x.list.map(l => l.map(short).join(' ')).join('; '), '.'];
  const gone = new Set(f.marks.map(q => q.m)), left = { r: 'R', mods: st.mods.filter(q => !gone.has(q)) }, D = ctx.dist(left, { min: x.min, sides: m.s }), W = D.W[m.s]; if (!W) return '';
  const fam = new Map(); let good = 0; for (const e of D.by[m.s]) { const u = e.ok && e.sc >= ctx.goodSc * 0.45; if (!u) continue; good += e.w / W; const o = fam.get(e.f) || { e, p: 0 }; o.p += e.w / W; if (e.sc > o.e.sc) o.e = e; fam.set(e.f, o); }
  const top = [...fam.values()].sort((a, b) => b.p * b.e.sc - a.p * a.e.sc).slice(0, 3);
  return [h('b', { className: 'num' }, pct(good)), T(` ra ${m.s === 'P' ? 'prefix' : 'suffix'} có ích`, ` for a useful ${m.s === 'P' ? 'prefix' : 'suffix'}`), top.length ? ': ' : '', top.map((q, i) => [i ? ', ' : '', famName(q.e), ' ', h('span', { className: 'num' }, pct(q.p))]), '.'];
}
const owned = (names, redraw) => names.length > 0 && h('div', { className: 'own' }, names.map(n => h('button', { 'aria-pressed': String(has('poe2', n)), onclick: () => { toggleHave('poe2', n); redraw(true); } }, `${T('Tôi có', 'I have')} ${n}`)));

/** Thẻ Forgemark ở trang Soi đồ. */
export function forgeCard(d, redraw) {
  const f = forgeState(d); if (!f) return null; const [tone, title, body] = advice(d, f), u = !f.locked && bestUp(f.ctx, f.st), up = u && !f.marks.some(x => x.m === u.m) && f.ctx.price(f.kit.up);
  const top = h('div', { className: 'fhead' }, h('h2', null, 'Forgemark'), h('p', null, h('b', { className: tone }, title), '. ', body), u && !f.marks.some(x => x.m === u.m) && h('p', null, h('b', { className: 'go' }, T('Đáng nâng nhất: ', 'Best to raise: ')), modText(u.m), T(' thành ', ' to '), givesText(u.e.m), T(` bằng ${f.kit.up}${up == null ? '' : `, ${fmt(up, 'poe2')}`}. Đồ thường phải chờ level ${Math.floor(u.e.l * 0.8)} mới có dòng này, nâng bậc thì level ${upNeeds(u.e.l)} đã mặc được.`, ` with ${f.kit.up}${up == null ? '' : `, ${fmt(up, 'poe2')}`}. Normally level ${Math.floor(u.e.l * 0.8)}, here level ${upNeeds(u.e.l)}.`)));
  if (f.locked) return h('section', { className: 'forge' }, top);
  const { ctx, st, kit } = f, set = (i, k) => { const o = picked.get(d.text) || new Map([...f.keys].map(([m, q]) => [st.mods.indexOf(m), q])); o.set(i, k); if (picked.size > 40) picked.clear(); picked.set(d.text, o); redraw(); };
  const GR = [T('thường', 'basic'), 'Greater', 'Perfect'], price = n => { const p = ctx.price(n); return p == null ? T('chưa ai bán', 'none listed') : fmt(p, 'poe2'); };
  const rows = st.mods.map((m, i) => { if (m.mk) return null; const k = f.keys.get(m) || 'keep', next = kit.up && nextTier(ctx, m), sw = kit.swap, b = (key, label, on, tip) => h('button', { 'aria-pressed': String(on), title: tip || null, onclick: () => set(i, key) }, label);
    return h('li', { className: k === 'keep' ? '' : k === 'up' ? 'up' : 'mark' }, h('div', { className: 'fline' }, h('b', null, modText(m)), h('p', { className: 'dim' }, becomes(f, m))),
      h('div', { className: 'fpick', role: 'group', 'aria-label': modText(m) }, b('keep', T('Giữ', 'Keep'), k === 'keep'), kit.up && next && b('up', T('Nâng bậc', 'Raise'), k === 'up', `${kit.up}, ${price(kit.up)}`),
        sw.map((q, j) => b(`swap${q.i}`, sw.length > 1 ? `${j ? '' : T('Đổi: ', 'Swap: ')}${GR[q.i]}` : T('Đổi', 'Swap'), k === `swap${q.i}`, `${q.n}, ${price(q.n)}`)), m.s === 'S' && kit.blood.map(v => b(`blood|${v.n}`, kit.blood.length > 1 ? v.n.replace('Bloodvial of ', 'Bloodvial ') : 'Bloodvial', k === `blood|${v.n}`, `${v.n}, ${price(v.n)}`)))); });
  const names = [...new Set([...f.marks.map(x => x.n), ...(kit.up ? [kit.up] : []), ...kit.swap.filter(q => q.i < 2).map(q => q.n)])], R = f.res;
  return h('section', { className: 'forge' }, top, h('ul', { className: 'fmarks' }, rows),
    R && h('dl', { className: 'facts' }, h('div', null, h('dt', null, T('Vật liệu', 'Materials')), h('dd', { className: 'num' }, Number.isFinite(R.cost) ? fmt(R.cost, 'poe2') : '?')), h('div', null, h('dt', null, T('Món tốt hơn hiện tại', 'Ends up better')), h('dd', { className: 'num' }, pct(R.better))), h('div', null, h('dt', null, T('Điểm trước và sau', 'Score before, after')), h('dd', { className: 'num' }, `${R.now.toFixed(0)} → ${R.mean.toFixed(0)}`))),
    f.marks.filter(x => x.k === 'blood').length > 1 && h('p', { className: 'risk' }, T('Mỗi món chỉ nhận 1 Bloodmark.', 'Only one Bloodmark per item.')),
    owned(names, redraw), f.own && h('p', null, h('button', { className: 'link', onclick: () => { picked.delete(d.text); redraw(); } }, T('Trả về bộ dấu app chọn', 'Back to the suggested marks'))));
}
/** Một dòng cho bảng cạnh chuột. */
export function forgeLine(d) {
  const f = forgeState(d); if (!f) return null; if (f.locked) return f.loose === 1 ? [h('b', null, 'Forgemark'), T(': đã rèn. Còn 1 dòng rời, đập Chaos Orb tới khi ưng', ': done. One loose modifier, use Chaos Orbs until you like it')] : [h('b', null, 'Forgemark'), T(': món đã có dòng Fractured, không rèn được nữa', ': already Fractured, cannot be marked')];
  if (d.r.marked) return [h('b', null, 'Forgemark'), T(`: ${d.r.marked} dấu chưa rèn. Đánh dấu hết dòng dở rồi mới Reforge`, `: ${d.r.marked} waiting. Mark every weak one before you reforge`)];
  const u = bestUp(f.ctx, f.st), up = u && !f.marks.some(x => x.m === u.m) ? [T('nâng được ', 'can raise '), modText(u.m), T(' thành ', ' to '), h('b', null, givesText(u.e.m)), `, ${f.kit.up}${f.ctx.price(f.kit.up) == null ? '' : ` ${fmt(f.ctx.price(f.kit.up), 'poe2')}`}`, T(`, mặc từ level ${upNeeds(u.e.l)}`, `, from level ${upNeeds(u.e.l)}`)] : null;
  if (!f.marks.length) return [h('b', null, 'Forgemark'), up ? [': ', up] : T(': không có dòng nào cần đổi', ': nothing to replace')];
  return [h('b', null, 'Forgemark'), `: ${what(f.marks)}, ${fmt(f.res.cost, 'poe2')}, `, h('span', { className: 'num' }, pct(f.res.better)), T(' ra món tốt hơn', ' to end up better'), f.open > 0 ? T(`. Lấp ${f.open} chỗ trống trước`, `. Fill ${f.open} open slot(s) first`) : f.worth ? '' : T('. Có sẵn hãy dùng, đừng mua', '. Use it if you own it, do not buy'), up && [T('. Còn ', '. Also '), up]];
}

// ---------- Mọi cách craft cho món này ----------
/** Vì sao một nguyên liệu trong Kho craft không dùng được cho món này ngay lúc này. */
function whyNot(d, stage, item) {
  const { r, x, it } = d, st = x.st, room = r.open.P + r.open.S > 0, R = st.r;
  if (stage === 'white') return R !== 'N' && T('chỉ dùng cho đồ trắng', 'white items only'); if (stage === 'magic' && R !== 'M') return T('chỉ dùng khi đồ còn Magic', 'Magic items only');
  if (['open', 'full'].includes(stage) && R !== 'R') return T('cần đồ Rare', 'needs a Rare item');
  if (item.id === 'exalt' && !room) return T('hết chỗ trống', 'no open slot'); if (item.id === 'bone' && st.mods.some(m => m.de)) return T('món đã có dòng Desecrated', 'already Desecrated');
  if (item.id === 'pessence' || item.id === 'alloy' || item.id === 'emotion') return st.mods.some(m => m.cr) ? T('món đã có dòng Crafted', 'already has a Crafted modifier') : x.ctx.ch.level < 52 ? T('dòng nó cho đòi level cao hơn nhân vật', 'its modifiers need a higher level') : T('không có loại nào cho dòng bạn cần', 'none gives what you need');
  if (item.id === 'adder') return x.ctx.inf.length ? T('không dùng được cho món có influence', 'not for influenced items') : !room ? T('hết chỗ trống', 'no open slot') : T('quá đắt cho ngân sách một món, xem trang Ép dòng', 'too expensive for this budget, see the Force page');
  if (item.id === 'meta') return T('chỉ có ích khi đi kèm craft Harvest hoặc Exalted Orb', 'only useful before a Harvest craft or an Exalted Orb');
  if (item.id === 'flux') return T('không có dòng kháng nào cần đổi', 'no resistance worth converting');
  if (item.id === 'fracture') { const n = st.mods.filter(m => !m.de && !m.mk).length; return isLocked(st) ? T('món đã có dòng Fractured', 'already Fractured') : R !== 'R' || n < 4 ? T('cần đủ 4 dòng khoá được', 'needs 4 fracturable modifiers') : T(`khoá ngẫu nhiên, 1 trên ${n} trúng dòng tốt nhất`, `random, 1 in ${n} for the best one`) + (it.game === 'poe2' ? T(', và sau đó không dùng Forgemark được', ', and rules out Forgemarks') : ''); }
  if (item.id === 'forge' || item.id === 'sanguar' || item.id === 'blood') { if (isLocked(st)) return T('món đã có dòng Fractured', 'already Fractured'); if (item.id === 'sanguar' && it.ilvl > 35) return T('chỉ cho item level 35 trở xuống', 'item level 35 or lower'); if (item.id === 'blood') return it.ilvl < 65 ? T('cần item level 65', 'needs item level 65') : T('chọn ở bảng Forgemark phía trên', 'pick it in the Forgemark table above'); }
  return T('không hơn được các dòng đang có', 'no better than what is there');
}
/** Bảng so mọi cách: cách dùng được xếp theo lãi, cách không dùng được kèm lý do. */
export function allWays(d) {
  const { r, x, it, ch } = d, g = it.game; if (DEAD(r)) return null; const { ctx, st } = x, P = prices(g), acts = ctx.actions(st), best = r.steps[0]?.a, use = [], no = [], seen = new Set();
  for (const s of CATALOG[g]) for (const i of s.items) {
    if (['done', 'extra', 'other'].includes(s.id) || !fits(i, ctx.base.c)) continue; const names = new Set(rowsOf(i, ctx, P).map(q => q.n)), title = typeof i.n === 'string' ? i.n : L(i.n);
    const a = acts.find(q => !seen.has(q.id) && (i.id === 'forge' || i.id === 'sanguar' ? q.id === 'forge' && q.marks?.some(m => m.k === (i.id === 'forge' ? 'swap' : 'up')) : q.id !== 'forge' && q.id !== 'again' && (i.id === 'swap') === q.id.startsWith('swap') && (i.id === 'adder') === q.id.startsWith('add:') && (i.id === 'lock') === /^lock[PS]$/.test(q.id) && i.id !== 'meta' && q.use.some(([n]) => names.has(n)) && !use.some(w => useName(w.a.use) === useName(q.use) && w.a.gives === q.gives)));
    if (a) { seen.add(a.id); use.push({ i, title, a }); } else { const w = whyNot(d, s.id, i); if (w) no.push([title, w]); }
  }
  // Nâng bậc là một lựa chọn riêng, kể cả khi bộ dấu app chọn không có nó
  const u = g === 'poe2' && !use.some(q => q.i.id === 'sanguar') && bestUp(ctx, st), one = u && markOf(ctx, u.m, 'up');
  if (one) { const f = forge(ctx, st, [one]), i = no.findIndex(([t]) => t === 'Sanguar'), priced = Number.isFinite(one.c), q = f.ev - ctx.lambda * (priced ? one.c : 0); if (i >= 0) no.splice(i, 1); use.push({ i: { id: 'sanguar' }, title: 'Sanguar', a: { id: 'up', use: f.use, cost: one.c, priced, q, net: q - ctx.sum(st), gives: one.e.m } }); }
  const again = acts.find(a => a.id === 'again'); if (again) use.push({ i: { id: 'again' }, title: T('Đánh dấu dòng Desecrated rồi dùng xương lần nữa', 'Mark the Desecrated modifier, then desecrate again'), a: again });
  if (!use.length && !no.length) return null; const mine = a => !!best && a.id === best.id, lost = r.good, wipes = a => !!a.all && st.mods.length > 0;
  use.sort((p, q) => mine(q.a) - mine(p.a) || q.a.priced - p.a.priced || wipes(p.a) - wipes(q.a) || q.a.q - p.a.q); const top = use.find(q => !wipes(q.a))?.a.q ?? 0;
  const judge = a => !a.priced ? T('chưa có giá', 'no price') : mine(a) ? T('đang chọn', 'chosen') : wipes(a) && lost ? T(`mất ${lost} dòng tốt`, `loses ${lost} good`) : wipes(a) ? T('đập lại cả món', 'rerolls everything') : a.cost > ch.budget * 1.5 ? T('vượt ngân sách', 'over budget') : a.net <= 0.05 ? T('tốn hơn phần được', 'costs more than it gives') : T(`kém ${Math.max(0, (best ? best.q : top) - a.q).toFixed(0)} điểm`, `${Math.max(0, (best ? best.q : top) - a.q).toFixed(0)} points behind`);
  const by = new Map(); for (const [t, w] of no) by.set(w, [...(by.get(w) || []), t]);
  return h('section', { className: 'allways' }, h('h2', null, T('So với mọi cách khác', 'Against every other way')), h('div', { className: 'scrollx' }, h('table', { className: 'mats' }, h('tbody', null, use.map(({ title, a }) => h('tr', { className: mine(a) ? 'found' : '' }, h('th', null, title), h('td', null, useCoins(a.use, g), a.gives ? h('span', { className: 'dim' }, `: ${givesText(a.gives)}`) : ''), h('td', { className: 'num r' }, a.priced ? fmt(a.cost, g) : ''), h('td', { className: 'r' }, judge(a))))))),
    by.size > 0 && h('p', { className: 'dim' }, T('Lúc này không dùng: ', 'Not now: '), [...by].map(([w, t], i) => [i ? '; ' : '', t.join(', '), ' (', w, ')']), '.'));
}

// ---------- Trang Làm món mới ----------
/** Các dòng đáng nâng bậc nhất cho một lớp đồ: mua hoặc nhặt món item level thấp rồi nâng, dùng được sớm hơn đồ thường rất nhiều. */
export function upgradesFor(ctx, n = 5) {
  const F = new Map(); for (const e of ctx.all) if (!e.d) { const k = e.f + e.s; if (!F.has(k)) F.set(k, []); F.get(k).push(e); }
  const out = []; for (const L of F.values()) { L.sort((a, b) => a.l - b.l); let i = -1; L.forEach((e, j) => { if (e.l <= 35) i = j; }); const a = L[i], b = L.slice(i + 1).find(e => a && e.l > a.l); if (a && b && b.sc >= ctx.goodSc * 0.3 && upNeeds(b.l) <= ctx.ch.level + 12) out.push({ a, b, wear: upNeeds(b.l), soon: Math.floor(b.l * 0.8) }); }
  return out.sort((p, q) => q.b.sc - p.b.sc).slice(0, n);
}
export function forgeSlot(ctx, ilvl, redraw) {
  if (ctx.game.id !== 'poe2') return null; const kit = markKit(ctx), low = ctx.ch.level <= 50, U = low ? upgradesFor(ctx) : [], mark = kit.up || { Ring: 'Sanguar Oil', Amulet: 'Sanguar Oil' }[ctx.base.c] || (/Armour|Helmet|Gloves|Boots|Belt|Shield|Targe|Buckler|Focus/.test(ctx.base.c) ? 'Sanguar Thread' : 'Sanguar Resin');
  return h('section', { className: 'forge' }, h('div', { className: 'fhead' }, h('h2', null, 'Forgemark'), h('p', null, T('Vật liệu này rơi trong kho báu lâu đài của league. Có sẵn thì bấm vào, app tính lại cả lộ trình phía trên với giá bằng 0: đồ ra tốt hơn hẳn, nhất là lúc level thấp.', 'These drop in the league’s castle treasuries. Press the ones you own and the route above is recalculated at no cost: results are much better, most of all while levelling.'))),
    owned([...new Set([...(low ? [mark] : []), ...kit.swap.map(q => q.n)])], redraw),
    U.length > 0 && [h('h3', null, T(`Nâng bậc bằng ${mark}: vượt được giới hạn item level`, `Raise a tier with ${mark}: it ignores the item level cap`)), h('p', { className: 'dim' }, T('Tìm trên trade hoặc nhặt: item level 35 trở xuống, chưa Fractured, có sẵn dòng ở cột trái. Magic hay Rare đều được.', 'Look for item level 35 or lower, not Fractured, with the modifier on the left. Magic or Rare both work.')),
      h('div', { className: 'scrollx' }, h('table', { className: 'mats' }, h('thead', null, h('tr', null, h('th', null, T('Đang có', 'It has')), h('th', null, T('Nâng thành', 'Becomes')), h('th', { className: 'r' }, T('Mặc từ', 'Wear from')), h('th', { className: 'r' }, T('Đồ thường phải chờ', 'Normally')))), h('tbody', null, U.map(u => h('tr', null, h('td', null, givesText(u.a.m)), h('td', null, h('b', null, givesText(u.b.m))), h('td', { className: 'num r' }, `level ${u.wear}`), h('td', { className: 'num r dim' }, `level ${u.soon}`))))))]);
}
