// Lõi tính toán: pool mod, xác suất, giá trị món đồ, chọn bước craft. Không phụ thuộc giao diện.
import { blocked, clash, fam, familiesOf } from './families.js';
import { condition, expand, isPenalty, keysOf, mid, template } from './keys.js';
import { LEVELS, weights } from './profiles.js';
import { DEFEND, defend } from './survive.js';

const memo = (map, key, make) => { let v = map.get(key); if (v === undefined) map.set(key, v = make()); return v; };

export class Game {
  /** rules: { id, currency, weight(mod, tier), caps(rarity, base), actions(ctx, state), starts(ctx) } */
  constructor(data, rules) {
    this.data = data; this.rules = rules; this.id = rules.id;
    for (const L of [data.mods, data.bench || []]) for (const m of L) m.b = familiesOf(rules.id, m.g); // nhóm mod thật: dùng cho mọi chỗ hỏi "hai dòng này có đi cùng nhau được không"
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
        if (m.v || m.e && !m.w.some(([, n]) => n) || !!m.j !== isJewel) continue;
        const hit = m.w.find(([t]) => tags.has(t));
        const by = m.y?.find(([t]) => tags.has(t)); if (hit && hit[1] && by?.[1] !== 0) out.push({ m, w: hit[1] * (by ? by[1] : 1), s: m.t, g: m.g, l: m.l, f: `${m.g}|${m.x.map(template).join('/')}`, d: !!m.d });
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
const STEADY = new Set(['life', 'lifePct', 'mana', 'es', 'armour', 'evasion', 'fireRes', 'coldRes', 'lightRes', 'chaosRes', 'allRes', 'str', 'dex', 'int', 'allAttr', 'spirit', 'spiritPct', 'ms', 'lifeRegen', 'manaRegen']);
/* Có ích nhưng Path of Building không chấm được thành damage hay độ trâu: chỉ là phần thêm, không được lấn dòng đã đo */
const FILL = new Set(['mana', 'manaRegen', 'lifeRegen']), UNSEEN = new Set(['ms', 'mana', 'manaRegen', 'lifeRegen', 'spirit', 'spiritPct']), LOCAL = /^(#% increased (Armour|Evasion|Energy Shield)|\+?# to (Armour|Evasion Rating|maximum Energy Shield))/;
const ONCE = ['life', 'fireRes', 'coldRes', 'lightRes', 'chaosRes', 'ms'];
export class Ctx {
  /** wornRes: kháng do món đang mặc ở ô này cho. gear: mọi thứ món đó cộng vào nhân vật (survive.js), để tính đúng phần còn thiếu khi thay nó. */
  constructor(game, ch, base, ilvl, prices, inf = [], wornRes = {}, gear = null) {
    Object.assign(this, { game, ch, base, ilvl, prices, inf, wornRes, gear });
    // Thước đo: món tốt nhất ở item level mà nhân vật này đang kiếm được, không phải item level của chính món đó. Nhờ vậy món nhặt từ Act cũ không bị khen quá tay.
    this.ref = Math.max(ilvl, Math.min(game.id === 'poe2' ? 82 : 86, ch.level + 2));
    this.isWeapon = !!base.p;
    this.w = weights(ch, wornRes);
    this.lambda = 50 / Math.max(1, ch.budget); // tiêu hết ngân sách thì phải được ít nhất 50 điểm
    this.all = game.pool(base, inf).map(e => ({ ...e })); // bản riêng: điểm ghi lên từng dòng không được lẫn giữa hai nhân vật
    const real = ch.real?.[base.c]; this.real = real ? { ...real, same: real.d === (base.d ? ['ar', 'ev', 'es'].filter(x => base.d[x] > 0).join('_') : '') } : null; // Path of Building đã đo từng dòng ở ô này trên đúng nhân vật
    this.top = new Map(); // giá trị lớn nhất của từng loại dòng trên base này
    for (const e of this.all) for (const x of e.m.x) { const t = template(x); this.top.set(t, Math.max(this.top.get(t) || 0, Math.abs(mid(x)))); }
    this.here = new Set(this.all.flatMap(e => e.m.x.flatMap(keysOf))); // loại dòng mà base này ra được bình thường
    this.guard();
    this.norm = 1; this.modScore = new Map();
    this.norm = 100 / Math.max(1, this.ideal(this.ref).reduce((a, e) => a + this.score(e.m), 0));
    this.modScore.clear();
    this.normal = this.all.filter(e => !e.d && e.l <= ilvl);
    this.desec = this.all.filter(e => e.l <= ilvl);
    this.bestSc = new Map();
    for (const e of this.all) { e.sc = this.score(e.m); if (e.l <= ilvl && !e.d) this.bestSc.set(e.f, Math.max(this.bestSc.get(e.f) || 0, e.sc)); }
    // Một định nghĩa duy nhất cho "bậc dùng được" và "dòng tốt", theo cùng thước đo ở trên
    const ideal = this.ideal(this.ref); for (const e of ideal) e.sc ??= this.score(e.m); this.goodSc = Math.max(1, 0.5 * ideal.reduce((a, e) => a + e.sc, 0) / Math.max(1, ideal.length));
    for (const e of this.all) { e.ok = e.sc > 0 && e.sc >= 0.7 * (this.bestSc.get(e.f) || Infinity); e.good = e.sc >= this.goodSc; }
    this.bits = new Map(); this.dupCache = new Map(); this.distCache = new Map(); this.unitCache = new Map(); this.pathCacheM = new Map(); this.actCache = new Map(); this.fixCache = new Map();
  }

  /** Người chơi đã nhập chỉ số: trọng số các dòng phòng thủ tính theo chỗ nhân vật dễ chết nhất, thay cho bảng chung. */
  guard() {
    const lines = {}, size = {}; for (const e of this.all) if (!e.d && e.l <= this.ref && e.m.x.length === 1) { const ks = keysOf(e.m.x[0]); if (ks.length !== 1 || !DEFEND.includes(ks[0]) || condition(e.m.x[0]) || isPenalty(e.m.x[0])) continue; const t = template(e.m.x[0]), v = Math.abs(mid(e.m.x[0])); if (!(size[t] >= v)) { size[t] = v; (lines[ks[0]] ??= {})[t] = e.m.x[0]; } }
    for (const k in lines) lines[k] = Object.values(lines[k]);
    const f = { hc: 98, mid: 82, dmg: 62 }[this.ch.safety] ?? 82, own = defend(this.ch, this.game.foes, { gear: this.gear, lines, base: this.base, mult: this.ch.mult, full: f }); if (!own) return;
    this.guarded = true; for (const k of DEFEND) this.w[k] = this.ch.want?.[k] != null ? LEVELS[this.ch.want[k]][2] : own[k];
  }
  keyWeight(k) { return this.w[this.isWeapon && k === 'dmg_physical' ? 'locPhysPct' : k] || 0; }

  /** Giá trị do Path of Building đo, dòng tốt nhất của ô này là 100. null: chưa đo, hoặc là thứ mà Path of Building không cho điểm (tốc độ chạy, Mana, Spirit). */
  measured(line) {
    const R = this.real, t = R && template(line), q = R?.v[t]; if (!q || !R.same && LOCAL.test(t)) return null; const ks = keysOf(line); if (ks.some(k => UNSEEN.has(k) || this.ch.want?.[k] != null) || !R.dps && q[0] < 0.002 && !ks.some(k => DEFEND.includes(k))) return null;
    return { [ks[0] || t]: [Math.abs(q[0]) < 0.0015 ? 0 : 100 * q[0] / R.max * Math.min(1.4, (Math.abs(mid(line)) || 1) / q[1]), 0] };
  }
  /** Điểm từng loại (khoá) của một dòng: { khoá: [điểm, phần "có mặt"] }. */
  lineParts(line) {
    const real = this.measured(line); if (real) return real;
    const out = {}, lines = expand(line), bad = isPenalty(line), some = condition(line)?.[0] ?? 1, R = lines.map(l => { const t = template(l), top = this.top.get(t) || this.game.globalTop.get(t) || Math.abs(mid(l)) || 1; return Math.min(1.15, Math.abs(mid(l)) / top); });
    // "+12% kháng Lửa và Băng" bằng một dòng 24%, không được lợi hai lần từ đường cong bên dưới
    const joint = lines.length > 1 ? R.reduce((a, r) => a + r, 0) ** 0.6 / R.reduce((a, r) => a + r ** 0.6, 0) : 1;
    lines.forEach((l, i) => { const ks = keysOf(l), r = R[i]; for (const k of ks) {
      // Dòng phòng thủ: có dòng đó đã đáng giá phần lớn. Dòng damage: gần tỉ lệ thuận với con số. Dòng bắt buộc: thiếu nó thì món đồ hỏng, nên có mặt được cộng thêm.
      const w = this.keyWeight(k) / ks.length * some * (this.real && FILL.has(k) ? 0.4 : 1), x = r ** (STEADY.has(k) ? 0.6 : 0.85) * joint, there = this.keyWeight(k) >= 88 && this.here.has(k) ? w * 0.45 * Math.min(1, r / 0.35) : 0, o = out[k] ??= [0, 0]; o[0] += (bad ? -1 : 1) * w * x; if (!bad) o[1] = Math.max(o[1], there); else o[0] -= there;
    } });
    return out;
  }
  lineScore(line) { let t = 0; const p = this.lineParts(line); for (const k in p) t += p[k][0] + p[k][1]; return t; }
  score(m) { return memo(this.modScore, m, () => this.norm * m.x.reduce((a, x) => a + this.lineScore(x), 0)); }

  /** Bộ mod tốt nhất có thể có, không trùng nhóm. */
  ideal(ilvl = this.ilvl, inc = false) {
    const cap = this.game.rules.caps('R', this.base), used = new Set(), out = [], n = { P: 0, S: 0 };
    const list = this.all.filter(e => (inc || !e.d) && e.l <= ilvl).map(e => [this.score(e.m), e]).sort((a, b) => b[0] - a[0]);
    for (const [sc, e] of list) if (sc > 0 && n[e.s] < cap[e.s] && !clash(used, e)) { fam(e).forEach(f => used.add(f)); n[e.s]++; out.push(e); }
    return out;
  }

  /** Giá trị của việc làm món mới từ base mà nhân vật đang nhặt được, không phải từ base cũ ở item level thấp của món này. */
  get fresh() { return this.freshMemo ??= Math.max(this.game.rules.start(this).W, this.ref > this.ilvl ? this.game.rules.start(this.newer).W : -1e9); }
  /** Cùng base, cùng nhân vật, ở item level mà nhân vật đang nhặt được. */
  get newer() { return this.newerMemo ??= this.ref > this.ilvl ? new Ctx(this.game, this.ch, this.base, this.ref, this.prices, this.inf, this.wornRes, this.gear) : this; }

  price(name) { return name === BENCH ? 0 : this.prices[name]; }
  /** Dòng này có đẩy yêu cầu level của món vượt level nhân vật không (yêu cầu = 80% level của dòng). */
  wearable(e) { return Math.floor(e.l * 0.8) <= this.ch.level; }
  pathMemo(key, f) { return memo(this.pathCacheM, key, f); }

  // ---------- Trạng thái ----------
  open(st, side) { return this.game.rules.caps(st.r, this.base)[side] - st.mods.reduce((a, m) => a + (m.s === side), 0); }
  sum(st) {
    let t = 0, mask = 0, dup = false; for (const m of st.mods) { t += m.sc; const d = m.dup; if (d) { if (mask & d.mask) dup = true; mask |= d.mask; } }
    if (!dup) return t;
    const seen = new Map(); // có loại dòng bị lặp: phần "có mặt" chỉ tính một lần, kháng và Life cộng thêm thì giảm dần giá trị
    for (const m of st.mods) if (m.dup) for (const [k, there, less] of m.dup.list) { const s = seen.get(k); if (s == null) { seen.set(k, there); continue; } t -= Math.min(s, there) + less; if (there > s) seen.set(k, there); }
    return t;
  }
  /** Thông tin để nhận ra loại dòng lặp lại trong sum(). */
  dupOf(lines) {
    const list = []; let mask = 0;
    for (const l of lines) { const p = this.lineParts(l); for (const k in p) { const i = ONCE.indexOf(k), must = this.keyWeight(k) >= 88 && this.here.has(k); if (i < 0 && !must) continue; const bit = i >= 0 ? 1 << i : (this.bits.get(k) ?? (this.bits.set(k, 1 << Math.min(30, ONCE.length + this.bits.size)), this.bits.get(k))); mask |= bit; list.push([k, this.norm * p[k][1], i >= 0 && p[k][0] > 0 ? this.norm * 0.35 * p[k][0] : 0]); } }
    return list.length ? { mask, list } : null;
  }
  sig(st) { return `${st.r}|${st.mods.map(m => `${m.id}${m.fr ? 'f' : ''}${m.cr ? 'c' : ''}${m.de ? 'd' : ''}${m.mk ? m.s : ''}`).sort().join()}`; }

  /** Phân bố của "thêm một mod ngẫu nhiên": chỉ bên còn chỗ, không trùng nhóm, mod level >= min.
   *  Loại mod nào không có bậc đạt min thì vẫn ra được ở bậc cao nhất của nó. */
  dist(st, { min = 0, sides = 'PS', desec = false, src: from = null, mul = null } = {}) {
    const ok = [...sides].filter(s => this.open(st, s) > 0).join('');
    const block = blocked(st.mods), used = [...block].sort().join();
    return memo(this.distCache, `${ok}|${min}|${desec}|${from || ''}|${mul?.id || ''}|${used}`, () => {
      const src = from ? this.special(from) : desec ? this.desec : this.normal;
      let list = src.filter(e => ok.includes(e.s) && !clash(block, e));
      if (min) {
        const best = new Map(); for (const e of list) best.set(e.f, Math.max(best.get(e.f) || 0, e.l));
        list = list.filter(e => e.l >= min || (best.get(e.f) < min && e.l === best.get(e.f)));
      }
      if (mul) list = list.map(e => ({ ...e, w: e.w * mul.f(e.m.k || []) })).filter(e => e.w > 0);
      const W = { P: 0, S: 0 }, E = { P: 0, S: 0 }, by = { P: [], S: [] };
      for (const e of list) { W[e.s] += e.w; E[e.s] += e.w * e.sc; by[e.s].push(e); }
      const total = W.P + W.S;
      return { list, by, W, total, mean: total ? (E.P + E.S) / total : 0, pP: total ? W.P / total : 0, meanP: W.P ? E.P / W.P : 0, meanS: W.S ? E.S / W.S : 0 };
    });
  }

  /** Pool chỉ mở bằng một nguyên liệu riêng: dòng Veiled ('veil'), dòng influence ('inf:shaper'). */
  special(id) {
    return memo(this.extra ??= new Map(), id, () => {
      const inf = /^inf:(.*)/.exec(id)?.[1], key = `${this.base.q}_${inf}`, tags = new Set([...this.base.g, 'default']);
      const L = inf ? this.game.pool(this.base, [inf]).filter(e => e.m.w.some(([t, n]) => t === key && n)).map(e => ({ ...e }))
        : this.game.data.mods.filter(m => m.v).map(m => ({ m, w: m.w.find(([t]) => tags.has(t))?.[1] || 0, s: m.t, g: m.g, l: m.l, f: `${m.g}|${m.x.map(template).join('/')}`, T: 1, nT: 1 })).filter(e => e.w);
      const best = new Map(); for (const e of L) { e.sc = this.score(e.m); if (e.l <= this.ilvl) best.set(e.f, Math.max(best.get(e.f) || 0, e.sc)); }
      for (const e of L) { e.ok = e.sc > 0 && e.sc >= 0.7 * (best.get(e.f) || Infinity); e.good = e.sc >= this.goodSc; }
      return L.filter(e => e.l <= this.ilvl);
    });
  }

  /** Trung bình điểm khi được chọn dòng tốt nhất trong `pick` lựa chọn (Well of Souls, dòng Veiled). Bên prefix / suffix định trước.
   *  lord: một lựa chọn chắc chắn là dòng của vị chúa đó. echo: xem xong được đổi cả bộ một lần. */
  bestOf(d, { pick, lord, echo }, low = NONE) {
    return memo(d.bests ??= new Map(), `${pick}${lord || ''}${echo ? '!' : ''}|${low.P.toFixed(1)}|${low.S.toFixed(1)}`, () => {
      const one = s => {
        const L = [...d.by[s]].sort((a, b) => a.sc - b.sc), W = d.W[s]; if (!W) return 0;
        const isLord = e => lord && e.m.k?.includes(lord), WL = L.reduce((a, e) => a + (isLord(e) ? e.w : 0), 0), n = WL ? pick - 1 : pick;
        let F = 0, G = 0, prev = 0; const P = []; for (const e of L) { F += e.w / W; if (WL && isLord(e)) G += e.w / WL; const c = Math.min(1, F) ** n * (WL ? Math.min(1, G) : 1); P.push([Math.max(e.sc, low[s]), c - prev]); prev = c; }
        const mean = P.reduce((a, [v, p]) => a + v * p, 0); return echo ? P.reduce((a, [v, p]) => a + Math.max(v, mean) * p, 0) : mean;
      };
      const meanP = one('P'), meanS = one('S'); return { meanP, meanS, mean: d.pP * meanP + (1 - d.pP) * meanS };
    });
  }

  // ---------- Giá trị ----------
  /** Lượt quay thứ k (từ 0) ở cùng một bên: nhóm mod đã ra thì không ra nữa, nên các lượt sau kém dần. low: mức sàn, vì dòng dở vẫn còn cách sửa. */
  later(d, s, k, pick = 1, low = -Infinity) {
    return memo(d.later ??= new Map(), low === -Infinity ? `${s}${k}|${pick}` : `${s}${k}|${pick}|${low.toFixed(1)}`, () => {
      const G = new Map(), left = new Map(); for (const e of d.by[s]) { const g = fam(e)[0]; G.set(g, (G.get(g) || 0) + e.w); left.set(g, 1); }
      for (let i = 0; i < k; i++) { let T = 0; for (const [g, w] of G) T += w * left.get(g); if (T <= 0) return 0; for (const [g, w] of G) left.set(g, left.get(g) * Math.max(0, 1 - w / T)); }
      const L = d.by[s].map(e => [e.sc, e.w * left.get(fam(e)[0])]).sort((x, y) => x[0] - y[0]), T = L.reduce((x, e) => x + e[1], 0); if (T <= 0) return 0;
      let F = 0, out = 0; for (const [sc, w] of L) { const N = F + w / T; out += Math.max(sc, low) * (N ** pick - F ** pick); F = N; } return out;
    });
  }
  /** Giá trị của các ô còn trống nếu lấp tiếp.
   *  adds: cách dùng nhiều lần; once: cách chỉ dùng 1 lần (xương Abyss); fixed: dòng chắc chắn (bench). c, side: chi phí đã đổi ra điểm. */
  fill(st, { adds, once = [], fixed = [], low = NONE }) {
    const n = { P: Math.max(0, this.open(st, 'P')), S: Math.max(0, this.open(st, 'S')) }, both = n.P > 0 && n.S > 0;
    const from = s => st.mods.reduce((a, m) => a + (m.s === s && m.g[0] === '#'), 0), V = { P: [], S: [] }, L = adds.map(a => ({ ...a, d: this.dist(st, a.o) })).filter(a => a.d.total);
    for (const s of 'PS') for (let k = 0; k < n[s]; k++) V[s].push(Math.max(-1e6, ...L.filter(a => a.d.W[s]).map(a => this.later(a.d, s, from(s) + k, 1, low[s]) - a.c)));
    const side = Math.min(Infinity, ...L.map(a => a.side)), sumTo = (v, extra) => { let t = 0, best = 0, used = 0; v.forEach((x, i) => { t += x - extra; if (t > best) { best = t; used = i + 1; } }); return { v: best, used }; };
    let best = { v: 0, P: 0, S: 0 }; // P, S: số ô được lấp ở mỗi bên
    for (const s of 'PS') if (n[s]) { const x = sumTo(V[s], both ? side : 0); if (x.v > best.v) best = { v: x.v, P: 0, S: 0, [s]: x.used }; }
    if (both) { const v = [...V.P, ...V.S].reduce((a, x) => a + x, 0); if (v > best.v) best = { v, ...n }; }
    const lose = s => best[s] === n[s] && n[s] ? Math.max(0, V[s][n[s] - 1]) : 0; let gain = 0; // cách dùng 1 lần thay cho ô cuối của bên đó
    for (const a of once) {
      const d = this.dist(st, a.o); if (!d.total) continue; const q = s => n[s] && d.W[s] ? this.later(d, s, from(s) + n[s] - 1, a.o.pick, low[s]) - lose(s) : 0;
      gain = Math.max(gain, d.pP * q('P') + (1 - d.pP) * q('S') - a.c); if (both) gain = Math.max(gain, q('P') - a.c - a.side, q('S') - a.c - a.side);
    }
    for (const f of fixed) if (n[f.s]) gain = Math.max(gain, f.v - lose(f.s));
    return best.v + gain;
  }
  openVal(st) {
    if (st.r !== 'R') return this.game.rules.pathVal(this, st);
    const oP = this.open(st, 'P'), oS = this.open(st, 'S'); if (oP <= 0 && oS <= 0) return 0;
    const anon = s => st.mods.reduce((a, m) => a + (m.s === s && m.g[0] === '#'), 0), used = [...blocked(st.mods)].sort().join();
    const kinds = st.mods.reduce((a, m) => a | (m.dup?.mask || 0), 0); // loại dòng đã có: hai món cùng số chỗ trống nhưng khác loại thì giá trị chỗ trống khác nhau
    return memo(this.unitCache, `${oP}|${oS}|${anon('P')}|${anon('S')}|${kinds}|${this.game.rules.onceKey(st)}|${used}`, () => this.game.rules.openVal(this, st));
  }
  /** Phần còn cứu được của các dòng đang có (rèn lại, nâng bậc, đập tiếp dòng cuối), ngoài điểm hiện tại. */
  fix(st) { const f = this.game.rules.fix; return f && st.mods.length ? memo(this.fixCache, this.sig(st), () => f.call(this.game.rules, this, st)) : 0; }
  /** Mức sàn của một dòng sắp ra ở mỗi bên: ra dở hơn mức này thì vẫn còn cách sửa. */
  low(st) { return this.game.rules.low?.(this, st) || NONE; }
  value(st) { return this.sum(st) + this.openVal(st) + this.fix(st); }
  /** Như value nhưng ô trống chỉ tính theo số lượng, để lấy mẫu hàng nghìn món cho nhanh. */
  quick(st) { return this.sum(st) + (st.r === 'R' ? this.openVal({ ...st, mods: st.mods.map(m => ({ ...m, g: `#${m.s}` })) }) : this.openVal(st)); }

  with(st, e, flag) { return { ...st, mods: [...st.mods, this.inst(e, flag)] }; }
  inst(e, flag) { return { id: e.m.i, m: e.m, s: e.s, g: e.g, sc: e.sc ?? this.score(e.m), dup: memo(this.dupCache, e.m, () => this.dupOf(e.m.x)), l: e.l, T: e.T, nT: e.nT, ...(flag && { [flag]: 1 }) }; }
  /** Đổi một dòng kháng sang nguyên tố khác, bậc tương đương (Flux của PoE2, Harvest của PoE1). */
  swapRes(st, m, to) {
    const T = this.all.filter(e => e.g === `${to}Resistance` && !e.d && e.m.x.length === 1).sort((a, b) => a.T - b.T), e = T.find(q => q.T >= (m.T || 1)) || T[T.length - 1];
    return e ? this.with(this.without(st, m), e) : null;
  }
  without(st, x) { return { ...st, mods: st.mods.filter(m => m !== x) }; }

  /** Giá trị kỳ vọng sau khi thêm 1 mod. */
  evAdd(st, o = {}) {
    const d = this.dist(st, o); if (!d.total) return null;
    const low = this.low(st), m = o.pick ? this.bestOf(d, o, low) : low === NONE ? d : { meanP: d.W.P ? this.later(d, 'P', 0, 1, low.P) : 0, meanS: d.W.S ? this.later(d, 'S', 0, 1, low.S) : 0 }, base = this.sum(st) + (isLocked(st) ? 0 : this.fix(st));
    const after = s => this.openVal({ ...st, mods: [...st.mods, { s, g: `#${s}`, sc: 0, id: '#', ...(o.flag && { [o.flag]: 1 }) }] });
    return base + (d.W.P ? d.pP * (m.meanP + after('P')) : 0) + (d.W.S ? (1 - d.pP) * (m.meanS + after('S')) : 0);
  }
  /** Như evAdd nhưng thêm liền 2 mod (Omen of Greater Exaltation). */
  evAdd2(st, o = {}) {
    const d = this.dist(st, o); if (!d.total) return null; const put = (x, s) => ({ ...x, mods: [...x.mods, { s, g: `#${s}`, sc: 0, id: '#' }] }); const low = isLocked(st) ? NONE : this.low(st); let ev = this.sum(st) + (isLocked(st) ? 0 : this.fix(st));
    for (const [s, p] of [['P', d.pP], ['S', 1 - d.pP]]) if (p > 0) {
      const a = put(st, s), e = this.dist(a, o); ev += p * this.later(d, s, 0, 1, low[s]); if (!e.total) { ev += p * this.openVal(a); continue; }
      for (const [t, q] of [['P', e.pP], ['S', 1 - e.pP]]) if (q > 0) ev += p * q * (this.later(e, t, t === s ? 1 : 0, 1, low[t]) + this.openVal(put(a, t)));
    }
    return ev;
  }
  /** Xác suất ra được mod thoả điều kiện. */
  pAdd(st, o, want) {
    const d = this.dist(st, o); if (!d.total) return 0;
    const p = s => {
      if (!d.W[s]) return 0; let a = 0, l = 0, WL = 0; for (const e of d.by[s]) { const hit = want(e), lord = o.lord && e.m.k?.includes(o.lord); if (hit) a += e.w; if (lord) { WL += e.w; if (hit) l += e.w; } }
      a /= d.W[s]; if (!o.pick) return a;
      const x = 1 - (1 - a) ** (WL ? o.pick - 1 : o.pick) * (WL ? 1 - l / WL : 1); return o.echo ? 1 - (1 - x) ** 2 : x;
    };
    return d.pP * p('P') + (1 - d.pP) * p('S');
  }
  draw(st, o, rng) {
    const d = this.dist(st, o); if (!d.total) return null;
    const side = rng() < d.pP ? 'P' : 'S', one = (L, W) => { let r = rng() * W; for (const e of L) if ((r -= e.w) <= 0) return e; return L[L.length - 1]; };
    if (!o.pick) return one(d.by[side], d.W[side]);
    const lords = o.lord ? d.by[side].filter(e => e.m.k?.includes(o.lord)) : [];
    const look = () => { let best = null; for (let i = 0; i < o.pick; i++) { const e = i || !lords.length ? one(d.by[side], d.W[side]) : one(lords, lords.reduce((a, q) => a + q.w, 0)); if (!best || e.sc > best.sc) best = e; } return best; };
    const x = look(); return o.echo && x.sc < this.bestOf(d, { pick: o.pick, lord: o.lord })[side === 'P' ? 'meanP' : 'meanS'] ? look() : x;
  }

  /** Rút trọn một món Rare n dòng: rút từ cả pool, trùng nhóm hay hết chỗ thì rút lại. Cùng phân bố với rút từng dòng nhưng nhanh hơn nhiều. */
  fillRandom(st, n, o, rng) {
    const d = this.dist({ r: 'R', mods: [] }, o), cum = d.cum ??= d.list.map((e => w => e += w.w)(0)), cap = { P: this.open(st, 'P'), S: this.open(st, 'S') }, used = blocked(st.mods), out = [...st.mods];
    for (let guard = 0; out.length < n && guard < 400 && cum.length; guard++) {
      const x = rng() * d.total; let a = 0, b = cum.length - 1; while (a < b) { const k = a + b >> 1; if (cum[k] > x) b = k; else a = k + 1; }
      const e = d.list[a]; if (!cap[e.s] || clash(used, e)) continue; cap[e.s]--; for (const f of fam(e)) used.add(f); out.push(this.inst(e));
    }
    return { ...st, mods: out };
  }

  /** Các mod có thể bị xoá, kèm xác suất. */
  removable(st, { from = 'PS', lowest = false, only = null } = {}) {
    let L = st.mods.filter(m => !m.fr && !m.mk && from.includes(m.s) && (!only || m[only]));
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
  best(st) {
    const L = this.actions(st), a = L[0], ok = x => x && x.priced && x.net > 0.05 ? x : null; if (!a?.all || st.r !== 'R') return ok(this.careful(st, L));
    // Đập lại cả món chỉ khi hơn hẳn việc giữ món đang có
    const keep = this.careful(st, L.filter(x => !x.all)), hold = Math.max(this.sum(st), keep?.q ?? -1e9); return hold >= a.q - slack(st.mods.filter(m => m.sc >= this.goodSc).length) ? ok(keep) : ok(a);
  }

  /** Hai cách gần như ngang nhau thì chọn cách an toàn: không xoá dòng tốt khi còn chỗ trống, và trong các cách chắc chắn thì lấy dòng đáng giá hơn. */
  careful(st, L) {
    let a = L.find(x => x.priced); if (!a || st.r !== 'R') return a; const good = st.mods.filter(m => m.sc >= this.goodSc), room = this.open(st, 'P') > 0 || this.open(st, 'S') > 0;
    const hurts = x => (x.rm || []).some(r => r.m.sc >= this.goodSc);
    if (room && good.length >= 2 && hurts(a)) { const b = L.find(x => x.priced && !x.all && !hurts(x) && x.net > 0.05); if (b && a.q - b.q < RISK) a = b; else if (!b && a.net < RISK) return null; }
    if (!a.sure || !a.gives) return a; const sc = x => this.score(x.gives); let top = a;
    for (const x of L) { if (a.q - x.q > 1.5) break; if (x.priced && x.sure && x.gives && !x.all && hurts(x) <= hurts(a) && x.cost <= this.ch.budget && sc(x) > sc(top)) top = x; } return top;
  }

  /** Muốn có một loại dòng: các cách đáng làm, cách nên dùng đứng đầu. Tỉ lệ là tỉ lệ ra bậc dùng được. */
  waysFor(st, fam, n = 3) {
    const keep2 = st.mods.filter(m => m.sc >= this.goodSc).length >= 2; // món đã có 2 dòng tốt: không coi "đập lại cả món" là cách lấy thêm một dòng
    const out = [], tiers = this.all.filter(e => e.f === fam && !e.d && e.l <= this.ilvl), ok = tiers.filter(e => e.ok), group = tiers[0]?.g, side = tiers[0]?.s, max = this.ch.budget * 1.5;
    for (const a of this.actions(st)) {
      if (a.all && keep2) continue;
      const p = a.sure ? (a.gives.g === group && a.gives.t === side ? 1 : 0) : a.p ? Math.min(1, a.p(e => e.f === fam && e.ok)) : 0; if (p < 0.0005) continue;
      const sc = a.sure ? this.score(a.gives) : ok.reduce((x, e) => x + e.sc, 0) / (ok.length || 1), lose = (a.rm || []).reduce((x, q) => x + q.p * Math.max(0, q.m.sc), 0) + (a.all ? this.sum(st) : 0);
      out.push({ ...a, chance: p, sc, lose, worth: p * sc - lose - this.lambda * (a.priced ? a.cost : 0) });
    }
    // Bỏ cách vừa đắt hơn vừa kém hơn một cách khác (kể cả bậc của dòng nhận được), và cách vượt xa ngân sách
    const good = out.filter(a => a.priced && a.cost <= max), keep = good.filter(a => !good.some(b => b !== a && b.cost <= a.cost && b.chance >= a.chance && b.sc >= a.sc - 0.5 && b.lose <= a.lose + 0.01 && (b.cost < a.cost || b.chance > a.chance || b.id < a.id)));
    return keep.sort((x, y) => y.worth - x.worth).slice(0, n);
  }

  /** Các dòng nên có mà món đồ còn thiếu, theo thứ tự quan trọng. */
  wants(st, n = 8) {
    const used = blocked(st.mods), seen = new Set(), kinds = new Set(), out = []; // kinds: ba dòng "giảm hiệu ứng xấu" khác nhau chỉ nhắc một
    const list = this.all.filter(e => !e.d && e.l <= this.ilvl && !clash(used, e)).sort((a, b) => b.sc - a.sc);
    for (const e of list) {
      if (e.sc <= 0 || seen.has(e.g)) continue; const k = e.m.x.flatMap(keysOf).join() + (e.m.x.some(x => /increased/.test(x)) ? '%' : ''); if (kinds.has(k)) continue;
      seen.add(e.g); kinds.add(k); out.push({ e, open: this.open(st.r === 'R' ? st : { ...st, r: 'R' }, e.s) > 0 }); if (out.length >= n) break;
    }
    return out;
  }
}

/** Đập tới khi ưng: mỗi lần tốn c điểm, được một dòng ngẫu nhiên theo phân bố d, dừng ở ngưỡng tốt nhất. Trả về giá trị trung bình sau khi trừ chi phí. */
export function untilGood(d, c) {
  let w = 0, x = 0, best = -Infinity; for (const e of [...d.list].sort((a, b) => b.sc - a.sc)) { w += e.w; x += e.w * e.sc; best = Math.max(best, (x - c * d.total) / w); } return best;
}
/** Việc rèn ở bench không tốn gì ngoài vật liệu đánh dấu. */
export const BENCH = 'Reforging Bench';
/** Món đã có dòng khoá (Fractured). */
export const isLocked = st => st.mods.some(m => m.fr);
const NONE = { P: -Infinity, S: -Infinity };

/** Bước có thể xoá dòng tốt phải lời hơn bước an toàn bấy nhiêu điểm. */
const RISK = 8;
/** Món mới phải hơn bấy nhiêu điểm mới đáng bỏ món đang có: làm lại tốn công đập nhiều base, không chỉ tốn orb. */
export const slack = good => good >= 3 ? 14 : good > 0 ? 8 : 2;

export function rngFrom(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** Đập lại tới khi ưng: chọn ngưỡng nhận tốt nhất. samples: giá trị của từng lần thử, cost: giá một lần (đã đổi ra điểm).
 *  Ngưỡng phải có ít nhất `least` mẫu đạt, để không tin vào một hai lần may hiếm hoi trong mẫu. W: giá trị trung bình sau khi trừ chi phí, T: ngưỡng nhận. */
export function stopValue(samples, cost, least = 12) {
  const v = Float64Array.from(samples).sort(), n = v.length; let sum = 0, best = { W: -1e9, T: v[0] };
  for (let i = n - 1; i >= 0; i--) { sum += v[i]; const k = n - i; if (k < Math.min(least, n) || i && v[i - 1] === v[i]) continue; const W = sum / k - cost * n / k; if (W > best.W) best = { W, T: v[i] }; }
  return best;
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
