// Luật craft PoE1 3.30. Tỉ lệ mod là số thật trong client (qua Path of Building).
import { rngFrom, stopValue } from './core.js';

const has = (st, f) => st.mods.some(m => m[f]);
const N_MODS = { rare: [[4, 8 / 12], [5, 3 / 12], [6, 1 / 12]], jewel: [[3, 0.65], [4, 0.35]] };
const benchCls = b => b.c === 'One Handed Sword' && b.g.includes('rapier') ? 'Thrusting One Handed Sword' : b.c;
const asEntry = (ctx, m) => ctx.all.find(a => a.m === m) || { m, s: m.t, g: m.g, l: m.l, sc: ctx.score(m), f: m.i, T: 1, nT: 1 };

function bench(ctx) {
  return ctx.benchMemo ??= (() => {
    const c = benchCls(ctx.base), best = new Map();
    for (const m of ctx.game.data.bench) if (m.c.includes(c) && m.l <= ctx.ilvl) {
      const sc = ctx.score(m), k = `${m.t}|${m.g}`; if (sc > 0.5 && (!best.has(k) || best.get(k).sc < sc)) best.set(k, { m, s: m.t, g: m.g, l: m.l, sc, f: m.i, T: 1, nT: 1 });
    }
    return [...best.values()].sort((a, b) => b.sc - a.sc);
  })();
}
function essences(ctx) {
  return ctx.essMemo ??= ctx.game.data.essences.filter(e => e.l >= 5 && e.m[benchCls(ctx.base)]).map(e => ({ n: e.n, e: asEntry(ctx, ctx.game.mods.get(e.m[benchCls(ctx.base)])) }))
    .sort((a, b) => b.e.sc - a.e.sc).slice(0, 10);
}
function rollRare(ctx, rng, first) {
  let r = rng(), n = 4; for (const [k, p] of N_MODS[ctx.base.c === 'Jewel' ? 'jewel' : 'rare']) { n = k; if ((r -= p) <= 0) break; }
  let st = { r: 'R', mods: [] }; if (first) st = ctx.with(st, first);
  while (st.mods.length < n) { const e = ctx.draw(st, {}, rng); if (!e) break; st = ctx.with(st, e); }
  return st;
}
function rollMagic(ctx, rng, aug) {
  let st = { r: 'M', mods: [] }; st = ctx.with(st, ctx.draw(st, {}, rng));
  if (rng() < 0.5 || aug) { const e = ctx.draw(st, {}, rng); if (e) st = ctx.with(st, e); } // [giả định] 50% ra 2 dòng
  return st;
}

export const poe1 = {
  id: 'poe1', currency: 'Chaos Orb', league: 'Hardcore Covens',
  weight: e => e.w,
  caps(r, base) { if (r === 'N') return { P: 0, S: 0 }; if (r === 'M') return { P: 1, S: 1 }; const n = base.c === 'Jewel' ? 2 : 3; return { P: n, S: n }; },
  onceKey: st => has(st, 'cr'),

  openVal(ctx, st) {
    const c = n => ctx.lambda * (ctx.price(n) ?? Infinity), b = c('Bench'), used = new Set(st.mods.map(m => m.g)), fixed = [];
    if (!has(st, 'cr') && b < Infinity) for (const s of 'PS') { const e = bench(ctx).find(x => x.s === s && !used.has(x.g)); if (e) fixed.push({ s, v: e.sc - b }); }
    return ctx.fill(st, { adds: c('Exalted Orb') < Infinity ? [{ o: {}, c: c('Exalted Orb'), side: Infinity }] : [], fixed });
  },
  pathVal(ctx, st) {
    if (st.r === 'N') return this.start(ctx).W;
    const rare = { ...st, r: 'R' }, ev = ctx.evAdd(rare); if (ev == null) return 0;
    return Math.max(0, ev - ctx.sum(rare) - ctx.lambda * (ctx.price('Regal Orb') ?? 0));
  },

  /** So các cách đập lại: Alteration, Chaos, Alchemy + Scouring, từng Essence. */
  methods(ctx) {
    return ctx.methodMemo ??= (() => {
      const P = n => ctx.price(n), out = [], make = (id, use, vi, en, roll, extra) => {
        const cost = use.reduce((a, [n, q]) => a + (P(n) ?? NaN) * q, 0); if (!Number.isFinite(cost)) return;
        const rng = rngFrom(7), S = Array.from({ length: extra?.n || 1200 }, () => roll(rng));
        out.push({ id, use, vi, en, roll, cost, S, W: stopValue(S.map(s => ctx.value(s)), ctx.lambda * cost), ...extra });
      };
      make('alt', [['Orb of Alteration', 1], ['Orb of Augmentation', 0.5]], 'Đập Magic liên tục tới khi ra dòng cần, rồi Regal', 'Reroll Magic until the key mods hit, then Regal', r => rollMagic(ctx, r, true));
      make('chaos', [['Chaos Orb', 1]], 'Đập lại toàn bộ thành Rare mới', 'Rerolls everything into a new Rare', r => rollRare(ctx, r));
      make('alch', [['Orb of Scouring', 1], ['Orb of Alchemy', 1]], 'Xoá trắng rồi lên Rare mới', 'Wipe, then a new Rare', r => rollRare(ctx, r));
      for (const x of essences(ctx)) if (x.e.sc > 1) make(`ess:${x.n}`, [[x.n, 1]], 'Đập lại thành Rare mới, chắc chắn có dòng này', 'Rerolls into a new Rare with this modifier guaranteed', r => rollRare(ctx, r, x.e), { gives: x.e.m, n: 500 });
      return out.sort((a, b) => b.W - a.W);
    })();
  },
  start(ctx) { const m = this.methods(ctx)[0]; return { W: m ? m.W : 0, m }; },

  actions(ctx, st) {
    const A = [], add = (id, use, vi, en, o) => A.push({ id, use, vi, en, safe: true, ...o });
    const reroll = m => add(m.id, m.use, m.vi, m.en, { safe: false, all: true, gives: m.gives, ev: m.W + ctx.lambda * m.cost, p: w => m.S.reduce((a, s) => a + s.mods.some(x => w({ f: `${x.g}|`, g: x.g, l: x.l, m: x.m, ...ctx.all.find(e => e.m === x.m) })), 0) / m.S.length, run: r => m.roll(r) });
    if (st.r === 'N') { this.methods(ctx).forEach(reroll); return A; }
    if (st.r === 'M') {
      if (ctx.open(st, 'P') + ctx.open(st, 'S') > 0) add('aug', [['Orb of Augmentation', 1]], 'Thêm 1 dòng vào chỗ trống', 'Adds 1 modifier to the open slot', { ev: ctx.evAdd(st), p: w => ctx.pAdd(st, {}, w), run: r => ctx.with(st, ctx.draw(st, {}, r)) });
      const rare = { ...st, r: 'R' };
      add('regal', [['Regal Orb', 1]], 'Lên Rare, giữ dòng cũ, thêm 1 dòng', 'Becomes Rare, keeps mods, adds 1', { ev: ctx.evAdd(rare), p: w => ctx.pAdd(rare, {}, w), run: r => ctx.with(rare, ctx.draw(rare, {}, r)) });
      this.methods(ctx).filter(m => m.id === 'alt').forEach(reroll); return A;
    }
    if (ctx.open(st, 'P') + ctx.open(st, 'S') > 0) {
      add('ex', [['Exalted Orb', 1]], 'Thêm 1 dòng ngẫu nhiên', 'Adds 1 random modifier', { ev: ctx.evAdd(st), p: w => ctx.pAdd(st, {}, w), run: r => ctx.with(st, ctx.draw(st, {}, r)) });
      if (!has(st, 'cr')) for (const e of bench(ctx)) if (ctx.open(st, e.s) > 0 && !st.mods.some(m => m.g === e.g)) {
        const next = ctx.with(st, e, 'cr'); add(`bench:${e.m.i}`, [['Bench', 1]], 'Craft ở bench: chắc chắn thêm dòng này', 'Crafting bench: guarantees this modifier', { ev: ctx.value(next), p: w => w({ ...e, f: ctx.all.find(a => a.g === e.g && a.s === e.s)?.f }) ? 1 : 0, run: () => next, gives: e.m, sure: true });
        if (A.length > 14) break;
      }
    }
    const rm = ctx.removable(st);
    if (rm.length) add('annul', [['Orb of Annulment', 1]], 'Xoá ngẫu nhiên 1 dòng', 'Removes a random mod', { safe: false, rm, ev: rm.reduce((a, { m, p }) => a + p * ctx.value(ctx.without(st, m)), 0), run: r => { let x = r(); for (const q of rm) if ((x -= q.p) <= 0) return ctx.without(st, q.m); return ctx.without(st, rm[0].m); } });
    if (!st.mods.some(m => m.fr)) this.methods(ctx).forEach(reroll);
    return A;
  },

  newItem(ctx, rng) {
    const { m, W } = this.start(ctx); if (!m) return null; let cost = 0;
    for (let tries = 1; tries < 20000; tries++) { cost += m.cost; const st = m.roll(rng); if (ctx.value(st) >= W) return { st, cost, tries }; }
    return null;
  },
};
