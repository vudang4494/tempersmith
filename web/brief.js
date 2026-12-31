// Bản tóm tắt cho bảng cạnh game. Cửa sổ chính tính rồi gửi sang; bảng chỉ vẽ lại và gửi lệnh về, nên hai nơi không bao giờ nói khác nhau.
import { E, gameIds, holds, scan, tryAll } from './engine.js';
import { G, GEMS, HOST, ML, S, T, analyse, areaName, char, fmt, h, priceSnap, save } from './common.js';
import { HIT, big, buy, detail, doStep, fold, gift, idOf, near2, pct1, planOf, skipStep, specOf, spot, title } from './me-ui.js';
import { kindOf } from './menu.js';
import { heroUrl } from './art.js';
import { actOf, capOf, guard, hits, penaltyAt, shift, wants, weakest, prowl } from './road.js';
import { blows, tierFor } from './maps.js';
import { judge, margin, placeOf } from './diary.js';
import { rankAll, stringFor } from './map-ui.js';
import { uniqueUrl } from './trade.js';
import { leader, pathOf, picture, spotOn, took, trail } from './walk.js';
import { N as NOTE, nativeOf, planFile } from './native.js'; import { boonsLeft, howTo } from './boons.js';
import { lacking, outfitOf, vendorAll } from './outfit.js';
import { followOf, isGuide, nameOf } from './read-ui.js';
import { SLOT } from './plan.js';
import { swaps } from './hunt.js';
import { bestRoutes } from './market-ui.js';
import { lastLoot, lootOf, short } from './lens-ui.js'; import { grade } from './loot.js';
import { say } from './lines-vi.js'; import { glue } from './lines-gram.js';

/** Đang ở act nào, 0 khi đã vào map. */
export const ACT = ch => actOf(ch.game, G[ch.game].foes, ch) || 0;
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
  return L.slice(0, 12).map((c, i) => { const need = c.free ? '' : buy(c, g), copy = c.kind === 'tree' ? c.goals?.[0] : c.kind === 'swap' ? c.uniq ? c.name : null : c.kind === 'support' ? c.name : c.use?.[0]?.[0] || null; return { id: `${c.free ? 'free|' : ''}${idOf(c)}`, n: i + (free ? 0 : 1), free: !!c.free, kind: c.kind, slot: c.slot || null, group: c.group ?? c.try?.group ?? null, old: c.old || null, name: c.name, title: title(c), why: c.free ? c.near >= 0.05 ? T('Chỉ cần một Uncut Support Gem.', 'All it takes is an Uncut Support Gem.') : T('Đổi gem này không tốn tiền.', 'This gem swap costs nothing.') : flat(detail(c, P.base)), need: c.kind === 'swap' || c.kind === 'tree' ? '' : need, pic: specOf(c), hits: c.hits1 != null ? near2(c.hits0, c.hits1) : null, ...gain(c), price: c.free ? c.near >= 0.05 ? fmt(c.near, g) : T('miễn phí', 'free') : c.cost ? fmt(c.cost, g) : c.gold ? T('tốn vàng', 'gold') : T('miễn phí', 'free'), copy, link: c.kind === 'swap' && c.uniq ? uniqueUrl(g, priceSnap(g).league, c.name, c.base) : null }; });
}
const linesOf = q => glue(q.sd || []).map(x => say(x, ML())), headOf = s => s.goal.k === 's' && s.add.find(q => q.k !== 's') || s.goal;
/** Lên level thì bấm gì: đúng một bước, từng điểm có số thứ tự và chỗ trên ảnh. */
function treeNext(ch, P, again, draws) {
  const w = pathOf(ch, P.p.taste, again); if (!w) return null; const s = w.steps[0], full = s && w.all.find(x => x.goal.i === s.goal.i), pic = s && draws ? picture(ch, full || s, again) : null, fits = pic?.goal === s?.goal.i ? pic : null, put = q => fits?.near ? spotOn(q, fits.at.near) : null;
  const step = s && { id: s.goal.i, name: headOf(s).name, k: headOf(s).k, lines: linesOf(headOf(s)), ...(w.src === 'app' ? gain(s) : { dmg: null, tough: null }), loose: !!s.loose, nodes: s.add.map((q, i) => ({ i: q.i, n: i + 1, k: q.k, name: q.name, lines: linesOf(q), set: q.set || null, at: put(q) })), was: (full?.add || []).filter(q => !s.add.some(x => x.i === q.i)).map(q => ({ i: q.i, at: put(q) })), drop: (s.drop || []).map(q => ({ i: q.i, name: q.name, at: put(q) })) };
  return { src: w.src, sources: w.sources, guide: w.guide?.name || null, own: w.guide === ch, stage: w.stage, asc: w.asc.slice(0, 4), free: w.free, wait: w.wait, step, then: w.steps.slice(1, 5).map(x => ({ name: headOf(x).name, n: x.add.length, ...(w.src === 'app' ? gain(x) : {}) })), pic: fits?.near ? fits.key : null, plain: !!fits?.plain, mini: fits?.mini ? spotOn(s.goal, fits.at.mini) : null };
}
/** Ảnh cây đang dùng, gửi riêng vì nặng hơn chữ nhiều. */
export function shotOf() { const ch = char(), P = ch.code && planOf(ch), w = P?.base && pathOf(ch, P.p.taste), s = w?.steps[0], v = s && picture(ch, w.all.find(x => x.goal.i === s.goal.i) || s, () => {}); return v?.near ? { key: v.key, near: v.near, mini: v.mini } : null; }

// ---------- Gem và đồ ----------
const supOf = (r, g) => new Map((r?.groups || []).map(names => { const k = names.find(n => !GEMS[g]?.get(n)?.sup); return [k, names.filter(n => n !== k)]; }).filter(q => q[0]));
/** Từng skill: gem đang level mấy, ở level này cắm được tới mấy, support nào nên đổi, thiếu gì so với build đang theo. */
function gemsOf(ch, steps, F) {
  const g = ch.game, info = holds(ch) ? E.info : null, want = F ? supOf(F.it, g) : new Map(), mine = supOf(F?.me, g), out = [];
  if (info) for (const s of info.skills) { if (s.given || out.some(x => x.name === s.name)) continue; const a = s.gems.find(q => !q.support), sup = s.gems.filter(q => q.support).map(q => q.name); if (!a?.id) continue; const T1 = steps.filter(c => (c.kind === 'support' || c.kind === 'gemq') && c.group === s.i), miss = (want.get(s.name) || []).filter(n => !sup.includes(n)); out.push({ name: s.name, main: s.i === info.main, dps: s.dps, lv: a.top ? Math.min(a.level, a.top) : a.level, top: a.top || null, up: a.top > a.level && (s.i === info.main || a.level >= a.top - 5) ? a.top : null, /* gem để level rất thấp là người chơi cố ý */ sup: sup.map(n => { const c = T1.find(x => x.old === n); return { n, to: c ? { n: c.name, id: c.id, dmg: c.dmg, price: c.price } : null }; }), todo: T1.filter(c => !sup.includes(c.old)).map(c => c.id), miss }); }
  else for (const b of ch.gems) out.push({ name: b.main, sup: b.parts.map(n => ({ n, to: null })), todo: [], miss: [] });
  for (const [n, L] of want) if (!out.some(x => x.name === n) && !mine.has(n)) out.push({ name: n, lack: true, sup: L.map(k => ({ n: k, to: null })), todo: [], miss: [] });
  return out.sort((a, b) => !!b.main - !!a.main || !!b.lack - !!a.lack || (b.todo.length + b.sup.filter(q => q.to).length) - (a.todo.length + a.sup.filter(q => q.to).length) || (b.dps || 0) - (a.dps || 0)).slice(0, 9);
}
/** Đồ của build đang theo, từng ô. */
const wantOf = (F, g) => Object.fromEntries(Object.entries(SLOT).map(([s, p]) => { const raw = F?.it.items[s], n = nameOf(raw, g); return n ? [p, { name: n, uni: /Rarity: (?:UNIQUE|RELIC)/i.test(raw) }] : null; }).filter(Boolean));
function gearOf(ch, P, steps, F) {
  const L = outfitOf(ch, P, { steps, want: F ? wantOf(F, ch.game) : {} }), D = P.D; return { slots: L, all: vendorAll(L), res: lacking(P.base).map(x => ({ t: x.k, v: x.v, name: T(HIT.find(q => q[0] === x.k)[1], HIT.find(q => q[0] === x.k)[2]) })), tested: L.filter(x => x.known).length, live: !!D?.live || !D };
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
const lead0 = (ch, again) => { const m = leader(ch), F = m && m !== ch && !isGuide(ch) ? followOf(ch, again) : null; return F?.guide === m ? F : null; };
/** Phần thưởng vĩnh viễn: ở khu đang đứng, và những cái chắc chắn đã bỏ sót (lần nhập gần nhất đã qua khu đó mà cây chưa có). */
export function boonsOf(ch) {
  if (ch.game !== 'poe2') return { here: [], missed: [] }; const act = ACT(ch), A = G.poe2.foes.areas, was = ch.statsAt || ch.level, L = boonsLeft(holds(ch) ? E.names : null, ch.boons || []).map(b => ({ k: b.k, z: b.z, a: b.a, get: b.get, how: howTo(b), at: areaName('poe2', { id: b.z }), sure: b.sure, lv: A[b.z]?.l || 0 }));
  return { here: ch.area ? L.filter(b => b.z === ch.area.id) : [], missed: L.filter(b => b.sure && b.z !== ch.area?.id && (!act || b.a <= act) && b.lv + 4 <= was) };
}
/** Nội dung file dẫn đường cho Build Planner trong game. null: nhân vật chưa sẵn sàng, lần sau ghi. */
export function fileFor(ch, again = () => {}) {
  if (!ch || ch.game !== 'poe2' || !ch.code || !holds(ch) || E.at !== 'ready') return null; const P = planOf(ch), ids = P.base && gameIds(again), path = ids && trail(ch, P.p.taste, again); if (!path || path.wait && !path.list.length) return null; const steps = stepsOf(ch, P), fol = lead0(ch, again), by = i => steps.find(s => s.id === i);
  const skills = gemsOf(ch, steps, fol).filter(x => !GEMS.poe2?.get(x.name)?.set?.has('Meta')) /* Build Planner của game chưa nhận meta gem */.map(x => ({ ...x, more: x.todo.map(by).filter(c => c?.kind === 'support' && !c.old).map(c => ({ n: c.name, dmg: c.dmg })) })), slots = outfitOf(ch, P, { steps, want: fol ? wantOf(fol, ch.game) : {} }).map(x => ({ ...x, uniq: x.todo.map(by).find(c => c?.kind === 'swap' && c.link)?.name || null }));
  return planFile({ who: ch.name, level: ch.level, asc: E.info.asc, flip: E.info.flip || 0, own: [...E.names.values()].filter(n => n.on && !n.quest).map(n => [n.i, n.set || 0]), path, skills, slots, ids });
}
/** Toàn bộ những gì bảng cần. pulse: việc vừa xảy ra trong game. recent: các món vừa copy. */
export function brief({ game = null, pulse = null, recent = [], again = () => {}, draws = false } = {}) {
  const ch = playing(game?.game), dock = S.dock || {}; if (!ch) return { lang: S.lang, g: game?.game, none: true, dock };
  const g = ch.game, camp = !!ACT(ch), base = { lang: S.lang, g, dock, trade: S.tradeIn || 'game', host: !!HOST, watch: !!S.watch, log: !!S.log?.on, unsure: !ch.ign, ask: S.ask?.game === g ? { name: S.ask.name, cls: S.ask.cls, level: S.ask.level } : null, who: { id: ch.id, name: ch.name, kind: kindOf(ch), level: ch.level }, face: heroUrl(g, holds(ch) ? E.info?.asc || ch.asc : ch.asc, ch.cls), others: S.chars.filter(c => c !== ch && c.game === g && !c.blank).slice(-6).map(c => ({ id: c.id, name: c.name, kind: kindOf(c), level: c.level })), recent, pulse, loot: lootBox(g), camp, routes: camp ? [] : bestRoutes(g), money: g === 'poe2' && !camp ? swaps(priceSnap(g)).filter(x => !x.thin && x.rate > 0.05).slice(0, 3).map(x => ({ from: x.from, to: x.to, cost: fmt(x.cost, g), get: fmt(x.get, g), gain: fmt(x.gain, g) })) : [] };
  if (!ch.code) return { ...base, blank: true }; const P = planOf(ch); if (!P.base) return { ...base, wait: E.error && E.at === 'error' ? 'error' : 'load' };
  const fol = lead0(ch, again);
  const { aim, now, R } = P, d = danger(ch, P), steps = stepsOf(ch, P), sum = steps.length ? P.onRoad ? aim.leg ? T(`Để đủ trâu cho ${spot(aim)}`, `To be ready for ${spot(aim)}`) : T(`Để an toàn ở bậc ${aim.t}`, `To be safe at tier ${aim.t}`) : T(`Đáng tiền nhất trong ${fmt(P.p.budget, g)}`, `Best value within ${fmt(P.p.budget, g)}`) : '';
  return { ...base, busy: !!(E.scan || E.at === 'loading'), safe: R?.[0]?.leg ? null : P.safe, cap: capOf(g), head: sum, steps, danger: d, tree: treeNext(ch, P, again, draws), gear: gearOf(ch, P, steps, fol), gems: gemsOf(ch, steps, fol), maps: mapStrings(ch, P, again), goal: now ? spot(now) : '', native: g === 'poe2' && HOST ? { on: nativeOf().on, seen: nativeOf().seen, ok: NOTE.at > 0 && !NOTE.err, err: NOTE.err } : null, boons: boonsOf(ch) };
}

// ---------- Lệnh từ bảng ----------
/** Bảng bấm "Đã làm": làm đúng như ở màn chính, trên cùng danh sách. */
export async function doneFrom(id) {
  const ch = char(), P = planOf(ch); if (!P.base) return; const free = gift(P.D), c = id.startsWith('free|') ? free : fold(P.list()).find(x => idOf(x) === id); if (c) await doStep(ch, c, P.D);
}
export function skipFrom(id) { const ch = char(), P = planOf(ch), c = fold(P.list()).find(x => idOf(x) === id); if (c) skipStep(ch, c); }
/** Đã bấm các điểm này trong game. */
export const tookFrom = (ids, done) => { const ch = char(); took(ch, ids, planOf(ch).p.taste, done); };
/** Đã mặc món vừa copy: thay hẳn trên nhân vật trong app, rồi mọi con số tính tiếp từ đó. slot: ô theo tên của app. */
export async function woreIt(text, slot) {
  const ch = char(), s = slot || analyse(text)?.slot; if (!ch.code || !SLOT[s]) return false; const step = { slot: SLOT[s], raw: text }; await tryAll(ch, [step], true); ch.done = [...(ch.done || []), step]; ch.worn = { ...ch.worn, [s]: text }; const pl = S.plans?.[ch.id]; if (pl) { pl.key = ''; pl.slots = (pl.slots || []).filter(x => x.slot !== SLOT[s]); } save(); scan(ch, planOf(ch).p.taste); return true;
}

/** Vừa vào một khu, lên level, hay chết: bảng nên nói gì. */
export function pulseOf(kind, ch) {
  const at = Date.now(), P = ch.code ? planOf(ch) : null; if (!P?.base) return null;
  if (kind === 'town') { const L = ACT(ch) ? outfitOf(ch, P, { steps: stepsOf(ch, P), want: {} }) : [], w = L.find(x => x.rank === 1); if (!w || !vendorAll(L) || at - (ch.townAt || 0) < 6e5) return { k: 'calm', at }; ch.townAt = at; return { k: 'town', at, tone: 'up', title: T('Ghé vendor lọc đồ', 'Check the vendors'), sub: T(`Yếu nhất đang là ${w.name}. Dán chuỗi vào ô tìm, món hợp sẽ sáng lên.`, `Your ${w.name} is the weakest. Paste the string into the search box and good items light up.`) }; }
  if (kind === 'zone') { const d = danger(ch, P), B = boonsOf(ch).here[0]; if (B && (!d || d.tone !== 'bad')) return { k: 'boon', at, tone: 'gold', key: B.k, title: B.get, sub: T(`Có ở khu này: ${B.how}.`, `In this area: ${B.how}.`) }; if (!d?.here) return { k: 'calm', at }; return d.tone === 'ok' ? { k: 'calm', at } : { k: 'zone', at, tone: d.tone, title: T(`Cẩn thận ${d.type}`, `Watch out for ${d.type}`), sub: T(`${d.name}: ${d.who} đánh ${d.blow}, bạn chịu được ${d.n} đòn`, `${d.name}: ${d.who} hits for ${d.blow}, you survive ${d.n} of them`) }; }
  if (kind === 'level') return { k: 'level', at, tone: 'up', title: `Level ${ch.level}` };
  return null;
}
