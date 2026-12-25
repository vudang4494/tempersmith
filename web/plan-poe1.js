// Việc làm được ngay trên đồ PoE1: Quality, Catalyst, dòng bench vào chỗ trống, khắc oil lên dây chuyền, Quality của gem.
// Giá bench: bảng Crafting Bench của poedb.tw (bench-cost.json). Chỗ trống prefix, suffix: đọc từng món bằng bộ đọc đồ của app.
import { Ctx } from './core.js';
import { clash, blocked } from './families.js';
import { template } from './keys.js';
import { parseItem, toState } from './parse.js';
import { conditional, whole } from './plan.js';
import { itemText } from './pob.js';
import { CLASSES, newCharacter, setLevel } from './profiles.js';
import { uses } from './quality.js';

const JEWEL = /^(Ring|Amulet|Belt)$/, OILS = ['Clear', 'Sepia', 'Amber', 'Verdant', 'Teal', 'Azure', 'Indigo', 'Violet', 'Crimson', 'Black', 'Opalescent', 'Silver', 'Golden'];
/** Thứ tự catalyst đúng như trong Path of Building. */
export const CATALYST1 = ['Abrasive', 'Accelerating', 'Dextral', 'Fertile', 'Imbued', 'Intrinsic', 'Noxious', 'Prismatic', 'Sinistral', 'Tempering', 'Turbulent', 'Unstable'].map(x => `${x} Catalyst`);
const oil = x => x.replace(/Oil$/, ' Oil');
/** Giá thiếu trên chợ Hardcore thì suy từ chỗ chắc chắn: 3 oil bậc dưới bán cho vendor được 1 oil bậc trên. */
export function filled(P) {
  const out = { ...P }; OILS.forEach((n, i) => { const k = `${n} Oil`; if (out[k] > 0) return; const under = i && out[`${OILS[i - 1]} Oil`]; if (under > 0) { out[k] = under * 3; return; } const over = OILS.slice(i + 1).find(x => P[`${x} Oil`] > 0); if (over) out[k] = P[`${over} Oil`]; });
  out["Armourer's Scrap"] ??= P["Blacksmith's Whetstone"]; for (const [a, b] of [['Orb of Transmutation', 'Orb of Alteration'], ['Orb of Augmentation', 'Orb of Alteration'], ['Orb of Alchemy', 'Chaos Orb']]) out[a] ??= P[b]; return out;
}
/** Chỗ trống của một món. null: có dòng app không nhận ra chắc, nên không dám nói còn chỗ. */
export function room(game, g, level, P) {
  if (g.rarity !== 'RARE' || g.corrupted) return null; const it = parseItem(itemText(g.raw, 'poe1', n => game.byName.get(n)?.c), { poe1: game }, 'poe1'); if (!it || it.error || !it.base) return null;
  const ch = setLevel(newCharacter('poe1', Object.keys(CLASSES.poe1)[0]), level), ctx = new Ctx(game, ch, it.base, it.ilvl || 1, P, it.influences), { st, unsure } = toState(ctx, it), n = s => st.mods.filter(m => m.s === s).length; if (unsure || n('P') > 3 || n('S') > 3) return null;
  const own = st.mods.filter(m => m.cr), taken = blocked(st.mods.filter(m => !m.cr)); return { it, taken, own, open: { P: 3 - n('P') + own.filter(m => m.s === 'P').length, S: 3 - n('S') + own.filter(m => m.s === 'S').length } };
}
const costOf = (cost, m, c) => { const q = cost[m.x.join('|')]; return !q ? null : Array.isArray(q[0]) ? q : q.find(z => z.c.includes(c))?.p || null; };

export async function chores1(ask, info, P0, game, cost, { max = Infinity } = {}) {
  const P = filled(P0), out = [], add = (o, use) => { let c = 0; for (const [n, q] of use) { if (!(P[n] > 0)) return; c += P[n] * q; } if (c <= max) out.push({ ...o, use, cost: Math.max(0.05, c), kin: null }); }, G = Object.entries(info.gear).filter(([, g]) => !g.corrupted);
  for (const [slot, g] of G) {
    const cls = game.byName.get(g.base)?.c, base = game.byName.get(g.base); if (!base) continue;
    const n = uses(g.quality, g.ilvl, /^(UNIQUE|RELIC)$/.test(g.rarity));
    if ((base.d || base.p) && g.quality < 20) add({ kind: 'quality', place: `q:${slot}`, slot, from: Math.round(g.quality), try: { slot, quality: 20 } }, [[base.p ? "Blacksmith's Whetstone" : "Armourer's Scrap", n]]);
    if (JEWEL.test(cls) && !g.catalyst) CATALYST1.forEach((c, i) => add({ kind: 'catalyst', place: `c:${slot}`, slot, name: c, try: { slot, catalyst: i + 1 } }, [[c, uses(0, g.ilvl, /^(UNIQUE|RELIC)$/.test(g.rarity))]]));
    const r = room(game, g, info.level, P); if (!r) continue; const c0 = /Rapier|Foil|Estoc|Spike|Needle/i.test(g.base) && cls === 'One Handed Sword' ? 'Thrusting One Handed Sword' : cls, best = new Map();
    for (const m of game.data.bench) { if (!m.c.includes(c0) || m.l > Math.max(g.ilvl || 1, 1) || !(r.open[m.t] > 0) || clash(r.taken, { m, g: m.g })) continue; const p = costOf(cost, m, c0); if (!p) continue; const k = `${m.g}|${m.x.map(template).join('/')}`, o = best.get(k); if (!o || m.l > o.m.l) best.set(k, { m, p }); }
    for (const { m, p } of best.values()) { const sure = m.x.filter(x => !conditional(x)); if (!sure.length) continue; add({ kind: 'bench', place: `b:${slot}`, slot, name: m.x.join('; '), lines: whole(m.x), side: m.t, over: r.own.length ? r.own.flatMap(q => q.txt || q.m.x) : null, part: sure.length < m.x.length, try: { slot, craft: sure }, real: { slot, craft: m.x } }, p); }
  }
  const main = info.skills.find(s => s.i === info.main), a = main?.gems.find(x => !x.support); if (a?.id && !a.corrupted && (a.quality || 0) < 20) add({ kind: 'gemq', place: 'gemq', group: main.i, name: a.name, from: a.quality || 0, fast: true, try: { group: main.i, index: main.gems.indexOf(a) + 1, gem: a.id, level: a.level, quality: 20 } }, [["Gemcutter's Prism", 20 - (a.quality || 0)]]);
  const am = info.gear.Amulet; if (am && !am.corrupted) { const N = await ask('notables'), was = whole(N.now || []), L = []; for (const n of N.list) { const lines = whole(n.lines), sure = lines.filter(x => !conditional(x)); if (sure.length) L.push([{ kind: 'anoint', place: 'anoint', slot: 'Amulet', name: n.name, recipe: n.recipe.map(oil), lines, old: am.anoint[0] || null, was: am.anoint[0] ? was : null, part: sure.length < lines.length, try: sure.length < lines.length ? { slot: 'Amulet', anoint: [], lines: sure } : { slot: 'Amulet', anoint: [n.name] }, real: { slot: 'Amulet', anoint: [n.name] } }, n.recipe.map(x => [oil(x), 1])]); } for (const x of L) add(...x); }
  return out;
}
