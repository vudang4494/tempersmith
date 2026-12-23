// Luật craft PoE2 1.0. Nguồn: poe2db.tw (Omen, Alloy, Flux, Forgemarks), patch notes 1.0.0, gamertagmythras.com, allthings.how, conquestcapped.com, poe2crafting.com.
import { BENCH, isLocked, rngFrom, untilGood } from './core.js';
import { blocked, clash, share } from './families.js';

/* Client PoE2 không chứa tỉ lệ mod (chỉ 0/1). Các số dưới đây là ước tính cộng đồng đo bằng Recombinator,
   tổng pool đã đối chiếu với số công bố (xem test/core.test.mjs). */
const fall = (...v) => T => v[T - 1] ?? 1000;
const FALL_PHYS = fall(25, 50, 100, 200, 400), FALL_CRIT = fall(125, 250, 500), FALL_CAST = fall(250, 500), FALL_LVL = fall(125, 250, 500, 500);
const WEIGHT = [
  [/^LocalPhysicalDamagePercent/, FALL_PHYS], [/^LocalIncreasedPhysicalDamagePercentAndAccuracy/, fall(125, 250, 500)],
  // Ba nhóm dưới được khớp với tổng pool công bố của One Hand Mace (44.655 / 18.355 / 11.455), lệch dưới 1%
  [/^LocalPhysicalDamage$/, () => 500], [/^Local(Fire|Cold|Lightning)Damage$/, fall(50, 100, 200, 400, 800)], [/^IncreasedWeaponElementalDamagePercent/, fall(100, 250, 500)],
  [/CriticalStrike(Chance|Multiplier)/, FALL_CRIT], [/IncreasedCastSpeed/, FALL_CAST], [/SkillGemLevel/, FALL_LVL],
  [/ChaosResistance/, () => 250], [/^StunThreshold$|Accuracy(Rating)?$|^IncreasedAccuracy/, () => 800],
  [/AttributeRequirements|FromEnemyDeath/, () => 750], [/^Reduced(Bleed|Poison|Burn|Shock|Chill|Freeze)Duration/, () => 500],
  [/ElementalDamagePercent|^(Fire|Cold|Lightning)DamagePercentage|IncreasedChaosDamage|DamageGainedAs/, () => 500],
  [/Maximum(Life|Mana)IncreasePercent/, () => 350], [/^AllAttributes$/, (T, b) => b.c === 'Ring' ? 350 : 800], [/^BaseSpirit$/, fall(125, 250, 500)],
];

const GRADES = [['', 0], ['Greater ', 35], ['Perfect ', 50]], MAGIC = [['', 0], ['Greater ', 44], ['Perfect ', 70]];
/** Orb bậc Greater / Perfect không dùng được trên món có item level thấp hơn mức tối thiểu của nó. */
const usable = (L, ctx) => L.filter(([, min]) => min <= ctx.ilvl);
const OMEN = n => `Omen of ${n}`;
const FORGE = c => /Armour|Helmet|Gloves|Boots|Belt|Shield|Targe|Buckler|Focus/.test(c) ? ['Scarlet Hide', 'Incurable Hide', 'Undying Hide']
  : /Amulet|Ring/.test(c) ? ['Vermilion Gold', 'Auric Gold', 'Eternal Gold'] : c === 'Jewel' ? ['Raw Bloodstone'] : ['Crimson Iron', 'Sanguine Iron', 'Sovereign Iron'];
const UPMARK = c => /Armour|Helmet|Gloves|Boots|Belt|Shield|Targe|Buckler|Focus/.test(c) ? 'Sanguar Thread' : /Amulet|Ring/.test(c) ? 'Sanguar Oil' : 'Sanguar Resin';
const BONE = c => /Amulet|Ring|Belt/.test(c) ? 'Collarbone' : /Armour|Helmet|Gloves|Boots|Shield|Targe|Buckler|Focus/.test(c) ? 'Rib' : c === 'Jewel' ? 'Cranium' : 'Jawbone';
const has = (st, f) => st.mods.some(m => m[f]);
const anon = (n, flag) => Array.from({ length: n }, (_, i) => ({ id: `#${i}`, s: i % 2 ? 'S' : 'P', g: `#${i}`, sc: 0, l: 1, ...(flag && !i && { [flag]: 1 }) }));

function bones(ctx) {
  const k = BONE(ctx.base.c), out = [];
  if (k === 'Cranium') return [['Preserved Cranium', 0]];
  if (ctx.ilvl <= 64) out.push([`Gnawed ${k}`, 0]);
  return [...out, [`Preserved ${k}`, 0], [`Ancient ${k}`, 40]];
}
const LORDS = [['the Sovereign', 'ulaman_mod', 'Ulaman'], ['the Liege', 'amanamu_mod', 'Amanamu'], ['the Blackblooded', 'kurgal_mod', 'Kurgal']];
const FLUX = [['Blazing Flux', 'Fire', ['Cold', 'Lightning']], ['Chilling Flux', 'Cold', ['Fire', 'Lightning']], ['Crackling Flux', 'Lightning', ['Fire', 'Cold']], ['Void Flux', 'Chaos', ['Fire', 'Cold', 'Lightning']]];
const entryOf = (ctx, m) => ctx.all.find(a => a.m === m) || { m, s: m.t, g: m.g, l: m.l, sc: ctx.score(m), f: m.i, T: 1, nT: 1 };
/** Alloy hợp lớp đồ này (jewel: Liquid Emotion). Dòng yêu cầu level cao hơn món đồ thì không ra. */
const alloysFor = ctx => ctx.alloyMemo ??= (ctx.game.data.alloys || []).flatMap(a => [a.m[ctx.base.c] || a.m[ctx.base.n] || []].flat().map(id => ({ n: a.n, e: entryOf(ctx, ctx.game.mods.get(id)) }))).filter(x => x.e.l <= ctx.ilvl && ctx.wearable(x.e) && x.e.sc >= ctx.goodSc * 0.45);
function essencesFor(ctx, perfect) {
  return (ctx.essMemo ??= {})[perfect] ??= ctx.game.data.essences.filter(e => e.m[ctx.base.c] && (/^(Perfect|Essence of (Hysteria|Delirium|Horror|Insanity|the Abyss|the Breach))/.test(e.n) === perfect))
    .map(e => ({ n: e.n, m: ctx.game.mods.get(e.m[ctx.base.c]) })).filter(e => e.m && (perfect || e.m.l <= ctx.ilvl))
    .map(e => ({ n: e.n, e: entryOf(ctx, e.m) })).filter(x => ctx.wearable(x.e));
}

// ---------- Forgemark ----------
/* Luật (poe2db.tw/us/Forgemarks và đồ thật trong game): bao nhiêu dấu cũng được, rèn đúng một lần; món đã có dòng Fractured thì thôi.
   Món Magic cũng đánh dấu được. Dòng Desecrated đánh dấu được, sau đó món nhận thêm một dòng xương nữa. Dòng mới nằm cùng bên với dòng bị thay. */
/** Yêu cầu level của dòng được nâng bậc: chỉ tính nửa level của dòng. Rút ra từ 4 món thật (9, 13, 16, 21), GGG chưa ghi ở đâu. */
export const upNeeds = l => Math.floor(0.8 * Math.floor(l / 2));
/** Tag để tra dòng Bloodforged. Dữ liệu game viết sceptre là "scepter" ở riêng bảng này. */
export const bloodTags = base => new Set([...base.g, 'default', ...(base.g.includes('sceptre') ? ['scepter'] : [])]);
/** Vật liệu đánh dấu dùng được trên món này. */
export function markKit(ctx) {
  return ctx.kitMemo ??= (() => {
    const c = ctx.base.c, J = c === 'Jewel', tags = bloodTags(ctx.base), vials = new Map();
    if (ctx.ilvl >= 65) for (const b of ctx.game.data.blood || []) if (b.w.find(([t]) => tags.has(t))?.[1]) for (const v of b.v) vials.set(v, [...(vials.get(v) || []), b.x]);
    return { up: !J && ctx.ilvl <= 35 ? UPMARK(c) : null, blood: [...vials].map(([n, list]) => ({ n, list })),
      swap: FORGE(c).map((n, i) => ({ n, i, min: J ? 0 : GRADES[i][1] })).filter(x => (x.i || J || ctx.ilvl <= 64) && x.min <= ctx.ilvl) };
  })();
}
/** Bậc kế tiếp của một dòng. Dấu nâng bậc không bị item level chặn. */
export function nextTier(ctx, m) {
  if (!ctx.nextMemo) { const F = new Map(); ctx.nextMemo = new Map(); for (const e of ctx.all) if (!e.d) { const k = e.f + e.s; if (!F.has(k)) F.set(k, []); F.get(k).push(e); } for (const L of F.values()) { L.sort((a, b) => a.l - b.l); L.forEach((e, i) => { const n = L.slice(i + 1).find(q => q.l > e.l); if (n) ctx.nextMemo.set(e.m, n); }); } }
  return m.de ? null : ctx.nextMemo.get(m.m) || null;
}
/** Đổi một dòng ở bên s bằng dấu: bậc vật liệu nào lời nhất. nth: đã có bao nhiêu dòng mới khác ở cùng bên. */
function swapMark(ctx, left, s, nth = 0) {
  let best = null;
  for (const q of markKit(ctx).swap) { const c = ctx.price(q.n); if (c == null) continue; const d = ctx.dist(left, { min: q.min, sides: s }); if (!d.W[s]) continue; const v = ctx.later(d, s, nth) - ctx.lambda * c; if (!best || v > best.v) best = { k: 'swap', n: q.n, min: q.min, i: q.i, v, c }; }
  return best;
}
function upMark(ctx, m) {
  const n = markKit(ctx).up, c = n && ctx.price(n), e = c != null && nextTier(ctx, m); if (!e || upNeeds(e.l) > ctx.ch.level) return null;
  return { k: 'up', n, e, v: e.sc - ctx.lambda * c, c };
}
/** Bộ dấu lời nhất cho món đang có: dòng nào giữ, dòng nào nâng bậc, dòng nào đổi. any: kể cả khi vật liệu đắt hơn phần được thêm. */
export function autoMarks(ctx, st, any = false) {
  if (st.r === 'N' || isLocked(st)) return []; const kit = markKit(ctx); if (!kit.up && !kit.swap.length) return [];
  const found = ctx.pathMemo(`marks|${any}|${ctx.sig(st)}`, () => {
    const real = st.mods.filter(m => m.g[0] !== '#').sort((a, b) => a.sc - b.sc), R = { ...st, r: 'R' }; let out = [];
    for (let pass = 0; pass < 2; pass++) {
      const gone = new Set(out.filter(x => x.k === 'swap').map(x => x.m)), nth = { P: 0, S: 0 }, next = [];
      for (const m of real) {
        const left = { ...R, mods: R.mods.filter(q => q !== m && !gone.has(q)) }, a = swapMark(ctx, left, m.s, nth[m.s]), b = upMark(ctx, m), x = !a || b && b.v >= a.v ? b : a;
        if (x && x.v + (any ? ctx.lambda * x.c : 0) > m.sc + 0.3) { next.push({ m, ...x }); if (x.k === 'swap') nth[m.s]++; }
      }
      out = next;
    }
    return out;
  });
  return found.map(x => st.mods.includes(x.m) ? x : { ...x, m: st.mods.find(m => m.id === x.m.id && m.s === x.m.s) }).filter(x => x.m); // bản nhớ có thể là của một món khác cùng các dòng
}
const markNames = L => { const m = new Map(); for (const x of L) m.set(x.n, (m.get(x.n) || 0) + 1); return [...m]; };
/** Rèn món đồ với một bộ dấu cho trước: chi phí, kỳ vọng, xác suất và một lần thử. */
export function forge(ctx, st, marks) {
  const wait = st.mods.filter(m => m.mk), swaps = marks.filter(x => x.k === 'swap'), ups = marks.filter(x => x.k === 'up'), vial = marks.find(x => x.k === 'blood'), use = markNames(marks);
  const blood = (vial?.list || []).map(x => ({ m: { i: `blood|${x.join('|')}`, x, l: 65, g: 'Bloodforged', t: 'S' }, s: 'S', g: 'Bloodforged', l: 65, T: 0, nT: 0 })).map(e => ({ ...e, sc: ctx.score(e.m) })); // chưa ai đo được tỉ lệ từng dòng, coi như bằng nhau
  const kept = ups.reduce((s, x) => ctx.with(s, x.e, 'fr'), { ...st, r: st.r, mods: st.mods.filter(m => !m.mk && !marks.some(x => x.m === m)) }), R = { ...kept, r: 'R' };
  const news = [...swaps.map(x => ({ s: x.m.s, min: x.min })), ...wait.map(m => ({ s: m.s, min: m.mk.min }))], nth = { P: 0, S: 0 };
  const after = { ...kept, mods: [...kept.mods, ...[...news, ...(blood.length ? [{ s: 'S' }] : [])].map(n => ({ id: `#${n.s}`, s: n.s, g: `#${n.s}`, sc: 0, l: 1, fr: 1 }))] };
  const gain = news.map(n => ctx.later(ctx.dist(R, { min: n.min, sides: n.s }), n.s, nth[n.s]++));
  return { use: use.length ? use : [[BENCH, 1]], marks, news, kept, bad: swaps.map(x => x.m), ev: ctx.sum(kept) + gain.reduce((a, x) => a + x, 0) + blood.reduce((a, e) => a + e.sc, 0) / (blood.length || 1) + ctx.openVal(after) + ctx.fix(after),
    p: w => 1 - news.reduce((a, n) => a * (1 - ctx.pAdd(R, { min: n.min, sides: n.s }, w)), 1) * ups.reduce((a, x) => a * (w(x.e) ? 0 : 1), 1),
    run: r => { let s = R; for (const n of news) { const e = ctx.draw(s, { min: n.min, sides: n.s }, r); if (e) s = ctx.with(s, e, 'fr'); } if (blood.length) s = ctx.with(s, blood[Math.floor(r() * blood.length)], 'fr'); return { ...s, r: st.r }; } };
}
/** Rèn thử nhiều lần: điểm trước và sau, và bao nhiêu phần món tốt hơn hiện tại. */
export function tryForge(ctx, st, marks, runs = 1500) {
  const f = forge(ctx, st, marks), rng = rngFrom(9), now = ctx.sum(st); let better = 0, sum = 0;
  for (let i = 0; i < runs; i++) { const v = ctx.sum(f.run(rng)); sum += v; if (v > now + 0.5) better++; }
  return { f, now, mean: sum / runs, better: better / runs, cost: f.use.reduce((a, [n, q]) => a + (ctx.price(n) ?? NaN) * q, 0) };
}
/** Một dấu cụ thể cho một dòng, theo lựa chọn của người chơi: 'up', 'swap0' tới 'swap2', 'blood|tên lọ'. null: không đặt được. */
export function markOf(ctx, m, key) {
  const kit = markKit(ctx), c = n => ctx.price(n) ?? NaN;
  if (key === 'up') { const e = kit.up && nextTier(ctx, m); return e ? { m, k: 'up', n: kit.up, e, c: c(kit.up) } : null; }
  if (key.startsWith('swap')) { const q = kit.swap.find(x => x.i === +key.slice(4)); return q ? { m, k: 'swap', n: q.n, min: q.min, i: q.i, c: c(q.n) } : null; }
  const v = m.s === 'S' && kit.blood.find(x => key === `blood|${x.n}`); return v ? { m, k: 'blood', n: v.n, list: v.list, c: c(v.n) } : null;
}
/** Món đã khoá mà chỉ còn một dòng rời: đập dòng đó tới khi ưng, không sợ mất dòng nào. Giá trị trung bình của dòng cuối cùng. */
function again(ctx, st) {
  return ctx.pathMemo(`again|${st.r}|${st.mods.map(m => m.g + m.s).sort().join()}`, () => {
    const L = ctx.lambda, cost = st.r === 'R' ? g => ctx.price(`${g}Chaos Orb`) : g => ctx.price(`${g}Orb of Augmentation`) + ctx.price('Orb of Annulment');
    return Math.max(-1e6, ...usable(st.r === 'R' ? GRADES : MAGIC, ctx).map(([g, min]) => { const c = cost(g), d = ctx.dist(st, { min }); return Number.isFinite(c) && d.total ? untilGood(d, L * c) : -1e6; }));
  });
}
const loose = st => st.mods.filter(m => !m.fr);

export const poe2 = {
  id: 'poe2', currency: 'Exalted Orb', league: 'HC Conquerors of Wraeclast',
  weight(e, base) { if (e.d) return 500; for (const [re, f] of WEIGHT) if (re.test(e.g)) return f(e.T, base); return 1000; },
  caps(r, base) {
    if (r === 'N') return { P: 0, S: 0 }; if (r === 'M') return { P: 1, S: 1 };
    const n = base.c === 'Jewel' ? 2 : 3, c = { P: n, S: n };
    for (const x of base.m || []) { const m = /([+-]\d) (Prefix|Suffix) Modifiers? allowed/.exec(x); if (m) c[m[2][0]] += +m[1]; }
    return c;
  },
  onceKey: st => `${has(st, 'de')}${isLocked(st) ? loose(st).length : ''}`,
  fix(ctx, st) {
    if (isLocked(st)) { const L = loose(st); return L.length === 1 && L[0].g[0] !== '#' ? Math.max(0, again(ctx, { ...st, mods: st.mods.filter(m => m.fr) }) - L[0].sc) : 0; }
    return autoMarks(ctx, st).reduce((a, x) => a + x.v - x.m.sc, 0) + st.mods.reduce((a, m) => a + (m.mk?.v || 0), 0);
  },
  low(ctx, st) {
    if (isLocked(st)) { if (loose(st).length) return null; const v = again(ctx, st); return { P: v, S: v }; }
    if (!markKit(ctx).swap.length) return null; const R = { ...st, r: 'R' };
    return ctx.pathMemo(`low|${R.mods.map(m => m.g + m.s).sort().join()}`, () => { const v = s => ctx.open(R, s) > 0 ? swapMark(ctx, R, s)?.v ?? -Infinity : -Infinity; return { P: v('P'), S: v('S') }; });
  },

  /** Giá trị các ô trống của món Rare: Exalted các bậc, và xương Abyss một lần. */
  openVal(ctx, st) {
    const c = n => ctx.lambda * (ctx.price(n) ?? Infinity), side = Math.min(c(OMEN('Sinistral Exaltation')), c(OMEN('Dextral Exaltation'))), dark = Math.min(c(OMEN('Sinistral Necromancy')), c(OMEN('Dextral Necromancy')));
    const locked = isLocked(st), adds = usable(GRADES, ctx).map(([g, min]) => ({ o: { min }, c: c(`${g}Exalted Orb`), side })).filter(a => a.c < Infinity);
    // Món đã khoá, chưa có dòng rời: dòng đầu tiên được đập lại tới khi ưng trước khi lấp các chỗ còn lại
    const spam = locked && !loose(st).length && adds.length ? Math.max(0, again(ctx, st) - Math.min(...adds.map(a => a.c)) - Math.max(0, ...adds.map(a => ctx.dist(st, a.o).mean - a.c))) : 0;
    return spam + ctx.fill(st, { adds, ...(!locked && { low: ctx.low(st) }),
      once: has(st, 'de') ? [] : bones(ctx).map(([n, min]) => ({ o: { min, desec: true, pick: 3 }, c: c(n), side: dark })).filter(a => a.c < Infinity) });
  },

  /** Giá trị "đi tiếp lên Rare" của món Magic có n mod: danh sách cách, tốt nhất trước. */
  paths(ctx, n) {
    ctx.pathCache ??= [];
    return ctx.pathCache[n] ??= (() => {
      const out = [], L = ctx.lambda;
      const finish = flag => ctx.openVal({ r: 'R', mods: anon(n + 1, flag) });
      const rare = { r: 'R', mods: anon(n) };
      for (const [g, min] of usable(GRADES, ctx)) { const c = ctx.price(`${g}Regal Orb`); if (c != null) out.push({ v: ctx.dist(rare, { min }).mean - L * c + finish(), g: null, min, c }); }
      for (const x of essencesFor(ctx, false)) { const c = ctx.price(x.n); if (c != null) out.push({ v: x.e.sc - L * c + finish('cr'), g: x.e.g, s: x.e.s, e: x.e, c }); }
      return out.sort((a, b) => b.v - a.v);
    })();
  },
  /** Giá trị "đi tiếp" của món Magic, tính trên đúng các nhóm mod đang có. Thử 4 đường tốt nhất theo ước tính nhanh ở trên. */
  pathVal(ctx, st) {
    if (st.r === 'N') return this.start(ctx).W;
    return ctx.pathMemo(st.mods.map(m => m.g + m.s + (m.fr ? 'f' : '')).sort().join(), () => {
      const rare = { ...st, r: 'R' }, used = blocked(st.mods), L = ctx.lambda; let best = 0, n = 0;
      for (const x of this.paths(ctx, st.mods.length)) {
        if (x.e && clash(used, x.e) || (x.s && ctx.open(rare, x.s) <= 0)) continue;
        const v = x.e ? x.e.sc + ctx.openVal(ctx.with(rare, x.e, 'cr')) : (ctx.evAdd(rare, { min: x.min }) ?? -1e9) - ctx.sum(rare) - (isLocked(rare) ? 0 : ctx.fix(rare)); // phần sửa các dòng đang có được tính riêng
        best = Math.max(best, v - L * x.c); if (++n >= 4) break;
      }
      return best;
    });
  },

  /** Bắt đầu từ base trắng: chọn cặp Transmutation + Augmentation và ngưỡng "giữ hay vứt" tối ưu. */
  start(ctx) {
    return ctx.startMemo ??= (() => {
      const empty = { r: 'M', mods: [] }, L = ctx.lambda, base = ctx.price('Base') ?? 1; let best = { W: -1e9 };
      const cured = new Map(), cure = e => { let v = cured.get(e); if (v === undefined) cured.set(e, v = ctx.fix({ r: 'R', mods: [ctx.inst(e)] })); return v; }; // dòng dở vẫn sửa được về sau
      const path = (...es) => this.pathVal(ctx, { r: 'M', mods: es.map(e => ctx.inst(e)) });
      for (const [g1, m1] of usable(MAGIC, ctx)) {
        const c1 = ctx.price(`${g1}Orb of Transmutation`); if (c1 == null) continue; const d1 = ctx.dist(empty, { min: m1 }); if (!d1.total) continue;
        for (const [g2, m2] of usable(MAGIC, ctx)) {
          const c2 = ctx.price(`${g2}Orb of Augmentation`); if (c2 == null) continue; const d2 = ctx.dist(empty, { min: m2 });
          const rows = d1.list.map(a => ({ p: a.w / d1.total, v1: a.sc + cure(a) + path(a), two: d2.by[a.s === 'P' ? 'S' : 'P'].map(b => [b.w, a.sc + b.sc + cure(a) + cure(b) + path(a, b)]), W: d2.W[a.s === 'P' ? 'S' : 'P'] }));
          const f = W => rows.reduce((s, r) => s + r.p * Math.max(W, r.v1, r.W ? r.two.reduce((x, [w, v]) => x + w * Math.max(v, W), 0) / r.W - L * c2 : -1e9), 0) - L * (base + c1);
          let lo = -100, hi = 200; for (let i = 0; i < 26; i++) { const W = (lo + hi) / 2; if (f(W) > W) lo = W; else hi = W; }
          if (lo > best.W) best = { W: lo, g1, m1, g2, m2, c1, c2, base };
        }
      }
      return best;
    })();
  },

  actions(ctx, st) {
    const A = [], price = n => ctx.price(n), L = ctx.lambda;
    const add = (id, use, vi, en, o) => A.push({ id, use, vi, en, safe: true, ...o });
    const avgRemove = (list, f) => list.length ? list.reduce((a, { m, p }) => { const v = f(ctx.without(st, m), m); return v == null || a == null ? null : a + p * v; }, 0) : null;
    const pRemove = (list, f) => list.reduce((a, { m, p }) => a + p * f(ctx.without(st, m), m), 0);
    const pickOne = (list, rng) => { let r = rng(); for (const x of list) if ((r -= x.p) <= 0) return x.m; return list[list.length - 1].m; };

    if (st.r === 'N') {
      for (const [g, min] of usable(MAGIC, ctx)) {
        const m0 = { r: 'M', mods: [] };
        add(`trans${min}`, [[`${g}Orb of Transmutation`, 1]], 'Lên Magic, ra 1 dòng ngẫu nhiên', 'Becomes Magic with 1 random modifier', { ev: ctx.evAdd(m0, { min }), p: w => ctx.pAdd(m0, { min }, w), run: r => ctx.with(m0, ctx.draw(m0, { min }, r)) });
      }
      return A;
    }
    if (st.r === 'M') {
      const both = ctx.open(st, 'P') + ctx.open(st, 'S');
      if (both > 0) for (const [g, min] of usable(MAGIC, ctx)) add(`aug${min}`, [[`${g}Orb of Augmentation`, 1]], 'Thêm 1 dòng vào chỗ trống', 'Adds 1 modifier to the open slot', { ev: ctx.evAdd(st, { min }), p: w => ctx.pAdd(st, { min }, w), run: r => ctx.with(st, ctx.draw(st, { min }, r)) });
      const rare = { ...st, r: 'R' };
      for (const [g, min] of usable(GRADES, ctx)) add(`regal${min}`, [[`${g}Regal Orb`, 1]], 'Lên Rare, giữ dòng cũ, thêm 1 dòng', 'Becomes Rare, keeps mods, adds 1', { ev: ctx.evAdd(rare, { min }), p: w => ctx.pAdd(rare, { min }, w), run: r => ctx.with(rare, ctx.draw(rare, { min }, r)) });
      for (const x of essencesFor(ctx, false)) {
        if (st.mods.some(m => share(m, x.e)) || ctx.open(rare, x.e.s) <= 0) continue;
        const next = ctx.with(rare, x.e, 'cr');
        add(`ess:${x.n}`, [[x.n, 1]], 'Lên Rare, giữ dòng cũ, chắc chắn thêm dòng này', 'Becomes Rare, keeps mods, guarantees this modifier', { ev: ctx.value(next), p: w => w(x.e) ? 1 : 0, run: () => next, gives: x.e.m, sure: true });
      }
      this.forgeActions(ctx, st, add);
      const free = loose(st); if (isLocked(st) && free.length === 1) add('annul', [['Orb of Annulment', 1]], 'Dòng kia đã khoá, nên chắc chắn xoá đúng dòng này', 'The other modifier is locked, so this one is always removed', { safe: true, rm: [{ m: free[0], p: 1 }], ev: ctx.value(ctx.without(st, free[0])), run: () => ctx.without(st, free[0]) });
      return A;
    }

    // ----- Rare -----
    const oP = ctx.open(st, 'P') > 0, oS = ctx.open(st, 'S') > 0, both = oP && oS, room = ctx.open(st, 'P') + ctx.open(st, 'S');
    const omens = (sin, dex) => [[null, 'PS'], ...(both ? [[OMEN(sin), 'P'], [OMEN(dex), 'S']] : [])];
    if (room > 0) for (const [g, min] of usable(GRADES, ctx)) {
      for (const [om, sides] of omens('Sinistral Exaltation', 'Dextral Exaltation')) {
        const o = { min, sides };
        add(`ex${min}${sides}`, [...(om ? [[om, 1]] : []), [`${g}Exalted Orb`, 1]], om ? `Thêm 1 ${sides === 'P' ? 'prefix' : 'suffix'} ngẫu nhiên` : 'Thêm 1 dòng ngẫu nhiên', om ? `Adds 1 random ${sides === 'P' ? 'prefix' : 'suffix'}` : 'Adds 1 random modifier', { ev: ctx.evAdd(st, o), p: w => ctx.pAdd(st, o, w), run: r => ctx.with(st, ctx.draw(st, o, r)) });
      }
      if (room > 1) {
        const o = { min };
        add(`ex2${min}`, [[OMEN('Greater Exaltation'), 1], [`${g}Exalted Orb`, 1]], 'Thêm 2 dòng ngẫu nhiên', 'Adds 2 random modifiers', { ev: ctx.evAdd2(st, o), p: w => 1 - (1 - ctx.pAdd(st, o, w)) ** 2, run: r => { const a = ctx.with(st, ctx.draw(st, o, r)), e = ctx.draw(a, o, r); return e ? ctx.with(a, e) : a; } });
      }
    }
    if (!has(st, 'de')) {
      // Omen đi kèm xương: chọn bên, xin đúng vị chúa (chỉ vũ khí và trang sức), đổi cả ba lựa chọn một lần
      const jewelOrWeapon = !!ctx.base.p || ['Wand', 'Staff', 'Sceptre', 'Ring', 'Amulet', 'Belt'].includes(ctx.base.c), echo = OMEN('Abyssal Echoes');
      const kits = omens('Sinistral Necromancy', 'Dextral Necromancy').flatMap(([om, sides]) => [{ use: om ? [[om, 1]] : [], sides }, { use: [...(om ? [[om, 1]] : []), [echo, 1]], sides, echo: true }]);
      if (jewelOrWeapon) for (const [n, lord, who] of LORDS) kits.push({ use: [[OMEN(n), 1]], sides: 'PS', lord, who });
      for (const [n, min] of bones(ctx)) for (const k of kits) {
        if (k.use.some(([u]) => price(u) == null)) continue;
        const o = { min, sides: k.sides, desec: true, pick: 3, flag: 'de', lord: k.lord, echo: k.echo }, use = [...k.use, [n, 1]], sideVi = k.sides === 'PS' ? '' : k.sides === 'P' ? ' (prefix)' : ' (suffix)';
        const tailVi = `ra Well of Souls chọn 1 trong 3${k.who ? `, chắc chắn có 1 dòng của ${k.who}` : ''}${k.echo ? ', không ưng được đổi cả 3 một lần' : ''}`, tailEn = `pick 1 of 3 at the Well of Souls${k.who ? `, one is guaranteed from ${k.who}` : ''}${k.echo ? ', all three can be rerolled once' : ''}`;
        const id = `bone:${n}${k.sides}${k.lord || ''}${k.echo ? '!' : ''}`;
        if (room > 0) add(id, use, `Thêm 1 dòng ẩn${sideVi}; ${tailVi}`, `Adds a hidden modifier${sideVi}; ${tailEn}`, { ev: ctx.evAdd(st, o), p: w => ctx.pAdd(st, o, w), run: r => ctx.with(st, ctx.draw(st, o, r), 'de') });
        else {
          const rm = ctx.removable(st); if (!rm.length) continue;
          add(id, use, `Đồ đầy: xoá ngẫu nhiên 1 dòng, thêm 1 dòng ẩn; ${tailVi}`, `Item full: removes a random mod, adds a hidden one; ${tailEn}`, { safe: false, rm, ev: avgRemove(rm, s => ctx.evAdd(s, o)), p: w => pRemove(rm, s => ctx.pAdd(s, o, w)), run: r => { const s = ctx.without(st, pickOne(rm, r)); return ctx.with(s, ctx.draw(s, o, r), 'de'); } });
        }
      }
    }
    for (const [g, min] of usable(GRADES, ctx)) for (const [om, from, lowest, vi, en] of [[null, 'PS', false, 'Xoá ngẫu nhiên 1 dòng rồi thêm 1 dòng', 'Removes a random mod, adds a random one'],
      ['Whittling', 'PS', true, 'Xoá dòng có level thấp nhất rồi thêm 1 dòng', 'Removes the lowest level mod, adds a random one'],
      ['Sinistral Erasure', 'P', false, 'Chỉ xoá prefix rồi thêm 1 dòng', 'Removes only a prefix, adds a random mod'], ['Dextral Erasure', 'S', false, 'Chỉ xoá suffix rồi thêm 1 dòng', 'Removes only a suffix, adds a random mod']]) {
      const rm = ctx.removable(st, { from, lowest }); if (!rm.length) continue; const o = { min };
      add(`chaos${min}${om || ''}`, [...(om ? [[OMEN(om), 1]] : []), [`${g}Chaos Orb`, 1]], vi, en, { safe: false, rm, ev: avgRemove(rm, s => ctx.evAdd(s, o)), p: w => pRemove(rm, s => ctx.pAdd(s, o, w)), run: r => { const s = ctx.without(st, pickOne(rm, r)); return ctx.with(s, ctx.draw(s, o, r)); } });
    }
    for (const [om, f, vi, en] of [[null, {}, 'Xoá ngẫu nhiên 1 dòng', 'Removes a random mod'], ['Sinistral Annulment', { from: 'P' }, 'Xoá 1 prefix', 'Removes a prefix'], ['Dextral Annulment', { from: 'S' }, 'Xoá 1 suffix', 'Removes a suffix'], ['Light', { only: 'de' }, 'Xoá đúng dòng Desecrated', 'Removes the Desecrated mod']]) {
      const rm = ctx.removable(st, f); if (!rm.length) continue;
      add(`annul${om || ''}`, [...(om ? [[OMEN(om), 1]] : []), ['Orb of Annulment', 1]], vi, en, { safe: false, rm, ev: avgRemove(rm, s => ctx.value(s)), run: r => ctx.without(st, pickOne(rm, r)) });
    }
    if (!has(st, 'cr')) for (const x of [...essencesFor(ctx, true), ...alloysFor(ctx)]) for (const [om, from] of [[null, 'PS'], ['Sinistral Crystallisation', 'P'], ['Dextral Crystallisation', 'S']]) {
      // [giả định] bên của dòng chắc chắn đã đầy thì chỉ xoá được dòng cùng bên
      const full = ctx.open(st, x.e.s) <= 0; if (full && from !== 'PS' && from !== x.e.s) continue;
      const rm = ctx.removable(st, { from: full ? x.e.s : from }).filter(({ m }) => !st.mods.some(q => q !== m && share(q, x.e))); if (!rm.length) continue;
      const tot = rm.reduce((a, q) => a + q.p, 0), rl = rm.map(q => ({ ...q, p: q.p / tot }));
      add(`pess:${x.n}${x.e.s}${from}`, [...(om ? [[OMEN(om), 1]] : []), [x.n, 1]], `Xoá 1 ${from === 'PS' ? 'dòng' : from === 'P' ? 'prefix' : 'suffix'}, chắc chắn thêm dòng này`, `Removes a ${from === 'PS' ? 'mod' : from === 'P' ? 'prefix' : 'suffix'}, guarantees this modifier`, { safe: false, rm: rl, ev: avgRemove(rl, s => ctx.value(ctx.with(s, x.e, 'cr'))), p: w => w(x.e) ? 1 : 0, run: r => ctx.with(ctx.without(st, pickOne(rl, r)), x.e, 'cr'), gives: x.e.m, sure: true });
    }
    // Flux: đổi một dòng kháng sang nguyên tố khác, cùng bậc. [giả định] không dùng được khi món đã có sẵn loại kháng đích.
    for (const [n, to, from] of FLUX) {
      if (price(n) == null || st.mods.some(m => m.g === `${to}Resistance`)) continue;
      const L = st.mods.filter(m => !m.fr && from.some(f => m.g === `${f}Resistance`)); if (!L.length) continue;
      const next = L.map(m => ctx.swapRes(st, m, to)); if (next.some(x => !x) || next.every((x, i) => x.mods[x.mods.length - 1].sc < L[i].sc + 1)) continue; const add1 = next[0].mods[next[0].mods.length - 1];
      add(`flux:${to}`, [[n, 1]], L.length > 1 ? `Đổi ngẫu nhiên 1 trong ${L.length} dòng kháng sang nguyên tố này, cùng bậc` : 'Đổi dòng kháng này sang nguyên tố khác, cùng bậc', L.length > 1 ? 'Converts one random resistance modifier to this element, same tier' : 'Converts this resistance modifier to another element, same tier',
        { safe: true, rm: L.map(m => ({ m, p: 1 / L.length })), ev: next.reduce((a, x) => a + ctx.value(x), 0) / next.length, p: w => w({ ...ctx.all.find(e => e.m === add1.m) }) ? 1 : 0, run: r => next[Math.floor(r() * next.length)], gives: add1.m, sure: true });
    }
    // Forgemark: một lần rèn, vừa nâng bậc dòng tốt vừa đổi dòng xấu, kết quả bị khoá
    this.forgeActions(ctx, st, add);
    const old = st.mods.find(m => m.de), to = old && room > 0 && !isLocked(st) && swapMark(ctx, { ...st, mods: st.mods.filter(m => m !== old) }, old.s);
    if (to) { const next = { ...st, mods: st.mods.map(m => m === old ? { id: 'mk', m: { i: 'mk', x: [] }, s: m.s, g: `#k${m.s}`, sc: 0, l: 1, mk: { min: to.min, n: to.n, v: to.v + L * to.c } } : m) };
      add('again', [[to.n, 1]], 'Đánh dấu dòng Desecrated nhưng chưa rèn: món nhận thêm được một dòng xương nữa', 'Mark the Desecrated modifier without reforging yet: the item can be desecrated once more', { ev: ctx.value(next), old, p: w => ctx.pAdd({ ...st, mods: st.mods.filter(m => m !== old) }, { min: to.min, sides: old.s }, w), run: () => next }); }
    return A;
  },

  forgeActions(ctx, st, add) {
    if (isLocked(st)) return; let marks = autoMarks(ctx, st); if (!marks.length && !has(st, 'mk')) marks = autoMarks(ctx, st, true); if (!marks.length && !has(st, 'mk')) return; const f = forge(ctx, st, marks), up = marks.filter(x => x.k === 'up').length, swap = f.news.length;
    add('forge', f.use, `${[up && `Nâng bậc ${up} dòng`, swap && `${up ? 'đổi' : 'Đổi'} ${swap} dòng dở thành dòng mới cùng bên`].filter(Boolean).join(', ')}, rồi rèn một lần ở Reforging Bench`, `${[up && `Raise ${up} modifier(s) by a tier`, swap && `replace ${swap} weak one(s) on the same side`].filter(Boolean).join(', ')}, then reforge once at the Reforging Bench`, f);
  },

  /** Giá trị của "thêm Augmentation rồi quyết định giữ hay bỏ". */
  afterAug(ctx, st) {
    const s = this.start(ctx), d = ctx.dist(st, { min: s.m2 });
    return d.total ? d.list.reduce((a, e) => a + e.w * Math.max(s.W, ctx.value(ctx.with(st, e))), 0) / d.total - ctx.lambda * s.c2 : -1e9;
  },

  /** Một lần thử làm món mới từ base trắng (dùng cho mô phỏng). */
  newItem(ctx, rng) {
    const s = this.start(ctx), L = ctx.lambda; let cost = 0, tries = 0;
    for (; tries < 20000;) {
      tries++; cost += s.base + s.c1;
      let st = { r: 'M', mods: [] }; st = ctx.with(st, ctx.draw(st, { min: s.m1 }, rng));
      const v1 = ctx.value(st), go = this.afterAug(ctx, st);
      if (Math.max(v1, go) <= s.W) continue;
      if (go > v1) { cost += s.c2; st = ctx.with(st, ctx.draw(st, { min: s.m2 }, rng)); }
      if (ctx.value(st) >= s.W) return { st, cost, tries };
    }
    return null;
  },
};
