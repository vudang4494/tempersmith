// Phần dùng chung của cửa sổ chính và bảng cạnh chuột: trạng thái, chữ, hình và khối "dòng 1 đến dòng 6".
import { advise, bestRunes, compare, prepare } from './advice.js';
import { GAMES } from './build-data.js';
import { sourceOf } from './catalog.js';
import { Game } from './core.js';
import { finish } from './finish.js';
import { Gems } from './gems.js';
import { keyName, keysOf, viLine } from './keys.js';
import { parseItem } from './parse.js';
import { route, simulate } from './planner.js';
import { table } from './prices.js';
import { CLASSES, SLOTS, newCharacter, slotClass } from './profiles.js';
import { poe1 } from './rules-poe1.js';
import { poe2 } from './rules-poe2.js';

export const HOST = !!window.TEMPERSMITH, RULES = { poe1, poe2 }, G = {}, GEMS = {};
const ME = Math.random().toString(36).slice(2);
export const T = (vi, en) => S.lang === 'vi' ? vi : en, L = a => S.lang === 'vi' ? a[0] : a[1];
export const h = (tag, props, ...kids) => {
  const e = tag === 'svg' || tag === 'path' ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else if (k in e && k !== 'list' && !e.ownerSVGElement && tag !== 'svg' && tag !== 'path') e[k] = v; else e.setAttribute(k === 'className' ? 'class' : k, v); }
  e.append(...kids.flat(9).filter(k => k != null && k !== false && k !== '').map(k => k.nodeType ? k : String(k))); return e;
};

// ---------- Trạng thái ----------
const DEFAULT = { lang: 'vi', chars: [], cur: null, slot: null, prices: {}, custom: { poe1: {}, poe2: {} }, watch: null, ilvl: {}, base: {} };
export let S = structuredClone(DEFAULT);
let bundled = null, saveTimer;
export async function api(path, opt) { const r = await fetch(`api/${path}`, opt); if (!r.ok) throw new Error((await r.text()).slice(0, 200) || r.status); return r; }
export async function load() {
  let raw = null; try { raw = HOST ? await (await api('state')).json() : JSON.parse(localStorage.getItem('tempersmith') || 'null'); } catch { /* lần đầu chạy */ }
  S = { ...structuredClone(DEFAULT), ...raw }; for (const c of S.chars) { c.want ??= {}; c.stats ??= {}; c.worn ??= {}; c.gems ??= []; }
  bundled ??= await (await fetch('prices.json')).json();
  await Promise.all(Object.keys(GAMES).map(async g => { G[g] ??= new Game(await (await fetch(`data/${g}.json`)).json(), RULES[g]); }));
  await Promise.all(Object.keys(GAMES).map(async g => { GEMS[g] ??= new Gems(await (await fetch(`gems/${g}.json`)).json()); }));
  if (!S.chars.length) { S.chars = [newCharacter('poe2', 'Witch'), newCharacter('poe1', 'Witch')]; S.cur = S.chars[0].id; }
  document.documentElement.lang = S.lang;
}
export function save() {
  clearTimeout(saveTimer); wornCache.clear();
  saveTimer = setTimeout(() => { const j = JSON.stringify(S); if (HOST) api('state', { method: 'POST', body: j, headers: { 'X-Client': ME } }).catch(() => {}); else try { localStorage.setItem('tempersmith', j); } catch { /* trình duyệt chặn lưu */ } }, 250);
}
export function listen(on) {
  if (!HOST) return; const ev = new EventSource('api/events');
  for (const [k, f] of Object.entries(on)) ev.addEventListener(k, e => { const d = JSON.parse(e.data); if (k !== 'state' || d !== ME) f(d); });
}
export const char = () => S.chars.find(c => c.id === S.cur) || S.chars[0];
export const priceSnap = g => S.prices[g]?.date > bundled[g].date ? S.prices[g] : bundled[g], prices = g => table(priceSnap(g), G[g].data, S.custom[g]);

// ---------- Chữ ----------
export const unit = g => g === 'poe2' ? 'Exalted' : 'Chaos';
export const fmt = (x, g) => { if (!Number.isFinite(x)) return '?'; const d = priceSnap(g).divine; return x >= d ? `${+(x / d).toFixed(x / d < 10 ? 1 : 0)} Divine` : `${x < 0.1 ? '< 0.1' : +x.toFixed(x < 10 ? 1 : 0)} ${unit(g)}`; };
export const pct = p => p >= 0.995 ? '100%' : p < 0.001 ? '< 0.1%' : `${(p * 100).toFixed(p < 0.1 ? 1 : 0)}%`;
export const useName = use => use.map(([n, q]) => `${q > 1 ? `${q} × ` : ''}${n === 'Bench' ? 'Crafting Bench' : n}`).join(' + ');
export const line = x => S.lang === 'vi' && viLine(x) ? viLine(x) : x;
const plain = x => x.replace(/(\d)\([^)]*\)/g, '$1');
export const modText = m => (m.txt || m.m.x).map(x => line(plain(x))).join(', '), modEn = m => (m.txt || m.m.x).map(plain).join(' / ');
const DEF = ['es', 'armour', 'evasion'];
/** Tên ngắn của một loại dòng. Ba dòng Energy Shield khác nhau có ba tên khác nhau. */
export function famName(e) {
  const form = new Map(); // khoá -> cộng số, cộng phần trăm, hay cả hai
  for (const x of e.m.x) for (const k of keysOf(x)) { const f = form.get(k) || new Set(); if (DEF.includes(k)) f.add(/increased/.test(x) ? '%' : T('số', 'flat')); form.set(k, f); }
  return [...form].map(([k, f]) => keyName(k, S.lang) + (f.size ? ` (${[...f].sort().reverse().join(T(' và ', ' and '))})` : '')).join(' + ') || e.m.x[0];
}
const short = x => line(x).replace(/ đến /g, '–');
export const givesText = m => m.x.map(short).join(', ');

// ---------- Hình ----------
const ART = {
  pin: 'M9 3h6l-1 6 4 4H6l4-4-1-6Zm3 10v8', close: 'M6 6l12 12M18 6 6 18', open: 'M5 5h6M5 5v14h14v-6M13 5h6v6M19 5l-9 9',
  gear: 'M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7ZM12 3v3m0 12v3M3 12h3m12 0h3M5.600 5.600l2.200 2.200m8.400 8.400 2.200 2.200m0-12.800-2.200 2.200m-8.400 8.400-2.200 2.200',
};
export const art = n => h('svg', { viewBox: '0 0 24 24', class: 'art', 'aria-hidden': 'true' }, h('path', { d: ART[n] }));

// ---------- Phân tích món đồ ----------
const SLOT_OF = { Helmet: 'helmet', 'Body Armour': 'body', Gloves: 'gloves', Boots: 'boots', Belt: 'belt', Amulet: 'amulet', Ring: 'ring' };
export const slotOf = base => SLOT_OF[base.c] || (/Focus|Shield|Targe|Buckler|Quiver/.test(base.c) ? 'offhand' : base.c === 'Jewel' ? null : 'weapon');
const parsed = new Map(), wornCache = new Map();
const read = (text, g) => { const k = g + text; if (!parsed.has(k)) parsed.set(k, parseItem(text, G, g)); return parsed.get(k); };
export const wornItem = (ch, slot) => slot && ch.worn[slot] ? read(ch.worn[slot], ch.game) : null;
/** Món đồ dạng văn bản -> mọi thứ cần để vẽ. null: văn bản không phải món đồ. */
export function analyse(text, slot = null, from = char()) {
  const it = read(text, from.game); if (!it) return null; if (it.error) return { it, text, error: true };
  let ch = from; if (ch.game !== it.game) { ch = S.chars.find(c => c.game === it.game); if (!ch) { ch = newCharacter(it.game, Object.keys(CLASSES[it.game])[0]); S.chars.push(ch); } }
  slot ??= slotOf(it.base); if (slot === 'ring' && S.slot === 'ring2') slot = 'ring2';
  const worn = wornItem(ch, slot), P = prices(it.game), x = prepare(G[it.game], ch, it, P, worn), mine = worn && ch.worn[slot].trim() === text.trim();
  return { it, text, slot, ch, x, r: advise(x, it), mine, versus: worn && !mine ? compare(x, it, worn) : null, runes: it.sockets && !it.flags.includes('corrupted') ? bestRunes(x.ctx, P, 1) : [], done: finish(x.ctx, it, x.st) };
}
/** Tóm tắt món đang mặc để ghi trên hình nhân. */
export function wornGrade(ch, slot) {
  if (!ch.worn[slot]) return null; const k = ch.id + slot;
  if (!wornCache.has(k)) { const it = read(ch.worn[slot], ch.game); let v = null; if (it && !it.error) { const { ctx, st } = prepare(G[ch.game], ch, it, prices(ch.game), it); v = { it, good: st.mods.filter(m => m.sc >= ctx.goodSc).length, score: ctx.sum(st) }; } wornCache.set(k, v); }
  return wornCache.get(k);
}

// ---------- Lưỡi kiếm: mỗi dòng của món đồ là một đốt thép ----------
const riskText = r => r.all ? T('Mọi dòng hiện có sẽ mất.', 'All current modifiers are lost.') : r.mods.length ? T('Có thể mất: ', 'May remove: ') + r.mods.map(q => `${modText(q.m).split(':')[0]} ${pct(q.p)}`).join(', ') : '';
export const risk = r => { const t = riskText(r); return t && h('p', { className: 'risk' }, t); };
const gives = s => [s.gives, ...(s.a?.also || [])].map(givesText).join(', ');
/** Câu giải thích cách dùng. Dòng chắc chắn được gọi thẳng tên. */
export const explain = s => { const t = L([s.a.vi, s.a.en]); if (!s.gives) return [t, '.']; const [a, b] = t.split(/chắc chắn (?:thêm|có) dòng này|guarantees this modifier|(?:, )?with this modifier guaranteed/); return b == null ? [t, ': ', h('b', null, gives(s)), '.'] : [a, T('chắc chắn có ', 'guarantees '), h('b', null, gives(s)), b, '.']; };
export const odds = (s, n = 3) => s.sure ? [T('Chắc chắn có ', 'Guarantees '), h('b', null, gives(s))]
  : s.chance == null ? '' : [h('b', { className: 'num' }, pct(s.chance)), T(' ra dòng có ích', ' for a useful modifier'), s.targets.length ? ': ' : '', s.targets.slice(0, n).map((t, i) => [i ? ', ' : '', famName(t.e), ' ', h('span', { className: 'num' }, pct(t.p))])];
const alt = (s, g) => h('p', { className: 'alt' }, T('Hoặc ', 'Or '), useName(s.use), ', ', fmt(s.cost, g), ': ', s.sure ? [T('chắc chắn có ', 'guarantees '), gives(s)] : [h('span', { className: 'num' }, pct(s.chance ?? 0)), T(' ra dòng có ích', ' for a useful one')], '.');
const tier = m => m.T ? T(`bậc ${m.T} trên ${m.nT}`, `tier ${m.T} of ${m.nT}`) : '';
const flags = m => [m.fr && 'Fractured', m.de && 'Desecrated', m.cr && 'crafted'].filter(Boolean);
export const seg = (cls, no, ...body) => h('li', { className: `seg ${cls}` }, h('i', { className: 'steel', 'aria-hidden': 'true' }, h('span', null, no)), h('div', { className: 'what' }, ...body));
export const head = (a, b) => h('div', { className: 'line' }, h('b', null, a), b && h('span', { className: 'side num' }, b));

/** full: cửa sổ chính, có thêm dòng tiếng Anh gốc và giải thích cách dùng. */
export function rail(d, full = false) {
  const { r, it } = d, g = it.game, rows = [], drop = r.status === 'drop', show = !r.blocked && (!drop || r.soft);
  r.mods.forEach(({ m, grade }, i) => rows.push(seg(grade === 'good' ? 'good' : grade === 'ok' ? 'good pale' : 'bad', i + 1, head(modText(m), [full ? (m.s === 'P' ? 'prefix' : 'suffix') : '', grade === 'bad' ? T('không cần', 'not needed') : tier(m), ...flags(m)].filter(Boolean).join(', ')), full && S.lang === 'vi' && h('p', { className: 'en' }, modEn(m)))));
  if (show) r.steps.forEach((s, i) => rows.push(seg(i || drop ? 'raw' : 'hot', s.a.rm || s.a.all ? '↻' : s.count > 1 ? `${s.from}–${s.from + 1}` : s.from, head(useName(s.use), s.a.priced ? fmt(s.cost, g) : T('chưa có giá', 'no price')),
    h('p', null, full && !i ? [explain(s), ' ', s.sure ? '' : [odds(s), s.chance == null ? '' : '.']] : odds(s)), risk(s.risk), s.other && alt(s.other, g))));
  const left = r.open.P + r.open.S, planned = r.steps.reduce((a, s) => a + (s.a.rm || s.a.all ? 0 : s.count), 0);
  if (show && left > planned && it.rarity === 'Rare' && r.status !== 'go') rows.push(seg('raw', '', h('p', { className: 'dim' }, T(`Còn trống ${r.open.P} prefix, ${r.open.S} suffix`, `${r.open.P} prefix and ${r.open.S} suffix open`))));
  return h('ol', { className: `blade${full ? ' full' : ''}` }, rows);
}

// ---------- Lộ trình, lý do, nguồn, hoàn thiện ----------
const later = new Map();
/** Tính phần nặng sau khi đã vẽ xong: lộ trình từ món này, hoặc chi phí làm món mới nếu nên bỏ. done(kết quả) được gọi một lần. */
export function outlook(d, done) {
  const { r, x, ch, it } = d, key = JSON.stringify([d.text, ch, priceSnap(it.game).date, S.custom[it.game]]); if (r.blocked || r.status === 'stop' || r.status === 'reroll' && it.rarity !== 'Normal') return null;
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
    v.res.length ? [': ', v.res.map(([k, x], i) => [i ? ', ' : '', `${keyName(RES_NAME[k], S.lang)} `, h('span', { className: 'num' }, `${x > 0 ? '+' : ''}${x}%`)])] : '');
}
/** Việc hoàn thiện: rune, Quality, Catalyst, implicit Eldritch, Divine. Mỗi việc là [tiêu đề, giải thích, giá]. */
export function extras(d) {
  const { it, r } = d, g = it.game, out = [], cost = c => c == null ? '' : fmt(c, g); if (r.blocked || r.status === 'drop') return out;
  if (d.runes[0]) { const q = d.runes[0]; out.push([q.r.n, `${it.runes ? T(`Hợp nhất cho ${it.sockets} ô rune`, `Best fit for ${it.sockets} sockets`) : T(`Gắn vào ${it.sockets} ô rune đang trống`, `For ${it.sockets} empty sockets`)}: ${q.r.x.map(short).join(', ')}.`, cost(q.cost)]); }
  for (const f of d.done) out.push({
    quality: () => [f.name, T(`Quality đang ${f.now}%, nâng lên 20%.`, `Quality is ${f.now}%, raise it to 20%.`), cost(prices(g)[f.name])],
    catalyst: () => [f.name, T(`Làm mạnh ${f.mods.length} dòng loại ${f.what} đang có, tối đa 20%.`, `Boosts ${f.mods.length} ${f.what} modifier(s) by up to 20%.`), cost(f.cost)],
    eldritch: () => [f.stone, T(`Thêm implicit ${f.boss}. Nên nhắm: `, `Adds a ${f.boss} implicit. Aim for: `) + f.best.map(b => `${b.top.map(short).join(', ')} (${pct(b.chance)})`).join('; ') + '.', cost(f.cost[0])],
    divine: () => ['Divine Orb', T('Các con số đang ở phần thấp của bậc, roll lại có thể tăng rõ.', 'Values sit low in their tiers, a reroll can help.'), cost(f.cost)],
  }[f.k]());
  return out;
}
export const slotName = s => { const q = SLOTS.find(([k]) => k === s); return q ? T(q[1], q[2]) : ''; };
export { SLOTS, slotClass };
