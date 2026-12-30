// Mọi điều app biết về nhân vật đang mở: chỗ dễ chết, việc nên làm, giá và cách nói từng việc. Màn hình vẽ ở hero-ui.js. Con số do Path of Building tính.
import { kindOfMap, needs, readiness } from './map-ui.js';
import { E, after, checkPlan, holds, open as openEngine, packed, replant, saved, scan, stale, tryAll } from './engine.js';
import { calmly, G, GEMS, S, SLOTS, T, bareHand, cash, char, fmt, h, linkNote, priceSnap, save, unit, ML, prices } from './common.js';
import { SLOT, bundle, conditional, correct, ladder, rung } from './plan.js';
import { graft } from './tree.js';
import { actOf, ahead as legsOf, ACTS, arrange, capOf, drain, guard, hits, prowl, road, shift, wants, weakest } from './road.js'; import { tierFor } from './maps.js';
import { margin, over, total } from './diary.js'; import { ranged, say } from './lines-vi.js'; import { glue } from './lines-gram.js';
import { gemVi as supVi } from './gem-vi.js';
import { orb } from './stage.js'; import { coinPic, gemPic, itemPic, mapPic, rarityOf } from './art.js'; import { itemCard, modLines } from './doll.js';
import { wearing as putOn, banned, lead } from './unique.js';
import { showInBook } from './unique-ui.js';
import { book, legacy, loadBook, lookup, status } from './book.js';

export const P2A = Object.fromEntries(Object.entries(SLOT).map(([a, p]) => [p, a])), slotVi = p => { const q = SLOTS.find(([k]) => k === P2A[p]); return q ? T(q[1], q[2]) : /^Jewel/.test(p) ? 'jewel' : p; };
export const pct1 = x => { const v = (Math.exp(x) - 1) * 100; return `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(Math.abs(v) < 9.95 ? 1 : 0)}%`; };
/** Hai con số trong một dòng; con số nào gần bằng 0 thì bỏ. */
export const brief = q => [Math.abs(q.dmg) >= 0.0005 && `${pct1(q.dmg)} damage`, Math.abs(q.tough) >= 0.0005 && `${pct1(q.tough)} ${T('độ trâu', 'toughness')}`].filter(Boolean).join(', ');
export const big = x => x >= 1e12 ? T('miễn nhiễm', 'immune') : x >= 1e6 ? `${(x / 1e6).toFixed(2)}M` : String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, ','), HIT = [['Physical', 'Vật lý', 'Physical'], ['Fire', 'Lửa', 'Fire'], ['Cold', 'Băng', 'Cold'], ['Lightning', 'Sét', 'Lightning'], ['Chaos', 'Chaos', 'Chaos']];
const NEED = { Fire: ['kháng Lửa tụt dưới mức cần', 'fire resistance drops too low'], Cold: ['kháng Băng tụt dưới mức cần', 'cold resistance drops too low'], Lightning: ['kháng Sét tụt dưới mức cần', 'lightning resistance drops too low'], Spirit: ['mất Spirit đang dùng', 'loses Spirit in use'], Speed: ['chạy chậm hơn', 'moves slower'], Aura: ['không đủ Mana để giữ các aura', 'not enough Mana for your auras'], Str: ['thiếu Strength', 'not enough Strength'], Dex: ['thiếu Dexterity', 'not enough Dexterity'], Int: ['thiếu Intelligence', 'not enough Intelligence'] };
export const badText = k => NEED[k] ? T(...NEED[k]) : '';

let fixes = { k: '', n: 0 }, exact = null, exactKey = '', timer = 0, seen = null, memo = { k: '' };
export const prefs = ch => ch.plan ??= { budget: null, taste: 0.35 };
const top = g => priceSnap(g).divine * 25;
const start = g => g === 'poe2' ? 60 : 80;
/** Dữ liệu của lần quét: đang chạy, đã lưu, hoặc của lần giá trước. */
function data(ch) { const live = E.scan && holds(ch) ? E.scan : null, old = saved(ch) || stale(ch); return old ? { ...old, live: !!live, scan: live } : live ? { ...live, base: E.info?.stats && { ...E.info.stats, manaF: live.manaF }, live: true } : null; }

/** Món người chơi đã bảo bỏ qua thì không xếp vào kế hoạch nữa. */
export const idOf = c => `${c.place}|${c.name}`, skips = ch => new Set(ch.skip || []);
function rungs(ch, D) { if (D.live && memo.id === ch.id && memo.t === prefs(ch).taste && performance.now() - memo.at < 1500 && memo.g?.length) return memo.pts; const p = prefs(ch), k = `${D.good.length}|${p.taste}|${ch.done?.length || 0}|${(ch.skip || []).join()}`; if (memo.k !== k || memo.g !== D.good) { const no = skips(ch); memo = { k, id: ch.id, t: p.taste, at: performance.now(), g: D.good, pts: ladder(no.size ? D.good.filter(c => !no.has(idOf(c))) : D.good, p.taste, D.base, top(ch.game)) }; } return memo.pts; }

// ---------- Đường lên các bậc map ----------
let way = { k: '' }, bias = { k: '' }, walked = { k: '', n: 0 };
/** Điểm passive cũng là một việc trên đường này: điểm đang trống thì miễn phí nên phải làm trước khi mua đồ. */
function treeWays(ch) {
  const g = ch.game, out = []; for (const [t, x] of Object.entries(S.plans?.[ch.id]?.trees || {})) for (const w of x.ways || []) { const q = x[w.way].steps, pay = w.back > 0 && g === 'poe1'; out.push({ ...w, gold: w.back > 0 && !pay, kind: 'tree', place: 'tree', name: `${w.way}|${t}`, on: x.on, taste: +t, cost: pay ? w.back * (prices(g)['Orb of Regret'] || 0) : 0, use: pay ? [['Orb of Regret', w.back]] : [], goals: [...new Set(q.map(s => s.goal.k === 's' && s.add.find(a => a.k === 'N')?.name || s.goal.name))], try: graft(q) }); } return out;
}
/** Bậc nào đã an toàn, bậc nào phải mua gì. Tính lại khi có thêm món đã thử, hoặc khi thử cả bộ thấy yếu hơn dự tính. */
function wayOf(ch, D) {
  const g = ch.game, k0 = `${ch.id}|${ch.done?.length || 0}|${(ch.skip || []).join()}`; if (bias.k !== k0) bias = { k: k0, v: {} }; const more = margin(S, g), need = S.plans?.[ch.id]?.need, legs = legsOf(g, G[g].foes, ch), pen = (holds(ch) ? E.info?.penalty : null) ?? D.pen ?? -60, T0 = treeWays(ch), k = `${k0}|${D.good.length}|${JSON.stringify([bias.v, need, more, pen, legs.map(x => x.id), T0.map(c => c.name + c.on)])}`;
  if (D.live && way.k0 === k0 && way.R && performance.now() - way.at < 1500 && way.g.length) return way.R; // đang quét thì danh sách đổi liên tục, tính lại thưa thôi
  if (way.k !== k || way.g !== D.good) { const no = skips(ch), all = [...T0, ...D.good]; way = { k, k0, at: performance.now(), g: D.good, R: road(no.size ? all.filter(c => !no.has(idOf(c))) : all, D.base, G[g].foes, g, top(g), need, bias.v, { legs, pen, more }), lists: {} }; } return way.R;
}
/** Chặng nên nhắm khi người chơi chưa chọn. Còn trong campaign thì chặng gần nhất chưa qua được; ở map thì bậc hợp level, hoặc bậc cao nhất mua được nếu chưa với tới. */
const ahead = (R, own) => { if (R[0]?.leg) return R.find(x => !x.ok); const L = R.filter(x => !x.ok), can = L.filter(x => x.cost != null); return can.filter(x => x.t <= own).pop() || can[0] || L[0]; };
const listFor = (ch, D, x) => way.lists[x.id] ??= arrange(x.cost == null ? x.most.list : x.list, x.base, x.blow);
/** Tên của một chặng: boss của act, hoặc bậc map. */
export const spot = x => x.leg ? x.leg.boss : T(`bậc ${x.t}`, `tier ${x.t}`);
/* Hai số gần nhau quá thì thêm một chữ số để thấy là có tăng */
export const near2 = (a, b) => hits(a) === hits(b) && b < 10 ? `${a.toFixed(2)} → ${b.toFixed(2)}` : `${hits(a)} → ${hits(b)}`;
/** Hình của một việc: thứ phải mua hay phải đặt vào. Ghi thành dữ liệu để gửi được sang bảng cạnh game. */
export function specOf(c) {
  if (c.kind === 'bench') return { orb: 'bench' }; // hình orb ở đây dễ bị hiểu là đập orb đó vào món đang mặc
  if (c.kind === 'swap') return { item: c.uniq ? { name: c.name, base: c.base || uniqOf(c)?.base, unique: true } : { base: c.base, rarity: 'RARE' } }; if (c.kind === 'support' || c.kind === 'gemq') return { gem: c.name }; if (c.kind === 'tree') return { map: 'book' }; return { coin: c.kind === 'rune' || c.kind === 'catalyst' ? c.name : c.use?.[0]?.[0], orb: ICON[c.kind] };
}
export const picOf = (g, x) => !x ? null : x.item ? itemPic(g, x.item) : x.gem ? gemPic(g, x.gem) : x.map ? mapPic(g, x.map) : x.coin && coinPic(g, x.coin) || (x.orb ? orb(x.orb) : null);
export const thing = (c, g) => picOf(g, specOf(c));
export const uniqOf = c => { const P = S.plans?.[char().id]; return (P?.uniq || P?.first || E.scan?.first)?.list.find(u => u.name === c.name && u.slot === c.slot) || null; };
/** Bảng của món nên thay, để rê chuột vào là so được với món đang mặc. */
export function wantCard(c, g) { if (c.kind !== 'swap') return null; const x = c.uniq ? uniqOf(c) : null, L = x ? lead(x, 99) : linesOfIds(g, c.ids || []).flatMap(m => m.x); return itemCard(g, c.uniq ? { name: c.name, base: x?.base || c.base, unique: true } : { name: T('Đồ Rare tự craft', 'Crafted rare'), base: c.base, rarity: 'RARE' }, L, { head: T('Nên thay bằng', 'Replace with'), foot: h('p', { className: 'ift' }, gains(c), cash(c.cost, g)) }); }
/** Năm loại damage: chịu được mấy đòn ở chặng đang xem, trước và sau khi mua. Vạch dọc là mức cần có. */
export function guards(st, ex, x) {
  const need = x.need, A = guard(shift(st, x.by, char().game), x.blow), Z = ex ? guard(shift(ex, x.by, char().game), x.blow) : null, low = weakest(A), hi = Math.max(need * 1.9, Math.min(6, low.n * 1.6)), w = n => `${Math.min(100, n / hi * 100)}%`, who = i => x.leg?.who[i], rare = x.leg ? HIT.map((q, i) => who(i) && [q, who(i)]).filter(Boolean) : [];
  return h('div', { className: 'guards' }, h('h3', null, x.leg ? T(`Chịu được mấy đòn ở Act ${x.leg.act}, tới ${x.leg.boss}`, `Hits you survive in Act ${x.leg.act}, up to ${x.leg.boss}`) : T(`Chịu được mấy đòn của boss map bậc ${x.t}`, `Tier ${x.t} map boss hits you survive`)), A.map((y, i) => { const z = Z?.[i], q = HIT[i], end = z ? z.n : y.n; return h('div', { className: `g-${q[0]} ${y === low ? 'low ' : ''}${end < need * 0.985 ? 'short' : ''}`, title: `${T(`Đòn trung bình ${big(y.blow)}, bạn chịu tối đa ${big(y.max)}${z ? `, sau khi mua ${big(z.max)}` : ''}`, `Average hit ${big(y.blow)}; you survive up to ${big(y.max)}${z ? `, ${big(z.max)} after buying` : ''}`)}` }, h('span', null, T(q[1], q[2])), h('span', { className: 'gbar', style: `--need:${w(need)}` }, z && z.n > y.n ? h('i', { className: 'plus', style: `width:${w(z.n)}` }) : '', h('i', { style: `width:${w(Math.min(y.n, end))}` })), h('b', null, z && Math.abs(z.n - y.n) >= 0.05 ? [h('small', null, hits(y.n)), ` ${hits(z.n)}`] : hits(y.n))); }),
    x.leg ? h('p', { className: 'dim' }, T(`Vạch là ${wants(need)} đòn: đủ để một đòn thường của boss hay của con Rare mạnh nhất act này không giết bạn khi đầy máu. Chiêu có báo trước vẫn phải né. `, `The line marks ${wants(need)} hits: enough that no ordinary hit from the boss or the strongest Rare in this act kills you from full. Telegraphed skills must still be dodged. `), rare.map(([q, m]) => T(`${q[1]}: ${m.n} (Rare) ở ${m.at} đánh đau hơn boss. `, `${q[2]}: ${m.n} (Rare) in ${m.at} hits harder than the boss. `)), x.by < 0 ? T(`Đã tính kháng bị trừ thêm ${-x.by}% khi tới đó. `, `Counts the extra ${-x.by}% resistance penalty you get by then. `) : '', x.l > char().level + 3 ? T('Tính với level hiện tại, lên level bạn sẽ trâu hơn.', 'Uses your current level; you get tougher as you level up.') : '')
      : h('p', { className: 'dim' }, T(`Vạch là ${wants(need)} đòn: đủ để gần như mọi map Rare bậc ${x.t} không giết bạn trong một đòn. Chiêu có báo trước vẫn phải né.`, `The line marks ${wants(need)} hits: enough that almost no rare tier ${x.t} map kills you in one hit. Telegraphed skills must still be dodged.`), x.by < 0 ? T(` Đã tính kháng bị trừ thêm ${-x.by}% khi vào map.`, ` Counts the extra ${-x.by}% resistance penalty you get in maps.`) : ''));
}
/** Kiểu chết thứ hai: mất máu từ từ. Tự hồi được bao nhiêu, và một đòn boss gây Bleed lấy thêm bao nhiêu. */
export function bleeding(st, ex, x) {
  const g = char().game, blow = guard(shift(st, x.by, g), x.blow)[0].blow, A = drain(st, blow, g), Z = ex && drain(ex, blow, g); if (!A) return ''; const cell = (a, z, bad) => h('dd', null, h('span', { className: bad ? 'minus' : '' }, a), z && z !== a ? [h('i', { 'aria-hidden': 'true' }), h('b', null, z)] : ''), per = q => T(`${big(q.regen)} mỗi giây`, `${big(q.regen)} a second`), lost = q => q.bleed > 0 ? g === 'poe2' ? `${Math.round(q.share * 100)}% Life` : T(`${Math.round(q.share * 100)}% máu`, `${Math.round(q.share * 100)}% of your pool`) : T('tự hồi kịp', 'healed as it ticks'), hold = A.hold.filter(q => q.v >= 1).sort((a, b) => a.v - b.v)[0];
  return h('div', { className: 'mready bleedbox' }, h('h3', null, T('Mất máu từ từ', 'Damage over time')), h('dl', null, h('div', null, h('dt', null, T('Tự hồi', 'Regeneration'), h('small', null, T('không tính leech', 'without leech'))), cell(per(A), Z && per(Z))), h('div', null, h('dt', null, T('Bị boss đánh chảy máu', 'A boss hit makes you Bleed'), h('small', null, T('mất thêm trong 5 giây', 'lost over the next 5 seconds'))), cell(lost(A), Z && lost(Z), A.share > 0.5))),
    h('p', { className: 'dim' }, g === 'poe2' ? T('Vừa chạy vừa chảy máu thì mất gấp đôi. Bleed bỏ qua Energy Shield. ', 'Moving doubles it. Bleeding bypasses Energy Shield. ') : T('Vừa chạy vừa chảy máu thì mất nhiều hơn nữa. ', 'Moving makes it worse. '), hold ? T(`Đứng yên trong lửa, độc hay mặt đất xấu lấy dưới ${big(hold.v)} mỗi giây thì không chết. Hơn mức đó phải ra ngay.`, `Standing in bad ground that deals less than ${big(hold.v)} a second will not kill you. Above that, leave at once.`) : T('Nhân vật không tự hồi, nên mọi vùng gây damage theo thời gian đều phải ra ngay.', 'You do not regenerate, so leave any damaging ground at once.')));
}
/** Con nào ở chặng này lấy nhiều máu nhất, trước và sau khi mua. */
export function prowlers(st, ex, x, D, g) {
  const L = prowl(g, D, x.leg, shift(st, x.by, g)), E2 = ex ? new Map(prowl(g, D, x.leg, shift(ex, x.by, g), 99).map(y => [y.who, y.x])) : null, p = v => v >= 1 ? T('chết 1 đòn', 'one hit') : `${Math.round(v * 100)}%`;
  return L.length ? h('div', { className: 'mready prowl' }, h('h3', null, T('Con Rare đánh đau nhất với bạn', 'Rares that hurt you most')), h('dl', null, L.map(y => h('div', null, h('dt', null, y.who, h('small', null, y.at)), h('dd', null, h('span', { className: y.x >= 0.66 ? 'minus' : '' }, p(y.x)), E2 && Math.abs((E2.get(y.who) ?? y.x) - y.x) >= 0.01 ? [h('i', { 'aria-hidden': 'true' }), h('b', null, p(E2.get(y.who)))] : '')))), h('p', { className: 'dim' }, T('Phần máu mất vì một đòn trung bình, chưa tính né, block và chí mạng.', 'Share of your pool lost to one average hit, before evasion, block and critical hits.'))) : '';
}


// ---------- Một việc cần làm ----------
const ICON = { quality: 'scour', rune: 'aug', anoint: 'ess', catalyst: 'fossil', gemq: 'regal', support: 'bone', bench: 'chaos', swap: 'divine', tree: 'aug' };
/** Dòng có khoảng số, ví dụ +(15-25): dịch theo số thấp nhất rồi ghi lại đủ khoảng. */
const span = x => ranged(x, ML());
const dotted = L => L.map(x => x.replace(/\.+$/, '')).join('. '), viLines = L => dotted(glue(L).map(x => say(x, ML())));
export function title(c) {
  if (c.kind === 'tree') return c.way === 'next' ? T(`Dùng ${c.n} điểm passive đang trống`, `Spend ${c.n} unspent passive points`) : c.way === 'both' ? T(`Dùng ${c.n - c.back} điểm passive đang trống và đổi ${c.back} điểm`, `Spend ${c.n - c.back} unspent passive points and move ${c.back}`) : T(`Đổi ${c.back} điểm passive`, `Move ${c.back} passive points`);
  const s = c.slot ? slotVi(c.slot) : '', k = c.all?.length > 1 ? `${c.all.length} ` : ''; if (c.kind === 'quality') return T(`Nâng Quality của ${s} từ ${c.from}% lên 20%`, `Raise ${s} quality from ${c.from}% to 20%`);
  if (c.kind === 'rune') return c.fresh ? T(`Đục thêm ${k}lỗ cho ${s}, đặt ${k}${c.name}`, `Add ${k || 'a '}socket${k ? 's' : ''} to ${s} and place ${k}${c.name}`) : c.old ? T(`Đặt ${k}${c.name} vào ${s}, thay ${c.old}`, `Place ${k}${c.name} in ${s} over ${c.old}`) : T(`Đặt ${k}${c.name} vào ${k}lỗ trống của ${s}`, `Place ${k}${c.name} in the open ${s} socket${k ? 's' : ''}`);
  if (c.kind === 'anoint') return c.old ? T(`Khắc ${c.name} lên ${s}, thay ${c.old}`, `Anoint ${s} with ${c.name} over ${c.old}`) : T(`Khắc ${c.name} lên ${s}`, `Anoint ${s} with ${c.name}`);
  if (c.kind === 'swap' && /^Jewel/.test(c.slot)) { const was = E.info?.jewels?.find(j => j.slot === c.slot)?.name; return was ? T(`Mua ${c.name} thay jewel ${was.split(', ')[0]}`, `Buy ${c.name} over the jewel ${was.split(', ')[0]}`) : T(`Mua ${c.name} cắm vào ổ jewel đang trống`, `Buy ${c.name} for your empty jewel socket`); }
  if (c.kind === 'swap') return c.uniq ? T(`Mua ${c.name}${c.vname ? ` (bản ${c.vname})` : ''} thay ${s}`, `Buy ${c.name}${c.vname ? ` (${c.vname} version)` : ''} for the ${s} slot`) : T(`Thay ${s} bằng ${c.base} tự craft`, `Replace ${s} with a crafted ${c.base}`);
  if (c.kind === 'bench') return T(`Craft ở bench lên ${s}: ${c.lines.map(span).join('. ')}`, `Bench craft on ${s}: ${c.lines.map(span).join('. ')}`);
  if (c.kind === 'catalyst') return T(`Dùng ${c.name} lên ${s} tới 20%`, `Use ${c.name} on ${s} up to 20%`); if (c.kind === 'gemq') return T(`Nâng Quality skill ${c.name} lên 20%`, `Raise ${c.name} quality to 20%`); return T(`Đổi ${c.old} lấy ${c.name}`, `Swap ${c.old} for ${c.name}`);
}
/** Vì sao món đang có là phí: rune kháng trong khi kháng đã dư. */
function waste(c, base) { if (c.kind !== 'rune' || !c.old) return ''; const e = ['Fire', 'Cold', 'Lightning'].find(k => (c.d?.[k] || 0) < 0); if (!e) return ''; const over = base[e] - base[`${e}Max`], q = HIT.find(x => x[0] === e); return over >= -c.d[e] ? T(`${c.old} đang phí vì kháng ${q[1]} dư ${Math.round(over)}%. `, `${c.old} is wasted: ${q[2].toLowerCase()} resistance is ${Math.round(over)}% over the cap. `) : ''; }
const partly = c => c.part ? T(`Con số bên cạnh chưa tính phần có điều kiện: "${say((c.lines || []).find(conditional) || '', ML())}". `, `The gain leaves out the conditional part: "${(c.lines || []).find(conditional) || ''}". `) : '';
export function detail(c, base) {
  if (c.kind === 'tree') return [T('Lấy ', 'Take '), c.goals.slice(0, 5).join(', '), c.goals.length > 5 ? T(`, và ${c.goals.length - 5} điểm nữa`, `, and ${c.goals.length - 5} more`) : '', '. ', c.use.length ? `${c.back} × Orb of Regret.` : ''];
  if (c.kind === 'swap') { const P = S.plans?.[char().id], x = c.uniq ? (P?.uniq || P?.first || E.scan?.first)?.list.find(u => u.name === c.name && u.slot === c.slot) : null, L = x ? lead(x, 99) : linesOfIds(char().game, c.ids || []).map(m => m.x.join('. ')); return [L.slice(0, 3).map(l => say(l, ML()).replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, '$1–$2')).join('. '), L.length > 3 ? T(`, và ${L.length - 3} dòng nữa`, `, and ${L.length - 3} more ${L.length === 4 ? 'line' : 'lines'}`) : '', '. ', c.uniq ? '' : T('Giá là số tiền craft trung bình; thấy bán rẻ hơn thì mua. ', 'The price is the average cost to craft it; buy one if it is cheaper. '), x && banned(x.lines).length ? h('b', { className: 'ban' }, `${banned(x.lines).map(l => say(l, ML())).join('. ')}. `) : '', c.mute ? T(`Con số bên cạnh chưa trừ dòng này của ${c.mute.name} đang mặc: ${viLines(c.mute.lines)}. `, `The gain does not subtract what you lose from ${c.mute.name}: ${c.mute.lines.join('. ')}. `) : '', c.guess ? T('Giá là của bản rẻ nhất, bản này có thể đắt hơn. ', 'The price is for the cheapest version; this one may cost more. ') : '', c.relink ? linkNote(c.relink) : '', c.drops ? bareHand() : '', c.slow ? T(`Chạy chậm đi ${c.slow}%. `, `${c.slow}% slower movement. `) : '', c.heal ? T(`Hồi máu giảm ${Math.round(-c.heal * 100)}%. `, `${Math.round(-c.heal * 100)}% less recovery. `) : '']; }
  if (c.kind === 'support') { const x = GEMS[char().game]?.get(c.name); return [x ? gemLines(x) : '', '. ', c.li ? T('Support Lineage: mỗi nhân vật chỉ gắn được một viên cùng loại.', 'Lineage support: one of each per character.') : '']; }
  const w = waste(c, base); if (c.kind === 'quality') return T('Mọi chỉ số gốc của món tăng theo Quality.', 'Raises the base stats of the item.'); if (c.kind === 'gemq' || c.kind === 'catalyst') return T('Làm mạnh thêm thứ đang có, không đổi dòng nào.', 'Strengthens what you have, changes no modifier.');
  if (c.kind === 'bench') { const at = c.side === 'P' ? 'prefix' : 'suffix'; return [partly(c), c.over ? T(`Chiếm 1 ${at}. Phải bỏ dòng craft cũ: ${viLines(c.over)}. Con số đã trừ phần mất đi.`, `Uses a ${at}. Replaces your current craft: ${c.over.join('. ')}. The gain already subtracts it.`) : T(`Món này còn trống ${at}, craft vào là có, không ảnh hưởng dòng khác.`, `This item has an open ${at}; nothing else changes.`)]; }
  if (c.kind === 'anoint') { return [viLines(c.lines), '. ', partly(c), c.was ? T(`Đổi lại mất: ${viLines(c.was)}. `, `You lose: ${dotted(c.was)}. `) : ''].filter(Boolean); }
  return [w, viLines(c.lines), '. ', partly(c), !w && c.was ? T(` Đổi lại mất: ${viLines(c.was)}.`, ` You lose: ${dotted(c.was)}.`) : ''];
}
const same = (a, b) => a.kind === 'rune' && b.kind === 'rune' && a.slot === b.slot && a.name === b.name && a.old === b.old && a.fresh === b.fresh;
/** Hai lỗ của cùng một món đặt cùng một rune thì hiện thành một việc. */
export const fold = L => { const out = []; for (const c of L) { const o = out.find(x => same(x, c)); if (o) { o.all.push(c); o.dmg += c.dmg; o.tough += c.tough; o.cost += c.cost; o.use = o.use.map(([n, q]) => [n, q + (c.use.find(u => u[0] === n)?.[1] || 0)]); } else out.push({ ...c, all: [c] }); } return out; };
const tally = L => { const m = new Map(); for (const [n, q] of L) m.set(n, (m.get(n) || 0) + q); return [...m]; };
export const buy = (c, g) => c.use.length ? tally(c.use).map(([n, q]) => `${q} × ${n}`).join(', ') : c.kind === 'support' ? (c.tier ? T(`Uncut Support Gem bậc ${c.tier}`, `Uncut Support Gem tier ${c.tier}`) : c.name) : '';
export const gains = c => [Math.abs(c.dmg) >= 0.001 && h('b', { className: `gd${c.dmg < 0 ? ' minus' : ''}` }, `${pct1(c.dmg)} `, h('span', null, 'damage')), Math.abs(c.tough) >= 0.001 && h('b', { className: `gt${c.tough < 0 ? ' minus' : ''}` }, `${pct1(c.tough)} `, h('span', null, T('độ trâu', 'toughness')))];

// ---------- Kế hoạch ----------
/** Mọi thứ màn chính và bảng cạnh game cần biết về nhân vật này: chỉ số gốc, đường lên bậc map, chặng đang nhắm, danh sách việc theo thứ tự. */
export function planOf(ch) {
  const g = ch.game, D = data(ch), info = holds(ch) ? E.info : null, p = prefs(ch); p.budget ??= start(g); const base = D?.base || info?.stats; if (!base) return { g, D, info, p, base: null, R: null, list: () => [] };
  const R = wayOf(ch, { good: [], ...D, base }), first = R.find(x => !x.ok), mode = !first ? 'money' : p.mode || 'road', aim = first ? R.find(x => x.id === p.goal && !x.ok) || ahead(R, tierFor(g, ch.level)) : null, now = aim || R[R.length - 1], onRoad = mode === 'road' && !!aim;
  return { g, D, info, p, base, R, first, mode, aim, now, onRoad, tier: now?.t || capOf(g), safe: first?.t ? first.t - 1 : first ? 0 : capOf(g), list: () => !D?.good ? [] : onRoad ? listFor(ch, D, aim) : rung(rungs(ch, D), p.budget).list };
}
/** Đổi support gần như không tốn gì (một Uncut Support Gem), và Path of Building so được với gem đang gắn: việc này luôn nên làm trước. */
export const gift = D => [...(D?.sup || [])].filter(c => !c.li && !c.blind && c.dmg > 0.005).sort((a, b) => b.dmg - a.dmg)[0] || null;
/** Mở bộ máy cho nhân vật này nếu chưa mở, rồi quét những gì còn thiếu. */
export function wakeUp(ch) {
  if (!ch.code || !packed(ch.game)) return; const go = () => openEngine(ch).then(() => { if (saved(ch)) after(ch, prefs(ch).taste, view); else scan(ch, prefs(ch).taste); }, () => {});
  if (E.key && !holds(ch) ? E.at !== 'loading' || !E.key.startsWith(`${ch.id}|`) : E.at === 'off' && !(saved(ch) && seen === ch.id)) { seen = ch.id; exactKey = ''; go(); }
}
/** Làm xong một việc: đổi hẳn trên nhân vật trong Path of Building rồi tính tiếp từ đó. */
export async function doStep(ch, c, D) { if (c.kind === 'swap') await wearUnique(ch, (c.all || [c])[0]); else if (c.kind === 'tree') { await replant(ch, c.try); exactKey = ''; after(ch, prefs(ch).taste, view); } else await finish(ch, c.all || [c], D); }
export const skipStep = (ch, c) => { ch.skip = [...(ch.skip || []), idOf(c)]; exactKey = ''; save(); };

export const viewNow = () => view, setView = v => { view = v; };
/** Kiểm cả build: chỗ sai thì nói ngay, chỗ nên sửa thì bấm mới mở. */
/** Đồ Unique đang mặc mà mùa này không còn như vậy: chỉ số của phiên bản cũ, hoặc đã ngừng rớt. Hay gặp khi dán mã build của mùa trước. */
export function bygone(ch, W, o) {
  const g = ch.game, B = book(g); if (!B) { loadBook(g).then(() => o.redraw(), () => {}); return ''; }
  const L = Object.entries(W).flatMap(([slot, it]) => { if (rarityOf(it) !== 'unique') return []; const x = lookup(B, it.name, it.base); if (!x) return []; const old = /^Foulborn/.test(it.name) ? null : legacy(x, modLines(it.text), { loose: /\bCorrupted\b/.test(it.text) || !!E.info?.gear?.[slot]?.catalyst }), gone = status(x, priceSnap(g)).is === 'gone'; return old || gone ? [{ it, x, old, gone }] : []; }); if (!L.length) return '';
  return h('p', { className: 'caution' }, L.map(({ it, x, old, gone }, i) => [i ? ' ' : '', h('b', null, it.name), gone ? T(` không còn rớt trong bản ${B.v}.`, ` no longer drops in ${B.v}.`) : old.v === '?' ? T(` đang mang chỉ số của bản cũ: ${viLines(old.old)}.`, ` has the stats of an older version: ${old.old.join('. ')}.`) : T(` đang mang chỉ số trước bản ${old.v.replace(/\.0$/, '')}: ${viLines(old.old)}.`, ` has its pre-${old.v.replace(/\.0$/, '')} stats: ${old.old.join('. ')}.`), ' ', h('button', { className: 'link', onclick: () => { showInBook(x.id); o.go('me', 'unique'); } }, T('Xem chỉ số bây giờ', 'See the current stats'))]));
}
/** Đối chiếu với những gì đã chạy thật: số map theo log, và lời nhắc khi đang chạy cao hơn sức. */
export function lived(ch, R, o) {
  const g = ch.game, n = total(ch), safe = R.filter(x => x.t && x.ok).pop()?.t || 0, m = R[0].leg ? null : over(ch, safe), more = margin(S, g), out = [];
  if (m) out.push(h('p', { className: 'caution' }, T(`Mấy map gần đây là bậc ${m}, cao hơn sức chịu của nhân vật (${safe ? `đang an toàn tới bậc ${safe}` : 'chưa bậc nào an toàn'}).`, `Your recent maps are tier ${m}, above what this character can take (${safe ? `safe up to tier ${safe}` : 'no tier is safe yet'}).`)));
  if (n) { const hard = R[0].leg ? 0 : Object.entries(ch.runs.n).reduce((a, [t, q]) => a + (+t > safe ? q : 0), 0); out.push(h('p', { className: 'scan quietly' }, T(`Log của game ghi ${n} map với nhân vật này${hard ? `, ${hard} map ở bậc chưa an toàn` : ''}.`, `The game log shows ${n} ${n === 1 ? 'map' : 'maps'} on this character${hard ? `, ${hard} above your safe tier` : ''}.`))); }
  if (more > 1) out.push(h('p', { className: 'scan quietly' }, T(`Mức cần có đang cao hơn bình thường ${Math.round((more - 1) * 100)}%, vì bạn đã chết ở nơi app xếp là đủ trâu. `, `The required toughness is ${Math.round((more - 1) * 100)}% higher than normal because you died where the app said you were tough enough. `), h('button', { className: 'link', onclick: () => { const { [g]: _, ...rest } = S.margin; S.margin = rest; exactKey = ''; save(); o.redraw(); } }, T('Trả về bình thường', 'Reset'))));
  return out.length ? h('div', { className: 'lived' }, out) : '';
}
/** Đang ở act nào: mức trừ kháng và quái phụ thuộc vào đó. Bản Windows đọc log thì tự biết, không thì đoán theo level và cho sửa. */
export function actPick(ch, o) {
  const g = ch.game, D = G[g].foes, now = actOf(g, D, ch); if (!now && actOf(g, D, { ...ch, act: 1 }) !== 1) return ''; const n = ACTS[g].reduce((a, [k]) => Math.max(a, D.areas[k]?.a || 0), 0);
  return h('label', { className: 'inline' }, T('Đang ở', 'Now in'), h('select', { onchange: e => { ch.act = +e.target.value; delete prefs(ch).goal; exactKey = ''; save(); o.redraw(); } }, Array.from({ length: n }, (_, i) => h('option', { value: i + 1, selected: now === i + 1 }, `Act ${i + 1}`)), h('option', { value: 0, selected: !now }, T('đã vào map', 'maps'))));
}
let view = 'gear';
export function shop(L, b) { const m = new Map(); for (const c of L) for (const [n, q] of c.use) m.set(n, (m.get(n) || 0) + q); const t = [...m].map(([n, q]) => `${q} × ${n}`).join('\n'), old = b.textContent; navigator.clipboard.writeText(t).then(() => { b.textContent = T('Đã chép', 'Copied'); }, () => { b.textContent = T('Không chép được', 'Could not copy'); }); setTimeout(() => { b.textContent = old; }, 1600); }
/** Đã đổi sang món Unique này: mặc hẳn trong Path of Building rồi quét lại các việc của ô đó. */
async function wearUnique(ch, x) { const real = x.try || putOn(x); await tryAll(ch, [real], true); ch.done = [...(ch.done || []), real]; exactKey = ''; delete S.plans?.[ch.id]; save(); scan(ch, prefs(ch).taste); }
/** Đánh dấu đã làm: đổi hẳn trên nhân vật trong Path of Building, các việc còn lại tính tiếp từ đó. */
async function finish(ch, L, D) {
  const info = await openEngine(ch), real = bundle(L, info.gear, true), r = await tryAll(ch, real, true); ch.done = [...(ch.done || []), ...real]; exactKey = ''; const pl = S.plans?.[ch.id]; if (!pl) { save(); return; } pl.trees = null; pl.uniq = null; delete pl.first; delete pl.half; setTimeout(() => after(ch, prefs(ch).taste, view));
  const gone = new Set(L.map(c => c.place)), rune = L[0].kind === 'rune' ? L[0] : null; pl.base = { ...E.info.stats, manaF: pl.base.manaF }; pl.sup = pl.sup.filter(x => L[0].kind !== 'support'); pl.good = pl.good.filter(x => !gone.has(x.place)); void r;
  if (rune?.fresh) pl.good = pl.good.map(x => x.kind === 'rune' && x.slot === rune.slot && x.fresh ? { ...x, socket: x.socket } : x); save();
}
/** Kế hoạch này đổi được gì khi đi map: tỉ lệ map Rare phải bỏ, trước và sau. Chỉ đo khi mọi thứ khác đã xong. */
let run = { key: '', v: null }, runTimer = 0;
export function mapsPane(ch, o, key, list, info, D, t, more = null) {
  const g = ch.game, k = JSON.stringify([key, t, kindOfMap(g), ch.rev]), box = h('div', { className: 'mready' }); const draw = () => { const v = run.key === k ? run.v : null; if (!v) { box.replaceChildren(); return; } const p = x => `${Math.round(x * 100)}%`, r = (n, a, z, good) => h('div', null, h('dt', null, n), h('dd', null, h('span', null, p(a)), z != null && Math.abs(z - a) >= 0.005 ? [h('i', { 'aria-hidden': 'true' }), h('b', { className: (z < a) === good ? 'minus' : '' }, p(z))] : ''));
    box.replaceChildren(h('h3', null, T(`Map Rare bậc ${v.t}`, `Rare tier ${v.t} maps`)), h('dl', null, r(T('Vào được', 'Safe'), v.now.go, v.then?.go, true), r(T('Cẩn thận', 'Careful'), v.now.care, v.then?.care, null), r(T('Đừng vào', 'Do not run'), v.now.stop, v.then?.stop, false)), h('button', { className: 'link', onclick: () => o.go('map') }, T('Bậc nào thì an toàn?', 'Which tier is safe?'))); };
  draw(); clearTimeout(runTimer); if (run.key !== k && info && E.at === 'ready' && !E.scan && !E.tree && !D.live) runTimer = setTimeout(async () => { const my = run = { key: k, v: null }; try { my.v = await readiness(ch, list.length ? bundle(list, info.gear) : null, key, () => run === my, t); if (run !== my) return; draw(); /* đi thử bằng cả bộ mà vẫn còn map giết trong một đòn thì phải nhắm cao hơn */ const dead = (my.v?.then || my.v?.now)?.dead; if (more && list.length && dead > 0.025) { more(dead); return; } const pl = S.plans?.[ch.id]; if (pl && !pl.need) { const n = await needs(ch, () => run === my); if (n && S.plans?.[ch.id] === pl) { pl.need = n; save(); o.redraw(); } } } catch (e) { console.warn(e.message); } }, 900);
  return box;
}
/** Giải thích cho việc đổi support miễn phí. */
export function freeText(c, D, info, ch) {
  const sk = info?.skills.find(s => s.i === info.main)?.name || ch.mainSkill, x = GEMS[ch.game]?.get(c.name), rest = (D?.sup || []).filter(y => !y.li && !y.blind && y.name !== c.name && y.dmg > 0.005).sort((a, b) => b.dmg - a.dmg);
  return [h('p', null, T(`Trong ${sk}. `, `In ${sk}. `), x ? [h('b', null, `${c.name}: `), gemLines(x), '. '] : ''), h('p', { className: 'dim' }, c.tier ? T(`Cần Uncut Support Gem bậc ${c.tier}${c.near ? `, trên sàn khoảng ${fmt(c.near, ch.game)}` : ''}.`, `Needs an Uncut Support Gem of tier ${c.tier}${c.near ? `, about ${fmt(c.near, ch.game)} on the exchange` : ''}.`) : T(`Cùng màu socket nên gắn thẳng vào được. Tính với ${ch.level < 70 ? 'level gem cao nhất bạn dùng được lúc này' : 'gem level 20'}.`, `Same socket colour, so it fits as is. Assumes ${ch.level < 70 ? 'the highest gem level you can use now' : 'a level 20 gem'}.`), rest.length ? [T(' Cách khác: ', ' Also: '), rest.slice(0, 3).map((y, i) => [i ? ', ' : '', `${y.name} ${pct1(y.dmg)}`]), '.'] : '')];
}
/** Ô support mà app không so được: nêu ra để người chơi tự quyết, không xếp vào việc cần làm. */
export function doubt(ch, D, info) {
  if (gift(D)) return ''; const c = [...(D?.sup || [])].filter(x => x.blind && !x.li).sort((a, b) => b.dmg - a.dmg)[0]; if (!c) return ''; const sk = info?.skills.find(s => s.i === info.main)?.name || ch.mainSkill, old = GEMS[ch.game]?.get(c.old);
  return h('details', { className: 'doubt' }, h('summary', null, T(`Một support nên xem lại: ${c.old}`, `A support worth checking: ${c.old}`)), h('p', null, T(`Trong ${sk}, thay bằng `, `In ${sk}, replacing it with `), h('b', null, c.name), T(' thì được ', ' gives '), h('b', { className: 'gd' }, `${pct1(c.dmg)} damage`), T(' so với để trống. ', ' over an empty slot. '), T(`App không so được với ${c.old}, vì Path of Building không tính phần lợi của gem đó`, `The app cannot compare it with ${c.old}: Path of Building does not count what that gem gives`), old ? [': ', gemLines(old)] : '', T('. Đang cần tác dụng này thì giữ nguyên.', '. Keep it if you rely on that.')));
}
/** Support Lineage đang có người bán mà lợi ích lúc nào cũng có. Theo bậc map thì chúng không giúp trâu hơn, nên để riêng ở đây. */
export function lineage(ch, D, onRoad) {
  const L = onRoad ? (D?.sup || []).filter(c => c.li) : []; if (!L.length) return ''; const g = ch.game;
  return h('details', { className: 'doubt' }, h('summary', null, T(`Muốn thêm damage: support ${L[0].name}, ${pct1(L[0].dmg)}, ${fmt(L[0].cost, g)}`, `For more damage: ${L[0].name}, ${pct1(L[0].dmg)}, ${fmt(L[0].cost, g)}`)), L.slice(0, 3).map(c => h('p', null, h('b', null, c.name), T(` thay ${c.old}: `, ` over ${c.old}: `), h('b', { className: 'gd' }, `${pct1(c.dmg)} damage`), ', ', cash(c.cost, g), '. ', detail(c))));
}
const gemLines = g => (g.l || []).slice(0, 3).map(t => ML() === 'vi' ? supVi(t, char().game) || t : t).join('. ');
export const linesOfIds = (g, ids) => ids.map(i => G[g].mods.get(i)).filter(Boolean);

/** Một con số cộng dồn không bằng mặc thử cả bộ: lắp hết các việc vào nhân vật rồi đo lại, lệch thì sửa kế hoạch. ex: chỉ số sau khi làm hết, có khi đã đo xong. */
export function settle(ch, P, list, redraw) {
  const { g, D, info, p, aim, onRoad } = P, sum = { dmg: list.reduce((a, c) => a + c.dmg, 0), tough: list.reduce((a, c) => a + c.tough, 0) }, cost = list.reduce((a, c) => a + c.cost, 0), key = JSON.stringify([ch.id, ch.done?.length, list.map(c => c.place + c.name)]), ex = exactKey === key ? exact : null;
  if (!ex && list.length && info && E.at === 'ready') { clearTimeout(timer); timer = setTimeout(async () => { try {
    const r = await checkPlan(ch, list, bundle(list, info.gear), p.taste, sum), k2 = `${ch.id}|${D.good.length}|${onRoad ? `chặng ${aim.id}` : Math.round(p.budget)}|${p.taste}`; fixes = fixes.k === k2 ? fixes : { k: k2, n: 0 };
    if (onRoad) { const real = weakest(guard(shift(r, aim.by, g), aim.blow)).n, said = list[list.length - 1].hits1; if (aim.cost != null && real < aim.need * 0.99 && fixes.n < 5) { fixes.n++; bias.v[aim.id] = Math.max((bias.v[aim.id] || 1) * 1.02, Math.min(1.6, said / real)); redraw(); return; } } // cả bộ yếu hơn dự tính: nhắm cao hơn rồi thử lại
    else if (r.real && !D.live && fixes.n < 5) { fixes.n++; correct(D.good, list, r.real, r); memo = { k: '' }; save(); redraw(); return; }
    exact = r; exactKey = key; calmly('steps', redraw);
  } catch (e) { console.warn(e.message); } }, 220); }
  return { ex, sum, cost, key };
}
/** Tỉ lệ map Rare phải bỏ, và mức đòn cần chịu được. Thấy map còn giết trong một đòn thì kế hoạch nhắm cao hơn. */
export function maps(ch, P, list, key, ex, o) { const { base, now, D, info, aim, onRoad, tier } = P; if (!base || now?.leg || !D || !info || !(ex || !list.length)) return ''; return mapsPane(ch, o, key, list, info, D, tier, onRoad && aim.cost != null ? v => { const k = `${ch.id}|${tier}`; if (walked.k !== k) walked = { k, n: 0 }; if (walked.n >= 6) return; walked.n++; bias.v[aim.id] = (bias.v[aim.id] || 1) * (v > 0.06 ? 1.12 : 1.06); o.redraw(); } : null); }
/** Tính lại từ đầu sau khi người chơi đổi ý. */
export const again = () => { exactKey = ''; };
export const undoAll = ch => { ch.done = []; delete S.plans?.[ch.id]; E.key = null; E.opening = null; save(); };
