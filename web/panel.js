// Bảng cạnh chuột: mỗi lần người chơi bấm Ctrl+C lên món đồ thì vẽ lại rồi xin cửa sổ hiện đúng chiều cao nội dung.
import { coinPic, itemPic, mapPic } from './art.js';
import { trackCard } from './force-ui.js';
import { forgeLine } from './forge-ui.js';
import { gemPanel } from './gem-ui.js';
import { gemText } from './gems.js';
import { mixText, numText } from './live-ui.js';
import { packed, ready } from './engine.js';
import { askMain, strip, waiting } from './wear.js';
import { listed, priceView, sellView } from './worth-ui.js';
import { hintFor } from './market-ui.js';
import { uniqueUrl } from './trade.js';
import { looksLikeMap, readMap } from './maps.js';
import { judge, margin } from './diary.js'; import { hits, wants } from './road.js';
import { G, NOTE, S, T, analyse, api, areaName, art, bar, char, extras, famName, fmt, fromLog, h, listen, load, openTrade, outlook, outlookFacts, pct, priceSnap, rail, survival, tooHigh, typeName, upper, useCoins, useName, verdict, versus, loadMarket } from './common.js';

const box = document.getElementById('panel'); let pinned = false;
const send = m => api('window', { method: 'POST', body: m }).catch(() => {});
const btn = (icon, label, f, on) => h('button', { className: 'tool', title: label, 'aria-label': label, 'aria-pressed': on == null ? null : String(on), onclick: f }, art(icon));

/** Hình món đồ nằm bên trái tên. */
const face = (p, r) => p ? h('span', { className: `tile r-${r}` }, p) : '';
/** Giá ở chợ của món vừa copy, nếu bảng giá có. */
const priced = (text, g) => { const x = listed(text, priceSnap(g)); if (x && !x.unique && !x.unknown) x.mk = hintFor(g, x.name); if (x?.unique) x.url = uniqueUrl(g, priceSnap(g).league, x.name, x.base); return x; };
/** Thứ không phải đồ mặc: orb, rune, essence… chỉ cần giá. */
function drawPrice(x, text) { const g = char().game, n = x.name || x.base; shown = null; box.className = ''; box.replaceChildren(h('header', { className: 'phead' }, face(coinPic(g, n) || itemPic(g, { name: x.name, base: x.base, unique: true }), 'normal'), bar(g, x.unique || x.unknown ? 'unique' : 'normal', n, x.unique ? x.base : '', 'h1'), toolbar(() => drawPrice(x, text))), priceView(x, g, openTrade)); }
let shown = null;
function foot(d) {
  const g = d.it.game, o = outlook(d, () => { if (shown === d) { const f = box.querySelector('.pfoot'); if (f) f.replaceWith(foot(d)); } }), F = outlookFacts(d, o), fix = d.r.status === 'stop' && d.r.repairs[0], more = extras(d)[0];
  if (o) return h('p', { className: 'pfoot' }, o === 'wait' ? T('Đang tính cả lộ trình…', 'Working out the whole route…') : F.length ? (o.fresh ? `${F[0][0]}: ${F[0][1]}` : T(`Làm hết: ${F[0][1]}, thường được ${F[1][1]}`, `Whole route: ${F[0][1]}, usually ${F[1][1]}`)) : T('Chưa đủ dữ liệu để tính cả lộ trình', 'Not enough data for the whole route'));
  if (fix) return h('p', { className: 'pfoot' }, T('Thay dòng kém: ', 'Replace the weak one: '), useName(fix.use), `, ${fmt(fix.cost, g)}, `, fix.sure ? T('chắc chắn', 'guaranteed') : T(`${pct(fix.chance)} ra dòng có ích`, `${pct(fix.chance)} for a useful one`));
  return more ? h('p', { className: 'pfoot' }, h('b', null, more[0]), `. ${more[1]}`) : null;
}
const toolbar = again => h('div', { className: 'tools' }, btn('pin', T('Ghim bảng', 'Pin'), () => { pinned = !pinned; send(pinned ? 'pin' : 'unpin'); again(); }, pinned), btn('open', T('Xem đầy đủ', 'Full view'), () => send('main')), btn('close', T('Đóng', 'Close'), () => { pinned = false; send('hide'); }));
const drawGem = info => { shown = null; box.className = 'stop'; box.replaceChildren(...gemPanel(info, toolbar(() => drawGem(info))).flat(9).filter(Boolean)); };
export function draw(d) {
  shown = d; const it = d.it, tools = toolbar(() => draw(d));
  box.className = ''; if (d.error) { box.replaceChildren(h('header', { className: 'phead' }, h('h1', null, it.name || '?'), tools), h('p', { className: 'pfoot' }, T('App chưa hỗ trợ loại đồ này. Hiện có vũ khí, giáp, trang sức và jewel.', 'This item type is not supported yet. Weapons, armour, jewellery and jewels are.'))); return; }
  const v = verdict(d), { r } = d, mark = forgeLine(d), given = r.steps[0]?.gives?.g, wants = r.status === 'go' ? r.wants.filter(w => w.open && w.e.g !== given && w.ways[0]?.chance >= 0.02).slice(0, 2) : []; box.className = v.tone;
  const sell = d.sell, cost = it.rarity === 'Unique' ? priced(d.text, it.game) : null, wearIt = d.wear?.good || !d.wear && v.tone === 'go' && d.ch.style === d.x.ctx.ch.style, forSale = sell && sell !== 'wait' && !sell.none && d.wear !== 'wait' && !wearIt; // không mặc thì điều cần biết là bán được bao nhiêu
  const goal = trackCard(d, () => { if (shown === d) draw(d); }), held = !!goal?.dataset.on, sale = forSale && !held;
  box.replaceChildren(...[
    h('header', { className: `phead ${it.rarity}` }, face(itemPic(it.game, { name: it.name, base: it.base.n, rarity: it.rarity }), it.rarity.toLowerCase()), bar(it.game, it.rarity.toLowerCase(), it.name, it.name !== it.base.n ? it.base.n : '', 'h1'), tools, h('p', null, `item level ${it.ilvl ?? '?'}`, r.mods.length ? T(`, ${r.good} dòng tốt trên ${r.total}`, `, ${r.good} good out of ${r.total}`) : '')),
    cost && priceView(cost, it.game, openTrade), !held && !cost && !sale && v.tone !== 'go' && h('div', { className: `verdict ${v.tone}` }, h('h2', null, v.head), h('p', null, v.body)), cost?.unknown ? '' : d.wear === 'wait' ? waiting() : d.wear ? strip(d.wear) : versus(d), tooHigh(d) && h('p', { className: 'pnote warn' }, tooHigh(d)), r.note && h('p', { className: 'pnote' }, NOTE[r.note](d.x.style)), goal, sale ? sellView(sell, openTrade) : cost ? '' : rail(d, false, held),
    !sale && sell && sell !== 'wait' && !sell.none && !held ? h('p', { className: 'pnote' }, T('Nếu bán: khoảng ', 'If sold: about '), h('b', null, sell.now)) : '', wants.length && !held && !sale ? h('table', { className: 'wants' }, h('tbody', null, wants.map(w => h('tr', null, h('th', null, T('Muốn ', 'For '), famName(w.e)), h('td', null, useCoins(w.ways[0].use, it.game)), h('td', { className: 'num r' }, h('b', null, pct(w.ways[0].chance))), h('td', { className: 'num r dim' }, fmt(w.ways[0].cost, it.game)))))) : '', mark && !held && !sale && h('p', { className: 'pnote mark' }, mark), held || sale || cost ? '' : foot(d)].filter(Boolean)); settle();
}
/** Vẽ lại mà nội dung ngắn đi thì cửa sổ phải thu theo, không để trống ở đáy. */
function settle() { requestAnimationFrame(() => { if (!sent || !box.childElementCount) return; const n = tall(); if (n !== sent) send(`size ${sent = n}`); }); }
let sent = 0;
/** Chiều cao nội dung làm tròn lên, và kéo bảng cho đúng số đó để viền dưới nằm sát mép cửa sổ. */
/* Màn hình thấp hoặc phóng to 150%: bỏ bớt phần phụ để không bị cắt đáy */
const LV = ['tight', 'tight2']; let slim = { of: null, n: 0 }; // cùng một món thì đã gọn rồi không bung ra lại, để bảng khỏi nhảy
const fit = () => { if (slim.of !== shown) slim = { of: shown, n: 0 }; LV.forEach((c, i) => box.classList.toggle(c, i < slim.n)); while (slim.n < LV.length && box.getBoundingClientRect().height > screen.availHeight) box.classList.add(LV[slim.n++]); };
const tall = () => { box.style.minHeight = ''; fit(); const n = Math.ceil(box.getBoundingClientRect().height); box.style.minHeight = `${n}px`; return n; };
/** Map vừa copy: câu trả lời vào được hay không, tính trong cửa sổ chính. */
function drawMap(text, s) {
  const m = readMap(text), again = () => drawMap(text, s); shown = null; box.className = s === 'wait' || !s ? '' : { go: 'go', care: 'stop', unsure: 'stop', stop: 'drop' }[s.at] || ''; const head = h('header', { className: 'phead Rare' }, face(m.tier && mapPic(m.game, m.tier), 'rare'), bar(m.game, 'rare', m.name, m.base !== m.name ? m.base : '', 'h1'), toolbar(again), h('p', null, m.level ? T(`level khu ${m.level}`, `area level ${m.level}`) : ''));
  box.replaceChildren(...(s === 'wait' ? [head, waiting()] : !s ? [head, h('p', { className: 'pfoot' }, T('Chưa tính được map này. Mở cửa sổ chính của app rồi copy lại.', 'Could not test this map. Open the main window and copy it again.'))] : s.none ? [head, h('p', { className: 'pfoot' }, T('Thêm mã Path of Building của nhân vật đang chơi thì app mới trả lời được.', 'Add a Path of Building code for the character you play to get an answer.'))]
    : [head, h('div', { className: `verdict ${{ go: 'go', care: 'stop', unsure: 'stop', stop: 'drop' }[s.at]}` }, h('h2', null, s.head), h('p', null, s.body)), s.rows.length ? h('ul', { className: 'mrows' }, s.rows.map(([a, b, red]) => h('li', { className: red ? 'bad' : 'mid' }, h('b', null, a), h('span', null, b)))) : '', s.other.length ? h('p', { className: 'pnote warn' }, T('App chưa biết: ', 'Unknown: '), s.other.join('. ')) : '', h('p', { className: 'pfoot' }, T(`${s.who}: chịu ${s.hits} đòn mạnh nhất, map trắng ${s.base}`, `${s.who}: ${s.hits} of the hardest hits, ${s.base} in a white map`))]).filter(Boolean));
}
let lastMap = null;
function show(text) { if (looksLikeMap(text)) { lastMap = text; drawMap(text, 'wait'); askMain(text).then(s => { if (lastMap !== text) return; drawMap(text, s); send(`size ${sent = tall()}`); }); if (!pinned) window.scrollTo(0, 0); send(`show ${sent = tall()}`); return; } lastMap = null; const gem = gemText(text), d = gem ? null : analyse(text); const cost = !gem && (!d || d.error) ? priced(text, char().game) : null; if (!gem && !d && !cost) return; if (gem) drawGem(gem); else if (cost) drawPrice(cost, text); else { const ask = d.slot && !d.mine && !d.error && d.it.rarity !== 'Normal' && d.ch.code && packed(d.ch.game); if (ask) { d.wear = 'wait'; askMain(text).then(s => { d.wear = s; if (shown === d) draw(d); }); } if (!d.error && ['Normal', 'Magic', 'Rare'].includes(d.it.rarity)) { d.sell = 'wait'; askMain(text, 'sell').then(s => { d.sell = s; if (shown === d) draw(d); }); } draw(d); } if (!pinned) window.scrollTo(0, 0); send(`show ${sent = tall()}`); }
// Nội dung đổi chiều cao sau khi đã hiện (tính xong lộ trình, font vừa tải): chỉnh lại cho vừa, không cắt đáy bảng
new ResizeObserver(() => { const n = tall(); if (sent && n !== sent) send(`size ${sent = n}`); }).observe(box);

/** Vừa vào một khu: chỉ hiện khi ở đó có thứ đáng sợ với đúng nhân vật này. Không gửi phím, không đụng vào game. */
export function areaNote(v, ch) {
  const pl = S.plans?.[ch.id], j = pl?.base ? judge(ch.game, G[ch.game].foes, ch.area, pl.base, pl.pen ?? -60, pl.need || undefined, margin(S, ch.game)) : null; if (j) { // đã có số của Path of Building thì nói đúng như dải đường đi ở màn chính
    if (j.ok) return null; const type = typeName(j.type.toLowerCase()), by = j.who ? `${j.who} (Rare)` : 'boss'; shown = null; box.className = j.n < 1.2 ? 'drop' : 'stop';
    return [h('header', { className: 'phead' }, h('h1', null, areaName(ch.game, ch.area)), toolbar(() => box.replaceChildren(...areaNote(v, ch))), h('p', null, j.t ? T(`Map bậc ${j.t}`, `Tier ${j.t} map`) : `Act ${j.act}, level ${j.l}`)), h('div', { className: `verdict ${j.n < 1.2 ? 'drop' : 'stop'}` }, h('h2', null, T(`Cẩn thận ${type}`, `Watch out for ${type}`)), h('p', null, T(`Một đòn trung bình của ${by} khoảng ${numText(j.blow)}, bạn chịu được ${hits(j.n)} đòn, cần ${wants(j.need)} mới yên tâm.`, `An average ${by} hit is about ${numText(j.blow)}; you survive ${hits(j.n)} of them, and ${wants(j.need)} are needed to be comfortable.`)))]; }
  const w = v.holes[0], by = w.rare > w.boss ? `${w.who} (Rare)` : 'boss', K = v.killers.filter(k => k.x >= 0.3).slice(0, 3); if (w.ratio >= 1.25 && !K.length) return null; shown = null; box.className = w.ratio < 1 || K[0]?.x >= 1 ? 'drop' : 'stop';
  return [h('header', { className: 'phead' }, h('h1', null, areaName(ch.game, ch.area)), toolbar(() => box.replaceChildren(...areaNote(v, ch))), h('p', null, `Level ${v.F.L}`)),
    h('div', { className: `verdict ${w.ratio < 1 ? 'drop' : 'stop'}` }, h('h2', null, T(`Cẩn thận ${typeName(w.t)}`, `Watch out for ${typeName(w.t)}`)), h('p', null, w.ratio < 1 ? T(`Một đòn trung bình của ${by} khoảng ${numText(w.need)}, bạn chỉ chịu được ${numText(w.can)}.`, `An average ${by} hit is about ${numText(w.need)}; you survive ${numText(w.can)}.`) : T(`Bạn chịu được khoảng ${w.ratio.toFixed(1)} đòn trung bình của ${by}.`, `You survive about ${w.ratio.toFixed(1)} average ${by} hits.`))),
    K.length > 0 && h('table', { className: 'wants' }, h('tbody', null, K.map(k => h('tr', null, h('th', null, `${k.who} (Rare)`), h('td', null, upper(mixText(k.d, k.m))), h('td', { className: 'num r' }, h('b', null, k.x >= 1 ? T('chết 1 đòn', 'one hit') : T(`${pct(k.x)} máu`, `${pct(k.x)} of pool`)))))))].filter(Boolean);
}
function onLog(e) {
  if (e.kind !== 'zone' || e.old || S.log.note === false || S.dock?.on !== false || pinned) return; // bảng cạnh game đang bật thì nó báo
  fromLog(e); const ch = char().game === e.game ? char() : null; if (!ch || ch.area?.id !== e.id) return;
  const v = survival(ch), kids = (v.ready || S.plans?.[ch.id]?.base) && areaNote(v, ch); if (!kids) return; box.replaceChildren(...kids); sent = tall(); send(`note ${sent}`);
}

// Font phải có sẵn trước lần hiện đầu, vì chiều cao được đo ngay khi vẽ
await Promise.all(['400 14px BVN', '600 14px BVN', '600 20px Grenze'].map(f => document.fonts.load(f, 'aệ'))).catch(() => {});
await Promise.all([load(), ready()]);
listen({ item: show, state: load, market: loadMarket, log: onLog, pob: () => location.reload() });
window.tempersmith = { show, draw, S, log: onLog };
document.body.dataset.ready = '1';
