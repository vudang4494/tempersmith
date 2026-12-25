// Máy tự săn: quét dữ liệu mod và giá để tìm món đáng craft nhất cho nhân vật, craft Harvest gần như chắc ăn, omen chỉ còn 1-2 kết quả, và chỗ đổi 3 lấy 1 có lãi.
// Không có mẹo nào được chép tay ở đây: mọi dòng trong kết quả đều do phép tính sinh ra, dữ liệu hay giá đổi thì kết quả đổi theo.
import { Ctx, pickBases } from './core.js';
import { fam } from './families.js';
import { ADDERS, MULTIMOD, SACRED, merge } from './meta.js';
import { slotClass } from './profiles.js';
import { Force, cheapest, conflict } from './solve.js';

const combos = (L, n) => n === 0 ? [[]] : L.flatMap((x, i) => combos(L.slice(i + 1), n - 1).map(c => [x, ...c]));
/** Item level cao nhất nhân vật đang nhặt được. */
export const reach = ch => Math.max(1, Math.min(ch.game === 'poe2' ? 82 : 86, ch.level + 3));

/** Một ô đồ: trong các bộ 2-3 dòng hợp nhân vật, bộ nào cho nhiều điểm nhất mà không vượt ngân sách. now: điểm món đang mặc. */
export function upgrade(game, ch, slot, P, { now = 0, wornRes = {}, gear = null, ms = 2500 } = {}) {
  const cls = slotClass(ch, slot); if (!cls) return null; const base = pickBases(game, ch, cls, slot, 1)[0]; if (!base) return null; const top = reach(ch), ctx = new Ctx(game, ch, base, top, P, [], wornRes, gear), t0 = Date.now();
  const L = ctx.ideal(top).filter(e => ctx.wearable(e) || ctx.all.some(x => x.f === e.f && x.l <= top && ctx.wearable(x))).slice(0, 5); if (L.length < 2) return null;
  const tiers = f => ctx.all.filter(x => x.f === f && !x.d && x.l <= top && ctx.wearable(x)).sort((a, b) => a.T - b.T), seen = [], keep = new Map();
  for (const set of [...combos(L, 2), ...combos(L, 3)]) for (const slack of [1, 3]) { // slack: chấp nhận thấp hơn bậc tốt nhất bao nhiêu
    if (Date.now() - t0 > ms && seen.length > 4) break; const pick = set.map(e => { const T = tiers(e.f); return T.length ? T[Math.min(slack, T.length - 1)] : null; }); if (pick.includes(null) || conflict(pick)) continue;
    const want = pick.map(e => ({ f: e.f, T: e.T })), key = JSON.stringify(want); if (keep.has(key)) continue; keep.set(key, 1);
    try { const F = new Force(game, base, want, P, { ilvl: top }); if (F.need > top) continue; const sol = F.solve(); if (sol) seen.push({ want, pick, cost: sol.cost, gain: ctx.sum({ r: 'R', mods: pick.map(e => ctx.inst(e)) }) - now }); } catch { /* base này không ra được bộ dòng đó */ }
  }
  const good = seen.filter(q => q.gain > 1), can = good.filter(q => q.cost <= ch.budget), dream = good.filter(q => q.cost <= ch.budget * 8); if (!good.length) return { slot, base: base.n, now, none: true };
  const best = (can.length ? can : [...good].sort((a, b) => a.cost - b.cost).slice(0, 1)).sort((a, b) => b.gain - a.gain || a.cost - b.cost)[0], more = dream.sort((a, b) => b.gain - a.gain || a.cost - b.cost)[0];
  const fine = q => { const c = cheapest(game, base, q.want, P, { ms: 250, max: top }); return { want: q.want, ids: q.pick.map(e => e.m.i), gain: q.gain, cost: c.sol ? Math.min(c.sol.cost, q.cost) : q.cost, ilvl: c.sol && c.sol.cost <= q.cost ? c.F.ilvl : top }; };
  return { slot, cls: base.c, base: base.n, now, over: !can.length, best: fine(best), ...(more && more.gain > best.gain * 1.15 && { more: fine(more) }) };
}

/** PoE1: mọi craft Harvest "thêm một dòng, xoá một dòng khác" mà gần như chỉ còn một kết quả. side: bên còn chỗ trống, block: metamod cần craft trước. */
export function sureHarvest(game, base, P, floor = 0.9) {
  const pool = game.pool(base).filter(e => !e.d), out = new Map(), all = pool.reduce((a, e) => a + e.w, 0);
  for (const [tag, name, life, q] of ADDERS) for (const block of [[], ['attack'], ['caster'], ['attack', 'caster']]) { if (block.includes(tag)) continue;
    for (const side of ['PS', 'P', 'S']) { const F = new Map(); let W = 0; for (const e of pool) { const k = e.m.k || []; if (!k.includes(tag) || !side.includes(e.s) || block.some(b => k.includes(b))) continue; W += e.w; const f = fam(e).join(), v = F.get(f) || { w: 0, L: [] }; v.w += e.w; v.L.push(e); F.set(f, v); }
      if (!W) continue; const top = [...F.values()].sort((a, b) => b.w - a.w)[0], p = top.w / W; if (p < floor) continue; const L = top.L.sort((a, b) => a.T - b.T || b.l - a.l), e = L[0], s = e.s, key = `${tag}|${fam(e).join()}`;
      const use = merge([...(block.length > 1 ? MULTIMOD.use : []), ...block.map(() => ['Divine Orb', 1]), [life, q], [SACRED, 1]]), cost = use.reduce((a, [n, x]) => a + (P[n] ?? NaN) * x, 0), rank = block.length * 2 + (side === 'PS' ? 0 : 1) + (p < 0.999 ? 1.5 : 0), old = out.get(key); if (old && old.rank <= rank) continue;
      out.set(key, { tag, name, side, s, block, p, best: L.filter(x => x.T <= 2).reduce((a, x) => a + x.w, 0) / W, plain: L.filter(x => x.T <= 2).reduce((a, x) => a + x.w, 0) / all, id: e.m.i, f: e.f, nT: e.nT, use, cost, rank }); } }
  return [...out.values()];
}

const LORDS = [['the Sovereign', 'ulaman_mod'], ['the Liege', 'amanamu_mod'], ['the Blackblooded', 'kurgal_mod']];
/** PoE2: xương Abyss kèm omen vị chúa và omen chọn bên. Omen vị chúa chỉ dùng cho vũ khí và trang sức (poe2db). Trả về các tổ hợp chỉ còn 1 hoặc 2 dòng. */
export function sureLords(game, base, P) {
  if (!base.p && !/Ring|Amulet|Belt|Wand|Staff|Sceptre/.test(base.c)) return []; const k = /Amulet|Ring|Belt/.test(base.c) ? 'Collarbone' : 'Jawbone', pool = game.pool(base).filter(e => e.d), out = [];
  for (const [lord, tag] of LORDS) for (const s of 'PS') { const L = pool.filter(e => e.s === s && (e.m.k || []).includes(tag)); if (!L.length || L.length > 2) continue; const use = [[`Omen of ${lord}`, 1], [`Omen of ${s === 'P' ? 'Sinistral' : 'Dextral'} Necromancy`, 1], [`Preserved ${k}`, 1]]; out.push({ s, lord, ids: L.map(e => e.m.i), p: 1 / L.length, use, cost: use.reduce((a, [n, q]) => a + (P[n] ?? NaN) * q, 0), ilvl: Math.min(...L.map(e => e.l)) }); }
  return out;
}

/* Đổi 3 lấy 1 ở Forgemaster's Bench (poe2db.tw/us/Reforging_Bench, bản 1.0): kết quả cố định. Greater Essence không ghép lên Perfect. */
const RUNES = 'Desert Glacial Storm Iron Body Mind Rebirth Inspiration Stone Vision Robust Adept Resolve Tempered Ward Charging'.split(' ').map(n => [`Lesser ${n} Rune`, `${n} Rune`, `Greater ${n} Rune`]);
const ESSENCES = ['the Body', 'the Mind', 'Enhancement', 'Abrasion', 'Flames', 'Ice', 'Electricity', 'Ruin', 'Battle', 'Sorcery', 'Haste', 'the Infinite', 'Seeking', 'Insulation', 'Thawing', 'Grounding', 'Alacrity', 'Opulence', 'Command'].map(n => [`Lesser Essence of ${n}`, `Essence of ${n}`, `Greater Essence of ${n}`]);
const EMOTIONS = [['Diluted Liquid Ire', 'Diluted Liquid Guilt', 'Diluted Liquid Greed', 'Liquid Paranoia', 'Liquid Envy', 'Liquid Disgust', 'Liquid Despair', 'Concentrated Liquid Fear', 'Concentrated Liquid Suffering', 'Concentrated Liquid Isolation']];
export const CHAINS = { emotion: EMOTIONS, rune: RUNES, essence: ESSENCES };
/** So giá mua thẳng với giá ghép. n: mỗi ngày chợ đủ hàng cho bao nhiêu lần ghép, theo số món đã đổi trong 24 giờ; quá ít thì giá chỉ là một người rao, đánh dấu thin. */
export function swaps(snap) {
  const P = snap.p, V = snap.vol || {}, old = new Set(snap.guess || []), out = [];
  for (const [kind, chains] of Object.entries(CHAINS)) for (const C of chains) for (let i = 1; i < C.length; i++) { const a = C[i - 1], b = C[i]; if (!(P[a] > 0) || !(P[b] > 0) || old.has(a) || old.has(b)) continue; const cost = 3 * P[a], n = Math.min((V[a] ?? 0) / 3, V[b] ?? 0); out.push({ kind, from: a, to: b, cost, get: P[b], gain: P[b] - cost, rate: P[b] / cost - 1, n, thin: !(n >= 5) }); }
  return out.sort((a, b) => a.thin - b.thin || b.gain - a.gain);
}
