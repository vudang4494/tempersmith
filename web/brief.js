// Bản tóm tắt cho bảng cạnh game. Cửa sổ chính tính rồi gửi sang; bảng chỉ vẽ lại và gửi lệnh về, nên hai nơi không bao giờ nói khác nhau.
import { E, holds, replant } from './engine.js';
import { G, ML, S, T, areaName, char, fmt, h, priceSnap } from './common.js';
import { HIT, big, buy, detail, doStep, fold, gift, idOf, near2, pct1, planOf, skipStep, specOf, spot, title } from './me-ui.js';
import { kindOf } from './menu.js';
import { heroUrl } from './art.js';
import { capOf, guard, hits, penaltyAt, shift, wants, weakest, prowl } from './road.js';
import { blows, tierFor } from './maps.js';
import { judge, margin, placeOf } from './diary.js';
import { rankAll, stringFor } from './map-ui.js';
import { uniqueUrl } from './trade.js';
import { treeOf } from './tree-ui.js';
import { graft } from './tree.js';
import { swaps } from './hunt.js';
import { bestRoutes } from './market-ui.js';
import { lastLoot, lootOf, short } from './lens-ui.js'; import { grade } from './loot.js';
import { say } from './lines-vi.js'; import { glue } from './lines-gram.js';

const flat = x => h('p', null, x).textContent.replace(/\s+/g, ' ').trim(), gain = c => ({ dmg: Math.abs(c.dmg) >= 0.001 ? pct1(c.dmg) : null, tough: Math.abs(c.tough) >= 0.001 ? pct1(c.tough) : null });
/** Nhân vật ứng với game đang mở: người đang chọn, không thì người dùng gần nhất của game đó. */
export function playing(game) { const now = char(); if (!game || now.game === game) return now; const L = S.chars.filter(c => c.game === game && !c.blank), last = S.lastOf?.[game]; return L.find(c => c.id === last) || L[L.length - 1] || null; }

const penOf = (ch, D) => (holds(ch) ? E.info?.penalty : null) ?? D?.pen ?? -60;
/** Khu đang đứng: năm loại damage chịu được mấy đòn. Chưa biết đang ở đâu thì lấy chặng đang nhắm. */
function danger(ch, P) {
  const g = ch.game, D = G[g].foes, p = ch.area ? placeOf(g, D, ch.area) : null, pl = S.plans?.[ch.id]; if (!P.base) return null; let L, need, name, sub, here = false, leg = null;
  if (p) { const j = judge(g, D, ch.area, P.base, penOf(ch, P.D), pl?.need || undefined, margin(S, g)); if (!j) return null; L = guard(shift(P.base, (p.map ? -60 : penaltyAt(g, p.act)) - penOf(ch, P.D), g), p.map ? blows(D, p.l) : p.blow); need = j.need; here = true; name = areaName(g, ch.area); sub = p.map ? T(`Map bậc ${p.t}, level ${p.l}`, `Tier ${p.t} map, level ${p.l}`) : `Act ${p.act}, level ${p.l}`; leg = p; }
  else { const x = P.now; if (!x) return null; L = guard(shift(P.base, x.by, g), x.blow); need = x.need; name = x.leg ? x.leg.boss : T(`Map bậc ${x.t}`, `Tier ${x.t} maps`); sub = ch.area && areaName(g, ch.area) ? T(`Đang ở ${areaName(g, ch.area)}, không có gì nguy hiểm`, `You are in ${areaName(g, ch.area)}, nothing dangerous here`) : T('Chặng đang nhắm', 'Your current goal'); leg = x.leg || null; }
  const w = weakest(L), i = HIT.findIndex(k => k[0] === w.t), who = leg?.who?.[i], short = w.n < need * 0.999;
  let foes = []; if (!p?.map && P.now?.leg) try { foes = prowl(g, D, P.now.leg, shift(P.base, P.now.by, g), 3).map(y => ({ who: y.who, at: y.at, x: y.x })); } catch { foes = []; }
  return { here, name, sub, tone: !short ? 'ok' : w.n < 1.2 ? 'bad' : 'mid', need, needs: wants(need), type: T(HIT[i][1], HIT[i][2]), blow: big(w.blow), n: hits(w.n), who: who ? `${who.n} (Rare)` : 'boss', rows: L.map((y, k) => ({ t: y.t, name: T(HIT[k][1], HIT[k][2]), n: y.n, hits: hits(y.n), short: y.n < need * 0.985, low: y === w })), foes };
}
/** Việc cần làm, gọn: tên, được gì, giá, và chữ để dán vào ô tìm trong game. */
function stepsOf(ch, P) {
  const g = ch.game, free = gift(P.D), L = [...(free ? [{ ...free, free: true }] : []), ...fold(P.list())];
  return L.slice(0, 12).map((c, i) => { const need = c.free ? '' : buy(c, g), copy = c.kind === 'tree' ? c.goals?.[0] : c.kind === 'swap' ? c.uniq ? c.name : null : c.kind === 'support' ? c.name : c.use?.[0]?.[0] || null; return { id: `${c.free ? 'free|' : ''}${idOf(c)}`, n: i + (free ? 0 : 1), free: !!c.free, kind: c.kind, title: title(c), why: c.free ? c.near >= 0.05 ? T('Chỉ cần một Uncut Support Gem.', 'All it takes is an Uncut Support Gem.') : T('Đổi gem này không tốn tiền.', 'This gem swap costs nothing.') : flat(detail(c, P.base)), need: c.kind === 'swap' || c.kind === 'tree' ? '' : need, pic: specOf(c), hits: c.hits1 != null ? near2(c.hits0, c.hits1) : null, ...gain(c), price: c.free ? c.near >= 0.05 ? fmt(c.near, g) : T('miễn phí', 'free') : c.cost ? fmt(c.cost, g) : c.gold ? T('tốn vàng', 'gold') : T('miễn phí', 'free'), copy, link: c.kind === 'swap' && c.uniq ? uniqueUrl(g, priceSnap(g).league, c.name, c.base) : null }; });
}
const lineOf = q => glue(q.sd).map(x => say(x, ML())).join('. ');
/** Điểm passive kế tiếp theo thứ tự đáng lấy nhất. */
function treeNext(ch, P) {
  const t = treeOf(ch, P.p.taste); if (!t) return null; const step = s => { const head = s.goal.k === 's' && s.add.find(q => q.k === 'N') || s.goal; return { name: head.name, n: s.add.length, line: lineOf(head), ...gain(s) }; };
  return { free: t.free || 0, next: t.next.steps.slice(0, 5).map(step), swap: t.swap.steps.length ? { n: t.swap.steps.reduce((a, s) => a + s.add.length, 0), ...gain(t.swap) } : null };
}

// ---------- Chuỗi tìm map trong stash ----------
let strings = { k: '' };
function mapStrings(ch, P, again) {
  if (!P.R || P.R[0]?.leg) return null; const g = ch.game, tier = S.mapTier?.[ch.id] || tierFor(g, ch.level), hard = !!S.mapHard?.[g], k = JSON.stringify([ch.id, tier, hard, ch.done?.length, ch.rev, JSON.stringify(S.mapPick?.[ch.id] || 0)]), out = { tier, max: 16 };
  if (strings.k === k) return { ...out, ...strings.v }; if (E.at !== 'ready' || !holds(ch) || E.scan) return { ...out, wait: true };
  strings = { k, v: { wait: true } }; rankAll(ch, tier, hard).then(r => { const a = stringFor(r, ch, true), b = stringFor(r, ch, false); if (strings.k !== k) return; strings.v = { safe: a.on.length ? a.text : '', risky: b.on.length ? b.text : '', n: a.on.length }; again(); }, () => { if (strings.k === k) { strings = { k, v: { fail: true } }; again(); } }); return { ...out, wait: true };
}
/** Đống loot vừa soi trên màn hình: món đáng giá nhất đứng đầu. */
function lootBox(g) { const o = lootOf(), l = lastLoot(), snap = priceSnap(g), p = v => { const [a, u] = short(v, snap, g); return `${a} ${u.replace(' Orb', '')}`; }; return { on: o.on, key: o.key, items: l?.g === g && Date.now() - l.at < 18e5 ? l.items.slice(0, 6).map(x => ({ n: x.n, q: x.q, of: x.kind === 'maybe' ? x.of : 0, most: x.kind === 'maybe' ? x.names[0] : '', lv: grade(x, snap.divine), price: x.kind === 'maybe' ? T(`tới ${p(x.each)}`, `up to ${p(x.each)}`) : p(x.total) })) : [], total: l?.g === g && l.items.length ? p(l.items.reduce((a, x) => a + x.total, 0)) : '' }; }
/** Toàn bộ những gì bảng cần. pulse: việc vừa xảy ra trong game. recent: các món vừa copy. */
export function brief({ game = null, pulse = null, recent = [], again = () => {} } = {}) {
  const ch = playing(game?.game), dock = S.dock || {}; if (!ch) return { lang: S.lang, g: game?.game, none: true, dock };
  const g = ch.game, base = { lang: S.lang, g, dock, trade: S.tradeIn || 'game', watch: !!S.watch, log: !!S.log?.on, who: { id: ch.id, name: ch.name, kind: kindOf(ch), level: ch.level }, face: heroUrl(g, holds(ch) ? E.info?.asc || ch.asc : ch.asc, ch.cls), others: S.chars.filter(c => c !== ch && c.game === g && !c.blank).slice(-6).map(c => ({ id: c.id, name: c.name, kind: kindOf(c), level: c.level })), recent, pulse, loot: lootBox(g), routes: bestRoutes(g), money: g === 'poe2' ? swaps(priceSnap(g)).filter(x => !x.thin && x.rate > 0.05).slice(0, 3).map(x => ({ from: x.from, to: x.to, cost: fmt(x.cost, g), get: fmt(x.get, g), gain: fmt(x.gain, g) })) : [] };
  if (!ch.code) return { ...base, blank: true }; const P = planOf(ch); if (!P.base) return { ...base, wait: E.error && E.at === 'error' ? 'error' : 'load' };
  const { aim, now, R } = P, d = danger(ch, P), steps = stepsOf(ch, P), sum = steps.length ? P.onRoad ? aim.leg ? T(`Để đủ trâu cho ${spot(aim)}`, `To be ready for ${spot(aim)}`) : T(`Để an toàn ở bậc ${aim.t}`, `To be safe at tier ${aim.t}`) : T(`Đáng tiền nhất trong ${fmt(P.p.budget, g)}`, `Best value within ${fmt(P.p.budget, g)}`) : '';
  return { ...base, busy: !!(E.scan || E.at === 'loading'), safe: R?.[0]?.leg ? null : P.safe, cap: capOf(g), head: sum, steps, danger: d, tree: treeNext(ch, P), maps: mapStrings(ch, P, again), goal: now ? spot(now) : '' };
}

// ---------- Lệnh từ bảng ----------
/** Bảng bấm "Đã làm": làm đúng như ở màn chính, trên cùng danh sách. */
export async function doneFrom(id) {
  const ch = char(), P = planOf(ch); if (!P.base) return; const free = gift(P.D), c = id.startsWith('free|') ? free : fold(P.list()).find(x => idOf(x) === id); if (c) await doStep(ch, c, P.D);
}
export function skipFrom(id) { const ch = char(), P = planOf(ch), c = fold(P.list()).find(x => idOf(x) === id); if (c) skipStep(ch, c); }
/** Đã lấy điểm passive đầu tiên trong danh sách. */
export async function tookFirst(n = 1) { const ch = char(), t = treeOf(ch, planOf(ch).p.taste); if (t?.next.steps.length) await replant(ch, graft(t.next.steps.slice(0, n))); }

/** Vừa vào một khu, lên level, hay chết: bảng nên nói gì. */
export function pulseOf(kind, ch) {
  const at = Date.now(), P = ch.code ? planOf(ch) : null; if (!P?.base) return null;
  if (kind === 'zone') { const d = danger(ch, P); if (!d?.here) return { k: 'town', at }; return d.tone === 'ok' ? { k: 'calm', at } : { k: 'zone', at, tone: d.tone, title: T(`Cẩn thận ${d.type}`, `Watch out for ${d.type}`), sub: T(`${d.name}: ${d.who} đánh ${d.blow}, bạn chịu được ${d.n} đòn`, `${d.name}: ${d.who} hits for ${d.blow}, you survive ${d.n} of them`) }; }
  if (kind === 'level') { const t = treeNext(ch, P), x = t?.next[0]; return { k: 'level', at, tone: 'up', title: `Level ${ch.level}`, sub: x ? T(`Điểm passive kế tiếp: ${x.name}`, `Next passive: ${x.name}`) : T('App đang tìm điểm passive kế tiếp', 'Looking for your next passive'), copy: x?.name || null }; }
  return null;
}
