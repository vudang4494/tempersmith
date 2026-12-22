// Lõi tính toán: pool mod, xác suất, giá trị món đồ, chọn bước craft. Không phụ thuộc giao diện.
import { expand, isPenalty, keysOf, mid, template } from './keys.js';
import { weights } from './profiles.js';

const memo = (map, key, make) => { let v = map.get(key); if (v === undefined) map.set(key, v = make()); return v; };

export class Game {
  /** rules: { id, currency, weight(mod, tier), caps(rarity, base), actions(ctx, state), starts(ctx) } */
  constructor(data, rules) {
    this.data = data; this.rules = rules; this.id = rules.id;
    this.mods = new Map(data.mods.map(m => [m.i, m]));
    this.bases = data.bases;
    this.byName = new Map(); for (const b of data.bases) if (!this.byName.has(b.n)) this.byName.set(b.n, b);
    this.pools = new Map();
    this.globalTop = new Map(); // giá trị cao nhất của mỗi loại dòng trên mọi loại đồ (để so dòng chỉ có qua essence, rune)
    for (const m of data.mods) if (!m.j) for (const x of m.x) { const t = template(x); this.globalTop.set(t, Math.max(this.globalTop.get(t) || 0, Math.abs(mid(x)))); }
  }

  /** Toàn bộ mod có thể ra trên base (mọi item level), kèm bậc: 1 = cao nhất. */
  pool(base, inf = []) {
    const tags = new Set([...base.g, 'default', ...inf.map(i => `${base.q}_${i}`)]);
    return memo(this.pools, [...tags].sort().join(), () => {
      const isJewel = base.c === 'Jewel', out = [];
      for (const m of this.data.mods) {
        if (m.e && !m.w.some(([, n]) => n) || !!m.j !== isJewel) continue;
        const hit = m.w.find(([t]) => tags.has(t));
        if (hit && hit[1]) out.push({ m, w: hit[1], s: m.t, g: m.g, l: m.l, f: `${m.g}|${m.x.map(template).join('/')}`, d: !!m.d });
      }
      const fam = new Map(); for (const e of out) memo(fam, e.f, () => []).push(e);
      for (const list of fam.values()) {
        list.sort((a, b) => b.l - a.l || mid(b.m.x[0]) - mid(a.m.x[0]));
        list.forEach((e, i) => { e.T = i + 1; e.nT = list.length; e.w = this.rules.weight(e, base); });
      }
      return out;
    });
  }

  basesOf(cls) { return this.bases.filter(b => b.c === cls && !b.h); }
}

/** Bối cảnh: một nhân vật + một base + item level. Mọi điểm số quy về thang 100 (3 prefix + 3 suffix bậc cao nhất hợp nhất). */
export class Ctx {
  constructor(game, ch, base, ilvl, prices, inf = []) {
    Object.assign(this, { game, ch, base, ilvl, prices, inf });
    this.isWeapon = !!base.p;
    this.w = weights(ch);
    this.lambda = 50 / Math.max(1, ch.budget); // tiêu hết ngân sách thì phải được ít nhất 50 điểm
    this.all = game.pool(base, inf);
    this.top = new Map(); // giá trị lớn nhất của từng loại dòng trên base này
    for (const e of this.all) for (const x of e.m.x) { const t = template(x); this.top.set(t, Math.max(this.top.get(t) || 0, Math.abs(mid(x)))); }
    this.norm = 1; this.modScore = new Map();
    this.norm = 100 / Math.max(1, this.ideal(Infinity).reduce((a, e) => a + this.score(e.m), 0));
    this.modScore.clear();
    this.normal = this.all.filter(e => !e.d && e.l <= ilvl);
    this.desec = this.all.filter(e => e.l <= ilvl);
    for (const e of this.all) e.sc = this.score(e.m);
    this.distCache = new Map(); this.unitCache = new Map(); this.pathCacheM = new Map(); this.actCache = new Map();
  }

  keyWeight(k) { return this.w[this.isWeapon && k === 'dmg_physical' ? 'locPhysPct' : k] || 0; }

  lineScore(line) {
    const parts = expand(line); if (parts.length > 1) return parts.reduce((a, x) => a + this.lineScore(x), 0);
    const ks = keysOf(line); if (!ks.length) return 0;
    const imp = ks.reduce((a, k) => a + this.keyWeight(k), 0) / ks.length;
    const t = template(line), top = this.top.get(t) || this.game.globalTop.get(t) || Math.abs(mid(line)) || 1;
    return imp * Math.min(1.15, Math.abs(mid(line)) / top) * (isPenalty(line) ? -1 : 1);
  }
  score(m) { return memo(this.modScore, m, () => this.norm * m.x.reduce((a, x) => a + this.lineScore(x), 0)); }

  /** Bộ mod tốt nhất có thể có, không trùng nhóm. */
  ideal(ilvl = this.ilvl, inc = false) {
    const cap = this.game.rules.caps('R', this.base), used = new Set(), out = [], n = { P: 0, S: 0 };
    const list = this.all.filter(e => (inc || !e.d) && e.l <= ilvl).map(e => [this.score(e.m), e]).sort((a, b) => b[0] - a[0]);
    for (const [sc, e] of list) if (sc > 0 && n[e.s] < cap[e.s] && !used.has(e.g)) { used.add(e.g); n[e.s]++; out.push(e); }
    return out;
  }

  price(name) { return this.prices[name]; }
  pathMemo(key, f) { return memo(this.pathCacheM, key, f); }

  // ---------- Trạng thái ----------
  open(st, side) { return this.game.rules.caps(st.r, this.base)[side] - st.mods.reduce((a, m) => a + (m.s === side), 0); }
  sum(st) { return st.mods.reduce((a, m) => a + m.sc, 0); }
  sig(st) { return `${st.r}|${st.mods.map(m => `${m.id}${m.fr ? 'f' : ''}${m.cr ? 'c' : ''}${m.de ? 'd' : ''}`).sort().join()}`; }

  /** Phân bố của "thêm một mod ngẫu nhiên": chỉ bên còn chỗ, không trùng nhóm, mod level >= min.
   *  Loại mod nào không có bậc đạt min thì vẫn ra được ở bậc cao nhất của nó. */
  dist(st, { min = 0, sides = 'PS', desec = false, tag = null } = {}) {
    const ok = [...sides].filter(s => this.open(st, s) > 0).join('');
    const used = st.mods.filter(m => m.g[0] !== '#').map(m => m.g).sort().join();
    return memo(this.distCache, `${ok}|${min}|${desec}|${tag}|${used}`, () => {
      const block = new Set(st.mods.map(m => m.g)), src = desec ? this.desec : this.normal;
      let list = src.filter(e => ok.includes(e.s) && !block.has(e.g));
      if (min) {
        const best = new Map(); for (const e of list) best.set(e.f, Math.max(best.get(e.f) || 0, e.l));
        list = list.filter(e => e.l >= min || (best.get(e.f) < min && e.l === best.get(e.f)));
      }
      const W = { P: 0, S: 0 }, E = { P: 0, S: 0 }, by = { P: [], S: [] };
      for (const e of list) { W[e.s] += e.w; E[e.s] += e.w * e.sc; by[e.s].push(e); }
      const total = W.P + W.S;
      return { list, by, W, total, mean: total ? (E.P + E.S) / total : 0, pP: total ? W.P / total : 0, meanP: W.P ? E.P / W.P : 0, meanS: W.S ? E.S / W.S : 0 };
    });
  }

  /** Trung bình điểm khi được chọn tốt nhất trong n lựa chọn (Well of Souls). Bên prefix / suffix định trước. */
  bestOf(d, n) {
    if (d.best?.n === n) return d.best;
    const one = s => {
      const L = [...d.by[s]].sort((a, b) => a.sc - b.sc), W = d.W[s]; if (!W) return 0;
      let F = 0, out = 0; for (const e of L) { const G = F + e.w / W; out += e.sc * (G ** n - F ** n); F = G; } return out;
    };
    const P = one('P'), S = one('S');
    return d.best = { n, meanP: P, meanS: S, mean: d.pP * P + (1 - d.pP) * S };
  }

  // ---------- Giá trị ----------
  /** Lượt quay thứ k (từ 0) ở cùng một bên: nhóm mod đã ra thì không ra nữa, nên các lượt sau kém dần. */
  later(d, s, k, pick = 1) {
    return memo(d.later ??= new Map(), `${s}${k}|${pick}`, () => {
      const G = new Map(), left = new Map(); for (const e of d.by[s]) { G.set(e.g, (G.get(e.g) || 0) + e.w); left.set(e.g, 1); }
      for (let i = 0; i < k; i++) { let T = 0; for (const [g, w] of G) T += w * left.get(g); if (T <= 0) return 0; for (const [g, w] of G) left.set(g, left.get(g) * Math.max(0, 1 - w / T)); }
      const L = d.by[s].map(e => [e.sc, e.w * left.get(e.g)]).sort((x, y) => x[0] - y[0]), T = L.reduce((x, e) => x + e[1], 0); if (T <= 0) return 0;
      let F = 0, out = 0; for (const [sc, w] of L) { const N = F + w / T; out += sc * (N ** pick - F ** pick); F = N; } return out;
    });
  }
  /** Giá trị của các ô còn trống nếu lấp tiếp.
   *  adds: cách dùng nhiều lần; once: cách chỉ dùng 1 lần (xương Abyss); fixed: dòng chắc chắn (bench). c, side: chi phí đã đổi ra điểm. */
  fill(st, { adds, once = [], fixed = [] }) {
    const n = { P: Math.max(0, this.open(st, 'P')), S: Math.max(0, this.open(st, 'S')) }, both = n.P > 0 && n.S > 0;
    const from = s => st.mods.reduce((a, m) => a + (m.s === s && m.g[0] === '#'), 0), V = { P: [], S: [] }, L = adds.map(a => ({ ...a, d: this.dist(st, a.o) })).filter(a => a.d.total);
    for (const s of 'PS') for (let k = 0; k < n[s]; k++) V[s].push(Math.max(-1e6, ...L.filter(a => a.d.W[s]).map(a => this.later(a.d, s, from(s) + k) - a.c)));
    const side = Math.min(Infinity, ...L.map(a => a.side)), sumTo = (v, extra) => { let t = 0, best = 0, used = 0; v.forEach((x, i) => { t += x - extra; if (t > best) { best = t; used = i + 1; } }); return { v: best, used }; };
    let best = { v: 0, P: 0, S: 0 }; // P, S: số ô được lấp ở mỗi bên
    for (const s of 'PS') if (n[s]) { const x = sumTo(V[s], both ? side : 0); if (x.v > best.v) best = { v: x.v, P: 0, S: 0, [s]: x.used }; }
    if (both) { const v = [...V.P, ...V.S].reduce((a, x) => a + x, 0); if (v > best.v) best = { v, ...n }; }
    const lose = s => best[s] === n[s] && n[s] ? Math.max(0, V[s][n[s] - 1]) : 0; let gain = 0; // cách dùng 1 lần thay cho ô cuối của bên đó
    for (const a of once) {
      const d = this.dist(st, a.o); if (!d.total) continue; const q = s => n[s] && d.W[s] ? this.later(d, s, from(s) + n[s] - 1, a.o.pick) - lose(s) : 0;
      gain = Math.max(gain, d.pP * q('P') + (1 - d.pP) * q('S') - a.c); if (both) gain = Math.max(gain, q('P') - a.c - a.side, q('S') - a.c - a.side);
    }
    for (const f of fixed) if (n[f.s]) gain = Math.max(gain, f.v - lose(f.s));
    return best.v + gain;
  }
  openVal(st) {
    if (st.r !== 'R') return this.game.rules.pathVal(this, st);
    const oP = this.open(st, 'P'), oS = this.open(st, 'S'); if (oP <= 0 && oS <= 0) return 0;
    const anon = s => st.mods.reduce((a, m) => a + (m.s === s && m.g[0] === '#'), 0), used = st.mods.filter(m => m.g[0] !== '#').map(m => m.g).sort().join();
    return memo(this.unitCache, `${oP}|${oS}|${anon('P')}|${anon('S')}|${this.game.rules.onceKey(st)}|${used}`, () => this.game.rules.openVal(this, st));
  }
  value(st) { return this.sum(st) + this.openVal(st); }

  with(st, e, flag) { return { ...st, mods: [...st.mods, this.inst(e, flag)] }; }
  inst(e, flag) { return { id: e.m.i, m: e.m, s: e.s, g: e.g, sc: e.sc ?? this.score(e.m), l: e.l, T: e.T, nT: e.nT, ...(flag && { [flag]: 1 }) }; }
  without(st, x) { return { ...st, mods: st.mods.filter(m => m !== x) }; }

  /** Giá trị kỳ vọng sau khi thêm 1 mod. */
  evAdd(st, o = {}) {
    const d = this.dist(st, o); if (!d.total) return null;
    const m = o.pick ? this.bestOf(d, o.pick) : d, base = this.sum(st);
    const after = s => this.openVal({ ...st, mods: [...st.mods, { s, g: `#${s}`, sc: 0, id: '#', ...(o.flag && { [o.flag]: 1 }) }] });
    return base + (d.W.P ? d.pP * (m.meanP + after('P')) : 0) + (d.W.S ? (1 - d.pP) * (m.meanS + after('S')) : 0);
  }
  /** Như evAdd nhưng thêm liền 2 mod (Omen of Greater Exaltation). */
  evAdd2(st, o = {}) {
    const d = this.dist(st, o); if (!d.total) return null; const put = (x, s) => ({ ...x, mods: [...x.mods, { s, g: `#${s}`, sc: 0, id: '#' }] }); let ev = this.sum(st);
    for (const [s, p] of [['P', d.pP], ['S', 1 - d.pP]]) if (p > 0) {
      const a = put(st, s), e = this.dist(a, o); ev += p * this.later(d, s, 0); if (!e.total) { ev += p * this.openVal(a); continue; }
      for (const [t, q] of [['P', e.pP], ['S', 1 - e.pP]]) if (q > 0) ev += p * q * (this.later(e, t, t === s ? 1 : 0) + this.openVal(put(a, t)));
    }
    return ev;
  }
  /** Xác suất ra được mod thoả điều kiện. */
  pAdd(st, o, want) {
    const d = this.dist(st, o); if (!d.total) return 0;
    const p = s => d.W[s] ? d.by[s].reduce((a, e) => a + (want(e) ? e.w : 0), 0) / d.W[s] : 0;
    const f = x => o.pick ? 1 - (1 - x) ** o.pick : x;
    return d.pP * f(p('P')) + (1 - d.pP) * f(p('S'));
  }
  draw(st, o, rng) {
    const d = this.dist(st, o); if (!d.total) return null;
    const side = rng() < d.pP ? 'P' : 'S', one = (L, W) => { let r = rng() * W; for (const e of L) if ((r -= e.w) <= 0) return e; return L[L.length - 1]; };
    if (!o.pick) return one(d.by[side], d.W[side]);
    let best = null; for (let i = 0; i < o.pick; i++) { const e = one(d.by[side], d.W[side]); if (!best || e.sc > best.sc) best = e; }
    return best;
  }

  /** Các mod có thể bị xoá, kèm xác suất. */
  removable(st, { from = 'PS', lowest = false, only = null } = {}) {
    let L = st.mods.filter(m => !m.fr && from.includes(m.s) && (!only || m[only]));
    if (lowest && L.length) { const lo = Math.min(...L.map(m => m.l || 0)); L = L.filter(m => (m.l || 0) === lo); }
    return L.map(m => ({ m, p: 1 / L.length }));
  }

  // ---------- Quyết định ----------
  /** Mọi hành động hợp lệ, xếp theo lãi ròng (điểm kỳ vọng - chi phí). */
  actions(st) {
    return memo(this.actCache, this.sig(st), () => {
      // Giá trị món đồ đã gồm phần "đi tiếp", nên so với việc dừng ngay (chỉ tính các dòng đang có)
      const stop = this.sum(st);
      return this.game.rules.actions(this, st).filter(a => a.ev != null).map(a => {
        const cost = a.use.reduce((s, [n, q]) => s + (this.price(n) ?? NaN) * q, 0), priced = Number.isFinite(cost);
        return { ...a, cost, priced, q: a.ev - this.lambda * (priced ? cost : 0), net: a.ev - this.lambda * (priced ? cost : 0) - stop };
      }).sort((a, b) => b.priced - a.priced || b.q - a.q);
    });
  }
  best(st) { const a = this.actions(st)[0]; return a && a.priced && a.net > 0.05 ? a : null; }

  /** Muốn có một loại dòng (theo nhóm mod): mọi cách, tỉ lệ thành công mỗi lần, và mức roll thường nhận được. */
  waysFor(st, fam) {
    const want = e => e.f === fam, out = [], tiers = this.all.filter(e => e.f === fam && !e.d && e.l <= this.ilvl), group = tiers[0]?.g, side = tiers[0]?.s;
    for (const a of this.actions(st)) {
      // essence và bench cho dòng cùng loại nhưng không nằm trong pool thường: so theo nhóm mod
      const p = a.sure ? (a.gives.g === group && a.gives.t === side ? 1 : 0) : a.p ? Math.min(1, a.p(want)) : 0; if (p <= 0) continue;
      let sc = 0, w = 0; if (a.sure) { sc = this.score(a.gives); w = 1; } else for (const e of tiers) { const q = a.p(x => x === e); sc += q * e.sc; w += q; }
      out.push({ ...a, chance: p, avg: w ? sc / w : 0, per: a.priced ? a.cost / p : Infinity, worth: p * (w ? sc / w : 0) - this.lambda * (a.priced ? a.cost : 0) });
    }
    return out.sort((x, y) => (y.safe - x.safe) || (y.priced - x.priced) || y.worth - x.worth);
  }

  /** Các dòng nên có mà món đồ còn thiếu, theo thứ tự quan trọng. */
  wants(st, n = 8) {
    const used = new Set(st.mods.map(m => m.g)), seen = new Set(), out = [];
    const list = this.all.filter(e => !e.d && e.l <= this.ilvl && !used.has(e.g)).sort((a, b) => b.sc - a.sc);
    for (const e of list) {
      if (e.sc <= 0 || seen.has(e.g)) continue;
      seen.add(e.g); out.push({ e, open: this.open(st.r === 'R' ? st : { ...st, r: 'R' }, e.s) > 0 }); if (out.length >= n) break;
    }
    return out;
  }
}

export function rngFrom(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** Giải bài toán dừng tối ưu: W = E[max(V, W)] - c. samples: các giá trị V của một lần thử. */
export function stopValue(samples, cost) {
  const v = Float64Array.from(samples).sort(), n = v.length, tail = new Float64Array(n + 1);
  for (let i = n - 1; i >= 0; i--) tail[i] = tail[i + 1] + v[i];
  let lo = v[0] - cost - 1, hi = v[n - 1];
  const f = W => { let a = 0, b = n; while (a < b) { const k = a + b >> 1; if (v[k] > W) b = k; else a = k + 1; } return (tail[a] - (n - a) * W) / n - cost; };
  for (let i = 0; i < 60; i++) { const W = (lo + hi) / 2; if (f(W) > 0) lo = W; else hi = W; }
  return lo;
}

// Base chỉ có từ nguồn đặc biệt: không gợi ý mặc định, nhưng vẫn đọc và tính được khi người chơi có
const SPECIAL = /^(Biostatic|Vitalic|Mnemonic|Kinetic|Oneiric|Grasping|Abyssal|Refined|Breach|Invoking|Sinew|Forking|Stalking|Corona|Veridical|Ring$)/;

/** Chọn base: phòng thủ / damage / dòng sẵn có tốt nhất trong tầm level. */
export function pickBases(game, ch, cls, slot, n = 3) {
  const w = weights(ch), lvl = ch.level;
  const def = { helmet: 1, body: 1, gloves: 1, boots: 1, offhand: 1 }[slot];
  const tag = { es: 'int_armour', ar: 'str_armour', ev: 'dex_armour', ar_es: 'str_int_armour', ar_ev: 'str_dex_armour', ev_es: 'dex_int_armour' }[ch.def];
  let L = game.basesOf(cls).filter(b => (b.r.level || 0) <= lvl && !b.f && !/^(Runemastered|Runeforged)/.test(b.n) && !SPECIAL.test(b.n) && !(b.c === 'Amulet' && /Talisman$/.test(b.n)) && !(b.m || []).some(x => /Modifiers? allowed/.test(x)));
  if (def && L.some(b => b.g.includes(tag)) && !(slot === 'offhand' && cls === 'Quiver')) L = L.filter(b => b.g.includes(tag));
  const top = f => Math.max(1, ...L.map(f));
  const D = b => (b.d ? b.d.ar / 1.0 + b.d.ev / 1.0 + b.d.es * 1.6 : 0), P = b => b.p?.d || 0, tD = top(D), tP = top(P);
  const imp = b => (b.m || []).reduce((a, x) => { const k = keysOf(x); return a + (k.length ? k.reduce((s, q) => s + (w[q] || 0), 0) / k.length * Math.min(1, 0.4 + (b.r.level || 0) / 80) : 0); }, 0);
  const el = /^spell_(\w+)$/.exec(ch.style)?.[1] || (ch.style === 'chaos_dot' ? 'chaos' : null);
  // Wand/Staff PoE2 chỉ ra được mod cùng hệ: chọn đúng hệ thì pool nhỏ hơn và không ra dòng thừa
  const fit = b => el && b.g.some(t => t === `no_${el}_spell_mods`) ? -200 : el && b.g.includes(`${el}_implicit_skill`) ? 60 : 0;
  const sc = b => 100 * D(b) / tD * (def ? 1 : 0) + (b.p && ch.style.startsWith('attack') || ch.style === 'trap' ? 100 * P(b) / tP : 0) + imp(b) + fit(b) + (b.r.level || 0) / 10;
  const seen = new Set();
  return L.map(b => [sc(b), b]).sort((a, b) => b[0] - a[0]).filter(([, b]) => !seen.has(b.n) && seen.add(b.n)).slice(0, n).map(([, b]) => b);
}
