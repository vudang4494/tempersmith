import { dataFiles, buildData, GAMES, rawUrl } from './build-data.js';
import { Ctx, Game, pickBases } from './core.js';
import { isPenalty, keyName, keysOf, template, viLine } from './keys.js';
import { parseItem, toState } from './parse.js';
import { GOOD, keepList, linePlan, restartValue, simulate } from './planner.js';
import { isGuess, PRICE_FILE, table } from './prices.js';
import { CLASSES, DEFENCES, OFFHANDS, SLOTS, STYLES, WEAPONS, needsOffhand, newCharacter, slotClass, weaponsFor } from './profiles.js';
import { poe1 } from './rules-poe1.js';
import { poe2 } from './rules-poe2.js';

const $ = id => document.getElementById(id), RULES = { poe1, poe2 }, HOST = !!window.TEMPERSMITH;
const T = (vi, en) => S.lang === 'vi' ? vi : en, L = a => S.lang === 'vi' ? a[0] : a[1];
const h = (tag, props, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); } e.append(...kids.flat(9).filter(k => k != null && k !== false).map(k => k.nodeType ? k : String(k))); return e; };

// ---------- Trạng thái lưu lại ----------
const DEFAULT = { lang: 'vi', tab: 'item', chars: [], cur: null, slot: 'body', prices: {}, custom: { poe1: {}, poe2: {} }, watch: null, ilvl: {}, base: {} };
let S = structuredClone(DEFAULT), G = {}, snap = null, item = null, wantFam = null, busy = '', message = '';
async function api(path, opt) { const r = await fetch(`api/${path}`, opt); if (!r.ok) throw new Error((await r.text()).slice(0, 200) || r.status); return r; }
async function load() {
  let raw = null; try { raw = HOST ? await (await api('state')).json() : JSON.parse(localStorage.getItem('tempersmith') || 'null'); } catch { /* lần đầu chạy */ }
  if (raw) S = { ...structuredClone(DEFAULT), ...raw };
}
let saveTimer; function save() { clearTimeout(saveTimer); saveTimer = setTimeout(() => { const j = JSON.stringify(S); if (HOST) api('state', { method: 'POST', body: j }).catch(e => { message = e.message; }); else try { localStorage.setItem('tempersmith', j); } catch { /* trình duyệt chặn lưu */ } }, 300); }

const char = () => S.chars.find(c => c.id === S.cur) || S.chars[0];
const priceSnap = g => S.prices[g]?.date > snap[g].date ? S.prices[g] : snap[g], prices = g => table(priceSnap(g), G[g].data, S.custom[g]);
const fmt = (x, g) => { if (!Number.isFinite(x)) return '?'; const d = priceSnap(g).divine, u = g === 'poe2' ? 'Exalted' : 'Chaos'; return x >= d ? `${+(x / d).toFixed(x / d < 10 ? 1 : 0)} Divine` : `${x < 0.01 ? '< 0.01' : +x.toFixed(x < 10 ? 2 : 0)} ${u}`; };
const pct = p => p >= 0.995 ? '100%' : p < 0.001 ? '< 0.1%' : `${(p * 100).toFixed(p < 0.1 ? 1 : 0)}%`;
const STOPS = [[75, 127, 168], [138, 95, 160], [181, 104, 60], [224, 166, 58], [243, 224, 160]];
const heat = x => { x = Math.max(0, Math.min(1, x)) * 4; const i = Math.min(3, Math.floor(x)), f = x - i; return `rgb(${STOPS[i].map((c, k) => Math.round(c + (STOPS[i + 1][k] - c) * f)).join()})`; };
const useName = a => a.use.map(([n, q]) => `${q > 1 ? `${q} × ` : ''}${n === 'Bench' ? T('Crafting bench', 'Crafting bench') : n}`).join(' + ');
const line = x => S.lang === 'vi' && viLine(x) ? viLine(x) : x;
const modText = m => (m.txt || m.m.x).map(x => line(x.replace(/(\d)\([^)]*\)/g, '$1'))).join('; '), modEn = m => (m.txt || m.m.x).map(x => x.replace(/(\d)\([^)]*\)/g, '$1')).join(' / ');
const PLAIN = ['es', 'armour', 'evasion'];
const keepNames = L => L.slice(0, 10).map(e => `${famName(e)}${e.T < e.nT ? ` (${T('bậc', 'tier')} ${e.T}${T(' trở lên', ' or better')})` : ''}`).join(', ') + (L.length > 10 ? T(' và vài dòng yếu hơn', ' and a few weaker ones') : '');
const famName = e => [...new Set(e.m.x.flatMap(x => keysOf(x).map(k => `${PLAIN.includes(k) && /% increased/.test(x) ? '% ' : ''}${keyName(k, S.lang)}`)))].join(' + ') || e.m.x[0];

// ---------- Phân tích món đồ ----------
function analyse(text) {
  const it = parseItem(text, G, char().game); if (!it) return false;
  item = { it, text }; wantFam = null; if (it.error) return true;
  const ch = S.chars.find(c => c.game === it.game && c.id === S.cur) || S.chars.find(c => c.game === it.game);
  if (!ch) { const c = newCharacter(it.game, Object.keys(CLASSES[it.game])[0]); S.chars.push(c); item.ch = c; } else item.ch = ch;
  item.blocked = it.flags.find(f => ['corrupted', 'mirrored', 'sanctified', 'split', 'unidentified'].includes(f)) || (it.rarity === 'Unique' && 'unique');
  item.ctx = new Ctx(G[it.game], item.ch, it.base, it.ilvl || 1, prices(it.game), it.influences); Object.assign(item, toState(item.ctx, it));
  item.plan = item.blocked ? null : linePlan(item.ctx, item.st);
  return true;
}
function open(text) { try { if (!analyse(text)) return; S.tab = 'item'; } catch (e) { item = { failed: e.message }; } render(); save(); }

const BLOCK = { corrupted: ['Đồ đã Corrupted, orb thường không dùng được nữa', 'Corrupted: normal orbs no longer work'], mirrored: ['Đồ Mirrored, không craft được', 'Mirrored: cannot be crafted'], sanctified: ['Đồ Sanctified, không craft được nữa', 'Sanctified: cannot be crafted'], split: ['Đồ đã Split', 'Split item'],
  unidentified: ['Đồ chưa Identify, hãy dùng Scroll of Wisdom rồi copy lại', 'Unidentified: use a Scroll of Wisdom, then copy again'], unique: ['Đồ Unique: orb thêm hoặc đổi dòng không có tác dụng', 'Unique: modifier orbs have no effect'] };

function verdict(x) {
  if (x.blocked) return h('div', { className: 'verdict stop' }, h('h2', null, L(BLOCK[x.blocked])));
  const { ctx, st } = x, g = x.it.game, a = ctx.best(st), stop = st.r === 'R' ? ctx.sum(st) : -1e9, W = st.r === 'N' ? -1e9 : (x.W ??= restartValue(ctx)), here = Math.max(a ? a.q : -1e9, stop);
  if (here < W - 1) return h('div', { className: 'verdict drop' }, h('h2', null, T('Nên bỏ món này, làm món mới có lợi hơn', 'Drop this one, a fresh item is better')), h('p', { className: 'dim' }, T(`Đi tiếp món này trung bình được ${here.toFixed(0)} điểm sau khi trừ chi phí, làm món mới được ${W.toFixed(0)}.`, `Continuing averages ${here.toFixed(0)} points after costs, starting over ${W.toFixed(0)}.`), a ? T(` Nếu vẫn muốn giữ: ${useName(a)}.`, ` If you keep it anyway: ${useName(a)}.`) : ''));
  if (!a || a.q <= stop + 0.05) return h('div', { className: 'verdict stop' }, h('h2', null, T('Dừng ở đây', 'Stop here')), h('p', { className: 'dim' }, T('Mọi bước tiếp theo đều tốn hơn phần nhận được, với ngân sách bạn đặt.', 'Every next step costs more than it returns at your budget.')));
  const goods = x.plan.steps[0]?.good;
  return h('div', { className: 'verdict' }, h('h2', null, T('Bước tiếp theo: ', 'Next step: '), useName(a)), h('p', null, L([a.vi, a.en]), a.gives ? h('b', null, `: ${a.gives.x.map(line).join('; ')}`) : '', '. ', h('span', { className: 'num' }, T(`Giá ${fmt(a.cost, g)}`, `Costs ${fmt(a.cost, g)}`)), a.sure || goods == null ? '' : T(`, ${pct(goods)} ra dòng tốt`, `, ${pct(goods)} for a good modifier`), '.'), risk(ctx, a));
}
function risk(ctx, a) {
  if (a.all) return h('p', { className: 'warn' }, T('Đập lại toàn bộ: mọi dòng hiện có sẽ mất.', 'Rerolls everything: all current modifiers are lost.'));
  const bad = (a.rm || []).filter(r => r.m.sc >= GOOD); if (!bad.length) return null;
  return h('p', { className: 'warn' }, T('Có thể mất: ', 'May remove: '), bad.map(r => `${modText(r.m)} (${pct(r.p)})`).join('; '));
}

function slots(x) {
  const { ctx, st } = x, caps = ctx.game.rules.caps('R', ctx.base), steps = [...(x.plan?.steps || [])], col = s => {
    const have = st.mods.filter(m => m.s === s), free = Math.max(0, caps[s] - have.length), mine = steps.filter(p => (p.adds || []).some(m => m.s === s) && !(p.a.rm && !p.adds?.length)).slice(0, free);
    return h('div', null, h('h3', null, s === 'P' ? 'Prefix' : 'Suffix', h('span', { className: 'dim' }, ` ${have.length}/${caps[s]}`)),
      have.map(m => h('div', { className: 'slot', style: `--heat:${m.sc < 1 ? '#55646c' : heat(m.sc / 20)}` }, h('span', { className: 'meta num' }, m.T ? T(`bậc ${m.T}/${m.nT}`, `tier ${m.T}/${m.nT}`) : '', m.fr ? ' Fractured' : '', m.de ? ' Desecrated' : '', m.cr ? T(' craft', ' crafted') : ''), h('b', null, modText(m)), S.lang === 'vi' && h('div', { className: 'en full' }, modEn(m)), m.sc < 1 && h('div', { className: 'dim full' }, T('Nhân vật này không cần', 'Not useful for this character')))),
      Array.from({ length: free }, (_, i) => { const p = mine[i]; if (!p) return h('div', { className: 'slot open dim' }, T('Còn trống', 'Open'));
        return h('div', { className: `slot open${p === x.plan.steps[0] ? ' next' : ''}` }, h('span', { className: 'meta num' }, fmt(p.a.cost, x.it.game)), h('div', { className: 'how' }, T(`Dòng ${p.n + 1}: `, `Mod ${p.n + 1}: `), useName(p.a)),
          p.a.sure ? h('div', null, T('Chắc chắn: ', 'Guaranteed: '), h('b', null, p.a.gives.x.map(line).join('; '))) : h('div', null, p.hits.filter(q => q.e.s === s || p.hits.length < 2).slice(0, 3).map((q, k) => [k ? ', ' : '', famName(q.e), ' ', h('b', { className: 'num' }, pct(q.p))]))); }));
  };
  return h('div', { className: 'slots' }, col('P'), col('S'));
}

function odds(p) { return [h('span', { className: 'odds num' }, pct(p)), h('span', { className: 'bar' }, h('i', { style: `width:${Math.max(1, p * 100)}%;background:${heat(p)}` }))]; }
function wantSection(x) {
  const { ctx, st } = x, g = x.it.game, W = ctx.wants(st, 10), cur = W.find(w => w.e.f === wantFam) || W.find(w => w.open) || W[0]; if (!cur) return null;
  const ways = ctx.waysFor(st, cur.e.f), top = ctx.all.filter(e => e.f === cur.e.f && e.l <= ctx.ilvl).sort((a, b) => b.l - a.l)[0];
  return h('section', { className: 'full' }, h('h2', null, T('Muốn thêm dòng nào?', 'Which modifier do you want?')), h('p', { className: 'dim' }, T('Xếp theo độ quan trọng với nhân vật của bạn. Cách tốt nhất đứng đầu bảng, đã tính cả giá lẫn mức roll.', 'Ordered by importance for your character. The best method is first, counting cost and roll quality.')),
    h('div', { className: 'chips' }, W.map(w => h('button', { 'aria-pressed': String(w === cur), onclick: () => { wantFam = w.e.f; render(); } }, famName(w.e)))),
    h('p', null, T('Bậc cao nhất ở item level này: ', 'Best tier at this item level: '), h('b', null, top.m.x.map(line).join('; ')), T(`. Đây là ${cur.e.s === 'P' ? 'prefix' : 'suffix'}${cur.open ? '' : ', hiện đã hết chỗ nên phải xoá bớt một dòng cùng loại'}.`, `. This is a ${cur.e.s === 'P' ? 'prefix' : 'suffix'}${cur.open ? '' : '; that side is full, so one must be removed first'}.`)),
    ways.length && h('p', { className: 'dim' }, T('Cột cuối dùng để so các cách với nhau. Món đồ hết ô trống trước khi thử đủ số lần, nên đó không phải tổng tiền sẽ tốn.', 'The last column compares methods. An item runs out of open slots first, so it is not a total you will spend.')),
    ways.length ? h('div', { className: 'scroll' }, h('table', null, h('thead', null, h('tr', null, h('th', null, T('Dùng', 'Use')), h('th', null, T('Tỉ lệ ra mỗi lần', 'Chance per use')), h('th', { className: 'r' }, T('Giá một lần', 'Cost per use')), h('th', { className: 'r' }, T('Giá ÷ tỉ lệ', 'Cost ÷ chance')))),
      h('tbody', null, ways.slice(0, 8).map(w => h('tr', null, h('td', null, h('b', null, useName(w)), h('div', { className: 'en' }, L([w.vi, w.en]), w.gives ? `: ${w.gives.x.map(line).join('; ')}` : ''), risk(ctx, w)), h('td', null, odds(w.chance)), h('td', { className: 'r num' }, w.priced ? fmt(w.cost, g) : T('chưa có giá', 'no price')), h('td', { className: 'r num' }, w.priced ? fmt(w.per, g) : '–')))))) : h('p', { className: 'dim' }, T('Không có cách nào ra dòng này ở trạng thái hiện tại.', 'No way to get this modifier from here.')));
}
/** Bản rút gọn cho bảng nổi: muốn dòng nào thì dùng gì. */
function quickWants(x) {
  const { ctx, st } = x, g = x.it.game, rows = ctx.wants(st, 6).filter(w => w.open).map(w => [w, ctx.waysFor(st, w.e.f)[0]]).filter(([, w]) => w?.priced && !w.all).slice(0, 4);
  return rows.length ? h('table', { className: 'compact' }, h('tbody', null, rows.map(([w, a]) => h('tr', null, h('td', null, T('Muốn ', 'For '), h('b', null, famName(w.e))), h('td', null, useName(a)), h('td', { className: 'r num' }, h('b', null, pct(a.chance))), h('td', { className: 'r num' }, fmt(a.cost, g)))))) : null;
}
function actionSection(x) {
  const { ctx, st } = x, g = x.it.game, all = ctx.actions(st), seen = new Set(), base = a => a.use[a.use.length - 1][0], priced = all.filter(a => a.priced && !seen.has(base(a)) && seen.add(base(a))).slice(0, 7), extra = all.filter(a => !a.priced && a.net > 0.5).slice(0, 3);
  const row = a => h('tr', null, h('td', null, h('b', null, useName(a)), h('div', { className: 'en' }, L([a.vi, a.en]), a.gives ? `: ${a.gives.x.map(line).join('; ')}` : ''), risk(ctx, a)), h('td', { className: 'r num' }, a.ev.toFixed(0)), h('td', { className: 'r num' }, a.priced ? fmt(a.cost, g) : T('chưa có giá', 'no price')));
  return h('section', { className: 'full' }, h('h2', null, T('So các bước có thể làm ngay', 'Compare what you can do now')), h('p', { className: 'dim' }, T(`Món này đang được ${ctx.sum(st).toFixed(0)}/100 điểm. 100 điểm là đủ 6 dòng hợp nhất, bậc cao nhất.`, `This item scores ${ctx.sum(st).toFixed(0)}/100. 100 means six ideal top-tier modifiers.`)),
    h('div', { className: 'scroll' }, h('table', null, h('thead', null, h('tr', null, h('th', null, T('Bước', 'Step')), h('th', { className: 'r' }, T('Điểm cuối dự kiến', 'Expected final score')), h('th', { className: 'r' }, T('Giá', 'Cost')))), h('tbody', null, priced.map(row)), extra.length ? h('tbody', null, h('tr', null, h('td', { colSpan: 3, className: 'dim' }, T('Nếu bạn có sẵn nguyên liệu của league', 'If you already have league materials'))), extra.map(row)) : null)));
}

function itemView() {
  if (item?.failed) return [h('p', { className: 'warn' }, T('Không đọc được món này: ', 'Could not read this item: '), item.failed)];
  if (!item) return [consent(), h('div', { className: 'empty' }, h('h1', null, T('Đặt chuột lên món đồ trong game rồi bấm Ctrl+C', 'Point at an item in game and press Ctrl+C')), h('p', null, T('Bảng gợi ý hiện ngay cạnh chuột: dòng nào nên thêm trước, dùng orb hay essence gì, tỉ lệ ra bao nhiêu và tốn bao nhiêu.', 'The panel opens next to your cursor: which modifier to add next, what to use, the odds and the cost.')),
    h('p', { className: 'dim', style: 'margin:.8rem 0' }, T('Bấm ', 'Press '), h('kbd', null, 'Ctrl+Alt+C'), T(' để game ghi thêm bậc và loại dòng, app sẽ đọc chính xác hơn.', ' to include tiers and affix types for an exact read.')), h('div', { className: 'row' }, h('button', { className: 'main', onclick: () => open(SAMPLE[char().game]) }, T('Xem thử với món mẫu', 'Try a sample item')))), paste()];
  if (item.it.error) return [h('p', { className: 'warn' }, T(`Chưa biết base "${item.it.name}". App hỗ trợ vũ khí, giáp, trang sức và jewel.`, `Unknown base "${item.it.name}". Weapons, armour, jewellery and jewels are supported.`)), paste()];
  const x = item, it = x.it;
  return [consent(), h('div', { className: 'item-head' }, h('h1', { style: 'font-size:1.25rem' }, it.name, it.name !== it.base.n && h('span', { className: 'dim' }, ` ${it.base.n}`)), h('span', { className: 'dim' }, `Item level ${it.ilvl ?? '?'}, ${x.ch.name}`)),
    verdict(x), slots(x), x.unsure > 0 && h('p', { className: 'dim', style: 'margin-top:.5rem' }, T(`${x.unsure} dòng chưa nhận ra chắc chắn. Copy bằng Ctrl+Alt+C để đọc chính xác.`, `${x.unsure} modifier(s) not matched exactly. Copy with Ctrl+Alt+C for an exact read.`)),
    !x.blocked && wantSection(x), !x.blocked && actionSection(x), h('div', { className: 'full', style: 'margin-top:2rem' }, paste()),
    !x.blocked && quickWants(x), h('div', { className: 'compact row', style: 'margin-top:.4rem' }, h('button', { onclick: () => api('window', { method: 'POST', body: 'main' }) }, T('Xem đầy đủ', 'Full view')), h('span', { className: 'dim' }, T('Đưa chuột ra xa để ẩn', 'Move the cursor away to hide')))];
}
function consent() {
  if (!HOST || S.watch !== null) return null; const set = v => () => { S.watch = v; save(); api('watch', { method: 'POST', body: String(v) }); render(); };
  return h('div', { className: 'note' }, h('p', null, T('Cho app đọc món đồ mỗi khi bạn bấm Ctrl+C trong game? App chỉ đọc clipboard đúng một lần cho mỗi lần bấm, chỉ dùng văn bản món đồ, và không gửi phím nào vào game.', 'Let the app read an item each time you press Ctrl+C in game? It reads the clipboard once per key press, uses item text only, and never sends input to the game.')), h('div', { className: 'row', style: 'margin-top:.6rem' }, h('button', { className: 'main', onclick: set(true) }, T('Bật', 'Turn on')), h('button', { onclick: set(false) }, T('Để sau, tôi tự dán', 'Later, I will paste'))));
}
function paste() {
  const box = h('textarea', { placeholder: T('Hoặc dán văn bản món đồ vào đây (Ctrl+V)', 'Or paste the item text here (Ctrl+V)'), 'aria-label': T('Văn bản món đồ', 'Item text'), oninput: e => { if (/^Rarity:/m.test(e.target.value) && /^Item Level:/m.test(e.target.value)) open(e.target.value); } });
  return h('details', { open: !item, style: 'margin-top:1.4rem' }, h('summary', null, T('Dán món đồ', 'Paste an item')), box);
}
const SAMPLE = { poe2: `Item Class: Body Armours\nRarity: Magic\nBlazing Vile Robe of the Salamander\n--------\nEnergy Shield: 290 (augmented)\n--------\nRequires: Level 65, 121 Int\n--------\nItem Level: 80\n--------\n{ Prefix Modifier "Seething" (Tier: 3) — Defences }\n74(68-79)% increased Energy Shield\n{ Suffix Modifier "of the Furnace" (Tier: 3) — Elemental, Fire, Resistance }\n+33(31-35)% to Fire Resistance`,
  poe1: `Item Class: Body Armours\nRarity: Rare\nGloom Shelter\nOccultist's Vestment\n--------\nEnergy Shield: 420 (augmented)\n--------\nRequirements:\nLevel: 84\nInt: 180\n--------\nSockets: W-W-W-W W W\n--------\nItem Level: 85\n--------\n{ Prefix Modifier "Rapturous" (Tier: 3) — Life }\n+135(130-144) to maximum Life\n{ Prefix Modifier "Dauntless" (Tier: 3) — Defences }\n+80(77-90) to maximum Energy Shield\n{ Suffix Modifier "of the Volcano" (Tier: 3) — Elemental, Fire, Resistance }\n+38(36-41)% to Fire Resistance\n{ Suffix Modifier "of the Maelstrom" (Tier: 3) — Elemental, Lightning, Resistance }\n+37(36-41)% to Lightning Resistance` };

// ---------- Kế hoạch craft từ base trắng ----------
const simCache = new Map();
function planView() {
  const ch = char(), g = ch.game, all = SLOTS.filter(([s]) => slotClass(ch, s)); if (!all.some(([s]) => s === S.slot)) S.slot = 'body';
  const cls = slotClass(ch, S.slot), bases = pickBases(G[g], ch, cls, S.slot, 4), key = `${ch.id}${S.slot}`, base = bases.find(b => b.n === S.base[key]) || bases[0], ilvl = S.ilvl[key] || Math.min(g === 'poe2' ? 82 : 86, Math.max(ch.level + 3, base.r.level || 1));
  const id = JSON.stringify([ch, S.slot, base.n, ilvl, priceSnap(g).date, S.custom[g]]), done = simCache.get(id);
  if (!done) setTimeout(() => { if (simCache.has(id)) return; const ctx = new Ctx(G[g], ch, base, ilvl, prices(g)); simCache.set(id, { ctx, sim: simulate(ctx, 160), keep: g === 'poe2' ? keepList(ctx) : [] }); if (S.tab === 'plan') render(); }, 30);
  return [h('div', { className: 'plan' }, h('div', { className: 'gear' }, all.map(([s, vi, en]) => h('button', { 'aria-current': s === S.slot ? 'page' : null, onclick: () => { S.slot = s; save(); render(); } }, T(vi, en), h('small', null, slotClass(ch, s) === 'Body Armour' ? '' : { TrapTool: 'Trap', Warstaff: 'Quarterstaff', TowerShield: 'Tower Shield', CrestShield: 'Crest Shield' }[slotClass(ch, s)] || slotClass(ch, s))))),
    h('div', null, h('h1', { style: 'font-size:1.35rem' }, T(`Craft ${all.find(([s]) => s === S.slot)[1].toLowerCase()} cho ${ch.name}`, `Craft ${all.find(([s]) => s === S.slot)[2].toLowerCase()} for ${ch.name}`)),
      h('div', { className: 'chips' }, bases.map(b => h('button', { 'aria-pressed': String(b === base), onclick: () => { S.base[key] = b.n; save(); render(); } }, b.n))), h('label', { className: 'row' }, 'Item level', h('input', { type: 'number', min: 1, max: 100, value: ilvl, onchange: e => { S.ilvl[key] = Math.max(1, Math.min(100, +e.target.value || 1)); save(); render(); } })), base.m && h('p', { className: 'dim' }, base.m.filter(x => !x.startsWith('{')).map(line).join('; ')),
      done ? planBody(done, g, base, ilvl) : h('p', { className: 'dim', style: 'margin-top:1rem' }, T('Đang thử 160 lần craft...', 'Simulating 160 crafts...'))))];
}
function planBody({ ctx, sim, keep }, g, base, ilvl) {
  if (!sim) return h('p', { className: 'warn' }, T('Ngân sách này chưa đủ để craft món từ đầu. Tăng ngân sách ở mục Nhân vật, hoặc mua món làm sẵn.', 'This budget is too low to craft from scratch. Raise it under Character, or buy a finished item.'));
  const st = sim.start, li = (...k) => h('li', null, ...k), share = s => s.list.map((x, i) => [i ? h('br') : '', h('b', null, useName(x.a)), h('span', { className: 'dim' }, ` ${pct(x.p)} ${T('số lần', 'of runs')}${x.a.gives ? `, ${x.a.gives.x.map(line).join('; ')}` : ''}`)]);
  const steps = g === 'poe2' ? [li(h('b', null, T(`Lấy ${base.n} trắng, item level từ ${ilvl}`, `Get a white ${base.n}, item level ${ilvl}+`))), li(h('b', null, `${st.g1}Orb of Transmutation`), h('p', { className: 'dim' }, T('Đi tiếp khi ra: ', 'Continue on: '), keepNames(keep.first), T('. Dòng khác thì bỏ, lấy base mới.', '. Otherwise take a new base.'))),
    li(h('b', null, `${st.g2}Orb of Augmentation`), h('p', { className: 'dim' }, T('Giữ khi cả hai dòng đều thuộc: ', 'Keep when both modifiers are among: '), keepNames(keep.both), T('. Không chắc thì copy món đó, app sẽ nói nên giữ hay bỏ.', '. When unsure, copy the item and the app will tell you.')))]
    : [li(h('b', null, T(`Lấy ${base.n}, item level từ ${ilvl}`, `Get a ${base.n}, item level ${ilvl}+`))), li(h('b', null, useName(st.m)), h('div', null, L([st.m.vi, st.m.en]), st.m.gives ? `: ${st.m.gives.x.map(line).join('; ')}` : ''), h('p', { className: 'dim' }, T(`Trung bình ${sim.tries.toFixed(0)} lần mới ra món đáng giữ.`, `Takes ${sim.tries.toFixed(0)} tries on average to hit a keeper.`)))];
  const NAME = s => s.r === 'M' ? T(`Đang Magic ${s.n} dòng`, `Magic with ${s.n} modifier(s)`) : T(`Đang Rare ${s.n} dòng`, `Rare with ${s.n} modifiers`);
  const NAME2 = (a, b) => a === b ? NAME(a) : T(`Đang Rare ${a.n} đến ${b.n} dòng`, `Rare with ${a.n} to ${b.n} modifiers`), same = (a, b) => a.r === b.r && a.list[0].p > 0.97 && b.list[0].p > 0.97 && a.list[0].a.id === b.list[0].a.id && !a.list[0].a.sure;
  const list = sim.stages.filter(s => s.n >= (g === 'poe2' ? 1 : 2) && s.list.length);
  for (let i = 0; i < list.length; i++) { let j = i; while (j + 1 < list.length && same(list[i], list[j + 1])) j++; steps.push(li(h('span', { className: 'dim' }, NAME2(list[i], list[j])), h('div', null, share(list[i])))); i = j; }
  return [h('div', { className: 'facts' }, [[T('Giá thường gặp', 'Typical cost'), fmt(sim.cost.p50, g)], [T('10 lần thì 9 lần dưới', '9 in 10 crafts under'), fmt(sim.cost.p90, g)], [T('Điểm món nhận được', 'Resulting score'), `${sim.score.p10.toFixed(0)}–${sim.score.p90.toFixed(0)}/100`]].map(([a, b]) => h('dl', null, h('dt', null, a), h('dd', { className: 'num' }, b)))),
    h('section', null, h('h2', null, T('Làm theo thứ tự', 'Steps')), h('ol', { className: 'steps' }, steps)),
    h('section', null, h('h2', null, T('Các dòng nên có', 'Modifiers to aim for')), h('p', { className: 'dim' }, T('Tỉ lệ là số món làm xong có dòng đó ở mức tốt.', 'Percentages show how often a finished item has a good roll of it.')), h('ul', { className: 'mods' }, ctx.ideal().map(e => { const f = sim.freq.find(x => x.m.g === e.g); return h('li', { style: `--heat:${heat(e.sc / 20)}` }, h('b', null, e.m.x.map(line).join('; ')), h('div', { className: 'en' }, `${e.s === 'P' ? 'Prefix' : 'Suffix'}${f ? `, ${pct(f.p)}` : ''}`)); }))),
    runes(ctx, g, base)];
}
function runes(ctx, g, base) {
  const R = G[g].data.runes; if (!R.length || !base.k) return null; const c = base.c, tags = base.g;
  const slots = new Set([/Armour|Helmet|Gloves|Boots|Shield|Targe|Buckler|Focus/.test(c) && 'armour', tags.includes('weapon') && 'weapon', ['Wand', 'Staff', 'Sceptre', 'Focus'].includes(c) && 'caster', { TowerShield: 'tower shield', CrestShield: 'crest shield', Warstaff: 'quarterstaff', TrapTool: 'trap' }[c] || c.toLowerCase()].filter(Boolean));
  const best = R.filter(r => slots.has(r.s) && r.l <= ctx.ch.level && !r.x.some(isPenalty) && !/Vision Rune|^Legacy|Masterwork/.test(r.n)).map(r => [r, ctx.norm * r.x.reduce((a, x) => a + ctx.lineScore(x), 0)]).filter(x => x[1] > 0.5).sort((a, b) => b[1] - a[1]), seen = new Set();
  const list = best.filter(([r]) => { const k = r.x.map(template).join(); return !seen.has(k) && seen.add(k); }).slice(0, 3);
  return list.length ? h('section', null, h('h2', null, T('Rune nên gắn', 'Runes to socket')), h('ul', { className: 'mods' }, list.map(([r, sc]) => h('li', { style: `--heat:${heat(sc / 14)}` }, h('b', null, r.n), h('div', null, r.x.map(line).join('; ')))))) : null;
}

// ---------- Nhân vật ----------
const NEEDS = ['life', 'fireRes', 'coldRes', 'lightRes', 'chaosRes', 'str', 'dex', 'int', 'mana', 'spirit'];
function charView() {
  const ch = char(), g = ch.game, set = (k, f = x => x) => e => { ch[k] = f(e.target.value); fix(ch); save(); render(); }, sel = (k, opts, f) => h('select', { onchange: set(k, f) }, opts.map(([v, n]) => h('option', { value: v, selected: ch[k] === v }, n))), field = (n, el) => h('label', null, h('span', null, n), el);
  return [h('h1', { style: 'font-size:1.35rem;margin-bottom:.8rem' }, T('Nhân vật', 'Character')), h('div', { className: 'chips' }, S.chars.map(c => h('button', { 'aria-pressed': String(c === ch), onclick: () => { S.cur = c.id; item = null; save(); render(); } }, `${c.name} (${c.game === 'poe2' ? 'PoE2' : 'PoE1'})`)), h('button', { onclick: () => add('poe2') }, T('Thêm nhân vật PoE2', 'Add PoE2 character')), h('button', { onclick: () => add('poe1') }, T('Thêm nhân vật PoE1', 'Add PoE1 character')), S.chars.length > 1 && h('button', { onclick: () => { S.chars = S.chars.filter(c => c !== ch); S.cur = S.chars[0].id; item = null; save(); render(); } }, T(`Xoá ${ch.name}`, `Remove ${ch.name}`))),
    h('div', { className: 'form' }, field(T('Tên', 'Name'), h('input', { value: ch.name, onchange: set('name', x => x.trim().slice(0, 40) || ch.cls) })), field('Class', h('select', { onchange: e => { const n = newCharacter(g, e.target.value); Object.assign(ch, { cls: n.cls, name: ch.name === ch.cls ? n.cls : ch.name, style: n.style, def: n.def, weapon: n.weapon, offhand: n.offhand }); save(); render(); } }, Object.keys(CLASSES[g]).map(c => h('option', { value: c, selected: c === ch.cls }, c)))),
      field(T('Gây damage bằng', 'Deals damage with'), sel('style', Object.entries(STYLES).filter(([, s]) => !s.only || s.only === g).map(([k, s]) => [k, L(s.n)]))), field(T('Phòng thủ', 'Defence'), sel('def', Object.entries(DEFENCES).map(([k, d]) => [k, d[0]]))),
      field(T('Vũ khí', 'Weapon'), sel('weapon', weaponsFor(g, ch.style).map(w => [w, WEAPONS[g][w]]))), needsOffhand(ch.weapon) && field(T('Tay trái', 'Off-hand'), sel('offhand', Object.entries(OFFHANDS[g]).filter(([k]) => needsOffhand(ch.weapon) === 'Quiver' ? k === 'Quiver' : k !== 'Quiver'))),
      field(T('Level nhân vật', 'Character level'), h('input', { type: 'number', min: 1, max: 100, value: ch.level, onchange: set('level', x => Math.max(1, Math.min(100, +x || 1))) })), field(T(`Chịu chi cho một món (${g === 'poe2' ? 'Exalted' : 'Chaos'})`, `Budget per item (${g === 'poe2' ? 'Exalted' : 'Chaos'})`), h('input', { type: 'number', min: 1, value: ch.budget, onchange: set('budget', x => Math.max(1, +x || 1)) })),
      field(T('Ưu tiên', 'Priority'), sel('safety', [['hc', T('Sống sót (Hardcore)', 'Survival (Hardcore)')], ['mid', T('Cân bằng', 'Balanced')], ['dmg', T('Damage', 'Damage')]]))),
    h('section', null, h('h2', null, T('Đang thiếu gì?', 'What are you short on?')), h('p', { className: 'dim' }, T('Đánh dấu để app ưu tiên các dòng này.', 'Ticked modifiers get priority.')), h('div', { className: 'checks', style: 'margin-top:.5rem' }, NEEDS.filter(k => g === 'poe2' || k !== 'spirit').map(k => h('label', null, h('input', { type: 'checkbox', checked: ch.need.includes(k), onchange: e => { ch.need = e.target.checked ? [...ch.need, k] : ch.need.filter(x => x !== k); save(); refresh(); } }), keyName(k, S.lang)))))];
}
function fix(ch) { const w = weaponsFor(ch.game, ch.style); if (!w.includes(ch.weapon)) ch.weapon = w[0]; const o = needsOffhand(ch.weapon); if (!o) ch.offhand = 'none'; else if (o === 'Quiver') ch.offhand = 'Quiver'; else if (ch.offhand === 'Quiver') ch.offhand = 'none'; }
function add(g) { const c = newCharacter(g, Object.keys(CLASSES[g])[0]); S.chars.push(c); S.cur = c.id; item = null; save(); render(); }
function refresh() { if (item?.text) analyse(item.text); }

// ---------- Giá và dữ liệu ----------
let filter = '';
function dataView() {
  const g = char().game, sn = priceSnap(g), P = prices(g), names = Object.keys(P).filter(n => n.toLowerCase().includes(filter.toLowerCase())).sort();
  return [h('h1', { style: 'font-size:1.35rem;margin-bottom:.8rem' }, T(`Giá ${g === 'poe2' ? 'PoE2' : 'PoE1'}`, `${g === 'poe2' ? 'PoE2' : 'PoE1'} prices`)), h('div', { className: 'row' }, h('b', null, sn.league), h('button', { className: 'main', disabled: !!busy, onclick: () => work(T('Đang lấy giá', 'Fetching prices'), updatePrices) }, T('Cập nhật giá', 'Update prices')), h('span', { className: 'dim' }, T(`Giá ngày ${sn.date}, 1 Divine = ${sn.divine} ${g === 'poe2' ? 'Exalted' : 'Chaos'}, nguồn poe.ninja`, `Prices from ${sn.date}, 1 Divine = ${sn.divine} ${g === 'poe2' ? 'Exalted' : 'Chaos'}, source poe.ninja`))),
    h('section', null, h('div', { className: 'row' }, h('h2', null, T('Sửa giá', 'Edit prices')), h('input', { placeholder: T('Tìm orb, essence, omen', 'Find an orb, essence, omen'), value: filter, oninput: e => { filter = e.target.value; const p = e.target.selectionStart; render(); const i = document.querySelector('#view input[placeholder]'); i.focus(); i.setSelectionRange(p, p); } })), h('div', { className: 'scroll' }, h('table', null, h('tbody', null, names.slice(0, 40).map(n => h('tr', null, h('td', null, n === 'Base' ? T('Một base trắng', 'One white base') : n === 'Bench' ? T('Một lần craft ở bench', 'One bench craft') : n, isGuess(sn, n) && S.custom[g][n] == null ? h('span', { className: 'dim' }, T(' (ước tính, nên sửa theo giá thật)', ' (estimate, please correct)')) : '', S.custom[g][n] != null ? h('span', { className: 'dim' }, T(' (bạn đã sửa)', ' (edited)')) : ''), h('td', { className: 'r' }, h('input', { type: 'number', step: 'any', min: 0, value: P[n], 'aria-label': n, onchange: e => { if (e.target.value === '') delete S.custom[g][n]; else S.custom[g][n] = Math.max(0, +e.target.value); save(); refresh(); render(); } }))))))), names.length > 40 && h('p', { className: 'dim' }, T(`Còn ${names.length - 40} mục, gõ tên để tìm.`, `${names.length - 40} more, type to search.`))),
    h('section', null, h('h2', null, T('Dữ liệu mod', 'Modifier data')), Object.keys(GAMES).map(k => h('p', null, `${k === 'poe2' ? 'PoE2' : 'PoE1'}: `, T(`${G[k].data.mods.length} mod, ${G[k].data.bases.length} base, bản ngày ${G[k].data.meta.date} (${G[k].data.meta.commit}). `, `${G[k].data.mods.length} modifiers, ${G[k].data.bases.length} bases, dated ${G[k].data.meta.date} (${G[k].data.meta.commit}). `))), HOST && h('div', { className: 'row', style: 'margin-top:.6rem' }, h('button', { disabled: !!busy, onclick: () => work(T('Đang kiểm tra dữ liệu mới', 'Checking for new data'), updateData) }, T('Tải dữ liệu mới từ Path of Building', 'Get the latest data from Path of Building'))),
      h('p', { className: 'dim', style: 'margin-top:.6rem' }, T('Tỉ lệ mod PoE1 là số thật trong game. PoE2 không công bố tỉ lệ, nên phần PoE2 dùng ước tính của cộng đồng: phần trăm có thể lệch, thứ tự các cách làm đáng tin hơn con số.', 'PoE1 odds use real in-game weights. PoE2 does not publish weights, so PoE2 odds are community estimates: trust the ranking of methods more than the exact number.'))),
    HOST && h('section', null, h('h2', null, T('Đọc đồ khi bấm Ctrl+C', 'Read items on Ctrl+C')), h('label', { className: 'row' }, h('input', { type: 'checkbox', checked: !!S.watch, onchange: e => { S.watch = e.target.checked; save(); api('watch', { method: 'POST', body: String(S.watch) }); } }), T('Hiện bảng gợi ý cạnh chuột mỗi khi tôi copy một món đồ', 'Show the panel next to my cursor whenever I copy an item')))];
}
async function updatePrices() {
  const r = HOST ? await api('prices') : await fetch(PRICE_FILE); if (!r.ok) throw new Error(`GitHub ${r.status}`);
  const j = await r.json(); for (const g of Object.keys(GAMES)) if (j[g]?.p && j[g].divine > 0) S.prices[g] = j[g];
  simCache.clear(); refresh(); return T('Đã cập nhật giá', 'Prices updated');
}
async function updateData() {
  let n = 0;
  for (const g of Object.keys(GAMES)) {
    const r = await fetch(`https://api.github.com/repos/${GAMES[g].repo}/commits/dev`); if (!r.ok) throw new Error(`GitHub ${r.status}`);
    const c = await r.json(), sha = c.sha; if (sha.startsWith(G[g].data.meta.commit)) continue;
    const files = {}; await Promise.all(dataFiles(g).map(async f => { const q = await fetch(rawUrl(g, sha, f)); if (!q.ok) throw new Error(`${f}: ${q.status}`); files[f] = await q.text(); }));
    const d = buildData(g, files, { commit: sha.slice(0, 7), date: c.commit.committer.date.slice(0, 10) });
    await api(`data/${g}`, { method: 'POST', body: JSON.stringify(d) }); G[g] = new Game(d, RULES[g]); n++;
  }
  simCache.clear(); refresh(); return n ? T(`Đã cập nhật dữ liệu ${n} game`, `Updated data for ${n} game(s)`) : T('Dữ liệu đang là bản mới nhất', 'Data is already up to date');
}
async function work(label, fn) { busy = label; message = ''; render(); try { message = await fn(); save(); } catch (e) { message = T(`Không làm được: ${e.message}. Dữ liệu cũ vẫn được giữ.`, `Failed: ${e.message}. Previous data is kept.`); } busy = ''; render(); }

// ---------- Khung ----------
const VIEWS = { item: [itemView, 'Soi đồ', 'Item'], plan: [planView, 'Craft từ đầu', 'Craft plan'], char: [charView, 'Nhân vật', 'Character'], data: [dataView, 'Giá và dữ liệu', 'Prices and data'] };
function render() {
  document.documentElement.lang = S.lang; const ch = char();
  $('top').replaceChildren(h('b', null, 'Tempersmith'), h('nav', null, Object.entries(VIEWS).map(([k, [, vi, en]]) => h('button', { 'aria-current': S.tab === k ? 'page' : null, onclick: () => { S.tab = k; save(); render(); } }, T(vi, en)))),
    h('div', { className: 'who' }, h('select', { 'aria-label': T('Nhân vật', 'Character'), onchange: e => { S.cur = e.target.value; item = item?.it?.game === char().game ? item : null; refresh(); save(); render(); } }, S.chars.map(c => h('option', { value: c.id, selected: c === ch }, `${c.name} (${c.game === 'poe2' ? 'PoE2' : 'PoE1'})`))), h('button', { onclick: () => { S.lang = S.lang === 'vi' ? 'en' : 'vi'; save(); render(); } }, S.lang === 'vi' ? 'English' : 'Tiếng Việt')));
  const kids = VIEWS[S.tab][0]().flat(9).filter(Boolean); $('view').replaceChildren(...(busy || message ? [h('p', { className: 'note', role: 'status' }, busy ? `${busy}...` : message)] : []), ...kids);
  $('foot').textContent = T('Công cụ mã nguồn mở của cộng đồng. ', 'Open source community tool. ') + "This product isn't affiliated with or endorsed by Grinding Gear Games in any way.";
}
/** Giá cũ hơn 3 giờ thì tự lấy bảng mới; mất mạng thì vẫn dùng giá đang có. */
async function freshPrices() {
  const age = Math.min(...Object.keys(GAMES).map(g => new Date(priceSnap(g).date.replace(' UTC', 'Z').replace(' ', 'T')))); if (Date.now() - age < 3 * 36e5) return;
  try { await updatePrices(); save(); render(); } catch { /* màn Giá vẫn ghi ngày của bảng đang dùng */ }
}
/** Chiều cao bảng nổi vừa đủ nội dung, đo ở đúng bề ngang 640 của bảng. */
function panelHeight() { const b = document.body; b.style.cssText = 'width:640px;min-height:0'; const y = b.offsetHeight; b.style.cssText = ''; return y; }
async function start() {
  await load(); snap = await (await fetch('prices.json')).json();
  await Promise.all(Object.keys(GAMES).map(async g => { G[g] = new Game(await (await fetch(`data/${g}.json`)).json(), RULES[g]); }));
  if (!S.chars.length) { S.chars = [newCharacter('poe2', 'Witch'), newCharacter('poe1', 'Witch')]; S.cur = S.chars[0].id; }
  render(); freshPrices();
  document.addEventListener('paste', e => { if (e.target.tagName === 'INPUT') return; const t = e.clipboardData.getData('text'); if (/^Rarity:/m.test(t)) { e.preventDefault(); open(t); } });
  if (HOST) { const ev = new EventSource('api/events'); ev.addEventListener('item', e => { document.body.classList.add('overlay'); open(JSON.parse(e.data)); scrollTo(0, 0); requestAnimationFrame(() => api('window', { method: 'POST', body: `overlay ${panelHeight()}` })); }); ev.addEventListener('mode', () => document.body.classList.remove('overlay')); if (S.watch) api('watch', { method: 'POST', body: 'true' }); }
}
start().catch(e => { document.body.textContent = `Tempersmith: ${e.message}`; });
window.tempersmith = { open }; // cho kiểm thử giao diện
