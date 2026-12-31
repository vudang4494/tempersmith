// Phần dùng chung của cửa sổ chính và bảng cạnh chuột: trạng thái, chữ, hình và khối "dòng 1 đến dòng 6".
import { coinPic, loadArt } from './art.js';
import { died, entered } from './diary.js';
import { pickText } from './words.js';
import { advise, bestRunes, compare, prepare } from './advice.js';
import { GAMES } from './build-data.js';
import { sourceOf } from './catalog.js';
import { BENCH, Ctx, Game, pickBases } from './core.js';
import { finish } from './finish.js';
import { Gems } from './gems.js';
import { keyName, keysOf, viLine } from './keys.js';
import { parseItem } from './parse.js';
import { route, simulate } from './planner.js';
import { board, lastHour, overlay } from './market.js';
import { table } from './prices.js';
import { decode, itemText, maxFrom, ownerOf, read as readBuild, statsFrom, encode, tidyXml, tuneFrom } from './pob.js';
import { stagesOf } from './stages.js';
import { CLASSES, DEFENCES, SLOTS, STYLES, budgetFor, needsOffhand, newCharacter, setLevel, slotClass, weaponsFor } from './profiles.js';
import { poe1 } from './rules-poe1.js';
import { poe2 } from './rules-poe2.js';
import { bigHits, breaksCap, change, foes, holes, itemGives, killers, linesGive, multipliers, put, ready, sheetOf, stateGives, toughness } from './survive.js';

export const HOST = !!window.TEMPERSMITH, RULES = { poe1, poe2 }, G = {}, GEMS = {};
export const ME = Math.random().toString(36).slice(2);
export const T = (vi, en) => S.lang === 'vi' ? vi : en, L = a => S.lang === 'vi' ? a[0] : a[1];
/** Thứ tiếng của các dòng mod: người chơi tiếng Việt có thể giữ nguyên văn tiếng Anh như trong game. */
export const ML = () => S.lang === 'vi' && !S.raw ? 'vi' : 'en';
export const speak = v => { S.lang = v === 'en' ? 'en' : 'vi'; S.raw = v === 'raw'; document.documentElement.lang = S.lang; };
export const LANGS = [['vi', 'Tiếng Việt'], ['raw', 'Tiếng Việt, dòng mod gốc'], ['en', 'English']], langNow = () => S.lang === 'en' ? 'en' : S.raw ? 'raw' : 'vi';
export const h = (tag, props, ...kids) => {
  const e = tag === 'svg' || tag === 'path' ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else if (k in e && k !== 'list' && !e.ownerSVGElement && tag !== 'svg' && tag !== 'path') e[k] = v; else e.setAttribute(k === 'className' ? 'class' : k, v); }
  e.append(...kids.flat(9).filter(k => k != null && k !== false && k !== '').map(k => k.nodeType ? k : String(k))); return e;
};

// ---------- Vẽ lại đúng lúc ----------
/* Vẽ lại trang giữa lúc nhấn và lúc thả chuột thì nút đang nhấn bị thay mất, trình duyệt bỏ luôn cú bấm. Máy đang quét thì trang vẽ lại mỗi giây vài lần, nên cú bấm hay bị nuốt.
   Vì vậy lúc chuột còn nhấn thì việc vẽ lại do máy tự gọi được hoãn tới khi thả. Việc vẽ lại do chính cú bấm gọi thì chạy ngay. */
let pressed = false; const postponed = new Map(), freed = () => { if (!pressed) return; pressed = false; setTimeout(() => { const L = [...postponed.values()]; postponed.clear(); for (const f of L) f(); }); };
/** Chạy f ngay, hoặc khi thả chuột. Cùng key thì chỉ giữ việc mới nhất. */
export const calmly = (key, f) => { if (pressed) postponed.set(key, f); else { postponed.delete(key); f(); } };
if (globalThis.addEventListener && globalThis.document) {
  addEventListener('pointerdown', e => { if (!e.button) pressed = true; }, true); for (const k of ['click', 'change', 'keydown', 'pointercancel', 'dragend', 'blur']) addEventListener(k, freed, true);
  addEventListener('pointerup', () => setTimeout(freed), true); addEventListener('pointermove', e => { if (pressed && !e.buttons) freed(); }, true); // thả chuột ở ngoài cửa sổ thì không có pointerup
}

// ---------- Trạng thái ----------
const DEFAULT = { lang: /^vi/i.test(globalThis.navigator?.language || 'vi') ? 'vi' : 'en', chars: [], cur: null, slot: null, prices: {}, custom: { poe1: {}, poe2: {} }, watch: null, ilvl: {}, base: {}, log: { on: false, paths: {} } };
export let S = structuredClone(DEFAULT);
let bundled = null, saveTimer;
/** Lỗi bằng đúng thứ tiếng đang dùng. */
export const told = e => pickText(e, S.lang);
export async function api(path, opt) { const r = await fetch(`api/${path}`, opt); if (!r.ok) throw new Error((await r.text()).slice(0, 400) || r.status); return r; }
/** Mở trang tìm đồ của GGG bằng trình duyệt của người chơi. */
export const openLink = url => { if (HOST) api('open', { method: 'POST', body: url }).catch(() => {}); else { const a = h('a', { href: url, target: '_blank', rel: 'noopener' }); document.body.append(a); a.click(); a.remove(); } };
/** Trang trade khi đang chơi: mở ngay trong cửa sổ nổi cạnh game, trừ khi người chơi chọn trình duyệt. */
export const openTrade = url => { if (HOST && S.tradeIn !== 'browser') api('open?in=game', { method: 'POST', body: url }).catch(() => {}); else openLink(url); };
export async function load() {
  let raw = null; try { raw = HOST ? await (await api('state')).json() : JSON.parse(localStorage.getItem('tempersmith') || 'null'); } catch { /* lần đầu chạy */ }
  if (!raw && !HOST && 'preset' in document.documentElement.dataset) raw = await fetch('preset.json').then(r => r.ok ? r.json() : null).catch(() => null); // bản web có thể nạp sẵn một nhân vật
  S = { ...structuredClone(DEFAULT), ...raw }; S.log ??= { on: false, paths: {} };
  for (const c of S.chars) { if (/^(Mẫu|Sample) /.test(c.name)) { c.name = c.name.replace(/^(Mẫu|Sample) /, ''); c.sample = true; } c.want ??= {}; c.stats ??= {}; c.worn ??= {}; c.gems ??= []; c.deaths ??= []; if (c.ownBudget == null) { c.ownBudget = c.budget !== (c.game === 'poe2' ? 100 : 150); setLevel(c, c.level); } } // bản cũ đặt cứng 100 hoặc 150 cho mọi level
  bundled ??= await (await fetch('prices.json')).json(); if (!MK) await loadMarket();
  await Promise.all(Object.keys(GAMES).map(async g => { G[g] ??= new Game(await (await fetch(`data/${g}.json`)).json(), RULES[g]); }));
  await Promise.all(Object.keys(GAMES).map(async g => { GEMS[g] ??= new Gems(await (await fetch(`gems/${g}.json`)).json()); }));
  await Promise.all(Object.keys(GAMES).map(loadArt));
  await Promise.all(Object.keys(GAMES).map(async g => { G[g].foes ??= await (await fetch(`areas/${g}.json`)).json(); }));
  ensure();
  document.documentElement.lang = S.lang;
}
/** Bản nhẹ cho bảng cạnh game: chỉ cài đặt và hình, vì mọi con số do cửa sổ chính gửi sang. */
export async function loadLite() { let raw = null; try { raw = HOST ? await (await api('state')).json() : null; } catch { /* lần đầu chạy */ } S = { ...structuredClone(DEFAULT), ...raw }; ensure(); await Promise.all(Object.keys(GAMES).map(loadArt)); document.documentElement.lang = S.lang; }
/** Chưa có nhân vật nào thì tạo một người trống để các trang craft vẫn mở được. Nhân vật thật đầu tiên sẽ thay chỗ nó. */
export function ensure() { if (!S.chars.length) S.chars = [{ ...newCharacter('poe2', 'Witch'), blank: true }]; if (!S.chars.some(c => c.id === S.cur)) S.cur = S.chars[0].id; }
export function save() {
  clearTimeout(saveTimer); wornCache.clear(); gearCache.clear();
  saveTimer = setTimeout(() => { const j = JSON.stringify(S); if (HOST) api('state', { method: 'POST', body: j, headers: { 'X-Client': ME } }).catch(() => {}); else try { localStorage.setItem('tempersmith', j); } catch { try { localStorage.setItem('tempersmith', JSON.stringify({ ...S, plans: S.plans?.[S.cur] && { [S.cur]: S.plans[S.cur] } })); } catch { /* trình duyệt chặn lưu */ } } }, 250); // hết chỗ: chỉ giữ kết quả tính của nhân vật đang mở, những người khác tính lại sau
}
export function listen(on) {
  if (!HOST) return; const ev = new EventSource('api/events');
  for (const [k, f] of Object.entries(on)) ev.addEventListener(k, e => { const d = JSON.parse(e.data); if (k !== 'state' && k !== 'market' || d !== ME) f(d); });
}
export const char = () => S.chars.find(c => c.id === S.cur) || S.chars[0];
const merged = new Map(); let MK = null;
/** Chợ Currency Exchange của từng game: bản cất trên máy hay bản kèm app, bản nào mới hơn thì dùng. */
export async function loadMarket() {
  const read = async f => { try { return await f(); } catch { return null; } }, mine = HOST ? await read(async () => (await api('market')).json()) : null, kit = await read(async () => (await fetch('market.json')).json()); MK = {};
  for (const g of Object.keys(GAMES)) MK[g] = [mine?.[g], kit?.[g]].filter(M => M?.names && M.h).sort((a, b) => lastHour(b) - lastHour(a))[0] || null;
}
export const markets = () => MK, marketOf = g => MK?.[g] || null, boardOf = g => { const M = marketOf(g); return M && M.league === paper(g).league ? board(M, g) : null; };
export const setMarket = (g, M) => { MK[g] = M; }, keepMarket = () => HOST ? api('market', { method: 'POST', body: JSON.stringify(MK), headers: { 'X-Client': ME } }).catch(() => {}) : null;
/** Bảng giá từ poe.ninja (Unique, và những món Currency Exchange không có). Món nào bảng mới tải về không có thì lấy giá kèm app và đánh dấu là ước tính. */
export function paper(g) {
  const b = bundled[g], s = S.prices[g]; if (!(s?.date > b.date)) return b; const k = g + s.date;
  if (!merged.has(k)) { const lost = Object.keys(b.p).filter(n => s.p[n] == null); merged.set(k, lost.length || !s.u ? { ...s, u: s.u || b.u, p: { ...b.p, ...s.p }, guess: [...(s.guess || []), ...lost] } : s); } return merged.get(k);
}
/** Bảng giá đang dùng: giá chính thức của GGG đè lên bảng trên. plan: mốc để tính lại kế hoạch, 3 giờ một lần cho đỡ nặng máy lúc đang chơi. */
export function priceSnap(g) {
  const s = paper(g), M = marketOf(g), k = `${g}|${s.date}|${M ? lastHour(M) : 0}`; if (!merged.has(k)) { if (merged.size > 24) merged.clear(); const o = overlay(s, M, g); merged.set(k, { ...o, plan: o === s ? s.date : `${s.date} ${Math.floor(lastHour(M) / 10800)}` }); } return merged.get(k);
}
/** Giá mua trên chợ, kể cả thứ người chơi đã có sẵn: dùng để so các cách tốn hàng nghìn nguyên liệu. */
export function market(g) { const P = prices(g), out = { ...P }, p = priceSnap(g).p; for (const n in out) if (out[n] === 0 && p[n]) out[n] = p[n]; return out; }
export const prices = g => table(priceSnap(g), G[g].data, { ...S.custom[g], ...Object.fromEntries((S.have?.[g] || []).map(n => [n, 0])) });
/** Nguyên liệu người chơi có sẵn trong túi: không tính tiền. Câu trả lời đổi hẳn theo nó, vì nhiều thứ đáng dùng nhưng không đáng mua. */
export const has = (g, n) => !!S.have?.[g]?.includes(n);
export function toggleHave(g, n) { S.have ??= {}; const L = S.have[g] ??= []; if (L.includes(n)) S.have[g] = L.filter(x => x !== n); else L.push(n); }
/** Lúc lấy giá, theo giờ trên máy người chơi. */
export const priceTime = g => new Date(priceSnap(g).date.replace(' UTC', 'Z').replace(' ', 'T'));
export const clock = d => { const z = n => String(n).padStart(2, '0'); const at = `${z(d.getHours())}:${z(d.getMinutes())}`; return S.lang === 'vi' ? `${z(d.getDate())}/${z(d.getMonth() + 1)} lúc ${at}` : `${d.getDate()} ${d.toLocaleString('en', { month: 'short' })}, ${at}`; };
export const priceKey = g => [priceSnap(g).date, S.custom[g], S.have?.[g]], planPrice = g => [priceSnap(g).plan, S.custom[g], S.have?.[g]];

// ---------- Chữ ----------
export const unit = g => g === 'poe2' ? 'Exalted' : 'Chaos';
/** Số tiền kèm hình orb, như bảng giá trong game. */
export const cash = (x, g) => { const t = fmt(x, g), m = /^(.*\d) (Exalted|Divine|Chaos)$/.exec(t), p = m && coinPic(g, `${m[2]} Orb`); return p ? h('span', { className: 'cash', title: t }, m[1], p, h('span', { className: 'sr' }, ` ${m[2]}`)) : h('span', { className: 'cash' }, t); };
export const fmt = (x, g) => { if (!Number.isFinite(x)) return '?'; if (x === 0) return T('có sẵn', 'owned'); const d = priceSnap(g).divine; return x >= d ? `${+(x / d).toFixed(x / d < 10 ? 1 : 0)} Divine` : `${x < 0.1 ? '< 0.1' : +x.toFixed(x < 10 ? 1 : 0)} ${unit(g)}`; };
export const pct = p => p >= 0.995 ? '100%' : p < 0.001 ? '< 0.1%' : `${(p * 100).toFixed(p < 0.1 ? 1 : 0)}%`;
/** Tên nguyên liệu kèm hình gốc của từng thứ. */
export const useCoins = (use, g) => [...use.map(([n]) => coinPic(g, n, 'ci')).filter(Boolean), useName(use)];
export const useName = use => use.map(([n, q]) => `${q > 1 ? `${q} × ` : ''}${n === 'Bench' ? 'Crafting Bench' : n === BENCH ? T('Rèn ở Reforging Bench', 'Reforging Bench') : n}`).join(' + ');
export const line = x => ML() === 'vi' && viLine(x) ? viLine(x) : x;
const plain = x => x.replace(/(\d)\([^)]*\)/g, '$1');
export const modText = m => (m.txt || m.m.x).map(x => line(plain(x))).join(', '), modEn = m => (m.txt || m.m.x).map(plain).join(' / ');
const DEF = ['es', 'armour', 'evasion'];
/** Tên ngắn của một loại dòng. Ba dòng Energy Shield khác nhau có ba tên khác nhau. */
export function famName(e) {
  const form = new Map(); // khoá -> cộng số, cộng phần trăm, hay cả hai
  for (const x of e.m.x) for (const k of keysOf(x)) { const f = form.get(k) || new Set(); if (DEF.includes(k)) f.add(/increased/.test(x) ? '%' : T('số', 'flat')); form.set(k, f); }
  return [...form].map(([k, f]) => keyName(k, ML()) + (f.size ? ` (${[...f].sort().reverse().join(T(' và ', ' and '))})` : '')).join(' + ') || e.m.x[0];
}
export const short = x => line(x).replace(/ đến /g, '–');
export const givesText = m => m.x.map(short).join(', ');

// ---------- Hình ----------
const ART = {
  pin: 'M9 3h6l-1 6 4 4H6l4-4-1-6Zm3 10v8', close: 'M6 6l12 12M18 6 6 18', back: 'M14.500 5l-7 7 7 7', open: 'M5 5h6M5 5v14h14v-6M13 5h6v6M19 5l-9 9',
  gear: 'M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7ZM12 3v3m0 12v3M3 12h3m12 0h3M5.600 5.600l2.200 2.200m8.400 8.400 2.200 2.200m0-12.800-2.200 2.200m-8.400 8.400-2.200 2.200',
};
export const art = n => h('svg', { viewBox: '0 0 24 24', class: 'art', 'aria-hidden': 'true' }, h('path', { d: ART[n] }));

// ---------- Phân tích món đồ ----------
const SLOT_OF = { Helmet: 'helmet', 'Body Armour': 'body', Gloves: 'gloves', Boots: 'boots', Belt: 'belt', Amulet: 'amulet', Ring: 'ring' };
export const slotOf = base => SLOT_OF[base.c] || (/Focus|Shield|Targe|Buckler|Quiver/.test(base.c) ? 'offhand' : base.c === 'Jewel' ? null : 'weapon');
const parsed = new Map(), wornCache = new Map(), gearCache = new Map();
const read = (text, g) => { const k = g + text; if (!parsed.has(k)) parsed.set(k, parseItem(text, G, g)); return parsed.get(k); };
export const wornItem = (ch, slot) => slot && ch.worn[slot] ? read(ch.worn[slot], ch.game) : null;
/** Những gì mỗi món đang mặc cộng vào nhân vật. Ô chưa ghi món thì không có. */
export function gearOf(ch) {
  if (!gearCache.has(ch.id)) { const out = {}; for (const [s] of SLOTS) { const it = wornItem(ch, s); if (it && !it.error) out[s] = itemGives(it); } gearCache.set(ch.id, out); } return gearCache.get(ch.id);
}
/** Nhân vật kèm hệ số "một điểm trên đồ thành mấy điểm trên người": dùng cho mọi phép tính, không lưu. */
export const full = ch => ({ ...ch, mult: multipliers(ch, gearOf(ch)), real: S.plans?.[ch.id]?.real });
/** Đổi khi có lượt quét mới: các chỗ nhớ kết quả phải tính lại. */
export const planStamp = ch => S.plans?.[ch.id]?.real ? S.plans[ch.id].on : 0;

/** Món đồ dạng văn bản -> mọi thứ cần để vẽ. null: văn bản không phải món đồ. */
export function analyse(text, slot = null, from = char()) {
  const it = read(text, from.game); if (!it) return null; if (it.error) return { it, text, error: true };
  let ch = from; if (ch.game !== it.game) { ch = S.chars.find(c => c.game === it.game); if (!ch) { ch = newCharacter(it.game, Object.keys(CLASSES[it.game])[0]); S.chars.push(ch); } }
  slot ??= slotOf(it.base); if (slot === 'ring' && S.slot === 'ring2') slot = 'ring2';
  const worn = wornItem(ch, slot), P = prices(it.game), x = prepare(G[it.game], full(ch), it, P, worn), mine = worn && ch.worn[slot].trim() === text.trim();
  return { it, text, slot, ch, x, r: advise(x, it), mine, versus: worn && !mine ? compare(x, it, worn) : null, runes: it.sockets && !it.flags.includes('corrupted') ? bestRunes(x.ctx, P, 1) : [], done: finish(x.ctx, it, x.st) };
}
/** Các dòng của một món đã khớp với nhóm mod thật của game, không chấm điểm hay tìm cách craft nên rẻ. */
const poolOf = new Map();
export function modsOf(text, game) { const k = game + text; if (!poolOf.has(k)) { if (poolOf.size > 80) poolOf.clear(); const it = read(text, game), ch = S.chars.find(c => c.game === game); poolOf.set(k, it && !it.error && it.base && ch ? prepare(G[game], ch, it, prices(game)).st.mods : []); } return poolOf.get(k); }
/** Tóm tắt món đang mặc để ghi trên hình nhân. */
export function wornGrade(ch, slot) {
  if (!ch.worn[slot]) return null; const k = ch.id + slot;
  if (!wornCache.has(k)) { const it = read(ch.worn[slot], ch.game); let v = null; if (it && !it.error) { const { ctx, st } = prepare(G[ch.game], full(ch), it, prices(ch.game), it); v = { it, good: st.mods.filter(m => m.sc >= ctx.goodSc).length, score: ctx.sum(st) }; } wornCache.set(k, v); }
  return wornCache.get(k);
}

// ---------- Lưỡi kiếm: mỗi dòng của món đồ là một đốt thép ----------
const riskText = r => r.all ? T('Mọi dòng hiện có sẽ mất.', 'All current modifiers are lost.') : r.mods.length ? T('Có thể mất: ', 'May remove: ') + r.mods.map(q => `${modText(q.m).split(':')[0]} ${pct(q.p)}`).join(', ') : '';
export const risk = r => { const t = riskText(r); return t && h('p', { className: 'risk' }, t); };
const gives = s => [s.gives, ...(s.a?.also || [])].map(givesText).join(', ');
/** Câu giải thích cách dùng. Dòng chắc chắn được gọi thẳng tên. */
export const explain = s => { const t = L([s.a.vi, s.a.en]); if (!s.gives) return [t, '.']; const [a, b] = t.split(/chắc chắn (?:thêm|có) dòng này|guarantees this modifier|(?:, )?with this modifier guaranteed/); return b == null ? [t, ': ', h('b', null, gives(s)), '.'] : [a, T('chắc chắn có ', 'guarantees '), h('b', null, gives(s)), b, '.']; };
export const odds = (s, n = 3) => s.a?.marks ? explain(s) : s.sure ? [T('Chắc chắn có ', 'Guarantees '), h('b', null, gives(s))]
  : s.chance == null ? '' : [h('b', { className: 'num' }, pct(s.chance)), T(' ra dòng có ích', ' for a useful modifier'), s.targets.length ? ': ' : '', s.targets.slice(0, n).map((t, i) => [i ? ', ' : '', famName(t.e), ' ', h('span', { className: 'num' }, pct(t.p))])];
const alt = (s, g) => h('p', { className: 'alt' }, T('Hoặc ', 'Or '), useName(s.use), ', ', fmt(s.cost, g), ': ', s.sure ? [T('chắc chắn có ', 'guarantees '), gives(s)] : [h('span', { className: 'num' }, pct(s.chance ?? 0)), T(' ra dòng có ích', ' for a useful one')], '.');
const tier = m => m.T ? T(`bậc ${m.T} trên ${m.nT}`, `tier ${m.T} of ${m.nT}`) : '';
const flags = m => [m.fr && 'Fractured', m.de && 'Desecrated', m.cr && 'crafted'].filter(Boolean);
export const seg = (cls, no, ...body) => h('li', { className: `seg ${cls}` }, h('i', { className: 'steel', 'aria-hidden': 'true' }, h('span', null, no)), h('div', { className: 'what' }, ...body));
export const head = (a, b) => h('div', { className: 'line' }, h('b', null, a), b && h('span', { className: 'side num' }, b));

/** full: cửa sổ chính, có thêm dòng tiếng Anh gốc và giải thích cách dùng. still: chỉ hiện các dòng đang có, vì bước kế tiếp đã nói ở chỗ khác. */
export function rail(d, full = false, still = false) {
  const { r, it } = d, g = it.game, rows = [], drop = r.status === 'drop', show = !still && !r.blocked && (!drop || r.soft);
  r.mods.forEach(({ m, grade }, i) => rows.push(seg(grade === 'good' ? 'good' : grade === 'ok' ? 'good pale' : 'bad', i + 1, head(modText(m), [full ? (m.s === 'P' ? 'prefix' : 'suffix') : '', grade === 'bad' ? T('không cần', 'not needed') : tier(m), ...flags(m)].filter(Boolean).join(', ')), full && S.lang === 'vi' && h('p', { className: 'en' }, modEn(m)))));
  if (show) r.steps.forEach((s, i) => rows.push(seg(i || drop ? 'raw' : 'hot', s.a.rm || s.a.all || s.a.marks || s.a.old ? '↻' : s.count > 1 ? `${s.from}–${s.from + 1}` : s.from, head(useCoins(s.use, g), s.a.priced ? fmt(s.cost, g) : T('chưa có giá', 'no price')),
    h('p', null, full && !i ? [explain(s), ' ', s.sure || s.a.marks ? '' : [odds(s), s.chance == null ? '' : '.']] : odds(s)), risk(s.risk), s.other && alt(s.other, g))));
  const left = r.open.P + r.open.S, planned = r.steps.reduce((a, s) => a + (s.a.rm || s.a.all || s.a.marks || s.a.old ? 0 : s.count), 0);
  if (show && left > planned && it.rarity === 'Rare' && r.status !== 'go') rows.push(seg('raw', '', h('p', { className: 'dim' }, T(`Còn trống ${r.open.P} prefix, ${r.open.S} suffix`, `${r.open.P} prefix and ${r.open.S} suffix open`))));
  return h('ol', { className: `blade${full ? ' full' : ''}` }, rows);
}

// ---------- Lộ trình, lý do, nguồn, hoàn thiện ----------
const later = new Map();
/** Tính phần nặng sau khi đã vẽ xong: lộ trình từ món này, hoặc chi phí làm món mới nếu nên bỏ. done(kết quả) được gọi một lần. */
export function outlook(d, done) {
  const { r, x, ch, it } = d, key = JSON.stringify([d.text, ch, priceKey(it.game)]); if (r.blocked || r.status === 'stop' || r.status === 'reroll' && it.rarity !== 'Normal') return null;
  if (later.has(key)) return later.get(key);
  setTimeout(() => { if (later.has(key)) return; let v = null; try { if (r.status === 'go') v = { go: route(x.ctx, x.st) }; else { const s = simulate(x.ctx, 60), k = it.rarity === 'Normal' ? null : route(x.ctx, x.st, 40, 5, -1e9); v = s && { fresh: { cost: s.cost.p50, good: s.typical.mods.filter(m => m.sc >= x.ctx.goodSc).length, score: s.score.p50 }, keep: k }; } } catch (e) { console.error(e); } later.set(key, v || {}); if (later.size > 60) later.delete(later.keys().next().value); done(); }, 30);
  return 'wait';
}
const about = (x, g) => x < 0.1 ? T(`dưới 0.1 ${unit(g)}`, `under 0.1 ${unit(g)}`) : T(`khoảng ${fmt(x, g)}`, `about ${fmt(x, g)}`), nGood = n => T(`${n} dòng tốt`, `${n} good`);
/** Ba con số của cả lộ trình: [nhãn, giá trị]. */
export function outlookFacts(d, o) {
  const g = d.it.game; if (!o || o === 'wait') return [];
  if (o.fresh) return [[T('Làm món mới', 'A new one'), `${about(o.fresh.cost, g)}, ${nGood(o.fresh.good)}`], o.keep && [T('Vẫn làm tiếp món này', 'Carry on with this one'), `${about(o.keep.cost, g)}, ${nGood(o.keep.good)}`], o.keep && [T('Điểm khi xong, mới so với cũ', 'Final score, new against old'), T(`${o.fresh.score.toFixed(0)} và ${o.keep.score.toFixed(0)}`, `${o.fresh.score.toFixed(0)} and ${o.keep.score.toFixed(0)}`)]].filter(Boolean);
  if (!o.go) return []; const q = o.go, n = d.r.steps[0]?.from, sure = d.r.steps[0]?.sure;
  return [[T('Làm hết lộ trình tốn', 'The whole route costs'), about(q.cost, g)], [T('Thường kết thúc với', 'Usually ends with'), nGood(q.good)],
    !sure && q.miss ? [T(`Nếu dòng ${n} trượt`, `If modifier ${n} misses`), { go: T('vẫn làm tiếp', 'keep going'), stop: T('dừng lại', 'stop there'), drop: T('bỏ, làm món mới', 'drop it') }[q.miss]] : q.drop > 0.02 ? [T('Phải bỏ giữa chừng', 'Dropped midway'), pct(q.drop)] : null].filter(Boolean);
}
/** Vì sao chọn cách này, thành câu đọc được. */
export function why(d) {
  const g = d.it.game, times = x => x < 1.95 ? T(`${+x.toFixed(1)} lần`, `${+x.toFixed(1)} times`) : T(`${Math.round(x)} lần`, `${Math.round(x)} times`);
  return d.r.why.map(w => ({
    must: () => T(`${gives({ gives: w.m }).split(':')[0]} là dòng bắt buộc của ${d.ch.name}, mà món này chưa có.`, `${gives({ gives: w.m }).split(':')[0]} is a must-have for ${d.ch.name} and this item lacks it.`),
    value: () => T('Đây là dòng đáng tiền nhất trong các dòng chắc chắn lấy được: có dòng mạnh hơn nhưng giá cao hơn phần được thêm.', 'The best value among the modifiers you can guarantee: stronger ones cost more than they add.'),
    patch: () => T(`Nó giúp bạn chịu ${TYPE[w.t][0]} tốt hơn khoảng ${Math.round(w.p * 100)}%.`, `It lets you take about ${Math.round(w.p * 100)}% more ${TYPE[w.t][1]}.`),
    useful: () => T('Đây là dòng có giá trị nhất còn thiếu mà chắc chắn lấy được.', 'The most valuable missing modifier you can guarantee.'),
    wait: () => T(`Trông vào may rủi thì ${w.n} chỗ ${w.s === 'P' ? 'prefix' : 'suffix'} còn trống chỉ có khoảng ${pct(w.p)} ra dòng đó.`, `Left to luck, the ${w.n} open ${w.s === 'P' ? 'prefix' : 'suffix'} slot(s) hit it only about ${pct(w.p)} of the time.`),
    window: () => T('Essence chỉ dùng được lúc đồ còn Magic, nên phải dùng ngay bước này.', 'An Essence only works while the item is Magic, so it has to be now.'),
    cheaper: () => T(`${useName(w.use)} ${w.sure ? 'cho dòng chắc chắn' : `tỉ lệ ${pct(w.theirs)} thay vì ${pct(w.mine)}`}, nhưng đắt gấp ${times(w.times)}. Với ngân sách ${fmt(d.ch.budget, g)} thì cách rẻ lời hơn.`, `${useName(w.use)} ${w.sure ? 'is guaranteed' : `hits ${pct(w.theirs)} instead of ${pct(w.mine)}`} but costs ${times(w.times)} as much. At ${fmt(d.ch.budget, g)} per item the cheap one pays off more.`),
    stronger: () => T(`Tỉ lệ ${pct(w.mine)} thay vì ${pct(w.theirs)} của ${useName(w.use)}. Phần tốn thêm đáng tiền với ngân sách ${fmt(d.ch.budget, g)}.`, `${pct(w.mine)} instead of ${pct(w.theirs)} with ${useName(w.use)}. Worth the extra at ${fmt(d.ch.budget, g)} per item.`),
    once: () => T('Mỗi món chỉ có 1 dòng Desecrated, nên dùng cho chỗ trống khó lấp nhất.', 'Only one Desecrated modifier fits on an item, so spend it on the hardest slot.'),
    safe: () => T('Bước này chỉ thêm, không đụng tới dòng đang có.', 'This only adds. Existing modifiers are safe.'),
    risk: () => w.p > 0.005 ? T(`Bước này có ${pct(w.p)} xoá mất một dòng tốt. App đã tính phần đó vào.`, `This has a ${pct(w.p)} chance to remove a good modifier. That is already priced in.`) : T('Chỉ các dòng dở bị thay, dòng tốt vẫn an toàn.', 'Only weak modifiers are replaced.'),
    two: () => T('Thêm 2 dòng một lúc rẻ hơn mua 2 orb bậc cao.', 'Adding 2 at once is cheaper than two high-grade orbs.'),
  }[w.k]()));
}
/** Nguồn của các nguyên liệu trong một bước: [tên, câu]. */
export const sources = (use, g) => use.filter(([n]) => n !== 'Bench').map(([n]) => [n, L(sourceOf(g, n))]);

const DEAD = { corrupted: ['Đồ đã Corrupted', 'Orb thường không dùng được nữa.', 'Corrupted', 'Normal orbs no longer work.'], mirrored: ['Đồ Mirrored', 'Không craft được.', 'Mirrored', 'Cannot be crafted.'], sanctified: ['Đồ Sanctified', 'Không craft được nữa.', 'Sanctified', 'Cannot be crafted.'], split: ['Đồ đã Split', 'App chưa hỗ trợ.', 'Split', 'Not supported.'],
  unidentified: ['Đồ chưa Identify', 'Dùng Scroll of Wisdom rồi copy lại.', 'Unidentified', 'Use a Scroll of Wisdom, then copy again.'], unique: ['Đồ Unique', 'Orb thêm hoặc đổi dòng không có tác dụng.', 'Unique', 'Modifier orbs have no effect.'] };
/** Một câu trả lời cho câu hỏi "giờ làm gì?". */
export function verdict(d) {
  const { r, it, ch } = d, g = it.game;
  if (r.blocked) { const q = DEAD[r.blocked]; return { tone: 'stop', head: T(q[0], q[2]), body: T(q[1], q[3]) }; }
  if (r.status === 'drop' && r.soft) return { tone: 'stop', head: T('Làm món mới thì hơn', 'A fresh one is a little better'), body: T(`Làm tiếp vẫn được, theo các bước dưới. Nhưng với ngân sách ${fmt(ch.budget, g)}, base mới thường cho món tốt hơn.`, `You can carry on as below, but with ${fmt(ch.budget, g)} to spend a fresh base usually ends up better.`) };
  if (r.status === 'drop') return { tone: 'drop', head: r.good >= 3 ? T('Bán hoặc bỏ món này', 'Sell or drop this item') : T('Bỏ món này', 'Drop this item'), body: r.mods.length ? T(`${r.good ? `Mới có ${r.good} dòng tốt trên ${r.mods.length}` : 'Chưa có dòng nào tốt'}. Cùng ngân sách ${fmt(ch.budget, g)}, làm từ base mới cho món tốt hơn.`, `${r.good ? `Only ${r.good} good out of ${r.mods.length}` : 'No good modifiers yet'}. With ${fmt(ch.budget, g)} to spend, a fresh base ends up better.`) : T('Cùng ngân sách, base mới cho món tốt hơn.', 'A fresh base ends up better.') };
  if (r.status === 'stop' && r.good <= 2) return { tone: 'stop', head: T('Dùng tạm, đừng đổ thêm orb', 'Use it for now, spend nothing more'), body: T(`Mới có ${r.good} dòng tốt, nhưng ở ngân sách ${fmt(ch.budget, g)} thì mọi bước tiếp đều tốn hơn phần nhận được.`, `Only ${r.good} good modifier(s), but at ${fmt(ch.budget, g)} every further step costs more than it returns.`) };
  if (r.status === 'stop') return { tone: 'stop', head: r.good >= r.total - 1 ? T('Đủ tốt, dừng ở đây', 'Good enough, stop here') : T('Dừng ở đây', 'Stop here'), body: T(`Với ngân sách ${fmt(ch.budget, g)} một món, làm tiếp tốn hơn phần nhận được.`, `At ${fmt(ch.budget, g)} per item, further steps cost more than they return.`) };
  return { tone: 'go' };
}
export const NOTE = { style: st => T(`Chấm theo vũ khí ${st === 'attack_phys' ? 'Physical' : 'Elemental'}, vì các dòng trên món này là loại đó.`, `Scored as ${st === 'attack_phys' ? 'a Physical' : 'an Elemental'} weapon to match its modifiers.`), foreign: () => T('Nhân vật đang chọn không dùng loại đồ này. Điểm chỉ để tham khảo.', 'The selected character does not use this item type. Score is for reference.') };
/** Cảnh báo khi món đòi level cao hơn nhân vật. */
export const tooHigh = d => d.r.needs > d.ch.level ? T(`Cần level ${d.r.needs} mới mặc được, ${d.ch.name} đang level ${d.ch.level}.`, `Requires level ${d.r.needs}; ${d.ch.name} is level ${d.ch.level}.`) : null;
const RES_NAME = { fireRes: 'fireRes', coldRes: 'coldRes', lightRes: 'lightRes', chaosRes: 'chaosRes' };
export function versus(d) {
  const v = d.versus; if (!v) return null; const n = Math.round(v.diff), up = n > 2, dn = n < -2;
  return h('p', { className: `versus ${up ? 'up' : dn ? 'down' : ''}` }, h('b', null, up ? T('Tốt hơn món đang mặc', 'Better than equipped') : dn ? T('Kém hơn món đang mặc', 'Worse than equipped') : T('Ngang món đang mặc', 'Equal to equipped')), h('span', { className: 'num' }, up || dn ? ` (${n > 0 ? '+' : ''}${n} ${T('điểm', 'points')})` : ''),
    !v.take && v.res.length ? [': ', v.res.map(([k, x], i) => [i ? ', ' : '', `${keyName(RES_NAME[k], S.lang)} `, h('span', { className: 'num' }, `${x > 0 ? '+' : ''}${x}%`)])] : '', v.take && takeText(v.take));
}
/** Việc hoàn thiện: rune, Quality, Catalyst, implicit Eldritch, Divine. Mỗi việc là [tiêu đề, giải thích, giá]. */
export function extras(d) {
  const { it, r } = d, g = it.game, out = [], cost = c => c == null ? '' : fmt(c, g); if (r.blocked || r.status === 'drop') return out;
  if (d.runes[0]) { const q = d.runes[0]; out.push([q.r.n, `${it.runes ? T(`Hợp nhất cho ${it.sockets} ô rune`, `Best fit for ${it.sockets} sockets`) : T(`Gắn vào ${it.sockets} ô rune đang trống`, `For ${it.sockets} empty sockets`)}: ${q.r.x.map(short).join(', ')}.`, cost(q.cost)]); }
  for (const f of d.done) out.push({
    quality: () => [f.name, T(`Quality đang ${f.now}%, khoảng ${f.n} viên thì lên 20%.`, `Quality is ${f.now}%, about ${f.n} to reach 20%.`), cost(prices(g)[f.name] * f.n)],
    catalyst: () => [f.name, T(`Làm mạnh ${f.mods.length} dòng loại ${f.what} đang có, tối đa 20%.`, `Boosts ${f.mods.length} ${f.what} modifier(s) by up to 20%.`), cost(f.cost)],
    eldritch: () => [f.stone, T(`Thêm implicit ${f.boss}. Nên nhắm: `, `Adds a ${f.boss} implicit. Aim for: `) + f.best.map(b => `${b.top.map(short).join(', ')} (${pct(b.chance)})`).join('; ') + '.', cost(f.cost[0])],
    divine: () => ['Divine Orb', T('Các con số đang ở phần thấp của bậc, roll lại có thể tăng rõ.', 'Values sit low in their tiers, a reroll can help.'), cost(f.cost)],
  }[f.k]());
  return out;
}
// ---------- Sống sót ----------
export const TYPE = { physical: ['vật lý', 'physical'], fire: ['Lửa', 'fire'], cold: ['Băng', 'cold'], lightning: ['Sét', 'lightning'], chaos: ['Chaos', 'chaos'] };
export const typeName = t => T(TYPE[t][0], TYPE[t][1]), upper = s => s[0].toUpperCase() + s.slice(1), signed = x => `${x > 0 ? '+' : '−'}${Math.abs(x * 100).toFixed(0)}%`;
/** "Chịu đòn: Sét +12%, vật lý −3%". Khác dưới 1% thì không nhắc. */
export const takeText = q => { const L = q.by.filter(([, x]) => Math.abs(x) >= 0.01).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 4); return L.length ? [T('. Chịu đòn: ', '. Hits you can take: '), L.map(([t, x], i) => [i ? ', ' : '', `${typeName(t)} `, h('span', { className: `num ${x > 0 ? 'plus' : 'minus'}` }, signed(x))]), '.'] : ''; };
/** Mọi thứ trang Sống sót cần. null: chưa nhập Life và ba kháng nguyên tố. */
export function survival(ch) {
  const D = G[ch.game].foes, F = foes(D, ch); if (!ready(ch)) return { F, ready: false }; const s = sheetOf(ch), g = ch.game;
  return { ready: true, s, F, holes: holes(s, F, g), killers: killers(s, F, g), big: bigHits(D, s, F, g), tough: toughness(s, F, g) };
}
const upCache = new Map();
/** Mỗi ô: làm món mới (hoặc gắn rune vào ô trống) thì chịu đòn thêm bao nhiêu, tốn bao nhiêu. Tính từng ô một để giao diện không đứng. */
export function upgrades(ch, done) {
  const g = ch.game, key = JSON.stringify([ch.id, ch.level, ch.budget, ch.stats, ch.worn, ch.want, ch.style, ch.def, ch.weapon, ch.offhand, ch.safety, ch.area, ch.maxRes, ch.tune, priceKey(g)]); if (upCache.has(key)) return upCache.get(key);
  const all = SLOTS.map(([s]) => s).filter(s => slotClass(ch, s)), slots = all.filter(s => ch.worn[s]), out = { list: [], left: slots.length, total: slots.length, unknown: all.filter(s => !ch.worn[s]) }; upCache.set(key, out); if (upCache.size > 12) upCache.delete(upCache.keys().next().value);
  const c = full(ch), s0 = sheetOf(ch), D = G[g].foes, F = foes(D, ch), P = prices(g), gear = gearOf(ch);
  const one = () => {
    const s = slots[out.total - out.left], it = wornItem(ch, s);
    try {
      if (it && !it.error) {
        const base = pickBases(G[g], ch, slotClass(ch, s), s, 1)[0], ilvl = Math.max(base?.r.level || 1, Math.min(g === 'poe2' ? 82 : 86, ch.level + 2));
        if (base) { const ctx = new Ctx(G[g], c, base, ilvl, P, [], {}, gear[s]), sim = simulate(ctx, 40), w = prepare(G[g], c, it, P, it), old = w.ctx.sum(w.st); // cùng một thước vì cùng nhân vật và cùng loại đồ
          // Chấm cả 40 món craft thử: món nào hơn món đang mặc, không làm tụt kháng dưới mức nên giữ và không đổi hết damage lấy máu
          if (sim) { const off = put(s0, gear[s], -1, c.mult, g), good = sim.all.map(q => { const s1 = put(off, stateGives(base, q.st), 1, c.mult, g); return { q, s1, take: change(s0, s1, F, g) }; }).filter(q => q.take.all > 0.004 && !breaksCap(s0, q.s1, ch.level) && q.take.by.every(([, x]) => x > -0.35) && q.q.score - old > -3).sort((x, y) => x.take.all - y.take.all), p = good.length / sim.all.length, mid = good[good.length >> 1];
            if (mid && p >= 0.1) out.list.push({ s, k: 'fresh', take: mid.take, p, n: good.length, of: sim.all.length, cost: sim.all.reduce((x, q) => x + q.cost, 0) / sim.all.length / p, base: base.n, unique: it.rarity === 'Unique' }); } }
        if (it.sockets > it.runes && !it.flags.includes('corrupted')) for (const q of bestRunes(prepare(G[g], c, it, P, it).ctx, P, 2)) { const take = change(s0, put(s0, linesGive(q.r.x, true), 1, c.mult, g), F, g); if (take.all > 0.004 && q.cost != null) { const had = out.list.find(o => o.k === 'rune' && o.name === q.r.n); if (had) had.more.push(s); else out.list.push({ s, k: 'rune', take, cost: q.cost, name: q.r.n, line: q.r.x.map(line).join(', '), more: [] }); break; } }
      }
    } catch (e) { console.error(e); }
    out.left--; done(); if (out.left > 0 && upCache.get(key) === out) setTimeout(one, 15);
  };
  if (slots.length) setTimeout(one, 40); return out;
}
/** Xếp theo phần chịu đòn thêm được cho mỗi đồng bỏ ra. */
export const ranked = (u, ch) => u.list.filter(q => q.take.all >= (q.k === 'rune' ? 0.005 : 0.015) && !(q.cost > ch.budget * 1.5)).sort((a, b) => b.take.all / ((b.cost ?? 1) + ch.budget * 0.1) - a.take.all / ((a.cost ?? 1) + ch.budget * 0.1));

// ---------- Khu đang đứng, level: từ log của game ----------
/** Nhận một dòng log. Trả câu cần báo cho người chơi, hoặc null. */
export function fromLog(e) {
  if (e.kind === 'state') { S.logPath = e.path; return null; }
  const mine = S.chars.filter(c => c.game === e.game), now = mine.find(c => c === char()) || mine[mine.length - 1], known = e.name && mine.find(c => c.ign === e.name);
  if (e.kind === 'zone') { if (now && G[e.game].foes.areas[e.id] && (now.area?.id !== e.id || now.area?.l !== e.level)) { now.area = { id: e.id, l: e.level, log: true }; if (!e.old) entered(now, G[e.game].foes); return 'zone'; } if (now && !e.old && now.area?.id === e.id) { entered(now, G[e.game].foes); return 'zone'; } return now && !e.old && /town|hideout/i.test(e.id) ? 'town' : null; }
  if (e.kind === 'level') { const g = !known && S.chars.find(c => c.id === S.native?.id && c.game === e.game); if (g && (g.run?.name === e.name || !(S.notMe || []).includes(e.name) && e.cls === g.cls && (!g.run?.name || !e.old && e.level <= 3))) { if (g.run?.name === e.name && g.run.level === e.level) return null; g.run = { name: e.name, level: e.level }; return 'run'; }
    if (known) { if (e.level !== known.level && (!e.old || e.level > known.level)) { setLevel(known, e.level); return 'level'; } return null; } if (now && !now.ign && !(S.notMe || []).includes(e.name)) { S.ask = { name: e.name, cls: e.cls, level: e.level, game: e.game, id: now.id }; return 'ask'; } return null; }
  if (e.kind === 'death' && known && !e.old) { died(S, known, G[e.game].foes); return 'death'; }
  return null;
}
export const areaName = (g, a) => a ? G[g].foes.areas[a.id]?.n || a.id : null;

// ---------- Nhập từ Path of Building ----------
const tagOf = b => Object.entries(DEFENCES).find(([, d]) => b.g.includes(d[2]))?.[0];
/** Kiểu gây damage đoán theo skill chính. */
function styleFrom(g, name) {
  const w = GEMS[g], x = name && w.get(name); if (!x || x.sup) return null; if (g === 'poe2' && x.n === 'Demon Magus') return 'minion_magus'; if (x.set.has('CreatesMinion') || x.set.has('Minion')) return 'minion';
  const V = [...w.view(x).types].map(t => t.toLowerCase()), el = V.find(t => ['fire', 'cold', 'lightning'].includes(t)); if (x.set.has('ThrowsTrap') && g === 'poe2') return 'trap'; if (x.set.has('Attack')) return el && !V.includes('physical') || x.set.has('Lightning') || x.set.has('Cold') || x.set.has('Fire') ? 'attack_ele' : 'attack_phys';
  if (V.includes('chaos') || x.set.has('Chaos')) return 'chaos_dot'; return el ? `spell_${el}` : V.includes('physical') ? 'spell_physical' : null;
}
/** Nhân vật sống bằng loại giáp nào: nhìn chỉ số thật, không nhìn cái áo (áo Unique hay lệch loại). */
const ownDef = (st, lv) => { const L = [[st.armour > lv * 28, 'ar'], [st.evasion > lv * 28, 'ev'], [st.es > st.life * 0.35, 'es']].filter(x => x[0]).map(x => x[1]).join('_'); return DEFENCES[L] ? L : null; };
/** Dán mã Path of Building: điền level, class, chỉ số, đồ đang mặc và bộ gem. Trả câu tóm tắt. */
export async function importBuild(code, into = null, { fresh = false } = {}) {
  let xml; try { xml = /<PathOfBuilding/.test(code) ? tidyXml(code) : await decode(code); } catch { throw new Error(T('mã bị thiếu hoặc không phải mã Path of Building', 'the code is incomplete or not a Path of Building code')); }
  const b = readBuild(xml); if (!b) throw new Error(T('mã này không phải của Path of Building', 'this is not a Path of Building code')); const g = b.game, cls = CLASSES[g][b.cls] ? b.cls : null; const short = await encode(xml.trim()); /* luôn cất bản đã sửa, để chép mã ra Path of Building cũng đúng */
  const worn = {}, byName = n => G[g].byName.get(n)?.c; for (const [s, raw] of Object.entries(b.items)) { const t = itemText(raw, g, byName), it = t && read(t, g); if (it && !it.error) worn[s] = t; }
  const St = stagesOf(xml), many = St.list.length > 1; /* build mẫu nhiều mốc không bao giờ ghi đè lên nhân vật của người chơi, và ngược lại */
  let ch = into || (many ? S.chars.find(c => c.game === g && c.cls === cls && c.stages?.length === St.list.length && c.stages.every((x, i) => x.name === St.list[i].name)) : fresh ? null : ownerOf(S.chars.filter(c => !c.guide && !(c.stages?.length > 1)), { game: g, cls, level: b.level, worn }, char())) || null; const kin = S.chars.filter(c => c.game === g && c.cls === cls && c.code), added = !ch;
  if (added) { ch = newCharacter(g, cls || Object.keys(CLASSES[g])[0]); const n = b.asc || ch.name, used = new Set(S.chars.map(c => c.name)); let k = 1; while (used.has(k > 1 ? `${n} ${k}` : n)) k++; ch.name = k > 1 ? `${n} ${k}` : n; S.chars.push(ch); } S.cur = ch.id;
  if (b.asc && (ch.name === ch.cls || ch.name === cls)) ch.name = b.asc; ch.pob = true; ch.code = short; ch.done = []; ch.mainSkill = null; delete ch.picked; delete ch.byHand; delete ch.act; delete ch.ticks; delete ch.bonus; ch.rev = (ch.rev || 0) + 1; /* dán lại đúng mã cũ vẫn phải mở lại từ đầu */ if (S.plans) delete S.plans[ch.id]; ch.deaths ??= []; setLevel(ch, b.level); const st = statsFrom(b.stat); if (st.life > 0) { ch.stats = st; ch.maxRes = maxFrom(b.stat); ch.statsAt = b.level; ch.tune = tuneFrom(b.stat, ch); }
  if (many) { ch.stages = St.list.map(({ name, level }) => ({ name, level })); ch.stage = St.at; } else { delete ch.stages; delete ch.stage; } delete ch.blank; S.chars = S.chars.filter(c => c.code || !c.blank); if (Object.keys(worn).length) ch.worn = worn; gearCache.clear(); wornCache.clear();
  const w = GEMS[g], sets = b.groups.map((names, i) => ({ i, L: names.map(n => w.get(n)).filter(Boolean) })).map(q => ({ ...q, main: q.L.find(x => !x.sup) })).filter(q => q.main && q.L.length > 1); if (sets.length) ch.gems = sets.sort((x, y) => (y.i === b.main - 1) - (x.i === b.main - 1)).map((q, k) => ({ id: `p${k}${Math.random().toString(36).slice(2, 6)}`, main: q.main.n, parts: q.L.filter(x => x !== q.main).map(x => x.n).slice(0, 5) }));
  if (added && many && sets[0]) { const n = `${sets[0].main.n} ${b.asc || b.cls}`, used = new Set(S.chars.filter(c => c !== ch).map(c => c.name)); if (!used.has(n)) ch.name = n; }
  const style = styleFrom(g, sets[0]?.main.n); if (style && STYLES[style]) ch.style = style; const wp = wornItem(ch, 'weapon')?.base?.c, of = wornItem(ch, 'offhand')?.base?.c, body = wornItem(ch, 'body')?.base; if (wp && weaponsFor(g, ch.style).includes(wp)) ch.weapon = wp; else if (!weaponsFor(g, ch.style).includes(ch.weapon)) ch.weapon = weaponsFor(g, ch.style)[0];
  ch.offhand = !needsOffhand(ch.weapon) ? 'none' : needsOffhand(ch.weapon) === 'Quiver' ? 'Quiver' : of && /Focus|Shield|Targe|Buckler/.test(of) ? of : 'none'; const own = st.life > 0 && ownDef(st, b.level); if (own) ch.def = own; else if (body && tagOf(body)) ch.def = tagOf(body); parsed.clear();
  /* Đang chơi một build mẫu từ level 1 mà vừa nhập nhân vật thật cùng class: từ đây app dẫn nhân vật thật, theo đúng build đó */
  const led = !many && !ch.guide && !fresh && S.chars.find(c => c.id === S.native?.id && c !== ch && c.game === g && c.cls === ch.cls); if (led) { ch.follow = led.id; ch.lead = 'build'; if (led.run?.name) ch.ign ??= led.run.name; if (led.boons) ch.boons = [...new Set([...(ch.boons || []), ...led.boons])]; delete led.run; S.native = { ...S.native, id: null }; }
  const kept = added && kin.length ? T(` Đây là nhân vật mới tên ${ch.name}, ${kin.map(c => c.name).join(', ')} vẫn còn nguyên.`, ` Added as ${ch.name}; ${kin.map(c => c.name).join(', ')} stays as it was.`) : '';
  return T(`Đã nhập ${b.asc || b.cls} level ${b.level}: ${Object.keys(worn).length} món đang mặc, ${sets.length} bộ gem.${kept}`, `Imported ${b.asc || b.cls} level ${b.level}: ${Object.keys(worn).length} items, ${sets.length} gem setups.${kept}`);
}
/** Thanh tiêu đề đúng như trong game: unique, rare, magic, normal, gem, hoặc điểm trên cây (node-n, node-k...). Hình lấy từ Path of Building. */
export const bar = (g, kind, name, sub, tag = 'b') => h('div', { className: `bar b-${kind}${/^(?:magic|normal|gem)$/.test(kind) ? ' low' : ''}`, style: `--hd:url(tree/head-${g}-${kind}.webp);--cut:${/^(?:magic|normal|gem)$/.test(kind) ? g === 'poe1' ? 55 : 47 : g === 'poe1' && kind !== 'node-j' ? 79 : 71}` }, h(tag, null, name), sub ? h('span', null, sub) : '');
/** Gem đang cắm ở ô đó bị gì khi thay món (xem gemsLost trong unique.js). */
export const gemNote = q => { const who = q.names.length ? ` (${q.names.join(', ')})` : ''; return q.by ? T(`Mọi gem cắm trong món này bị ép thành ${q.by}, nên gem đang cắm ở ô đó${who} không còn dùng như cũ.`, `Every gem socketed in this item becomes ${q.by}, so the gems you keep there${who} stop working as before.`) : q.room ? T(`Món này chỉ có ${q.room} lỗ gem, không đủ chỗ cho gem đang cắm ở ô đó${who}.`, `This item has only ${q.room} gem socket${q.room > 1 ? 's' : ''}, not enough for the gems you keep there${who}.`) : T(`Món này không có lỗ gem: mất chỗ của gem đang cắm ở ô đó${who}.`, `This item has no sockets: the gems you keep there${who} lose their place.`); };
/** Món thay phải đủ link như món đang mặc (xem relink trong plan.js). */
export const linkNote = q => q.ready ? T(`Ô này đang cắm bộ ${q.n} gem, nên giá ở đây là giá món đã có sẵn ${q.n} link. `, `You keep ${q.n} linked gems here, so this is the price of one that is already ${q.n}-linked. `) : T(`Giá đã gồm ${fmt(q.cost, 'poe1')} để lên ${q.n} link như món đang dùng (${q.n === 6 ? "1.500 Orb of Fusing và 350 Jeweller's Orb" : "150 Orb of Fusing và 70 Jeweller's Orb"} ở Crafting Bench). Mua món có sẵn ${q.n} link thì khỏi tốn khoản này. `, `Includes ${fmt(q.cost, 'poe1')} to reach ${q.n} links like your current item (${q.n === 6 ? "1,500 Orbs of Fusing and 350 Jeweller's Orbs" : "150 Orbs of Fusing and 70 Jeweller's Orbs"} at the crafting bench). An already linked one saves this. `);
/** Vũ khí này không đi cùng món đang cầm ở tay kia: số đo đã tính là phải bỏ món đó. */
export const bareHand = () => T('Không cầm chung được với món ở tay kia, số này đã tính là bỏ món đó. ', 'Cannot be held with your other hand item; these numbers already leave it out. ');
export const slotName = s => { const q = SLOTS.find(([k]) => k === s); return q ? T(q[1], q[2]) : ''; };
export { SLOTS, slotClass };
