// Cửa sổ chính: Nhân vật, Soi đồ, Lò rèn, Sống sót, Tra cứu (nguyên liệu, gem, kèo), làm món mới, chỉnh nhân vật, cài đặt.
import { coinPic, itemPic, rarityOf, unhint } from './art.js';
import { wearing } from './doll.js';
import { bestRunes, resOf } from './advice.js';
import { GAMES } from './build-data.js';
import { CATALOG, OTHER, entryOf, fits, rowsOf, stageOf } from './catalog.js';
import { Ctx, Game, pickBases } from './core.js';
import { fam } from './families.js';
import { aim, forcePage, reps, scoring, classesOf, trackCard } from './force-ui.js';
import { allWays, forgeCard, forgeSlot } from './forge-ui.js';
import { gemPage, onRedraw, openGem } from './gem-ui.js';
import { gemText } from './gems.js';
import { huntPage, onFound } from './hunt-ui.js';
import { mePage, show, shutPane } from './hero-ui.js'; import { setView, viewNow, wakeUp } from './me-ui.js';
import { menu } from './menu.js'; import { deskAway, deskItem, deskPage, deskRun } from './desk-ui.js';
import { brief, doneFrom, playing, pulseOf, shotOf, skipFrom, tookFrom, woreIt } from './brief.js'; import { lead } from './walk.js';
import { listed, sellOf, sellSoon } from './worth-ui.js';
import { VERB, card, priceCard } from './card.js'; import { answer } from './answer.js';
import { applyDock, dockOf, feedDemo, nearPage, setLoot } from './near-ui.js';
import { lootOf, onShot, wakeEyes } from './lens-ui.js';
import { hintFor, marketPage } from './market-ui.js';
import { missing, take, lastHour, route } from './market.js';
import { U, look, progress, risen, updateSettings } from './update-ui.js';
import { newPage } from './new-ui.js';
import { looksLikeMap, mapPage, mapSummary, setMap } from './map-ui.js';
import { E, after, holds, onEngine, open as openEngine, packed, pobVersion, raise, ready } from './engine.js';
import { serve, summary, wear, wearCard } from './wear.js';
import { keyName } from './keys.js';
import { pasteCode, rosterPage } from './add-ui.js'; import { importFrom, onNinja } from './account-ui.js';
import { STATS, livePage, statInput } from './live-ui.js';
import { looksLikeCode } from './pob.js';
import { SLOT } from './plan.js';
import { keepList, simulate } from './planner.js';
import { PRICE_FILE, isGuess } from './prices.js';
import { tradeUrl, uniqueUrl } from './trade.js';
import { CLASSES, DEFENCES, LEVELS, OFFHANDS, STYLES, WEAPONS, levelOf, needsOffhand, newCharacter, setLevel, weaponsFor, weights } from './profiles.js';
import { DEFEND, defend } from './survive.js';
import { G, GEMS, HOST, L, RULES, S, SLOTS, T, analyse, api, areaName, art, bar, char, clock, explain, extras, famName, fmt, fromLog, full, gearOf, givesText, h, head, importBuild, line, listen, load, openLink, outlook, outlookFacts, pct, priceKey, prices, priceSnap, priceTime, rail, risk, save, seg, slotClass, slotName, sources, tooHigh, unit, useCoins, useName, why, wornGrade, wornItem, told, LANGS, langNow, speak, keepMarket, loadMarket, boardOf, calmly, markets, paper, setMarket } from './common.js';

const $ = id => document.getElementById(id);
let page = 'item', copied = null, wantFam = null, busy = '', message = '', filter = '', pick = null, find = '', kind = null;
/** go('me', 'unique'): trang nhân vật, mục Unique. go('slot', 'ring'): cách làm món mới cho ô nhẫn. */
const go = (p, slot) => { page = p; if (p === 'me') { setView(slot || 'gear'); show(null); } else if (slot !== undefined) S.slot = slot; message = ''; wantFam = null; render(); $('view').scrollTop = 0; };
const persist = () => { save(); render(); cast(); };

// ---------- Khung ----------
const START = () => page === 'item' && !copied, WIDE = ['kho', 'san', 'gem', 'tips', 'force', 'me', 'new', 'map', 'live', 'near', 'settings', 'chars', 'pob'];
let game = { on: false, game: null }; // game đang mở, do bản Windows báo
// ---------- Bảng cạnh game ----------
const wire = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('tempersmith-dock'); let recent = [], pulse = null, castAt = 0;
let boards = false, sent = ''; const drawing = () => page === 'near' || boards && S.dock?.on !== false, makeBrief = () => brief({ game, recent, pulse, again: cast, draws: drawing() });
/** Gửi bản tóm tắt mới sang bảng, gộp các lần báo dồn dập. */
function cast() { clearTimeout(castAt); castAt = setTimeout(() => { try { const b = makeBrief(), v = drawing() ? shotOf() : null; if (v && v.key !== sent) { wire?.postMessage({ shot: v }); sent = v.key; } wire?.postMessage({ brief: b }); if (page === 'near') feedDemo(b, v); } catch (e) { console.warn(e.message); } }, 90); }
const COMMANDS = {
  hello: () => { boards = true; sent = ''; stir(char()); }, done: c => doneFrom(c.id), skip: c => skipFrom(c.id), took: c => tookFrom(c.ids || [], () => { const ch = char(); keep(); cast(); if (holds(ch)) after(ch, ch.plan?.taste ?? 0.35, 'tree'); }), lead: c => lead(char(), c.src), level: c => lifted(char(), char().level + (c.by || 1)), wore: async c => { const x = recent.find(r => r.id === c.id); if (x && await woreIt(x.text, x.at)) recent = recent.filter(r => r !== x); },
  mine: c => answerAsk(c.yes), quiet: c => { const d = dockOf(); S.dock = { ...d, no: [...new Set([...(d.no || []), c.k])] }; save(); }, zoom: c => { S.dock = { ...dockOf(), zoom: Math.min(1.6, Math.max(0.8, +c.z || 1)) }; save(); }, log: () => { S.log = { ...S.log, on: true }; api('log', { method: 'POST', body: JSON.stringify(S.log) }).catch(() => {}); save(); }, char: c => pickChar(c.id), link: c => openLink(c.url), watch: () => { S.watch = true; api('watch', { method: 'POST', body: 'true' }).catch(() => {}); save(); },
  loot: () => setLoot({ on: true }, game.game || char().game),
  tier: c => { S.mapTier = { ...S.mapTier, [char().id]: c.t }; save(); }, open: c => { if (c.item) { const x = recent.find(r => r.id === c.item); if (x) { open(x.text); return; } } go(c.page || 'me', c.sub); }
};
/** Bộ máy nghỉ sau một lúc không dùng; bảng vừa mở hay vừa lên level thì gọi dậy, mở đúng level mới. true: đang mở lại. */
function stir(ch) { if (!ch.code || !packed(ch.game) || E.at !== 'off' && holds(ch)) return false; if (E.at === 'loading') return true; openEngine(ch).then(() => { wakeUp(ch); after(ch, ch.plan?.taste ?? 0.35, 'tree'); cast(); }, () => {}); return true; }
/** Lên level: ghi lại, báo cho Path of Building, rồi đo điểm passive trước mọi thứ khác. */
async function lifted(ch, level) { if (level > ch.level) { setLevel(ch, level); save(); } cast(); if (!stir(ch) && await raise(ch).catch(e => { console.warn(e.message); return false; })) { cast(); after(ch, ch.plan?.taste ?? 0.35, 'tree'); } }
/** Lệnh từ bảng: làm đúng như khi bấm trong cửa sổ chính. */
async function command(c) { const f = COMMANDS[c?.cmd]; if (!f) return; try { await f(c); } catch (e) { console.warn(e.message); } refresh(); if (c.cmd !== 'hello') keep(); cast(); }
if (wire) wire.onmessage = ({ data }) => { if (data.cmd) command(data); };
const TINT = { wear: 'ok', later: 'ok', sell: 'mid', craft: 'up', drop: 'flat', spare: 'flat', keep: 'flat', wait: 'flat', check: 'mid' };
/** Giá chợ của Unique, viết sẵn thành chữ vì bảng nổi không tải bảng giá. */
const asked = d => { if (d.it.rarity !== 'Unique') return {}; const g = d.it.game, x = listedUrl(d.text, g); return { cost: x || undefined, ask: { now: x ? fmt(x.unknown ? x.all[0].each : x.each, g) : null, n: x?.n ?? null, could: x?.unknown ? x.all.map(q => ({ n: q.name, price: fmt(q.each, g) })) : null, url: x?.unknown ? null : x?.url || uniqueUrl(g, priceSnap(g).league, d.it.name, d.it.base.n) } }; };
/** Một chữ cho mỗi món trong danh sách của bảng: Mặc, Bán, Craft, Bỏ. Cùng luật với thẻ cạnh chuột. */
const tell = x => { const A = answer({ it: { rarity: x.rar, flags: x.unid ? ['unidentified'] : [] }, r: x.r0, wear: x.wear, sell: x.sell, cost: x.cost, mine: x.mine, versus: x.versus }); return { pick: A.pick, say: x.cost?.unknown && A.pick === 'sell' || A.sell.why === 'unid' && A.pick === 'check' ? T('Giám định', 'Identify') : VERB[A.pick](), tone: TINT[A.pick] }; };
/** Món vừa copy vào danh sách gần đây của bảng, món mới nhất đứng đầu. */
function remember(text, more) {
  const old = recent.find(x => x.text === text); if (old) { Object.assign(old, more, tell({ ...old, ...more })); cast(); return; } if (!more.name) return; recent = [{ id: `${Date.now()}${recent.length}`, text, ...more, ...tell(more) }, ...recent].slice(0, 8); cast();
}
/** Mặc thử lên nhân vật bằng Path of Building, ghi kết quả vào danh sách gần đây của bảng. */
async function tryOn(d) { const r = await wear(d.ch, d.slot, d.text), s = r && summary(r, d.text, d.ch); if (s) remember(d.text, { at: r.at, wear: { good: s.good, bad: s.bad, hot: !!s.hot, trap: s.trap }, notes: s.notes, dmg: s.dmg, tough: s.tough }); return s; }
/** Món này bán được bao nhiêu: tính ở luồng riêng rồi ghi vào danh sách gần đây. */
function appraise(d) { const s = sellOf(d, () => { appraise(d); if (page === 'item' && copied === d) keep(); }); if (s !== 'wait') remember(d.text, { sell: s || null }); }
/** Game vừa mở, đóng hoặc chuyển sang: chọn đúng nhân vật của game đó. */
function onGame(d) { if (!!d.on === game.on && (d.game || null) === game.game && !!d.front === !!game.front) return; game = { on: !!d.on, game: d.game || null, front: !!d.front }; const ch = d.front && playing(game.game); if (ch && ch !== char()) { S.cur = ch.id; copied = null; save(); } keep(); cast(); }
const pickChar = id => { (S.lastOf ??= {})[S.chars.find(c => c.id === id)?.game] = id; S.cur = id; copied = null; S.slot = null; if (page === 'slot') page = 'item'; persist(); };
const RES = [['fire', 'fireRes'], ['cold', 'coldRes'], ['light', 'lightRes'], ['chaos', 'chaosRes']];
function side() {
  const ch = char(), poe2 = ch.game === 'poe2', seen = page === 'item' && copied ? copied.slot : S.slot;
  const wear = wearing(ch), cell = ([s, vi, en]) => { const c = slotClass(ch, s), w = wornGrade(ch, s), n = w ? w.good : 0, it = wear[SLOT[s]], face = it && itemPic(ch.game, it); return h('button', { className: `cell ${s}${w ? ' worn' : ''}${face ? ` faced r-${rarityOf(it)}` : ''}`, disabled: !c, 'aria-current': c && s === seen ? 'page' : null, onclick: () => go('slot', s), title: `${T(vi, en)}: ${it?.name || w?.it.name || T('chưa ghi món đang mặc', 'no equipped item saved')}`, 'aria-label': `${T(vi, en)}${it?.name ? `: ${it.name}` : ''}` }, face || '', h('span', null, T(vi, en)), h('i', { className: 'pips', 'aria-label': T(`${n} dòng tốt`, `${n} good`) }, Array.from({ length: 6 }, (_, i) => h('u', { className: i < n ? 'on' : '' })))); };
  return [h('div', { className: 'who' }, h('div', null, h('h2', null, ch.name), h('p', { className: 'dim' }, `${L(STYLES[ch.style].n)}, level ${ch.level}`, ch.area?.log ? h('br') : '', ch.area?.log ? areaName(ch.game, ch.area) : '')), h('button', { onclick: () => go('char') }, T('Sửa', 'Edit'))),
    h('div', { className: 'doll' }, SLOTS.map(cell)),
    h('p', { className: 'dim tip' }, T('Vạch vàng là số dòng tốt của món đang mặc. Bấm một ô để xem cách làm món mới.', 'Gold marks count good modifiers on the equipped item. Click a slot for a crafting plan.')),
    h('fieldset', { className: 'res' }, h('legend', null, T('Chỉ số hiện tại', 'Current stats')), h('div', { className: 'nums' }, STATS.map(([k, n]) => h('label', null, h('span', null, n), statInput(ch, k, n, () => { refresh(); persist(); })))), RES.map(([k, key]) => { const v = ch.stats[k], none = v == null || v === '', full = !none && v >= 75; return h('label', { className: k }, h('span', null, keyName(key, S.lang).replace(/^Kháng | Resistance$/, '')), h('input', { type: 'number', value: v ?? '', placeholder: '?', min: -60, max: 300, onchange: e => { const x = e.target.value; ch.stats[k] = x === '' ? null : Math.max(-100, Math.min(400, +x || 0)); ch.tune = {}; ch.statsAt = ch.level; refresh(); persist(); } }), h('span', { className: 'track' }, h('i', { style: `width:${none ? 0 : Math.max(0, Math.min(100, v / 75 * 100))}%` })), h('small', { className: full || none ? 'dim' : '' }, none ? '' : full ? T('đủ', 'capped') : T(`thiếu ${75 - v}`, `${75 - v} short`))); }),
      h('p', { className: 'dim tip' }, ch.code ? T('Lấy từ mã Path of Building. Đổi đồ trong game thì dán mã mới.', 'Taken from your Path of Building code. Paste a new one after changing gear.') : T('Chép từ bảng nhân vật của game (phím C). Có đủ Life và kháng thì app chấm đồ theo đúng chỗ bạn dễ chết nhất.', 'Copy from the in-game character sheet (C). With Life and resistances the app scores gear by what is most likely to kill you.')))];
}
function render() {
  const wide = START() || WIDE.includes(page) || page === 'item' && !!char().code; document.body.className = `${START() ? 'at-start ' : ''}${wide ? 'wide ' : ''}at-${page}${page === 'me' && viewNow() === 'gear' ? ' at-hero' : page === 'me' && viewNow() === 'tree' && char().code ? ' at-tree' : ''}`;
  const m = $('top').querySelector('.who1'), was = m?.open; $('top').replaceChildren(...menu({ page, go, game, near: S.dock?.on !== false, pickChar, redraw: persist, fail: sorry })); if (was) $('top').querySelector('.who1').open = true; $('side').replaceChildren(...(wide ? [] : side()));
  const kids = [{ me: () => mePage(meTools), map: () => mapPage({ redraw: () => { if (page === 'map') keep(); }, go }), new: () => newPage({ go: (p, m) => { go(p); if (m) { message = m; keep(); } }, say: m => { message = m; keep(); } }, char().game), item: itemPage, live: () => livePage({ redraw: m => { if (typeof m === 'string' && m) message = m; refresh(); keep(); }, go }), slot: slotPage, kho: khoPage, san: () => marketPage({ redraw: keep }), tips: () => huntPage(() => { if (page === 'tips') keep(); }, (base, want) => { aim(char(), base, want); save(); go('force'); }, { go, reps, scoring, classes: classesOf, pick: (ch, c) => { const s = SLOTS.map(x => x[0]).find(x => slotClass(ch, x) === c); return pickBases(G[ch.game], ch, c, s || 'weapon', 1)[0]; } }), force: () => { onFound(redrawForce); return forcePage(redrawForce, go); }, gem: () => gemPage(keep => { if (keep) save(); render(); }), char: charPage, chars: () => rosterPage({ redraw: m => { message = m || ''; copied = null; refresh(); keep(); }, go: (p, m) => { copied = null; S.slot = null; refresh(); persist(); go(p); if (m) { message = m; render(); } }, add }), settings: settingsPage, pob: () => deskPage(deskTools), near: () => nearPage({ redraw: keep, game, send: command, brief: makeBrief, copy: async t => { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } } }) }[page]()].flat(9).filter(Boolean);
  if (page !== 'pob') deskAway(); else if (kids[0].parentNode === $('view')) return; // khung Path of Building đang ở đó thì để yên, gỡ ra là mất con trỏ gõ
  $('view').replaceChildren(...(S.ask && page !== 'pob' ? [askBar()] : []), ...(HOST && (page === 'me' && char().code || page === 'map') && S.watch !== true ? [allowBar()] : []), ...((busy || message) && page !== 'pob' ? [h('p', { className: 'toast', role: 'status' }, busy ? `${busy}...` : message)] : []), ...kids); unhint();
}

const meTools = { redraw: m => { if (typeof m === 'string' && m) { message = m; setTimeout(() => { if (message === m) { message = ''; if (page === 'me') keep(); } }, 12000); } refresh(); keep(); }, go: (p, s) => go(p, s), start: (base, want) => { aim(char(), base, want); save(); go('force'); } };
const deskTools = { go: (p, s) => go(p, s), persist, redraw: () => keep(), open: t => open(t) };
const allowBar = () => h('div', { className: 'toast ask-bar' }, h('span', null, T('Cho app đọc món đồ mỗi khi bạn bấm copy trong game? App không gửi phím nào vào game.', 'Let the app read an item each time you press copy in game? It never sends input to the game.')), h('button', { className: 'main', onclick: () => { S.watch = true; api('watch', { method: 'POST', body: 'true' }); persist(); } }, T('Cho phép', 'Allow')));
/** Vẽ lại mà không nhảy lên đầu trang. */
/* Vẽ lại mà người chơi không mất chỗ: chỗ cuộn của trang và của bảng chi tiết, phần đang mở, ô tìm kiếm đang gõ */
const keep = () => calmly('page', repaint), repaint = () => {
  const v = $('view'), y = v.scrollTop, c = v.querySelector('.ucard'), was = c && [c.querySelector('h2')?.textContent, c.scrollTop, !!c.querySelector('details[open]')], f = document.activeElement?.closest?.('.vfind input'), at = f && f.selectionStart; render(); v.scrollTop = y;
  const n = was && v.querySelector('.ucard'); if (n && n.querySelector('h2')?.textContent === was[0]) { if (was[2]) n.querySelector('details')?.setAttribute('open', ''); n.scrollTop = was[1]; } if (f) { const i = v.querySelector('.vfind input'); i?.focus({ preventScroll: true }); i?.setSelectionRange(at, at); }
};
/** Trang Ép dòng vẽ lại nhiều lần khi các phép so tính xong: giữ chỗ đang cuộn, ô đang gõ và phần đang mở. */
function redrawForce() {
  if (page !== 'force') return; const view = $('view'), Y = [...view.querySelectorAll('.flines, .tray')].map(e => e.scrollTop), at = document.activeElement?.classList?.contains('stage-forge'), open = view.querySelector('details')?.open, i = document.activeElement?.id === 'ffind' ? document.activeElement.selectionStart : null;
  keep(); view.querySelectorAll('.flines, .tray').forEach((e, k) => { e.scrollTop = Y[k] || 0; }); if (at) view.querySelector('.stage-forge')?.focus({ preventScroll: true }); if (open) { const d = view.querySelector('details'); if (d) d.open = true; } if (i != null) { const e = document.getElementById('ffind'); e?.focus(); e?.setSelectionRange(i, i); }
}
/** Trả lời câu hỏi đó, từ cửa sổ chính hay từ bảng cạnh game. */
function answerAsk(yes) { const q = S.ask, ch = q && S.chars.find(c => c.id === q.id); delete S.ask; if (!ch) return; if (yes) { ch.ign = q.name; if (ch.name === ch.cls || ch.name === ch.asc) ch.name = q.name; lifted(ch, q.level); refresh(); } else S.notMe = [...(S.notMe || []), q.name].slice(-60); save(); }
/** Log báo một nhân vật vừa lên level: hỏi một lần xem có phải của người chơi không, vì người cùng tổ đội cũng hiện trong log. */
function askBar() {
  const q = S.ask, ch = S.chars.find(c => c.id === q.id); if (!ch) { delete S.ask; return ''; }
  return h('div', { className: 'toast ask-bar', role: 'status' }, h('span', null, T(`Log của game báo ${q.name} (${q.cls}) level ${q.level}. Đây là nhân vật ${ch.name} của bạn?`, `The game log shows ${q.name} (${q.cls}) at level ${q.level}. Is this your ${ch.name}?`)),
    h('button', { className: 'main', onclick: () => { answerAsk(true); persist(); } }, T('Đúng, theo dõi level', 'Yes, follow it')), h('button', { onclick: () => { answerAsk(false); persist(); } }, T('Không phải', 'No')));
}
async function code(text, from = null) { message = ''; try { message = await importFrom(text, from); copied = null; page = 'me'; setView('gear'); show(null); const m = message; setTimeout(() => { if (message === m) { message = ''; if (page === 'me') keep(); } }, 7000); } catch (e) { message = T(`Không nhập được: ${told(e)}.`, `Could not import: ${told(e)}.`); } persist(); }

// ---------- Món vừa copy ----------
function open(text, slot) { if (looksLikeMap(text)) { setMap(text); go('map'); return; } if (looksLikeCode(text) || /<PathOfBuilding/.test(text)) { code(text); return; } const gem = gemText(text); if (gem?.uncut) { page = 'gem'; message = T('Mở một bộ gem để xem ô trống nên gắn support nào.', 'Open a setup to see what an open slot needs.'); render(); return; } if (gem) { const g = Object.keys(GEMS).find(k => k === char().game && GEMS[k].get(gem.name)) || Object.keys(GEMS).find(k => GEMS[k].get(gem.name)); if (!g) { message = T(`Chưa có dữ liệu cho gem ${gem.name}.`, `No data for the gem ${gem.name}.`); render(); return; } if (char().game !== g) S.cur = (S.chars.find(c => c.game === g) || char()).id; openGem(gem.name); go('gem'); return; } let d; try { d = analyse(text, slot); } catch (e) { message = T(`Không đọc được món này: ${told(e)}`, `Could not read this item: ${told(e)}`); render(); return; } if (!d) return; if (d.ch && d.ch !== char()) S.cur = d.ch.id; copied = d; if (!d.error) remember(d.text, { at: d.slot || null, name: d.it.name, base: d.it.name === d.it.base.n ? '' : d.it.base.n, r: d.it.rarity.toLowerCase(), pic: { item: { name: d.it.name, base: d.it.base.n, rarity: d.it.rarity } }, rar: d.it.rarity, unid: d.it.flags.includes('unidentified'), ...asked(d), mine: d.mine, versus: d.versus && { diff: d.versus.diff }, r0: { note: d.r.note, status: d.r.status, blocked: d.r.blocked, steps: d.r.steps?.slice(0, 1).map(q => ({ a: { priced: q.a.priced } })) } }); if (!d.error) { appraise(d); if (boards && !d.mine && d.slot && d.it.rarity !== 'Normal') tryOn(d).catch(e => console.warn(e.message)); } page = 'item'; message = ''; wantFam = null; render(); }
function refresh() { if (copied && !copied.error) copied = analyse(copied.text, copied.slot); }

const SAMPLE = `Item Class: Body Armours\nRarity: Magic\nSeething Vile Robe of the Furnace\n--------\nEnergy Shield: 290 (augmented)\n--------\nRequires: Level 65, 121 Int\n--------\nSockets: S S\n--------\nItem Level: 80\n--------\n{ Prefix Modifier "Seething" (Tier: 3) — Defences }\n86(80-91)% increased Energy Shield\n{ Suffix Modifier "of the Furnace" (Tier: 3) — Elemental, Fire, Resistance }\n+33(31-35)% to Fire Resistance`;
function pasteBox(label) { return h('textarea', { placeholder: label, 'aria-label': label, rows: 2, oninput: e => { if (/^Rarity:/m.test(e.target.value) && (/^Item Level:/m.test(e.target.value) || gemText(e.target.value)) || looksLikeCode(e.target.value)) open(e.target.value); } }); }
function startPage() {
  const ch = char(), g = ch.game, watch = () => { S.watch = true; api('watch', { method: 'POST', body: 'true' }); persist(); }, sel = (label, value, opts, f) => h('label', null, h('span', null, label), h('select', { onchange: e => { f(e.target.value); refresh(); persist(); } }, opts.map(([v, n]) => h('option', { value: v, selected: v === value }, n))));
  const purse = h('label', null, h('span', null, T(`Ngân sách một món (${unit(g)})`, `Budget per item (${unit(g)})`)), h('input', { type: 'number', min: 1, value: ch.budget, onchange: e => { ch.ownBudget = true; ch.budget = Math.max(1, +e.target.value || 1); refresh(); persist(); } }));
  return [h('div', { className: 'start' }, h('h1', null, ch.code ? T('Món này nên mặc hay craft tiếp?', 'Wear this item, or craft it further?') : T('Món này nên craft tiếp thế nào?', 'What should this item become?')),
    h('p', { className: 'lead' }, T('Đặt chuột lên món đồ trong game rồi bấm ', 'Point at an item in game and press '), h('b', null, 'Ctrl+Alt+C'), ch.code ? T('. Cạnh chuột sẽ hiện: mặc vào hơn hay kém, craft tiếp bằng gì, tỉ lệ và giá. Map hay waystone thì app trả lời vào được không.', '. Next to your cursor: better or worse when worn, what to craft next, odds and cost. For a map or waystone: whether you can run it.') : T('. Câu trả lời hiện ngay cạnh chuột: dùng gì, tỉ lệ bao nhiêu, tốn bao nhiêu.', '. The answer opens next to your cursor: what to use, the odds and the cost.')),
    ch.code ? h('div', { className: 'setup' }, h('p', null, h('span', { className: 'dim' }, T('So với nhân vật', 'Compared on')), h('b', null, `${ch.name}, ${g === 'poe2' ? 'PoE2' : 'PoE1'}, level ${ch.level}`)), purse) : h('div', { className: 'setup' }, sel('Game', g, [['poe2', 'Path of Exile 2'], ['poe1', 'Path of Exile 1']], v => { let c = S.chars.find(x => x.game === v); if (!c) { c = newCharacter(v, Object.keys(CLASSES[v])[0]); S.chars.push(c); } S.cur = c.id; }),
      sel('Class', ch.cls, Object.keys(CLASSES[g]).map(c => [c, c]), v => { const n = newCharacter(g, v); Object.assign(ch, { cls: n.cls, name: ch.name === ch.cls ? n.cls : ch.name, style: n.style, def: n.def, weapon: n.weapon, offhand: n.offhand }); }),
      sel(T('Gây damage bằng', 'Deals damage with'), ch.style, Object.entries(STYLES).filter(([, s]) => !s.only || s.only === g).map(([k, s]) => [k, L(s.n)]), v => { ch.style = v; fix(ch); }),
      h('label', null, h('span', null, 'Level'), h('input', { type: 'number', min: 1, max: 100, value: ch.level, onchange: e => { setLevel(ch, e.target.value); refresh(); persist(); } })), purse),
    HOST && S.watch !== true ? h('div', { className: 'ask' }, h('button', { className: 'main', onclick: watch }, T('Cho phép đọc món đồ và bắt đầu', 'Allow item reading and start')), h('p', { className: 'dim' }, T('App chỉ đọc đúng lúc bạn bấm phím copy, không gửi phím nào vào game.', 'The app reads only when you press copy and never sends input to the game.')))
      : h('div', { className: 'ask' }, h('button', { className: 'main', onclick: () => open(SAMPLE, 'body') }, T('Xem thử một món mẫu', 'Try a sample item')), HOST && h('p', { className: 'ready' }, T('Đã sẵn sàng. Để game ở Windowed Fullscreen, thu nhỏ cửa sổ này rồi vào game.', 'Ready. Set the game to Windowed Fullscreen, minimise this window and play.'))),
    pasteBox(T('Hoặc dán vào đây: một món đồ, hoặc mã Path of Building để nhập cả nhân vật', 'Or paste here: an item, or a Path of Building code to import a character')))];
}
/** Vẽ lại tại chỗ sau khi đổi dấu. reprice: có sẵn hay không cũng là đổi giá, phải chấm lại từ đầu. */
const again = reprice => { if (reprice) { simCache.clear(); khoCache.clear(); refresh(); save(); } keep(); };
const openKho = name => { const e = entryOf(char().game, name); if (!e) return; pick = e.id; find = ''; kind = null; page = 'kho'; render(); $('view').scrollTop = 0; };
function wantPane(d) {
  const { r, x, it } = d, W = r.wants; if (!W.length || r.blocked) return null; const cur = W.find(w => w.e.f === wantFam) || W.find(w => w.open && w.ways.length) || W[0], low = x.ctx.all.filter(e => e.f === cur.e.f && e.ok && e.l <= x.ctx.ilvl).sort((a, b) => a.l - b.l)[0] || cur.e;
  return h('section', null, h('h2', null, T('Muốn dòng nào?', 'Want a specific modifier?')), h('div', { className: 'chips' }, W.map(w => h('button', { 'aria-pressed': String(w === cur), className: w.open ? '' : 'full', onclick: () => { wantFam = w.e.f; render(); } }, famName(w.e)))),
    h('p', { className: 'dim' }, T(`Tính là trúng khi ra từ ${givesText(low.m)} trở lên. `, `Counts as a hit from ${givesText(low.m)} up. `), cur.open ? '' : T(`Bên ${cur.e.s === 'P' ? 'prefix' : 'suffix'} đã đầy nên phải thay một dòng.`, `The ${cur.e.s === 'P' ? 'prefix' : 'suffix'} side is full, so something must be replaced.`)),
    cur.ways.length ? h('ol', { className: 'ways' }, cur.ways.map((q, i) => h('li', { className: i ? '' : 'best' }, h('div', null, h('b', null, useCoins(q.use, it.game)), h('p', { className: 'dim' }, explain(q)), risk(q.risk)), h('div', { className: 'chance' }, h('b', { className: 'num' }, pct(q.chance)), h('span', { className: 'num dim' }, fmt(q.cost, it.game)))))) : h('p', { className: 'none' }, T('Không có cách nào hợp ngân sách mà không phải đập lại cả món.', 'No way within budget without rerolling the whole item.')));
}
function sidePane(d) {
  const { r, it } = d, g = it.game, W = why(d), s = r.steps[0], src = s && r.status !== 'drop' ? sources(s.use, g) : [], more = extras(d);
  return h('div', { className: 'pane' }, wantPane(d),
    W.length > 0 && h('section', null, h('h2', null, T('Vì sao chọn cách này', 'Why this step')), W.map((t, i) => h('p', { className: i ? 'dim' : '' }, t))),
    src.length > 0 && h('section', null, h('h2', null, T('Lấy ở đâu', 'Where to get it')), src.map(([n, t]) => h('p', null, src.length > 1 && h('b', null, `${n}: `), t, ' ', entryOf(g, n) && h('button', { className: 'link', onclick: () => openKho(n) }, T('Xem ở Nguyên liệu', 'See in Materials'))))),
    r.special.length > 0 && r.status !== 'drop' && h('section', null, h('h2', null, T('Dòng chỉ nguyên liệu riêng mới cho', 'Exclusive modifiers')), h('ol', { className: 'ways' }, r.special.map(q => h('li', null, h('div', null, h('b', null, givesText(q.gives)), h('p', { className: 'dim' }, useCoins(q.use, g)), risk(q.risk)), h('div', { className: 'chance' }, h('span', { className: 'num' }, fmt(q.cost, g))))))),
    more.length > 0 && h('section', null, h('h2', null, r.status === 'stop' ? T('Hoàn thiện món này', 'Finish this item') : T('Khi các dòng đã xong', 'Once the modifiers are done')), h('ol', { className: 'ways' }, more.map(([n, t, c]) => h('li', null, h('div', null, h('b', null, n), h('p', { className: 'dim' }, t)), h('div', { className: 'chance' }, h('span', { className: 'num' }, c)))))));
}
function facts(d) {
  const o = outlook(d, () => { if (page === 'item' && copied === d) keep(); }), F = outlookFacts(d, o); if (!o || o !== 'wait' && !F.length) return null;
  return h('dl', { className: 'facts' }, o === 'wait' ? h('div', null, h('dt', null, T('Đang thử cả lộ trình 60 lần', 'Trying the whole route 60 times')), h('dd', null, '…')) : F.map(([a, b]) => h('div', null, h('dt', null, a), h('dd', null, b))));
}
/** Từ món vừa copy sang cái đe: craft tiếp món thật, hoặc tính giá làm lại một món y như vậy từ base trắng, hoặc tìm món giống trên chợ. */
function anvilCard(d) {
  const { it, ch, x } = d, g = it.game, game = G[g]; if (!['Normal', 'Magic', 'Rare'].includes(it.rarity) || !reps(game, it.base.c, 100).length || d.r.blocked && d.r.blocked !== 'corrupted') return null;
  const lines = new Map(game.pool(it.base).filter(e => !e.d).map(e => [e.m, e])), mine = x.st.mods.filter(m => lines.has(m.m) && !m.cr).sort((a, b) => b.sc - a.sc), good = mine.filter(m => m.sc >= x.ctx.goodSc * 0.6).slice(0, 3), want = L => L.map(m => { const e = lines.get(m.m); return { f: e.f, T: e.T }; });
  const pin = S.force?.[ch.id], keepGoal = pin?.pin && game.byName.get(pin.base)?.c === it.base.c && pin.want.every(w => [...lines.values()].some(e => e.f === w.f)) ? pin.want : null, next = () => { if (keepGoal) return keepGoal; const used = new Set(good.flatMap(m => fam(lines.get(m.m)))), W = want(good); for (const e of x.ctx.ideal(it.ilvl || 80)) { if (W.length >= Math.min(3, Math.max(2, good.length + 1))) break; const L = lines.get(e.m); if (L && !fam(L).some(f => used.has(f))) W.push({ f: L.f, T: Math.min(L.nT, L.T + 1) }); } return W; };
  const url = good.length && tradeUrl(g, priceSnap(g).league, it.base.c, good.map(m => m.m)), send = (w, text) => { aim(ch, it.base.n, w, text); save(); go('force'); };
  return h('section', { className: 'to-anvil' }, h('h2', null, T('Đưa món này lên đe', 'Take this item to the anvil')), h('div', { className: 'acts' }, d.r.blocked ? '' : h('button', { onclick: () => send(next(), d.text) }, T('Đánh thử nhát kế tiếp', 'Try the next strikes')), good.length > 0 && h('button', { onclick: () => send(want(good), null) }, T(`Tính giá làm lại từ đầu (${good.length} dòng tốt)`, `Cost to make it from scratch (${good.length} good lines)`)), url && h('button', { className: 'quiet', onclick: () => openLink(url) }, T('Tìm món tương tự trên trade', 'Find similar on trade'))));
}
const listedUrl = (text, g) => { const x = listed(text, priceSnap(g)); if (x && !x.unique && !x.unknown) x.mk = hintFor(g, x.name); if (x?.unique) x.url = uniqueUrl(g, priceSnap(g).league, x.name, x.base); return x; };
const RARITY = { Normal: ['trắng', 'white'], Magic: ['Magic', 'Magic'], Rare: ['Rare', 'Rare'], Unique: ['Unique', 'Unique'] };
const cardState = new WeakMap();
/** Thẻ Mặc, Bán, Craft, giống hệt thẻ hiện cạnh chuột trong game. */
function itemCard(d) { const redo = () => { if (page === 'item' && copied === d) keep(); }, w = wearCard(d, redo); if (!cardState.has(d)) cardState.set(d, {}); const c = card({ ...d, wear: d.wear || (w ? 'wait' : null), sell: sellOf(d, redo), cost: d.it.rarity === 'Unique' ? listedUrl(d.text, d.it.game) || undefined : undefined }, { state: cardState.get(d), link: openLink, go: () => go('me'), again: redo, lines: false }); return h('section', { className: `qcard tone-${c.tone}` }, c.nodes); }
function itemPage() {
  if (!copied) return startPage(); const d = copied, { it } = d;
  if (d.error) { const x = listedUrl(d.text, char().game); if (x) return h('div', { className: 'single priced' }, h('header', { className: 'ihead' }, h('div', null, h('h1', null, coinPic(char().game, x.name || x.base) || '', x.name || x.base))), h('section', { className: 'qcard' }, priceCard(x, char().game, openLink).nodes), pasteBox(T('Dán món khác', 'Paste another item'))); }
  if (d.error) return h('div', { className: 'single' }, h('h1', null, it.name), h('p', null, T('App chưa hỗ trợ loại đồ này. Hiện có vũ khí, giáp, trang sức và jewel.', 'This item type is not supported yet. Weapons, armour, jewellery and jewels are.')), pasteBox(T('Dán món khác', 'Paste another item')));
  const goal = trackCard(d, () => { if (page === 'item' && copied === d) keep(); }), held = !!goal?.dataset.on;
  const { r, x, ch, slot } = d, wear = slot && slotClass(ch, slot), what = slot ? slotName(slot).replace(/ \d$/, '') : it.base.c === 'Jewel' ? 'Jewel' : it.base.c;
  return h('div', { className: 'work' }, h('div', { className: 'main-col' },
    h('header', { className: `ihead ${it.rarity} faced` }, h('span', { className: `tile big r-${it.rarity.toLowerCase()}` }, itemPic(it.game, { name: it.name, base: it.base.n, rarity: it.rarity }) || ''), h('div', null, bar(it.game, it.rarity.toLowerCase(), it.name, it.name !== it.base.n ? it.base.n : '', 'h1'), h('p', { className: 'dim' }, `${T(`${what} ${RARITY[it.rarity]?.[0]}`, `${RARITY[it.rarity]?.[1]} ${what}`)}, item level ${it.ilvl ?? '?'}`, '')),
      h('div', { className: 'acts' }, h('button', { className: 'quiet', onclick: () => { copied = null; go('item'); } }, T('Xem món khác', 'Another item')), !wear ? '' : d.mine ? h('button', { onclick: () => { delete ch.worn[slot]; refresh(); persist(); } }, T('Tháo khỏi nhân vật', 'Remove from character')) : h('button', { onclick: () => { ch.worn[slot] = d.text; refresh(); message = T(`Đã ghi là món đang mặc ở ô ${slotName(slot)}.`, `Saved as equipped in ${slotName(slot)}.`); persist(); } }, T('Tôi đang mặc món này', 'I am wearing this')))),
    !held && itemCard(d), tooHigh(d) && h('p', { className: 'warn' }, h('button', { className: 'small', onclick: () => { setLevel(ch, r.needs); refresh(); persist(); } }, T(`Tôi đã level ${r.needs}`, `I am level ${r.needs}`))), r.unsure > 0 && h('p', { className: 'dim' }, T(`${r.unsure} dòng chưa nhận ra chắc chắn. Copy bằng Ctrl+Alt+C để đọc chính xác.`, `${r.unsure} modifier(s) not matched exactly. Copy with Ctrl+Alt+C.`)),
    goal, rail(d, true, held), x.ctx.real && h('p', { className: 'dim' }, T(`Dòng nào đáng, dòng nào không: Path of Building đo trên đúng ${ch.name}.`, `Which modifiers matter was measured by Path of Building on ${ch.name}.`)), anvilCard(d),
    !held && r.repairs.length > 0 && r.status === 'stop' && h('section', { className: 'fix' }, h('h2', null, T('Nếu vẫn muốn thay dòng kém', 'To replace the weak modifier anyway')), h('ol', { className: 'ways' }, r.repairs.map(s => h('li', null, h('div', null, h('b', null, useCoins(s.use, it.game)), h('p', { className: 'dim' }, explain(s), s.aim < 0.99 ? T(` ${pct(s.aim)} trúng dòng kém.`, ` ${pct(s.aim)} to hit the weak one.`) : ''), risk(s.risk)), h('div', { className: 'chance' }, h('b', { className: 'num' }, s.sure ? '100%' : pct(s.chance)), h('span', { className: 'num dim' }, fmt(s.cost, it.game))))))),
    !held && facts(d), !held && forgeCard(d, again), allWays(d)), sidePane(d));
}

// ---------- Kho craft ----------
const JEWELS = { poe2: ['Ruby', 'Sapphire', 'Emerald'], poe1: ['Cobalt Jewel', 'Crimson Jewel', 'Viridian Jewel'] }, khoCache = new Map();
function khoCtx() {
  const ch = char(), g = ch.game; if (!kind && copied && !copied.error && copied.it.game === g) return { ctx: copied.x.ctx, here: stageOf(g, copied.r, copied.it.rarity), name: copied.it.name };
  const k = kind || S.slot || 'body', key = JSON.stringify([k, ch, priceKey(g)]);
  if (!khoCache.has(key)) { const cls = slotClass(ch, k), base = JEWELS[g].includes(k) ? G[g].byName.get(k) : cls && pickBases(G[g], ch, cls, k, 1)[0]; khoCache.set(key, new Ctx(G[g], ch, base || pickBases(G[g], ch, 'Body Armour', 'body', 1)[0], g === 'poe2' ? 82 : 86, prices(g), [], {}, gearOf(ch)[k]));  }
  return { ctx: khoCache.get(key), here: null };
}
/** Giá một nguyên liệu. Chợ mùa này đang không có ai bán thì nói thẳng, con số còn lại chỉ là ước tính. */
function quote(n, x, g) { const sn = priceSnap(g); if (x == null) return h('span', { className: 'dim' }, T('chưa ai bán', 'none listed')); return S.custom[g][n] == null && sn.p[n] != null && isGuess(sn, n) && !/^(?:Base|Bench)$/.test(n) ? h('span', { className: 'ask', title: T(`Lúc này không ai bán trong league Hardcore này. Đây là giá ước tính${sn.last ? ` lấy từ mùa trước (${sn.last})` : ''}.`, `Nobody sells it in this Hardcore league right now. This is an estimate${sn.last ? ` from the previous league (${sn.last})` : ''}.`) }, T('không ai bán', 'none listed'), h('small', null, `≈ ${fmt(x, g)}`)) : [fmt(x, g), cheaper(n, g)]; }
/** Mua bằng orb khác thì rẻ hơn hẳn: ghi ngay cạnh giá. */
function cheaper(n, g) { const x = boardOf(g)?.items[n], r = x && route(x, 'buy'); return r?.sure ? h('small', { className: 'cheap', title: T(`Khoảng ${fmt(r.best.p, g)} thay vì ${fmt(r.main.p, g)}, theo giao dịch 24 giờ qua. Có thể phải chờ khớp lệnh.`, `About ${fmt(r.best.p, g)} instead of ${fmt(r.main.p, g)}, from the last 24 hours of trades. The order may take a while to fill.`) }, T(`mua bằng ${r.best.cur.replace(/ Orb$/, '')} rẻ hơn ${Math.round((1 - 1 / r.gain) * 100)}%`, `${Math.round((1 - 1 / r.gain) * 100)}% less if paid in ${r.best.cur.replace(/ Orb$/, '')}`)) : ''; }
function khoPage() {
  const ch = char(), g = ch.game, { ctx, here, name } = khoCtx(), c = ctx.base.c, P = prices(g), q = find.trim().toLowerCase(), title = i => typeof i.n === 'string' ? i.n : L(i.n);
  const txt = i => [title(i), ...i.d, ...i.full, ...(i.pair || []).map(p => p[0]), ...(q ? rowsOf(i, ctx, P).flatMap(r => [r.n, ...(r.m || []), ...(r.m || []).map(line)]) : [])].join(' ').toLowerCase(), hit = new Map(CATALOG[g].flatMap(s => s.items).map(i => [i, !q || txt(i).includes(q)]));
  const all = CATALOG[g].flatMap(s => s.items), first = (CATALOG[g].find(s => s.id === here) || CATALOG[g][3]).items.find(i => fits(i, c)); let cur = all.find(i => i.id === pick) || first; if (q && !hit.get(cur)) cur = all.find(i => hit.get(i) && fits(i, c)) || cur;
  const range = i => { const v = rowsOf(i, ctx, P).map(r => r.cost).filter(x => x != null); if (!v.length) return ''; const a = Math.min(...v), b = Math.max(...v), f = x => x < 0.1 ? +x.toFixed(2) : +x.toFixed(x < 10 ? 1 : 0); return f(a) === f(b) ? `${f(a)}` : `${f(a)}–${f(b)}`; };
  const matPic = i => { for (const r of rowsOf(i, ctx, P)) { const p = coinPic(g, r.n); if (p) return p; } return coinPic(g, title(i)); };
  const rows = rowsOf(cur, ctx, P), slots = [...SLOTS.filter(([s]) => s !== 'ring2' && slotClass(ch, s)).map(([s, vi, en]) => [s, s === 'ring' ? T('Nhẫn', 'Ring') : T(vi, en)]), ...JEWELS[g].map(n => [n, n])], hasT = rows.some(r => r.m || r.t);
  return h('div', { className: 'kho' }, h('header', { className: 'ihead' }, h('div', null, h('h1', null, T('Nguyên liệu', 'Materials')), h('p', { className: 'dim' }, T(`Đi từ trái sang phải theo trạng thái món đồ. Giá tính bằng ${unit(g)}. Bấm một nguyên liệu để xem nó làm gì, đi kèm gì, lấy ở đâu.`, `Left to right by item state. Prices in ${unit(g)}. Click a material to see what it does, what goes with it and where it comes from.`))),
      h('div', { className: 'acts' }, h('label', { className: 'inline' }, h('span', { className: 'dim' }, T('Cho', 'For')), h('select', { onchange: e => { kind = e.target.value || null; render(); } }, name && h('option', { value: '', selected: !kind }, name), slots.map(([v, n]) => h('option', { value: v, selected: name ? kind === v : v === (kind || S.slot || 'body') }, n)))),
        h('label', { className: 'inline' }, h('span', { className: 'dim' }, T('Tìm', 'Find')), h('input', { id: 'khofind', placeholder: T('Life, omen, alloy', 'Life, omen, alloy'), value: find, oninput: e => { find = e.target.value; const p = e.target.selectionStart; render(); const i = $('khofind'); i.focus(); i.setSelectionRange(p, p); } })))),
    h('div', { className: 'stages' }, CATALOG[g].map(s => h('section', { className: `stage ${s.id}` }, h('div', { className: 'sign' }, h('h2', null, L(s.n)), h('p', null, s.id === here ? T('Món vừa copy đang ở đây', 'Your item is here') : L(s.d))),
      s.items.map(i => h('button', { className: `mat${fits(i, c) ? '' : ' off'}${hit.get(i) ? '' : ' miss'}`, 'aria-pressed': String(i === cur), onclick: () => { pick = i.id; render(); document.querySelector('.detail').scrollIntoView({ block: 'nearest' }); } }, h('span', { className: 'mi' }, matPic(i) || ''), h('span', null, h('b', null, title(i)), h('i', { className: 'num' }, fits(i, c) ? range(i) : '')), h('small', null, fits(i, c) ? L(i.d) : T('Không dùng cho loại đồ này', 'Not for this item type'))))))),
    h('section', { className: 'detail' }, h('div', { className: 'about' }, h('h2', null, matPic(cur) || '', title(cur)), h('p', null, L(cur.full)), h('h3', null, T('Lấy ở đâu', 'Where to get it')), h('p', null, L(cur.from)),
        cur.pair && [h('h3', null, T('Omen đi kèm', 'Omens that go with it')), h('table', { className: 'mats' }, h('tbody', null, cur.pair.map(([n, t]) => h('tr', null, h('th', null, coinPic(g, n) || '', n), h('td', null, L(t)), h('td', { className: 'num r' }, quote(n, P[n], g))))))]),
      h('div', { className: 'table' }, h('h3', null, hasT ? T(`Từng loại, cho ${c === 'Body Armour' ? 'áo' : ctx.base.n}`, `Each kind, for ${ctx.base.n}`) : T('Giá', 'Price')), rows.length ? h('table', { className: 'mats' }, h('tbody', null, rows.map((r, i) => h('tr', { className: q && [r.n, ...(r.m || []), ...(r.m || []).map(line)].join(' ').toLowerCase().includes(q) ? 'found' : '' }, h('th', null, i && rows[i - 1].n === r.n && !r.q ? '' : [coinPic(g, r.n) || '', r.n === 'Bench' ? T('Bàn craft', 'Bench') : `${r.q > 1 ? `${r.q} × ` : ''}${r.n}`]), h('td', null, r.m ? r.m.map(x => line(x).replace(/ đến /g, '–')).join(', ') : r.t ? L(r.t) : ''), h('td', { className: 'num r' }, r.p ? pct(r.p) : i && rows[i - 1].n === r.n && !r.q ? '' : quote(r.n, r.cost, g)))))) : h('p', { className: 'dim' }, T('Không có loại nào dùng được cho đồ này.', 'Nothing here works on this item type.')))),
    h('details', { className: 'others' }, h('summary', null, T('Có giá trên chợ nhưng không dùng để craft trang bị', 'Traded, but not for crafting gear')), h('table', { className: 'mats' }, h('tbody', null, OTHER[g].map(([re, vi, en]) => { const N = Object.keys(P).filter(n => re.test(n)); return N.length ? h('tr', null, h('th', null, N.join(', ')), h('td', null, T(vi, en))) : null; })))));
}

// ---------- Làm món mới cho một ô ----------
const simCache = new Map();
function slotPage() {
  const ch = char(), g = ch.game, s = S.slot, cls = slotClass(ch, s); if (!cls) { page = 'item'; return itemPage(); }
  const bases = pickBases(G[g], ch, cls, s, 4), key = `${ch.id}${s}`, base = bases.find(b => b.n === S.base[key]) || bases[0], ilvl = S.ilvl[key] || Math.min(g === 'poe2' ? 82 : 86, Math.max(ch.level + 3, base.r.level || 1)), worn = ch.worn[s];
  const id = JSON.stringify([{ ...ch, worn: worn || '', name: '' }, s, base.n, ilvl, priceKey(g)]), done = simCache.get(id);
  if (!done) setTimeout(() => { if (simCache.has(id)) return; const ctx = new Ctx(G[g], full(ch), base, ilvl, prices(g), [], worn ? resOf(wornItem(ch, s)) : {}, gearOf(ch)[s]); simCache.set(id, { ctx, sim: simulate(ctx, 120), keep: g === 'poe2' ? keepList(ctx) : null }); if (page === 'slot') render(); }, 40);
  return h('div', { className: 'single' }, h('header', { className: 'ihead' }, h('div', null, h('h1', null, T(`${slotName(s)}: làm món mới`, `${slotName(s)}: craft a new one`)), h('p', { className: 'dim' }, T(`Cho ${ch.name}, ngân sách ${fmt(ch.budget, g)} một món`, `For ${ch.name}, budget ${fmt(ch.budget, g)} per item`))), h('div', { className: 'acts' }, worn && h('button', { onclick: () => open(worn, s) }, T('Xem món đang mặc', 'View equipped item')), h('button', { onclick: () => { kind = s; go('kho'); } }, T('Nguyên liệu cho ô này', 'Materials for this slot')))),
    h('div', { className: 'pick' }, h('div', { className: 'chips' }, bases.map(b => h('button', { 'aria-pressed': String(b === base), onclick: () => { S.base[key] = b.n; persist(); } }, b.n))), h('label', { className: 'inline' }, 'Item level', h('input', { type: 'number', min: 1, max: 100, value: ilvl, onchange: e => { S.ilvl[key] = Math.max(1, Math.min(100, +e.target.value || 1)); persist(); } }))),
    done ? [planBody(done, g, base, ilvl), forgeSlot(done.ctx, ilvl, again)] : h('p', { className: 'dim wait' }, T('Đang craft thử 120 lần...', 'Simulating 120 crafts...')));
}
function planBody({ ctx, sim, keep }, g, base, ilvl) {
  if (!sim) return h('p', { className: 'none' }, T('Ngân sách này chưa đủ để làm từ đầu. Tăng ngân sách ở phần Sửa nhân vật, hoặc mua món làm sẵn.', 'This budget is too low to craft from scratch. Raise it under Edit, or buy a finished item.'));
  const st = sim.start, names = F => F.slice(0, 9).map((e, i) => [i ? ', ' : '', famName(e), e.T < e.nT ? h('span', { className: 'dim' }, T(` bậc ${e.T} trở lên`, ` tier ${e.T}+`)) : '']), steps = [];
  const step = (use, title, ...body) => { steps.push(seg(steps.length ? 'raw' : 'hot', steps.length + 1, head([...(use || []).map(([n]) => coinPic(g, n, 'ci')).filter(Boolean), title], use && ctx.price(use[0][0]) != null ? fmt(use.reduce((a, [n, q]) => a + (ctx.price(n) || 0) * q, 0), g) : ''), ...body)); };
  step(null, T(`Lấy ${base.n} trắng, item level từ ${ilvl}`, `Get a white ${base.n}, item level ${ilvl} or higher`));
  if (keep) { step([[`${st.g1}Orb of Transmutation`, 1]], `${st.g1}Orb of Transmutation`, h('p', null, T('Đi tiếp khi ra: ', 'Continue on: '), names(keep.first), T('. Ra dòng khác thì bỏ.', '. Otherwise drop it.'))); step([[`${st.g2}Orb of Augmentation`, 1]], `${st.g2}Orb of Augmentation`, h('p', null, T('Giữ khi cả hai dòng đều thuộc: ', 'Keep when both are among: '), names(keep.both), '.')); }
  else step(st.m.use, useName(st.m.use), h('p', null, L([st.m.vi, st.m.en]), st.m.gives ? `: ${givesText(st.m.gives)}` : '', '. ', T(`Trung bình ${sim.tries.toFixed(0)} lần mới ra món đáng giữ.`, `Takes ${sim.tries.toFixed(0)} tries on average.`)));
  const list = sim.stages.filter(s => s.n >= (g === 'poe2' ? 1 : 2) && s.list.length), same = (a, b) => a.r === b.r && a.list[0].a.id === b.list[0].a.id && a.list[0].p > 0.9 && b.list[0].p > 0.9 && !a.list[0].a.sure;
  for (let i = 0; i < list.length; i++) { let j = i; while (list[j + 1] && same(list[i], list[j + 1])) j++; const s = list[i], top = s.list.filter(q => q.p >= 0.08);
    step(top[0].a.use, useName(top[0].a.use), h('p', null, s.r === 'M' ? T(`Khi đang Magic ${s.n} dòng`, `At Magic with ${s.n}`) : i === j ? T(`Khi đang Rare ${s.n} dòng`, `At Rare with ${s.n}`) : T(`Khi đang Rare ${s.n} đến ${list[j].n} dòng`, `At Rare with ${s.n} to ${list[j].n}`), top[0].a.gives ? [T(', chắc chắn có ', ', guarantees '), h('b', null, givesText(top[0].a.gives))] : '', '.'),
      top.slice(1).map(q => h('p', { className: 'alt' }, T('Có lúc nên dùng ', 'Sometimes '), h('b', null, useName(q.a.use)), q.a.gives ? ` (${givesText(q.a.gives)})` : '', T(`, khoảng ${pct(q.p)} số lần. Copy món đó, app sẽ nói rõ.`, `, about ${pct(q.p)} of the time. Copy the item and the app will tell you.`)))); i = j; }
  const R = bestRunes(ctx, prices(g));
  return [h('dl', { className: 'facts' }, [[T('Thường tốn', 'Typical cost'), fmt(sim.cost.p50, g)], [T('10 lần thì 9 lần dưới', '9 in 10 under'), fmt(sim.cost.p90, g)], [T('Số base cần', 'Bases needed'), Math.ceil(sim.tries)], [T('Chất lượng', 'Quality'), `${sim.score.p10.toFixed(0)}–${sim.score.p90.toFixed(0)}/100`]].map(([a, b]) => h('div', null, h('dt', null, a), h('dd', { className: 'num' }, b)))),
    h('div', { className: 'cols' }, h('section', null, h('h2', null, T('Làm theo thứ tự', 'In order')), h('ol', { className: 'blade full' }, steps)),
      h('section', { className: 'box' }, h('h2', null, T('Món hoàn hảo có gì', 'The ideal item')), h('p', { className: 'dim' }, T('Phần trăm là số món làm xong có dòng đó ở mức tốt.', 'Percentages show how often a finished item has it.')),
        h('ol', { className: 'ways ideal' }, ctx.ideal().map(e => { const f = sim.freq.find(x => x.m.g === e.g); return h('li', null, h('div', null, h('b', null, givesText(e.m)), h('p', { className: 'dim' }, e.s === 'P' ? 'prefix' : 'suffix')), h('div', { className: 'chance' }, h('b', { className: 'num' }, f ? pct(f.p) : '–'))); })),
        R.length > 0 && [h('h2', null, T('Rune nên gắn', 'Runes to socket')), h('ol', { className: 'ways ideal' }, R.map(q => h('li', null, h('div', null, h('b', null, q.r.n), h('p', { className: 'dim' }, q.r.x.map(line).join(', '))), h('div', { className: 'chance' }, h('span', { className: 'num dim' }, q.cost ? fmt(q.cost, g) : ''))))) ]))];
}

// ---------- Nhân vật ----------
function add(g) { const c = newCharacter(g, Object.keys(CLASSES[g])[0]); S.chars.push(c); S.cur = c.id; copied = null; page = 'char'; persist(); }
function fix(ch) { const w = weaponsFor(ch.game, ch.style); if (!w.includes(ch.weapon)) ch.weapon = w[0]; const o = needsOffhand(ch.weapon); if (!o) ch.offhand = 'none'; else if (o === 'Quiver') ch.offhand = 'Quiver'; else if (ch.offhand === 'Quiver') ch.offhand = 'none'; }
const CORE = ['life', 'lifePct', 'es', 'armour', 'evasion', 'fireRes', 'coldRes', 'lightRes', 'chaosRes', 'allRes', 'maxRes', 'ms', 'spirit', 'spiritPct', 'str', 'dex', 'int', 'allAttr', 'mana', 'manaRegen', 'lifeRegen', 'esRecharge', 'block', 'suppress', 'rarity', 'flask'];
function charPage() {
  const ch = char(), g = ch.game, set = (k, f = x => x) => e => { ch[k] = f(e.target.value); fix(ch); refresh(); persist(); }, sel = (k, opts, f) => h('select', { onchange: set(k, f) }, opts.map(([v, n]) => h('option', { value: v, selected: ch[k] === v }, n))), field = (n, el, tip) => h('label', null, h('span', null, n), el, tip && h('small', { className: 'dim' }, tip));
  const w = { ...weights(ch), ...defend(ch, G[g].foes, { mult: full(ch).mult }) }; for (const k of DEFEND) if (ch.want[k] != null) w[k] = LEVELS[ch.want[k]][2];
  const damage = Object.keys(STYLES[ch.style].k).filter(k => !CORE.includes(k) && w[k] > 0), skip = g === 'poe1' ? ['spirit', 'spiritPct', 'esRecharge'] : ['suppress', 'block'];
  const row = k => { const l = ch.want[k] ?? levelOf(w[k] || 0); return h('div', { className: `lv${ch.want[k] != null ? ' own' : ''}`, role: 'radiogroup', 'aria-label': keyName(k, S.lang) }, h('span', null, keyName(k, S.lang)), h('div', { className: 'blocks' }, LEVELS.map((q, i) => h('button', { role: 'radio', 'aria-checked': String(i === l), 'aria-label': L(q), title: L(q), className: i === 0 ? 'zero' : i <= l ? 'on' : '', onclick: () => { ch.want[k] = i; refresh(); persist(); } }, i ? '' : '✕'))), h('small', { className: 'dim' }, L(LEVELS[l]))); };
  const byNeed = (a, b) => (ch.want[b] ?? levelOf(w[b] || 0)) - (ch.want[a] ?? levelOf(w[a] || 0)) || (w[b] || 0) - (w[a] || 0);
  return h('div', { className: 'single' }, h('header', { className: 'ihead' }, h('div', null, h('h1', null, T('Nhân vật', 'Character')), h('p', { className: 'dim' }, T('App chấm mọi món đồ theo phần này.', 'Every item is judged by these settings.'))), h('div', { className: 'acts' }, h('button', { onclick: () => go('chars') }, T('Tất cả nhân vật', 'All characters')), h('button', { className: 'main', onclick: () => go('me') }, T('Xong', 'Done')))),
    h('div', { className: 'form' }, field(T('Tên', 'Name'), h('input', { value: ch.name, onchange: set('name', x => x.trim().slice(0, 40) || ch.cls) })), field('Class', h('select', { onchange: e => { const n = newCharacter(g, e.target.value); Object.assign(ch, { cls: n.cls, name: ch.name === ch.cls ? n.cls : ch.name, style: n.style, def: n.def, weapon: n.weapon, offhand: n.offhand }); refresh(); persist(); } }, Object.keys(CLASSES[g]).map(c => h('option', { value: c, selected: c === ch.cls }, c)))),
      field(T('Gây damage bằng', 'Deals damage with'), sel('style', Object.entries(STYLES).filter(([, s]) => !s.only || s.only === g).map(([k, s]) => [k, L(s.n)]))), field(T('Loại giáp', 'Armour type'), sel('def', Object.entries(DEFENCES).map(([k, d]) => [k, d[0]]))),
      field(T('Vũ khí', 'Weapon'), sel('weapon', weaponsFor(g, ch.style).map(x => [x, WEAPONS[g][x]]))), needsOffhand(ch.weapon) && field(T('Tay trái', 'Off-hand'), sel('offhand', Object.entries(OFFHANDS[g]).filter(([k]) => needsOffhand(ch.weapon) === 'Quiver' ? k === 'Quiver' : k !== 'Quiver'))),
      field(T('Level', 'Level'), h('input', { type: 'number', min: 1, max: 100, value: ch.level, onchange: e => { setLevel(ch, e.target.value); refresh(); persist(); } })), field(T(`Ngân sách một món (${unit(g)})`, `Budget per item (${unit(g)})`), h('input', { type: 'number', min: 1, value: ch.budget, onchange: e => { ch.ownBudget = true; ch.budget = Math.max(1, +e.target.value || 1); refresh(); persist(); } }), ch.ownBudget ? h('button', { className: 'link', onclick: () => { ch.ownBudget = false; setLevel(ch, ch.level); refresh(); persist(); } }, T('Để app tính theo level', 'Let the app follow your level')) : T(`App tính theo level. 1 Divine = ${priceSnap(g).divine} ${unit(g)}`, `Follows your level. 1 Divine = ${priceSnap(g).divine} ${unit(g)}`)),
      field(T('Ưu tiên chung', 'Overall priority'), sel('safety', [['hc', T('Sống sót, cho Hardcore', 'Survival, for Hardcore')], ['mid', T('Cân bằng', 'Balanced')], ['dmg', 'Damage']]))),
    h('div', { className: 'sec' }, h('h2', null, T('Nhập từ Path of Building', 'Import from Path of Building')), pasteCode(m => { message = m; refresh(); persist(); }, 1)),
    h('h2', { className: 'sec' }, T('Dòng nào quan trọng', 'What matters')), h('p', { className: 'dim' }, T('App đã điền sẵn theo kiểu chơi. Bấm vào khối để đổi mức. Chỉ số bạn nhập ở bên trái cũng được tính vào.', 'Filled in from your build. Click a block to change the level. The stats you entered on the left count too.'), Object.keys(ch.want).length > 0 && h('button', { className: 'small', onclick: () => { ch.want = {}; refresh(); persist(); } }, T('Trả về mặc định', 'Reset'))),
    h('div', { className: 'levels' }, h('div', null, h('h3', null, T('Phòng thủ và tiện ích', 'Defence and utility')), CORE.filter(k => !skip.includes(k)).sort(byNeed).map(row)), h('div', null, h('h3', null, 'Damage'), damage.sort(byNeed).slice(0, 26).map(row))));
}

// ---------- Cài đặt ----------
function settingsPage() {
  const g = char().game, sn = priceSnap(g), P = prices(g), names = Object.keys(P).filter(n => n.toLowerCase().includes(filter.toLowerCase())).sort();
  return h('div', { className: 'single' }, h('header', { className: 'ihead' }, h('div', null, h('h1', null, T('Cài đặt', 'Settings')))), h('section', { className: 'set' }, h('h2', null, T('Ngôn ngữ', 'Language')), h('div', { className: 'taste', role: 'group', 'aria-label': T('Ngôn ngữ', 'Language') }, LANGS.map(([k, n]) => h('button', { 'aria-pressed': String(k === langNow()), onclick: () => { speak(k); persist(); } }, n)))),
    HOST && h('section', { className: 'set' }, h('h2', null, T('Bảng cạnh chuột', 'Cursor panel')), h('label', { className: 'inline' }, h('input', { type: 'checkbox', checked: !!S.watch, onchange: e => { S.watch = e.target.checked; api('watch', { method: 'POST', body: String(S.watch) }); persist(); } }), T('Hiện bảng mỗi khi tôi copy một món đồ', 'Show the panel whenever I copy an item')), h('p', { className: 'dim' }, T('Để game ở Windowed Fullscreen. Cửa sổ này có thể thu nhỏ, nhưng đừng đóng.', 'Set the game to Windowed Fullscreen. You can minimise this window, but keep it running.'))),
    updateSettings({ redraw: quietly, persist, fail: sorry }),
    h('section', { className: 'set' }, h('h2', null, T(`Giá ${sn.league}`, `${sn.league} prices`)), h('p', { className: 'dim' }, T(`${sn.official ? `Orb, omen, essence, rune: giao dịch thật trên Currency Exchange do GGG công bố, tới ${clock(priceTime(g))}, tự cập nhật mỗi giờ. Unique: poe.ninja.` : `Lấy ${clock(priceTime(g))} theo giờ máy bạn, nguồn poe.ninja.`} 1 Divine = ${sn.divine} ${unit(g)}.`, `${sn.official ? `Orbs, omens, essences, runes: real Currency Exchange trades published by GGG, up to ${clock(priceTime(g))}, updated every hour. Uniques: poe.ninja.` : `Taken ${clock(priceTime(g))} (your local time) from poe.ninja.`} 1 Divine = ${sn.divine} ${unit(g)}.`)), h('div', { className: 'inline' }, h('button', { disabled: !!busy, onclick: () => work(T('Đang lấy giá', 'Fetching prices'), updatePrices) }, T('Lấy giá mới', 'Update prices')), h('input', { id: 'find', placeholder: T('Tìm orb, essence, omen, rune', 'Find an orb, essence, omen, rune'), value: filter, oninput: e => { filter = e.target.value; const p = e.target.selectionStart; render(); const i = $('find'); i.focus(); i.setSelectionRange(p, p); } })),
      h('table', { className: 'plist' }, h('tbody', null, names.slice(0, filter ? 40 : 12).map(n => h('tr', null, h('td', null, n === 'Base' ? T('Một base trắng', 'One white base') : n === 'Bench' ? T('Một lần Crafting Bench', 'One bench craft') : n, S.custom[g][n] != null ? h('span', { className: 'dim' }, T(' bạn đã sửa', ' edited')) : isGuess(sn, n) ? h('span', { className: 'warn' }, T(' ước tính, nên sửa', ' estimate')) : ''), h('td', null, h('input', { type: 'number', step: 'any', min: 0, value: +P[n].toPrecision(3), 'aria-label': n, onchange: e => { if (e.target.value === '') delete S.custom[g][n]; else S.custom[g][n] = Math.max(0, +e.target.value); simCache.clear(); khoCache.clear(); refresh(); persist(); } })), h('td', { className: 'dim' }, unit(g))))))),
    h('section', { className: 'set' }, h('h2', null, T('Path of Building trong app', 'Path of Building inside the app')), Object.keys(GAMES).map(k => h('p', { className: 'dim' }, `${k === 'poe2' ? 'PoE2' : 'PoE1'}: ${T('bản', 'version')} ${pobVersion(k)}, ${T('ngày', 'dated')} ${G[k].data.meta.date}, ${G[k].data.mods.length} ${T('dòng mod', 'modifiers')}, ${G[k].data.bases.length} base`)), h('p', { className: 'dim' }, HOST ? T('Có bản Path of Building mới thì app tự nhận trong khoảng nửa ngày: bộ máy tính, cây passive, mod, gem, quái cùng đổi một lượt. Gói mới phải ra đúng số của Path of Building gốc mới được phát.', 'When Path of Building updates, the app takes it within about half a day: engine, passive tree, modifiers, gems and monsters together. A new package is only published after its numbers match the original Path of Building.') : T('Bản web không tự cập nhật. Bản Windows thì có.', 'The web version does not update by itself. The Windows app does.')), HOST && h('button', { disabled: !!busy, onclick: () => work(T('Đang kiểm bản mới', 'Checking for updates'), updatePob) }, T('Kiểm bản mới ngay', 'Check now')),
      h('p', { className: 'dim' }, T('Tỉ lệ PoE1 là số thật trong game. PoE2 không công bố tỉ lệ nên dùng ước tính của cộng đồng: tin thứ tự các cách hơn là con số lẻ.', 'PoE1 odds are real in-game weights. PoE2 does not publish them, so community estimates are used: trust the ranking more than the digits.'))));
}
async function updatePrices() {
  const r = HOST ? await api('prices') : await fetch(PRICE_FILE); if (!r.ok) throw new Error(`GitHub ${r.status}`);
  const j = await r.json(); for (const g of Object.keys(GAMES)) if (j[g]?.p && j[g].divine > 0) S.prices[g] = j[g];
  await freshMarket().catch(() => {}); simCache.clear(); khoCache.clear(); refresh(); return T('Đã có giá mới', 'Prices updated');
}
/* Giá Currency Exchange: GGG công bố mỗi giờ. Thiếu nhiều giờ, hay vừa sang mùa mới, thì lấy bản gom sẵn trên GitHub trước; phần còn thiếu lấy thẳng từ GGG, từng giờ một. */
let trading = false;
async function freshMarket() {
  if (!HOST || trading) return false; trading = true; let got = 0;
  try {
    const GS = Object.keys(GAMES), M = g => markets()?.[g], off = g => !M(g) || M(g).league !== paper(g).league, late = g => off(g) || missing(M(g), Date.now() / 1000, 24).length > 5;
    if (GS.some(late)) { const j = await api('market?new=1').then(r => r.json()).catch(() => null); for (const g of GS) if (j?.[g]?.names && (off(g) ? j[g].league === paper(g).league : lastHour(j[g]) > lastHour(M(g)))) { setMarket(g, j[g]); got++; } }
    for (const g of GS) if (!off(g)) for (const t of missing(M(g), Date.now() / 1000, 24).reverse()) { const r = await fetch(`api/exchange?game=${g}&hour=${t}`); if (r.status === 404) break; if (!r.ok) throw new Error(await r.text()); take(M(g), t, await r.json()); got++; await new Promise(f => setTimeout(f, 300)); }
    return got > 0;
  } finally { trading = false; if (got) keepMarket(); }
}
/** Sang giờ mới thì lấy thêm giờ vừa xong. Đang gõ dở thì chỉ đổi số, không vẽ lại trang. */
async function tickMarket() { try { if (!await freshMarket()) return; } catch (e) { console.warn(e.message); return; } simCache.clear(); khoCache.clear(); refresh(); cast(); if (!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) keep(); }
/** App tự kiểm mỗi 6 giờ; nút này kiểm ngay. */
async function updatePob() { const r = await api('pob', { method: 'POST', body: '' }); return takePob(await r.json()) || T('Đang dùng bản mới nhất đã qua kiểm', 'You have the newest checked version'); }
/** Vừa nhận gói Path of Building mới: nạp lại dữ liệu mod, gem, quái và bộ máy. Không cần mở lại app. */
function takePob(got) {
  const L = Object.entries(got).map(([g, v]) => `${g === 'poe2' ? 'PoE2' : 'PoE1'} ${v}`); if (!L.length) return ''; persist(); setTimeout(() => location.reload(), 2500); return T(`Đã nhận Path of Building mới: ${L.join(', ')}. App nạp lại sau giây lát.`, `New Path of Building received: ${L.join(', ')}. Reloading in a moment.`);
}
async function work(label, fn) { busy = label; message = ''; render(); try { message = await fn(); save(); } catch (e) { message = T(`Không làm được: ${told(e)}. Dữ liệu cũ vẫn dùng bình thường.`, `Failed: ${told(e)}. Previous data is still used.`); } busy = ''; render(); }
/** Giá cũ hơn 3 giờ thì tự lấy bảng mới; mất mạng thì vẫn dùng giá đang có. */
async function freshPrices() {
  const age = Math.min(...Object.keys(GAMES).map(g => new Date(paper(g).date.replace(' UTC', 'Z').replace(' ', 'T')))); if (Date.now() - age < 3 * 36e5) return;
  try { await updatePrices(); save(); keep(); } catch { /* góc trên vẫn ghi giờ của bảng giá đang dùng */ }
}
/** Đang gõ dở thì không vẽ lại, để khỏi mất chữ. */
const quietly = () => { if (!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') || document.activeElement.type === 'checkbox') keep(); };
const sorry = e => { message = T(`Không làm được: ${told(e)}.`, `Failed: ${told(e)}.`); keep(); };
/** Có bản mới thì tải ngầm. Hỏi lúc mở app, mỗi nửa giờ, và khi quay lại cửa sổ sau một lúc. */
async function checkVersion() { await look(quietly); const v = risen(); if (v) { message = T(`Đã lên bản ${v}. Có gì mới: xem ở trang Cài đặt.`, `Now on version ${v}. See what changed under Settings.`); keep(); const m = message; setTimeout(() => { if (message === m) { message = ''; quietly(); } }, 15000); } if (U.have) save(); }

onRedraw(keep);
await load(); await ready(); page = 'me';
/* Bộ máy báo tiến độ dồn dập: vẽ lại tối đa 3 lần mỗi giây, và không vẽ khi người chơi đang kéo vạch hay gõ */
let due = 0; onEngine(why => { if (why !== 'load') cast(); if (why === 'done') lifted(char(), 0); if (why === 'done') { simCache.clear(); khoCache.clear(); refresh(); if (page === 'tips') keep(); } if (page !== 'me') return; clearTimeout(due); const hold = why === 'scan' || why === 'load' || why === 'tree'; due = setTimeout(() => { if (page !== 'me' || document.activeElement?.tagName === 'TEXTAREA' && document.activeElement.value || $('view').querySelector('.curve:active, .tmap:active, input[type=range]:active')) return; keep(); }, hold ? 330 : 0); });
serve(async (text, what) => { if (what === 'sell') { const d = analyse(text); return d && !d.error ? sellSoon(d) : null; } if (looksLikeMap(text)) { setMap(text); if (page === 'map') keep(); return mapSummary(text); } const d = analyse(text); if (!d || d.error || d.mine || !d.slot) return null; return tryOn(d); });
render(); freshPrices().then(tickMarket); checkVersion(); setInterval(checkVersion, 30 * 6e4); addEventListener('focus', () => { if (Date.now() - U.at > 10 * 6e4) checkVersion(); }); setInterval(freshPrices, 30 * 6e4); setInterval(tickMarket, (4 + Math.random() * 2) * 6e4); // lệch nhau vài phút để mọi máy không cùng hỏi GGG một lúc
if (S.watch) api('watch', { method: 'POST', body: 'true' }).catch(() => {});
/** Log của game: đổi khu, lên level, chết. Đang gõ dở thì không vẽ lại để khỏi mất chữ. */
function onLog(e) { const r = fromLog(e); if (!r && e.kind !== 'state') return; if (r) save(); if (r === 'level') lifted(S.chars.find(c => c.game === e.game && c.ign === e.name) || char(), e.level); if (!e.old && (r === 'zone' || r === 'level') && char().game === e.game) { const p = pulseOf(r, char()); if (p) pulse = p.k === 'zone' && S.log.note === false ? { ...p, title: null } : p; } if (r || e.kind === 'zone') cast(); if (r === 'death') { copied = null; page = 'live'; } refresh(); if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') && r !== 'death') return; if (r === 'death') render(); else keep(); }
listen({ ninja: e => { if (onNinja(e)) keep(); }, code: async d => { await code(d.text, d.page); api('window', { method: 'POST', body: 'main' }).catch(() => {}); }, game: onGame, update: progress, shot: d => onShot(d, cast), dock: d => { if (d.side) { S.dock = { ...dockOf(), side: d.side, y: d.y }; save(); if (page === 'near') keep(); cast(); } }, pob: got => { message = takePob(got); render(); }, item: async t => { try { if (page !== 'pob' || !await deskItem(t)) open(t); } catch (e) { console.error(e); } }, state: async () => { await load(); refresh(); keep(); }, market: async () => { await loadMarket(); refresh(); keep(); }, log: onLog });
if (HOST && S.log.on) api('log', { method: 'POST', body: JSON.stringify(S.log) }).catch(() => {});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && page === 'me' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && shutPane()) keep(); });
document.addEventListener('paste', e => { if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return; const t = e.clipboardData.getData('text'); if (/^Rarity:/m.test(t) || looksLikeCode(t)) { e.preventDefault(); open(t); } });
window.tempersmith = { open, go, ninja: e => { if (onNinja(e)) keep(); }, code, deskRun, state: () => S, persist, log: onLog };
applyDock(); cast(); if (HOST && lootOf().on) setTimeout(() => wakeEyes(char().game)?.catch(() => {}), 4000); document.body.dataset.ready = '1';
