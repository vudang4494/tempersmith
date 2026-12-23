// Luật craft PoE1 3.30. Tỉ lệ mod là số thật trong client (qua Path of Building). Nguồn luật: poedb.tw (Stackable_Currency, Horticrafting), patch notes 3.30.0, RePoE (fossil).
import { rngFrom, stopValue } from './core.js';
import { blocked, clash, share } from './families.js';
import { ADDERS, SACRED, kits, lockCost, losses, merge, stopped } from './meta.js';

const has = (st, f) => st.mods.some(m => m[f]);
const N_MODS = { rare: [[4, 8 / 12], [5, 3 / 12], [6, 1 / 12]], jewel: [[3, 0.65], [4, 0.35]] };
export const benchCls = b => b.c === 'One Handed Sword' && b.g.includes('rapier') ? 'Thrusting One Handed Sword' : b.c;
const asEntry = (ctx, m) => ctx.all.find(a => a.m === m) || { m, s: m.t, g: m.g, l: m.l, sc: ctx.score(m), f: m.i, T: 1, nT: 1 };

function bench(ctx) {
  return ctx.benchMemo ??= (() => {
    const c = benchCls(ctx.base), best = new Map();
    for (const m of ctx.game.data.bench) if (m.c.includes(c) && m.l <= ctx.ilvl && ctx.wearable(m)) {
      const sc = ctx.score(m), k = `${m.t}|${m.g}`; if (sc > 0.5 && (!best.has(k) || best.get(k).sc < sc)) best.set(k, { m, s: m.t, g: m.g, l: m.l, sc, f: m.i, T: 1, nT: 1 });
    }
    return [...best.values()].sort((a, b) => b.sc - a.sc);
  })();
}
function essences(ctx) {
  return ctx.essMemo ??= ctx.game.data.essences.filter(e => e.l >= 5 && e.m[benchCls(ctx.base)]).map(e => ({ n: e.n, e: asEntry(ctx, ctx.game.mods.get(e.m[benchCls(ctx.base)])) })).filter(x => ctx.wearable(x.e))
    .sort((a, b) => b.e.sc - a.e.sc).slice(0, 10);
}
/* Fossil: nhân tỉ lệ của mọi dòng mang nhãn này. Số lấy từ RePoE fossils.json; nhiều fossil thì nhân dồn.
   Bỏ các fossil có tác dụng riêng (Faceted, Tangled, Hollow, Glyphic, Bloodstained, Fractured, Sanctified, Gilded): xem mục Kho craft. */
export const FOSSIL = {
  Scorched: { fire: 10, cold: 0 }, Frigid: { cold: 10, fire: 0 }, Metallic: { lightning: 10, physical: 0 }, Jagged: { physical: 10, chaos: 0 }, Aberrant: { chaos: 10, lightning: 0 },
  Pristine: { life: 10, defences: 0 }, Dense: { defences: 10, life: 0 }, Corroded: { bleed: 10, poison: 10, elemental: 0 }, Prismatic: { elemental: 6, bleed: 0, poison: 0 },
  Aetheric: { caster: 10, attack: 0.15 }, Serrated: { attack: 10, caster: 0.15 }, Lucent: { mana: 10, speed: 0 }, Shuddering: { speed: 10, mana: 0 }, Bound: { minion: 10, aura: 10, curse: 10 },
  Deft: { critical: 10, attribute: 0 }, Fundamental: { attribute: 10, critical: 0 },
};
export const RESONATOR = [null, 'Primitive Chaotic Resonator', 'Potent Chaotic Resonator', 'Powerful Chaotic Resonator', 'Prime Chaotic Resonator'];
export const LIFE = { W: 'Wild Crystallised Lifeforce', V: 'Vivid Crystallised Lifeforce', P: 'Primal Crystallised Lifeforce' }, RANCOUR = 'Crystallised Rancour';
/* Harvest "Reforge ... including a guaranteed X modifier" ở 3.30: [nhãn, tên, loại lifeforce, số lượng, Rancour]. Nguồn: poedb.tw/us/Horticrafting. */
export const HARVEST = [['fire', 'Fire', 'W', 50], ['cold', 'Cold', 'V', 50], ['lightning', 'Lightning', 'P', 50], ['physical', 'Physical', 'V', 50], ['life', 'Life', 'W', 75], ['defences', 'Defence', 'P', 75], ['chaos', 'Chaos', 'V', 100],
  ['attack', 'Attack', 'W', 75], ['caster', 'Caster', 'P', 75], ['speed', 'Speed', 'V', 150], ['critical', 'Critical', 'P', 150], ['minion', 'Minion', 'P', 200, 3], ['elemental', 'Elemental', 'W', 200, 1], ['attribute', 'Attribute', 'V', 200, 2], ['mana', 'Mana', 'P', 200, 2]];
const SWAP = { Fire: 'W', Cold: 'P', Lightning: 'V' };
const INFLUENCE = [["Shaper's", 'shaper', 'Shaper'], ["Elder's", 'elder', 'Elder'], ["Crusader's", 'crusader', 'Crusader'], ["Redeemer's", 'eyrie', 'Redeemer'], ["Hunter's", 'basilisk', 'Hunter'], ["Warlord's", 'adjudicator', 'Warlord']];
const isEldritch = ctx => /Helmet|Gloves|Boots|Body Armour/.test(ctx.base.c) && !ctx.inf.length && ctx.ilvl >= 75;

/** Các bộ fossil và kiểu đập Harvest đáng thử cho món này: ước lượng nhanh trên pool, chỉ mô phỏng vài bộ đầu. */
function shortlist(ctx) {
  const st = { r: 'R', mods: [] }, worth = (o, first) => { const d = ctx.dist(st, o); if (!d.total) return -1e9; const m = d.list.reduce((a, e) => a + e.w * Math.max(0, e.sc - ctx.goodSc * 0.4), 0) / d.total; return first == null ? m * 4.4 : first + m * 3.4; };
  const priced = use => use.every(([n]) => ctx.price(n) != null), cost = use => use.reduce((a, [n, q]) => a + ctx.price(n) * q, 0), out = [];
  const names = Object.keys(FOSSIL).filter(n => ctx.price(`${n} Fossil`) != null), sets = names.map(n => [n]);
  names.forEach((a, i) => names.slice(i + 1).forEach(b => sets.push([a, b])));
  const F = []; for (const set of sets) {
    const use = [...set.map(n => [`${n} Fossil`, 1]), [RESONATOR[set.length], 1]]; if (!priced(use) || cost(use) > ctx.ch.budget) continue;
    const mul = { id: `f:${set}`, f: tags => { let x = 1; for (const n of set) for (const t of tags) x *= FOSSIL[n][t] ?? 1; return x; } };
    F.push({ id: `fossil:${set}`, use, mul, v: worth({ mul }) - ctx.lambda * cost(use) * 3 });
  }
  out.push(...F.sort((a, b) => b.v - a.v).slice(0, 3));
  const H = []; for (const [tag, name, c, q, r] of HARVEST) {
    const use = [[LIFE[c], q], ...(r ? [[RANCOUR, r]] : [])]; if (!priced(use) || cost(use) > ctx.ch.budget) continue;
    const mul = { id: `h:${tag}`, f: tags => tags.includes(tag) ? 1 : 0 }, d = ctx.dist(st, { mul }); if (!d.total) continue;
    H.push({ id: `harvest:${tag}`, use, tag, name, first: { mul }, v: worth({}, d.mean) - ctx.lambda * cost(use) * 3 });
  }
  out.push(...H.sort((a, b) => b.v - a.v).slice(0, 3)); return out;
}

function rollRare(ctx, rng, first, o = {}) {
  let r = rng(), n = 4; for (const [k, p] of N_MODS[ctx.base.c === 'Jewel' ? 'jewel' : 'rare']) { n = k; if ((r -= p) <= 0) break; }
  let st = { r: 'R', mods: [] }; if (first) st = ctx.with(st, first);
  return ctx.fillRandom(st, n, o, rng);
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
    const c = n => ctx.lambda * (ctx.price(n) ?? Infinity), b = c('Bench'), used = blocked(st.mods), fixed = [];
    if (!has(st, 'cr') && b < Infinity) {
      // Giá trị thêm thật sự, đã trừ phần trùng với dòng đang có (bench kháng Băng trên món đã có kháng Băng và Lửa)
      const now = ctx.sum(st); for (const s of 'PS') if (ctx.open(st, s) > 0) { let v = -1e9; for (const e of bench(ctx).filter(x => x.s === s && !clash(used, x)).slice(0, 6)) v = Math.max(v, ctx.sum(ctx.with(st, e, 'cr')) - now - b); if (v > 0) fixed.push({ s, v }); }
    }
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
        const rng = rngFrom(7), S = Array.from({ length: extra?.n || 900 }, () => roll(rng));
        out.push({ id, use, vi, en, roll, cost, S, ...stopValue(S.map(s => ctx.quick(s)), ctx.lambda * cost), ...extra });
      };
      make('alt', [['Orb of Alteration', 1], ['Orb of Augmentation', 0.5]], 'Đập Magic liên tục tới khi ra dòng cần, rồi Regal', 'Reroll Magic until the key mods hit, then Regal', r => rollMagic(ctx, r, true));
      make('chaos', [['Chaos Orb', 1]], 'Đập lại toàn bộ thành Rare mới', 'Rerolls everything into a new Rare', r => rollRare(ctx, r));
      make('alch', [['Orb of Scouring', 1], ['Orb of Alchemy', 1]], 'Xoá trắng rồi lên Rare mới', 'Wipe, then a new Rare', r => rollRare(ctx, r));
      for (const x of essences(ctx)) if (x.e.sc > 1) make(`ess:${x.n}`, [[x.n, 1]], 'Đập lại thành Rare mới, chắc chắn có dòng này', 'Rerolls into a new Rare with this modifier guaranteed', r => rollRare(ctx, r, x.e), { gives: x.e.m, n: 400 });
      for (const x of shortlist(ctx)) x.mul
        ? make(x.id, x.use, 'Đập lại thành Rare mới, các dòng hợp fossil dễ ra hơn nhiều', 'Rerolls into a new Rare, modifiers matching the fossil are far more common', r => rollRare(ctx, r, null, { mul: x.mul }), { n: 400 })
        : make(x.id, x.use, `Harvest: đập lại thành Rare mới, chắc chắn có 1 dòng loại ${x.name}`, `Harvest: rerolls into a new Rare with a guaranteed ${x.name} modifier`, r => rollRare(ctx, r, ctx.draw({ r: 'R', mods: [] }, x.first, r)), { n: 400 });
      if (ctx.special('veil').length) make('veilchaos', [['Veiled Chaos Orb', 1]], 'Đập lại thành Rare mới có 1 dòng Veiled; mở ra chọn 1 trong 3', 'Rerolls into a new Rare with a Veiled modifier; unveil and pick 1 of 3', r => rollRare(ctx, r, ctx.draw({ r: 'R', mods: [] }, { src: 'veil', pick: 3 }, r)), { n: 400 });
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
      if (!has(st, 'cr')) for (const e of bench(ctx)) if (ctx.open(st, e.s) > 0 && !st.mods.some(m => share(m, e))) {
        const next = ctx.with(st, e, 'cr'); add(`bench:${e.m.i}`, [['Bench', 1]], 'Craft ở bench: chắc chắn thêm dòng này', 'Crafting bench: guarantees this modifier', { ev: ctx.value(next), p: w => w({ ...e, f: ctx.all.find(a => a.g === e.g && a.s === e.s)?.f }) ? 1 : 0, run: () => next, gives: e.m, sure: true });
        if (A.length > 14) break;
      }
    }
    // Kháng đang có mà không cần: Harvest đổi sang nguyên tố khác, bậc tương đương
    for (const m of st.mods) { const from = /^(Fire|Cold|Lightning)Resistance$/.exec(m.g)?.[1]; if (!from || m.fr) continue;
      for (const to of Object.keys(SWAP)) { if (to === from || st.mods.some(q => q.g === `${to}Resistance`)) continue; const next = ctx.swapRes(st, m, to); if (!next) continue; const got = next.mods[next.mods.length - 1]; if (got.sc < m.sc + 1) continue;
        add(`swap:${from}${to}`, [[LIFE[SWAP[from]], 300], [LIFE[SWAP[to]], 300]], 'Harvest: đổi dòng kháng này sang nguyên tố khác, bậc tương đương', 'Harvest: changes this resistance to another element of a similar tier', { rm: [{ m, p: 1 }], ev: ctx.value(next), p: w => w(ctx.all.find(e => e.m === got.m)) ? 1 : 0, run: () => next, gives: got.m, sure: true }); } }
    const isFull = ctx.open(st, 'P') + ctx.open(st, 'S') <= 0;
    // Orb Eldritch: chọn được bên. Cần implicit của đúng bên đang mạnh hơn, nên tính luôn 1 viên Lesser
    if (isEldritch(ctx)) for (const [s, boss, stone, vi, en] of [['P', 'Searing Exarch', 'Lesser Eldritch Ember', 'prefix', 'prefix'], ['S', 'Eater of Worlds', 'Lesser Eldritch Ichor', 'suffix', 'suffix']]) {
      const noteVi = `. Implicit ${boss} phải là bên mạnh hơn, chưa có thì gắn bằng ${stone}`, noteEn = `. The ${boss} implicit must be dominant; add it with ${stone}`;
      if (ctx.open(st, s) > 0) add(`eex${s}`, [[stone, 1], ['Eldritch Exalted Orb', 1]], `Thêm 1 ${vi} ngẫu nhiên${noteVi}`, `Adds 1 random ${en}${noteEn}`, { ev: ctx.evAdd(st, { sides: s }), p: w => ctx.pAdd(st, { sides: s }, w), run: r => ctx.with(st, ctx.draw(st, { sides: s }, r)) });
      const rs = ctx.removable(st, { from: s }); if (rs.length) add(`eannul${s}`, [[stone, 1], ['Eldritch Orb of Annulment', 1]], `Xoá 1 ${vi}${noteVi}`, `Removes a ${en}${noteEn}`, { safe: false, rm: rs, ev: rs.reduce((a, { m, p }) => a + p * ctx.value(ctx.without(st, m)), 0), run: r => ctx.without(st, rs[Math.floor(r() * rs.length)].m) });
    }
    // Exalted của influence: chỉ dùng cho món chưa có influence
    if (!ctx.inf.length && ctx.base.q && !isFull) for (const [n, tag, who] of INFLUENCE) {
      if (ctx.price(`${n} Exalted Orb`) == null || !ctx.special(`inf:${tag}`).length) continue; const o = { src: `inf:${tag}` };
      add(o.src, [[`${n} Exalted Orb`, 1]], `Thêm influence ${who} và 1 dòng ${who} ngẫu nhiên`, `Adds ${who} influence and 1 random ${who} modifier`, { ev: ctx.evAdd(st, o), p: w => ctx.pAdd(st, o, w), run: r => ctx.with(st, ctx.draw(st, o, r)) });
    }
    // Bench "Can have up to 3 Crafted Modifiers": chiếm 1 suffix, đổi lại 2 dòng bench chắc chắn
    if (!has(st, 'cr') && ctx.open(st, 'S') > 0) {
      let next = { ...st, mods: [...st.mods, { id: '#multi', s: 'S', g: '#multi', sc: 0, l: 1, cr: 1 }] }; const got = [];
      for (const e of bench(ctx)) if (got.length < 2 && ctx.open(next, e.s) > 0 && !next.mods.some(m => share(m, e))) { next = ctx.with(next, e, 'cr'); got.push(e.m); }
      if (got.length === 2) add('multi', [['Divine Orb', 2], ['Bench', 2]], 'Bench: craft "Can have up to 3 Crafted Modifiers" (chiếm 1 suffix) rồi craft thêm 2 dòng này', 'Bench: craft "Can have up to 3 Crafted Modifiers" (uses a suffix), then these 2 modifiers', { ev: ctx.value(next), p: w => got.some(m => w({ m, s: m.t, g: m.g, l: m.l, f: ctx.all.find(a => a.g === m.g && a.s === m.t)?.f, ok: true, sc: ctx.score(m), good: true })) ? 1 : 0, run: () => next, gives: got[0], also: got.slice(1), sure: true });
    }
    // Khoá một bên rồi Scouring: giữ nguyên bên tốt, xoá sạch bên kia
    for (const s of 'PS') {
      const t = s === 'P' ? 'S' : 'P', keep = st.mods.filter(m => m.s === s), lose = st.mods.filter(m => m.s === t && !m.fr), slot = ctx.open(st, t) + lose.filter(m => m.cr).length;
      if (!keep.length || !lose.length || slot <= 0) continue; const next = { ...st, mods: st.mods.filter(m => m.s === s || m.fr) };
      const n = keep.filter(m => !m.fr).length; // từ 3.30 có loại khoá đúng 1 hoặc 2 dòng, rẻ hơn khoá cả bên
      add(`lock${s}`, [...(n <= 2 ? [['Divine Orb', Math.max(1, n)]] : lockCost(ctx.base)), ['Orb of Scouring', 1]], `Bench khoá ${n <= 2 ? `${Math.max(1, n)} ` : ''}${s === 'P' ? 'prefix' : 'suffix'} rồi Scouring: giữ nguyên ${s === 'P' ? 'prefix' : 'suffix'}, xoá sạch ${s === 'P' ? 'suffix' : 'prefix'}`, `Lock ${s === 'P' ? 'prefixes' : 'suffixes'} at the bench, then Scouring: keeps them and wipes the other side`, { safe: true, rm: lose.map(m => ({ m, p: 1 })), ev: ctx.value(next), run: () => next });
    }
    if (!isFull && !ctx.inf.length) this.adders(ctx, st, add);
    const rm = ctx.removable(st);
    if (rm.length && ctx.special('veil').length && !st.mods.some(m => m.ve)) { const o = { src: 'veil', pick: 3, flag: 've' }; add('veilex', [['Veiled Exalted Orb', 1]], 'Xoá ngẫu nhiên 1 dòng, thêm 1 dòng Veiled; mở ra chọn 1 trong 3', 'Removes a random mod, adds a Veiled one; unveil and pick 1 of 3', { safe: false, rm, ev: rm.reduce((a, { m, p }) => a + p * (ctx.evAdd(ctx.without(st, m), o) ?? 0), 0), p: w => rm.reduce((a, { m, p }) => a + p * ctx.pAdd(ctx.without(st, m), o, w), 0), run: r => { const x = ctx.without(st, rm[Math.floor(r() * rm.length)].m); return ctx.with(x, ctx.draw(x, o, r), 've'); } }); }
    if (rm.length) add('annul', [['Orb of Annulment', 1]], 'Xoá ngẫu nhiên 1 dòng', 'Removes a random mod', { safe: false, rm, ev: rm.reduce((a, { m, p }) => a + p * ctx.value(ctx.without(st, m)), 0), run: r => { let x = r(); for (const q of rm) if ((x -= q.p) <= 0) return ctx.without(st, q.m); return ctx.without(st, rm[0].m); } });
    if (!st.mods.some(m => m.fr)) this.methods(ctx).forEach(reroll);
    return A;
  },

  /** Harvest "Add a new X modifier and remove another random modifier", kèm bộ metamod lời nhất. Đắt, nên chỉ xét khi ngân sách với tới. */
  adders(ctx, st, add) {
    const base = LIFE.V, floor = (ctx.price(base) ?? Infinity) * 15000 + (ctx.price(SACRED) ?? Infinity); if (!(floor <= ctx.ch.budget * 1.5)) return;
    const loose = st.mods.filter(m => !m.fr), have = { P: loose.filter(m => m.s === 'P').length, S: loose.filter(m => m.s === 'S').length }, open = { P: ctx.open(st, 'P'), S: ctx.open(st, 'S') }, K = has(st, 'cr') ? kits(ctx.base, have, { P: 0, S: 0 }) : kits(ctx.base, have, open), out = [];
    if (!K.length) K.push({ id: 'none', ids: [], names: [], en: [], use: [], block: [], help: [], lock: { P: 0, S: 0 }, need: { P: 0, S: 0 }, meta: 0 });
    const worth = s => ctx.sum(s) + ctx.openVal(s), put = (s, side) => ({ ...s, mods: [...s.mods, { s: side, g: `#${side}`, sc: 0, id: '#' }] });
    for (const [tag, name, life, q] of ADDERS) for (const kit of K) {
      const use = merge([...kit.use, [life, q], [SACRED, 1], ...(kit.ids.length ? [['Orb of Scouring', 1]] : [])]), cost = use.reduce((a, [n, x]) => a + (ctx.price(n) ?? NaN) * x, 0); if (!(cost <= ctx.ch.budget * 2)) continue;
      const sides = [...'PS'].filter(s => open[s] - kit.need[s] > 0).join(''), o = { sides, mul: { id: `add:${tag}:${kit.block}`, f: k => k.includes(tag) && !stopped(kit, k) ? 1 : 0 } }, d = ctx.dist(st, o); if (!d.total) continue;
      let ev = 0; const rm = new Map(); for (const [s, p, mean] of [['P', d.pP, d.meanP], ['S', 1 - d.pP, d.meanS]]) if (p > 0) { const X = losses(kit, have, s); let stay = 1; ev += p * mean; for (const m of loose) { const x = X[m.s]; if (!x) continue; stay -= x; rm.set(m, (rm.get(m) || 0) + p * x); ev += p * x * worth(put(ctx.without(st, m), s)); } if (stay > 1e-9) ev += p * stay * worth(put(st, s)); }
      out.push({ tag, name, kit, use, o, ev, rm: [...rm].map(([m, p]) => ({ m, p })), q: ev - ctx.lambda * cost, have, d });
    }
    for (const x of out.sort((a, b) => b.q - a.q).slice(0, 2)) add(`add:${x.tag}:${x.kit.id}`, x.use, `${x.kit.names.length ? `Bench: ${x.kit.names.join(', ')}. Rồi ` : ''}Harvest "Add a new ${x.name} modifier and remove another random modifier"`, `${x.kit.en.length ? `Bench: ${x.kit.en.join(', ')}. Then ` : ''}Harvest "Add a new ${x.name} modifier and remove another random modifier"`,
      { safe: !x.rm.length, rm: x.rm, ev: x.ev, p: w => ctx.pAdd(st, x.o, w), run: r => { const e = ctx.draw(st, x.o, r), X = losses(x.kit, x.have, e.s); let y = r(), gone = null; for (const m of loose) if ((y -= X[m.s]) <= 0) { gone = m; break; } return ctx.with(gone ? ctx.without(st, gone) : st, e); } });
  },

  newItem(ctx, rng) {
    const { m } = this.start(ctx); if (!m) return null; let cost = 0;
    for (let tries = 1; tries < 20000; tries++) { cost += m.cost; const st = m.roll(rng); if (ctx.quick(st) >= m.T) return { st, cost, tries }; }
    return null;
  },
};
