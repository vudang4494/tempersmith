// "Ép dòng": chọn 1 đến 3 dòng muốn có trên một base, app tự tìm cách làm rẻ nhất từ base trắng.
// Không chép công thức của ai. Mọi thao tác craft được ghép lại thành một bài toán quyết định Markov rồi giải đúng (lặp chính sách):
// ở mỗi tình trạng món đồ, thao tác nào làm tổng chi phí trung bình tới lúc xong là nhỏ nhất.
import { rngFrom } from './core.js';
import { fam } from './families.js';
import { ADDERS, SACRED, kits, lockCost, losses, merge } from './meta.js';
import { FOSSIL, HARVEST, LIFE, RESONATOR, benchCls } from './rules-poe1.js';
import { fail } from './words.js';

const N_RARE = { rare: [[4, 8 / 12], [5, 3 / 12], [6, 1 / 12]], jewel: [[3, 0.65], [4, 0.35]] };
const GRADES = [['', 0], ['Greater ', 35], ['Perfect ', 50]], MAGIC = [['', 0], ['Greater ', 44], ['Perfect ', 70]];
const SWAP = /^(Perfect|Essence of (Hysteria|Delirium|Horror|Insanity|the Abyss|the Breach))/; // essence xoá 1 dòng của đồ Rare rồi thêm dòng chắc chắn; essence khác biến đồ Magic thành Rare
const OMEN = n => `Omen of ${n}`;
/** Hai dòng cùng nhóm không bao giờ nằm chung một món. Trả về cặp đầu tiên bị vướng, hoặc null. */
export function conflict(entries) {
  for (let i = 0; i < entries.length; i++) for (let j = i + 1; j < entries.length; j++) if (fam(entries[i]).some(f => fam(entries[j]).includes(f))) return [entries[i], entries[j]];
  return null;
}
/** Các loại dòng chọn được trên base này: mỗi loại một mục, kèm mọi bậc. */
export function linesOf(game, base) {
  const F = new Map(); for (const e of game.pool(base)) if (!e.d) { if (!F.has(e.f)) F.set(e.f, []); F.get(e.f).push(e); }
  return [...F.values()].map(L => L.sort((a, b) => a.T - b.T)).map(L => ({ f: L[0].f, s: L[0].s, top: L[0], tiers: L }));
}

/** Mô hình của một base + bộ dòng muốn có. want: [{ f, T }] với T là bậc kém nhất còn chấp nhận. */
export class Force {
  constructor(game, base, want, prices, { ilvl = 0, skip = () => false } = {}) {
    Object.assign(this, { game, base, want, P: prices, skip, poe2: game.id === 'poe2' }); this.cap = game.rules.caps('R', base); this.magic = game.rules.caps('M', base);
    const all = game.pool(base).filter(e => !e.d); want = this.want = want.map(w => ({ ...w, T: Math.max(w.T, Math.min(99, ...all.filter(e => e.f === w.f).map(e => e.T))) })); // bậc cao nhất có khi chỉ ra từ xương Abyss
    const hit = want.map(w => all.filter(e => e.f === w.f && e.T <= w.T)); if (hit.some(L => !L.length)) throw fail('base này không ra được dòng đã chọn', 'this base cannot roll the modifiers you picked');
    // Item level càng thấp thì pool càng ít bậc cao, dòng cần càng dễ ra. Chỉ cần đủ cao cho các dòng đã chọn (và base phải rơi được).
    this.need = Math.max(base.r?.level || 1, ...hit.map(L => Math.min(...L.map(e => e.l)))); this.ilvl = Math.max(this.need, ilvl);
    this.desecPool = game.pool(base).filter(e => e.l <= this.ilvl); this.pool = all.filter(e => e.l <= this.ilvl); this.side = hit.map(L => L[0].s); this.goal = hit.map(L => L.find(e => e.l <= this.ilvl));
    this.cls1 = benchCls(base); this.clash = conflict(this.goal); this.helpers = []; if (this.clash) return;
    this.tf = this.goal.map(e => new Set(fam(e))); this.isHit = (e, i) => e.f === want[i].f && e.T <= want[i].T;
    if (!this.poe2) this.findHelpers();
    this.setup(); this.pools = new Map(); this.build();
  }
  price(n) { return this.P[n]; }
  cost(use) { let c = 0; for (const [n, q] of use) c += (this.P[n] ?? NaN) * q; return c; }

  /** Dòng "chặn đường": một dòng tự nhiên có sẵn sẽ loại cả nhóm nặng nhất ra khỏi pool của craft Harvest, có khi đẩy tỉ lệ lên 100%. */
  findHelpers() {
    const seen = new Set();
    this.goal.forEach((g, i) => {
      let best = null;
      for (const [tag] of ADDERS) { if (!(g.m.k || []).includes(tag)) continue;
        for (const kit of [[], ['attack'], ['caster']]) { if (kit.some(b => (g.m.k || []).includes(b))) continue;
          const by = new Map(); let h = 0, W = 0; for (const e of this.pool) { const k = e.m.k || []; if (e.s !== g.s || !k.includes(tag) || kit.some(b => k.includes(b))) continue; if (this.isHit(e, i)) { h += e.w; W += e.w; continue; } if (this.tf.some(t => fam(e).some(f => t.has(f)))) continue; W += e.w; const f = fam(e)[0]; by.set(f, (by.get(f) || 0) + e.w); }
          for (const [f, w] of by) { const p0 = h / W, p1 = h / (W - w); if (p1 > 0.03 && p1 > p0 * 1.25 && (!best || p1 > best.p1)) best = { f, p1, s: g.s }; }
        } }
      if (best && !seen.has(best.f) && this.helpers.length < 2) { seen.add(best.f); this.helpers.push(best); }
    });
  }

  /** Dòng chặn đường nào craft được ở bench. */
  benchHelp() {
    return this.benchMemo ??= this.helpers.flatMap((q, i) => { const m = this.game.data.bench.filter(b => b.t === q.s && b.l <= this.ilvl && b.c.includes(this.cls1) && fam({ g: b.g, m: b }).includes(q.f)).sort((a, b) => a.l - b.l)[0]; return m ? [{ i, s: q.s, n: m.x.join(', ') }] : []; });
  }

  /** Chia pool thành các lớp: trúng dòng i, cùng nhóm dòng i nhưng không đạt, dòng chặn đường, và phần còn lại theo nhóm. */
  setup() {
    const cls = e => { for (let i = 0; i < this.goal.length; i++) if (fam(e).some(f => this.tf[i].has(f))) return this.isHit(e, i) ? `h${i}` : `b${i}`; const k = this.helpers.findIndex(h => fam(e).includes(h.f)); return k >= 0 ? `x${k}` : `o${e.s}${fam(e)[0]}`; };
    this.cls = new Map(); for (const e of this.desecPool) this.cls.set(e, cls(e));
    // Sau khi đã có j dòng "phần còn lại" ở một bên, mỗi nhóm còn lại trong pool với xác suất bao nhiêu (nhóm nặng ra trước, nên bị loại trước)
    this.left = { P: [new Map()], S: [new Map()] };
    for (const s of 'PS') { const G = new Map(); for (const e of this.pool) { const c = this.cls.get(e); if (e.s === s && c[0] === 'o') G.set(c, (G.get(c) || 0) + e.w); } let L = new Map([...G.keys()].map(k => [k, 1])); this.left[s][0] = L; for (let j = 1; j <= 3; j++) { let T = 0; for (const [g, w] of G) T += w * L.get(g); L = new Map([...L].map(([g, x]) => [g, T > 0 ? x * Math.max(0, 1 - G.get(g) * 1 / T) : 0])); this.left[s][j] = L; } }
  }
  /** Tổng trọng số theo lớp của một kiểu rút dòng. o: { min, tag, block, mul, desec }. */
  weights(o = {}) {
    const key = `${o.min || 0}|${o.tag || ''}|${o.block || ''}|${o.mul?.id || ''}|${o.desec ? 1 : 0}`; let v = this.pools.get(key); if (v) return v;
    let L = o.desec ? this.desecPool : this.pool;
    if (o.min) { const best = new Map(); for (const e of L) best.set(e.f, Math.max(best.get(e.f) || 0, e.l)); L = L.filter(e => e.l >= o.min || (best.get(e.f) < o.min && e.l === best.get(e.f))); }
    v = { P: { c: {}, o: [0, 0, 0, 0] }, S: { c: {}, o: [0, 0, 0, 0] } };
    for (const e of L) { const k = e.m.k || []; if (o.tag && !k.includes(o.tag) || o.block?.some(b => k.includes(b))) continue; const w = e.w * (o.mul ? o.mul.f(k) : 1); if (!(w > 0)) continue; const c = this.cls.get(e), t = v[e.s];
      if (c[0] === 'o') for (let j = 0; j < 4; j++) t.o[j] += w * (this.left[e.s][j].get(c) ?? 1); else t.c[c] = (t.c[c] || 0) + w; }
    this.pools.set(key, v); return v;
  }

  // ---------- Tình trạng món đồ: { r: 'N' | 'M' | 'R', t: [0 chưa có, 1 đạt, 2 vướng dòng cùng nhóm], x: [dòng chặn đường], P, S: số dòng thừa, d: đã dùng xương } ----------
  /** Mã số của một tình trạng. */
  key(s) { let k = s.r === 'N' ? 0 : s.r === 'M' ? 1 : 2; for (const v of s.t) k = k * 3 + v; for (const v of s.x) k = k * 2 + (v ? 1 : 0); return (((k * 5 + s.P) * 5 + s.S) * 2 + (s.d ? 1 : 0)) * 2 + (s.c ? 1 : 0); }
  empty(r) { return { r, t: this.goal.map(() => 0), x: this.helpers.map(() => 0), P: 0, S: 0, d: 0, c: 0 }; }
  count(s) { const n = { P: s.P, S: s.S }; s.t.forEach((v, i) => { if (v) n[this.side[i]]++; }); s.x.forEach((v, i) => { if (v) n[this.helpers[i].s]++; }); return n; }
  open(s) { const n = this.count(s), c = s.r === 'M' ? this.magic : this.cap; return { P: c.P - n.P, S: c.S - n.S }; }
  done(s) { return s.r === 'R' && s.t.every(v => v === 1); }
  /** Thêm một dòng: danh sách [tình trạng mới, xác suất]. pick: được chọn một trong nhiều dòng (Well of Souls). */
  add(s, o = {}) {
    const W = this.weights(o), op = o.room || this.open(s), L = []; let T = 0; const byside = { P: [], S: [] }, tot = { P: 0, S: 0 };
    for (const q of o.sides || 'PS') { if (op[q] <= 0) continue; const w = W[q], put = (x, n) => { if (x > 0) { byside[q].push([n, x]); tot[q] += x; } };
      this.goal.forEach((_, i) => { if (s.t[i]) return; put(w.c[`h${i}`], { ...s, t: s.t.map((v, j) => j === i ? 1 : v) }); put(w.c[`b${i}`], { ...s, t: s.t.map((v, j) => j === i ? 2 : v), bad: [i, q] }); });
      this.helpers.forEach((_, i) => { if (!s.x[i]) put(w.c[`x${i}`], { ...s, x: s.x.map((v, j) => j === i ? 1 : v) }); }); put(w.o[Math.min(3, s[q])], { ...s, [q]: s[q] + 1 }); }
    T = tot.P + tot.S; if (!T) return null;
    for (const q of 'PS') { if (!tot[q]) continue; const share = tot[q] / T;
      if (!o.pick) { for (const [n, x] of byside[q]) L.push([this.fix(n), x / T]); continue; }
      // Chọn 1 trong `pick`: ưu tiên dòng cần, rồi dòng thừa, sau cùng mới tới dòng cùng nhóm (nó chặn mất dòng cần)
      const rank = n => n.t.some((v, i) => v === 1 && s.t[i] !== 1) ? 0 : n.bad ? 2 : 1, R = [...byside[q]].sort((a, b) => rank(a[0]) - rank(b[0])); let rest = 1; for (const [n, x] of R) { const a = rest ** o.pick; rest = Math.max(0, rest - x / tot[q]); L.push([this.fix({ ...n, d: 1 }), share * (a - rest ** o.pick)]); } }
    return L;
  }
  /** Dòng cùng nhóm có thể nằm khác bên với dòng cần (PoE2: cộng level gem có cả prefix lẫn suffix): coi như dòng thừa ở bên đó cho dễ đếm. */
  fix(n) { if (!n.bad) return n; const { bad: [i, q], ...s } = n; return this.side[i] === q ? s : { ...s, t: s.t.map((v, j) => j === i ? 0 : v), [q]: s[q] + 1 }; }
  /** Xoá đều một dòng ở các bên cho phép. */
  drop(s, sides = 'PS') {
    const n = this.count(s), T = [...sides].reduce((a, q) => a + n[q], 0); if (!T) return null; const L = [];
    s.t.forEach((v, i) => { if (v && sides.includes(this.side[i])) L.push([{ ...s, t: s.t.map((q, j) => j === i ? 0 : q) }, 1 / T]); }); s.x.forEach((v, i) => { if (v && sides.includes(this.helpers[i].s)) L.push([{ ...s, x: s.x.map((q, j) => j === i ? 0 : q) }, 1 / T]); });
    for (const q of sides) if (s[q]) L.push([{ ...s, [q]: s[q] - 1 }, s[q] / T]); return L;
  }
  then(L, f) { if (!L) return null; const out = []; for (const [s, p] of L) for (const [n, q] of f(s) || [[s, 1]]) out.push([n, p * q]); return out; }
  gather(L) { const M = new Map(); for (const [s, p] of L) { const k = this.key(s), v = M.get(k); if (v) v[1] += p; else M.set(k, [s, p]); } return [...M.values()]; }
  /** Đập ra một món Rare mới. first: danh sách kết quả của dòng đầu tiên được bảo đảm. */
  rollRare(first, o = {}) {
    let cur = first || [[this.empty('R'), 1]], n = first ? 1 : 0; const out = [];
    const T = N_RARE[this.base.c === 'Jewel' ? 'jewel' : 'rare'], top = T[T.length - 1][0];
    for (let k = n; k < top; k++) { cur = this.gather(this.then(cur, s => this.add(s, o))); const q = T.find(([c]) => c === k + 1); if (q) for (const [s, p] of cur) out.push([s, p * q[1]]); }
    return this.gather(out);
  }
  rollMagic() { const one = this.add(this.empty('M')); return this.gather([...one.map(([s, p]) => [s, p / 2]), ...this.then(one, s => this.add(s)).map(([s, p]) => [s, p / 2])]); }

  // ---------- Mọi thao tác ----------
  /** Các kiểu đập lại từ đầu của PoE1: kết quả không phụ thuộc món đang có. */
  rerolls() {
    const out = [], put = (id, use, vi, en, L) => { const c = this.cost(use); if (Number.isFinite(c) && L?.length && !this.skip(id)) out.push({ id, use, vi, en, cost: c, L }); };
    put('chaos', [['Chaos Orb', 1]], 'Đập lại thành món Rare mới', 'Reroll into a new Rare', this.rollRare());
    for (const e of this.game.data.essences) { const id = e.m[this.cls1], q = id && this.pool.find(x => x.m.i === id); if (!q) continue; const c = this.cls.get(q); if (c[0] === 'h') put(`ess:${e.n}`, [[e.n, 1]], 'Đập lại thành món Rare mới, chắc chắn có dòng cần', 'Reroll into a new Rare with the wanted modifier guaranteed', this.rollRare([[{ ...this.empty('R'), t: this.goal.map((_, i) => +(c === `h${i}`)) }, 1]])); }
    const names = Object.keys(FOSSIL).filter(n => this.P[`${n} Fossil`] != null), sets = [], grow = (from, set) => { for (let i = from; i < names.length && set.length < 3; i++) { const s = [...set, names[i]]; sets.push(s); grow(i + 1, s); } }; grow(0, []);
    const tags = new Set(this.goal.flatMap(e => e.m.k || [])), good = sets.filter(set => set.some(n => Object.entries(FOSSIL[n]).some(([t, x]) => x > 1 && tags.has(t))) && !set.some(n => Object.entries(FOSSIL[n]).some(([t, x]) => x === 0 && tags.has(t))));
    for (const set of good) { const mul = { id: `f:${set}`, f: k => { let x = 1; for (const n of set) for (const t of k) x *= FOSSIL[n][t] ?? 1; return x; } }; put(`fossil:${set.join('+')}`, [...set.map(n => [`${n} Fossil`, 1]), [RESONATOR[set.length], 1]], 'Đập lại thành món Rare mới, dòng hợp fossil dễ ra hơn', 'Reroll into a new Rare, favouring modifiers that match the fossils', this.rollRare(null, { mul })); }
    for (const [tag, name, c, q, r] of HARVEST) if (!r && tags.has(tag)) { const first = this.add(this.empty('R'), { tag }); if (first) put(`harvest:${tag}`, [[LIFE[c], q]], `Harvest: đập lại, chắc chắn có một dòng loại ${name}`, `Harvest: reroll with a guaranteed ${name} modifier`, this.rollRare(this.gather(first))); }
    return out;
  }
  actions1(s) {
    const A = [], put = (id, use, vi, en, L, x) => { const c = this.cost(use); if (L && Number.isFinite(c) && !this.skip(id)) A.push({ id, use, vi, en, cost: c, L: this.gather(L), ...x }); };
    const hub = (h, more = []) => A.push({ id: h.id, use: merge([...more, ...h.use]), vi: h.vi, en: h.en, cost: h.cost + this.cost(more), hub: h.id, L: h.L });
    if (s.r !== 'R') put('alt', s.r === 'N' ? [['Orb of Transmutation', 1]] : [['Orb of Alteration', 1]], 'Đập Magic liên tục tới khi ra dòng cần', 'Reroll Magic until the wanted modifier hits', this.altL ??= this.rollMagic(), { hub: 'alt' });
    if (s.r === 'N') { for (const h of this.hubs) hub(h, [['Orb of Alchemy', 1]]); return A; }
    const op = this.open(s), n = this.count(s);
    if (s.r === 'M') { if (op.P + op.S > 0) put('aug', [['Orb of Augmentation', 1]], 'Thêm một dòng vào chỗ trống', 'Add a modifier to the open slot', this.add(s)); put('regal', [['Regal Orb', 1]], 'Lên Rare, giữ dòng cũ, thêm một dòng', 'Becomes Rare, keeps modifiers, adds one', this.add({ ...s, r: 'R' })); return A; }
    if (op.P + op.S > 0) put('ex', [['Exalted Orb', 1]], 'Thêm một dòng ngẫu nhiên', 'Add a random modifier', this.add(s));
    put('annul', [['Orb of Annulment', 1]], 'Xoá ngẫu nhiên một dòng', 'Remove a random modifier', this.drop(s));
    put('scour', [['Orb of Scouring', 1]], 'Xoá trắng, làm lại từ đầu', 'Wipe it and start over', [[this.empty('N'), 1]]); for (const h of this.hubs) hub(h);
    // Khoá một bên rồi Scouring. Khoá đúng số dòng đang có thì chỉ cần loại khoá 1 hoặc 2 dòng, rẻ hơn nhiều
    for (const q of 'PS') { const t = q === 'P' ? 'S' : 'P'; if (!n[q] || !n[t] || op[t] <= 0) continue; const use = n[q] <= 2 ? [['Divine Orb', n[q]]] : lockCost(this.base), L = { ...s, [t]: 0, t: s.t.map((v, i) => this.side[i] === t ? 0 : v), x: s.x.map((v, i) => this.helpers[i].s === t ? 0 : v) };
      put(`wipe${t}`, merge([...use, ['Orb of Scouring', 1]]), `Khoá ${q === 'P' ? 'prefix' : 'suffix'} ở bench rồi Scouring: xoá sạch ${t === 'P' ? 'prefix' : 'suffix'}`, `Lock ${q === 'P' ? 'prefixes' : 'suffixes'} at the bench, then Scouring: wipes the ${t === 'P' ? 'prefixes' : 'suffixes'}`, [[L, 1]], { lock: q, keep: n[q] <= 2 ? n[q] : 9 }); }
    // Harvest: thêm một dòng theo loại, xoá một dòng khác. Trước đó đặt metamod để thu hẹp pool và che các dòng tốt
    if (op.P + op.S > 0 && !this.skip('aug+')) { const K = kits(this.base, n, op, this.benchHelp().filter(q => !s.x[q.i])); for (const [tag, name, life, q] of ADDERS) { if (!s.t.some((v, i) => !v && (this.goal[i].m.k || []).includes(tag))) continue;
      for (const kit of K) { if (!this.useful(s, tag, kit, n, op)) continue; const L = this.harvest(s, tag, kit, n, op); if (!L) continue; if (!s.t.some((v, i) => !v && L.some(([z]) => z.t[i] === 1))) continue;
        put(`add:${tag}:${kit.id}`, merge([...kit.use, [life, q], [SACRED, 1], ...(kit.ids.length ? [['Orb of Scouring', 1]] : [])]), `Harvest: thêm một dòng loại ${name}, xoá một dòng khác`, `Harvest: add a ${name} modifier, remove another`, L, { kit, tag: name }); } } }
    return A;
  }
  /** Bỏ sớm các bộ metamod chỉ tốn thêm tiền: khoá bên không có dòng tốt, chặn loại dòng không có trong pool, lấp chỗ mà không đóng được bên nào. */
  useful(s, tag, kit, n, op) {
    for (const q of 'PS') if (kit.lock[q] && !s.t.some((v, i) => v === 1 && this.side[i] === q) && !s.x.some((v, i) => v && this.helpers[i].s === q)) return false;
    const left = q => op[q] - kit.need[q]; for (const [i, q] of [['fillP', 'P'], ['fillS', 'S']]) if (kit.ids.includes(i) && left(q) > 0) return false;
    if (kit.block.length || kit.help.length) { const W = this.weights({ tag }), sum = (w, q) => w[q].o[Math.min(3, s[q])] + Object.values(w[q].c).reduce((a, x) => a + x, 0), sides = [...'PS'].filter(q => left(q) > 0); for (const b of kit.block) { const B = this.weights({ tag, block: [b] }); if (!sides.some(q => sum(B, q) < sum(W, q))) return false; } for (const i of kit.help) if (!(left(this.helpers[i].s) > 0 && W[this.helpers[i].s].c[`x${i}`] > 0)) return false; }
    return true;
  }
  harvest(s, tag, kit, n, op) {
    const left = { P: op.P - kit.need.P, S: op.S - kit.need.S }, sides = [...'PS'].filter(q => left[q] > 0).join(''); if (!sides) return null;
    const L = this.add(kit.help.length ? { ...s, x: s.x.map((v, i) => kit.help.includes(i) ? 1 : v) } : s, { tag, block: kit.block, sides, room: left }); if (!L) return null; const out = [];
    for (const [z0, p] of L) { const z = kit.help.length ? { ...z0, x: z0.x.map((v, i) => kit.help.includes(i) ? s.x[i] : v) } : z0; const side = this.count(z).P > n.P ? 'P' : 'S', X = losses(kit, n, side); let stay = 1; // z đã có dòng mới; chỉ các dòng cũ mới bị xoá
      s.t.forEach((v, i) => { const x = X[this.side[i]]; if (v && x) { out.push([{ ...z, t: z.t.map((a, j) => j === i ? 0 : a) }, p * x]); stay -= x; } }); s.x.forEach((v, i) => { const x = X[this.helpers[i].s]; if (v && x) { out.push([{ ...z, x: z.x.map((a, j) => j === i ? 0 : a) }, p * x]); stay -= x; } });
      for (const q of 'PS') { const x = X[q] * s[q]; if (x) { out.push([{ ...z, [q]: z[q] - 1 }, p * x]); stay -= x; } } if (stay > 1e-12) out.push([z, p * stay]); }
    return out;
  }
  actions2(s) {
    const A = [], put = (id, use, vi, en, L, x) => { const c = this.cost(use); if (L && Number.isFinite(c) && !this.skip(id)) A.push({ id, use, vi, en, cost: c, L: this.gather(L), ...x }); }, ok = G => G.filter(([, m]) => m <= this.ilvl);
    if (s.r === 'N') { for (const [g, min] of ok(MAGIC)) put(`trans${min}`, [[`${g}Orb of Transmutation`, 1]], 'Lên Magic, ra một dòng', 'Becomes Magic with one modifier', this.add(this.empty('M'), { min })); return A; }
    put('base', [['Base', 1]], 'Bỏ món này, lấy base trắng khác', 'Drop it and take another white base', [[this.empty('N'), 1]]);
    const op = this.open(s), room = op.P + op.S, two = op.P > 0 && op.S > 0;
    if (s.r === 'M') {
      if (room > 0) for (const [g, min] of ok(MAGIC)) put(`aug${min}`, [[`${g}Orb of Augmentation`, 1]], 'Thêm một dòng vào chỗ trống', 'Add a modifier to the open slot', this.add(s, { min }));
      put('annul', [['Orb of Annulment', 1]], 'Xoá ngẫu nhiên một dòng', 'Remove a random modifier', this.drop(s)); const R = { ...s, r: 'R' };
      for (const [g, min] of ok(GRADES)) put(`regal${min}`, [[`${g}Regal Orb`, 1]], 'Lên Rare, giữ dòng cũ, thêm một dòng', 'Becomes Rare, keeps modifiers, adds one', this.add(R, { min }));
      for (const e of this.game.data.essences) { if (SWAP.test(e.n)) continue; const q = this.pool.find(x => x.m.i === e.m[this.base.c]); if (!q) continue; const c = this.cls.get(q), i = +c[1]; if (c[0] !== 'h' || s.t[i] || this.open(R)[q.s] <= 0) continue; put(`ess:${e.n}`, [[e.n, 1]], 'Lên Rare, giữ dòng cũ, chắc chắn thêm dòng cần', 'Becomes Rare, keeps modifiers, guarantees the wanted one', [[{ ...R, t: s.t.map((v, j) => j === i ? 1 : v) }, 1]]); }
      return A;
    }
    const sides = (a, b) => [[null, 'PS'], ...(two ? [[OMEN(a), 'P'], [OMEN(b), 'S']] : [])], where = q => q === 'P' ? ' prefix' : q === 'S' ? ' suffix' : '';
    if (room > 0) for (const [g, min] of ok(GRADES)) {
      for (const [om, q] of sides('Sinistral Exaltation', 'Dextral Exaltation')) put(`ex${min}${q}`, [...(om ? [[om, 1]] : []), [`${g}Exalted Orb`, 1]], `Thêm một${where(q) || ' dòng'} ngẫu nhiên`, `Add a random${where(q) || ' modifier'}`, this.add(s, { min, sides: q }));
      if (room > 1) put(`ex2${min}`, [[OMEN('Greater Exaltation'), 1], [`${g}Exalted Orb`, 1]], 'Thêm hai dòng ngẫu nhiên', 'Add two random modifiers', this.then(this.add(s, { min }), z => this.add(z, { min })));
    }
    if (room > 0 && !s.d) { const c = this.base.c, k = /Amulet|Ring|Belt/.test(c) ? 'Collarbone' : /Armour|Helmet|Gloves|Boots|Shield|Targe|Buckler|Focus/.test(c) ? 'Rib' : c === 'Jewel' ? 'Cranium' : 'Jawbone';
      for (const [n, min] of [...(this.ilvl <= 64 ? [[`Gnawed ${k}`, 0]] : []), [`Preserved ${k}`, 0], [`Ancient ${k}`, 40]]) for (const [om, q] of sides('Sinistral Necromancy', 'Dextral Necromancy')) put(`bone:${n}${q}`, [...(om ? [[om, 1]] : []), [n, 1]], `Thêm một${where(q) || ' dòng'} ẩn, ra Well of Souls chọn 1 trong 3`, `Add a hidden${where(q) || ' modifier'}, pick 1 of 3 at the Well of Souls`, this.add(s, { min, sides: q, desec: true, pick: 3 })); }
    for (const [om, q] of [[null, 'PS'], ['Sinistral Annulment', 'P'], ['Dextral Annulment', 'S']]) put(`annul${q}`, [...(om ? [[OMEN(om), 1]] : []), ['Orb of Annulment', 1]], `Xoá ngẫu nhiên một${where(q) || ' dòng'}`, `Remove a random${where(q) || ' modifier'}`, this.drop(s, q));
    for (const [g, min] of ok(GRADES)) for (const [om, q] of [[null, 'PS'], ['Sinistral Erasure', 'P'], ['Dextral Erasure', 'S']]) put(`chaos${min}${q}`, [...(om ? [[OMEN(om), 1]] : []), [`${g}Chaos Orb`, 1]], `Xoá ngẫu nhiên một${where(q) || ' dòng'} rồi thêm một dòng`, `Remove a random${where(q) || ' modifier'}, then add one`, this.then(this.drop(s, q), z => this.add(z, { min })));
    if (!s.c) for (const { n, i, e } of this.sure ??= [...(this.game.data.alloys || []), ...this.game.data.essences.filter(e => SWAP.test(e.n))].flatMap(a => [a.m[this.base.c] || a.m[this.base.n] || []].flat().map(id => { const e = this.pool.find(x => x.m.i === id), k = e && this.cls.get(e); return k?.[0] === 'h' && { n: a.n, i: +k.slice(1), e }; })).filter(Boolean)) { // Liquid Emotion, Alloy, Perfect Essence: xoá 1 dòng, chắc chắn thêm đúng dòng này, mỗi món một lần
      if (s.t[i]) continue; const q = this.side[i], full = op[q] <= 0; for (const [om, from] of [[null, 'PS'], ['Sinistral Crystallisation', 'P'], ['Dextral Crystallisation', 'S']]) { if (full && om && from !== q) continue; const L = this.drop(s, full ? q : from); if (L) put(`sure:${n}|${om ? from : ''}`, [...(om ? [[OMEN(om), 1]] : []), [n, 1]], `Xoá ngẫu nhiên một${where(om && from) || ' dòng'}, chắc chắn thêm dòng này`, `Removes a random${where(om && from) || ' modifier'}, guarantees this one`, L.map(([z, p]) => [{ ...z, c: 1, t: z.t.map((v, j) => j === i ? 1 : v) }, p]), { e, from: full ? q : from }); } }
    this.forge(s, put); return A;
  }
  /** Forgemark: đánh dấu mọi dòng thừa ở bên còn thiếu, rèn một lần. Dòng mới bị khoá, nên trượt thì coi như phải làm lại từ đầu. */
  forge(s, put) {
    const c = this.base.c, F = /Armour|Helmet|Gloves|Boots|Belt|Shield|Targe|Buckler|Focus/.test(c) ? ['Scarlet Hide', 'Incurable Hide', 'Undying Hide'] : /Amulet|Ring/.test(c) ? ['Vermilion Gold', 'Auric Gold', 'Eternal Gold'] : c === 'Jewel' ? null : ['Crimson Iron', 'Sanguine Iron', 'Sovereign Iron']; if (!F) return;
    const miss = s.t.map((v, i) => v === 1 ? null : this.side[i]).filter(Boolean), junk = { P: s.P, S: s.S }; s.t.forEach((v, i) => { if (v === 2) junk[this.side[i]]++; }); if (!miss.length || miss.some(q => miss.filter(x => x === q).length > junk[q])) return;
    F.forEach((n, i) => { const min = GRADES[i][1]; if (min > this.ilvl || !i && this.ilvl > 64) return; const mk = [...new Set(miss)], num = mk.reduce((a, q) => a + junk[q], 0); let L = [[{ ...s, ...Object.fromEntries(mk.map(q => [q, 0])), t: s.t.map(v => v === 2 ? 0 : v) }, 1]];
      for (const q of mk) for (let j = 0; j < junk[q]; j++) L = this.gather(this.then(L, z => this.add(z, { min, sides: q }))); let win = 0; for (const [z, p] of L) if (this.done(z)) win += p; if (win > 0) put(`forge${i}`, [[n, num]], `Đánh dấu ${num} dòng thừa rồi rèn một lần ở Reforging Bench; trượt thì làm lại`, `Mark ${num} spare modifier(s) and reforge once; start over on a miss`, [[{ ...s, t: s.t.map(() => 1) }, win], [this.empty('N'), 1 - win]], { win }); });
  }

  /** Liệt kê mọi tình trạng tới được, kèm thao tác ở từng tình trạng. */
  build() {
    this.hubs = this.poe2 ? [] : this.rerolls(); const idx = this.idx = new Map(), S = this.S = [], put = s => { if (this.done(s)) s = { ...this.empty('R'), t: this.goal.map(() => 1) }; const k = this.key(s); let i = idx.get(k); if (i === undefined) { idx.set(k, i = S.length); S.push(s); } return i; };
    this.start = put(this.empty('N')); this.end = put({ ...this.empty('R'), t: this.goal.map(() => 1) }); this.A = [];
    const pack = L => { const M = new Map(); for (const [z, p] of L) { if (p <= 0) continue; const j = put(z); M.set(j, (M.get(j) || 0) + p); } return { to: Int32Array.from(M.keys()), p: Float64Array.from(M.values()) }; }, same = new Map(); // kiểu đập lại cho cùng một kết quả ở mọi tình trạng: chỉ đổi ra mã số một lần
    for (let i = 0; i < S.length; i++) this.A[i] = i === this.end ? [] : (this.poe2 ? this.actions2(S[i]) : this.actions1(S[i])).map(a => { let v = a.hub && same.get(a.hub); if (!v) { v = pack(a.L); if (a.hub) same.set(a.hub, v); } return { ...a, L: undefined, ...v }; });
  }
  /** Mọi thao tác trải thành mảng số liền nhau: vòng lặp dưới chạy hàng chục triệu lượt, duyệt đối tượng thì chậm gấp mấy lần. */
  flat() {
    const { A } = this, n = A.length, first = new Int32Array(n + 1); let na = 0, nt = 0; for (let i = 0; i < n; i++) { first[i] = na; na += A[i].length; for (const a of A[i]) nt += a.to.length; } first[n] = na;
    const cost = new Float64Array(na), from = new Int32Array(na + 1), to = new Int32Array(nt), p = new Float64Array(nt); let k = 0, t = 0; for (const L of A) for (const a of L) { cost[k] = a.cost; from[k++] = t; to.set(a.to, t); p.set(a.p, t); t += a.to.length; } from[na] = nt; return { first, cost, from, to, p };
  }
  /** Chính sách tốt nhất. Trả về null nếu không có cách nào tới đích. */
  solve() {
    if (this.clash) return null; const n = this.S.length, { start, end } = this, { first, cost, from, to, p } = this.flat(), D = new Float64Array(n).fill(Infinity), pol = new Int32Array(n).fill(-1); D[end] = 0;
    for (let go = true; go;) { go = false; for (let i = 0; i < n; i++) for (let k = first[i]; k < first[i + 1]; k++) { let m = Infinity; for (let x = from[k], e = from[k + 1]; x < e; x++) { const d = D[to[x]]; if (d < m) m = d; } if (m + 1 < D[i]) { D[i] = m + 1; pol[i] = k - first[i]; go = true; } } }
    if (!Number.isFinite(D[start])) return null; const live = []; for (let i = 0; i < n; i++) if (Number.isFinite(D[i]) && i !== end) live.push(i); live.reverse(); // base trắng để sau cùng: mọi tình trạng đều quay về nó, khử nó trước thì ma trận đặc ngay
    const at = new Int32Array(n).fill(-1), room = new Float64Array(live.length ** 2); live.forEach((i, k) => { at[i] = k; }); let V;
    for (let it = 0; it < 60; it++) {
      V = this.value(live, at, pol, false, room); V[end] = 0; let changed = false;
      for (const i of live) { const f = first[i], had = f + pol[i]; let best = V[i], b = had; for (let k = f, z = first[i + 1]; k < z; k++) { if (k === had) continue; let v = cost[k]; for (let x = from[k], e = from[k + 1]; x < e; x++) v += p[x] * V[to[x]]; if (v < best - 1e-7 * Math.abs(best) - 1e-9) { best = v; b = k; } } if (b !== had) { pol[i] = b - f; changed = true; } }
      if (!changed) break;
    }
    const me = this; let visits = null; return { cost: V[start], V, pol, live, get visits() { return visits ??= me.value(live, at, pol, true); } }; // số lần đi qua chỉ cần khi viết ra từng bước
  }
  /** Giải hệ tuyến tính của một chính sách. flip = false: chi phí còn lại từ mỗi tình trạng. flip = true: số lần đi qua mỗi tình trạng. */
  value(live, at, pol, flip, M = new Float64Array(live.length ** 2)) {
    const m = live.length, b = new Float64Array(m), has = new Int32Array(m), { A, end, start } = this; M.fill(0);
    live.forEach((i, r) => { M[r * m + r] += 1; const a = A[i][pol[i]]; for (let x = 0; x < a.to.length; x++) { const j = a.to[x]; if (j === end) continue; const c = at[j]; if (c < 0) continue; if (flip) M[c * m + r] -= a.p[x]; else M[r * m + c] -= a.p[x]; } if (!flip) b[r] = a.cost; }); if (flip) b[at[start]] = 1;
    for (let k = 0; k < m; k++) { let q = k, w = Math.abs(M[k * m + k]); for (let r = k + 1; r < m; r++) { const v = Math.abs(M[r * m + k]); if (v > w) { w = v; q = r; } } if (q !== k) { for (let c = k; c < m; c++) { const t = M[k * m + c]; M[k * m + c] = M[q * m + c]; M[q * m + c] = t; } const t = b[k]; b[k] = b[q]; b[q] = t; }
      const top = k * m, d = M[top + k]; let z = 0; for (let c = k + 1; c < m; c++) if (M[top + c] !== 0) has[z++] = c; // hàng trụ phần lớn là số 0: chỉ đi qua các cột có số
      for (let r = k + 1; r < m; r++) { const row = r * m, v = M[row + k]; if (v === 0) continue; const f = v / d; for (let x = 0; x < z; x++) { const c = has[x]; M[row + c] -= f * M[top + c]; } b[r] -= f * b[k]; } }
    for (let k = m - 1; k >= 0; k--) { let v = b[k]; const row = k * m; for (let c = k + 1; c < m; c++) v -= M[row + c] * b[c]; b[k] = v / M[row + k]; }
    const out = new Float64Array(this.S.length); live.forEach((i, r) => { out[i] = b[r]; }); return out;
  }
  /** Làm thử theo chính sách: chi phí thường gặp và chi phí của 9 trên 10 người. from: bắt đầu từ tình trạng nào, mặc định là base trắng. */
  trial(sol, runs = 800, seed = 3, from = this.start) {
    const rng = rngFrom(seed), out = []; let left = 2e6;
    for (let r = 0; r < runs && left > 0; r++) { let i = from, c = 0; while (i !== this.end && left-- > 0) { const a = this.A[i][sol.pol[i]]; c += a.cost; let x = rng(), k = 0; while (k < a.to.length - 1 && (x -= a.p[k]) > 0) k++; i = a.to[k]; } if (i === this.end) out.push(c); }
    out.sort((a, b) => a - b); return { all: out, n: out.length, mean: out.reduce((a, x) => a + x, 0) / out.length, p50: out[out.length >> 1], p90: out[Math.floor(out.length * 0.9)] };
  }
}

/** Item level đáng thử: mỗi mức là lúc pool có thêm bậc mới. Cao hơn thì thêm bậc tốt cho dòng cần, nhưng cũng thêm dòng khác tranh chỗ, nên phải tính từng mức. */
export function levels(game, base, need, max = game.id === 'poe2' ? 82 : 86) {
  const top = Math.max(need, max), L = new Set([need, top]); for (const e of game.pool(base)) if (e.l > need && e.l < top) L.add(e.l);
  const all = [...L].sort((a, b) => a - b), out = [need, top].filter((v, i, a) => a.indexOf(v) === i), rest = all.filter(v => !out.includes(v)); while (rest.length) out.push(...rest.splice(rest.length >> 1, 1), ...rest.splice(rest.length >> 2, 1)); return out;
}
/** Cách rẻ nhất trên mọi item level. ms: hết giờ này thì dừng và lấy mức tốt nhất đã tính. tried: chi phí ở từng mức. */
export function cheapest(game, base, want, prices, { skip, ms = 3000, max } = {}) {
  const t0 = Date.now(), o = skip ? { skip } : {}; let best = null; const tried = [], first = new Force(game, base, want, prices, o); if (first.clash) return { F: first, sol: null, tried };
  for (const l of levels(game, base, first.need, max)) { if (tried.length > 1 && Date.now() - t0 > ms) break; const F = l === first.need ? first : new Force(game, base, want, prices, { ...o, ilvl: l }), sol = F.solve(); if (!sol) continue; tried.push([l, sol.cost]); if (!best || sol.cost < best.sol.cost * 0.999 || sol.cost < best.sol.cost * 1.001 && l < best.F.ilvl) best = { F, sol }; }
  return { ...(best || { F: first, sol: null }), tried: tried.sort((a, b) => a[0] - b[0]) };
}

/** Chính sách tốt nhất viết thành các bước: mỗi bước dùng gì, dùng khi món đồ đang thế nào, trung bình bao nhiêu lần, tốn bao nhiêu. */
export function planOf(F, sol) {
  const by = new Map(); for (const i of sol.live) { const v = sol.visits[i]; if (v < 1e-6) continue; const a = F.A[i][sol.pol[i]], k = by.get(a.id) || { a, n: 0, cost: 0, at: [] }; k.n += v; k.cost += v * a.cost; k.at.push([F.S[i], v, a]); if (v > (k.top || 0)) { k.top = v; k.a = a; k.s = F.S[i]; } by.set(a.id, k); }
  const rank = { N: 0, M: 1, R: 2 }, deep = q => q.at.reduce((x, [s, v]) => x + v * (rank[s.r] * 100 + s.t.filter(t => t === 1).length * 10 + s.x.filter(Boolean).length * 3 + s.P + s.S), 0) / q.n;
  // Trúng: có thêm dòng cần, và cách tốt nhất từ đó là đi tiếp chứ không phải đập lại. Đập lại từ đầu thì không tính là "mất dòng".
  const again = a => !a || a.hub || /^(alt|scour|base)$/.test(a.id), good = (a, s) => { let hit = 0, lose = 0; a.to.forEach((j, x) => { const z = F.S[j]; if (!again(a) && z.t.some((v, i) => v !== 1 && s.t[i] === 1)) lose += a.p[x]; else if (z.t.some((v, i) => v === 1 && s.t[i] !== 1) && (j === F.end || !again(F.A[j][sol.pol[j]]))) hit += a.p[x]; }); return { hit, lose }; };
  return [...by.values()].map(q => ({ ...q, when: about(q.at, q.n, F), deep: /^(scour|base)$/.test(q.a.id) ? 1e4 : deep(q) + (q.a.kit ? 9 : 0), ...good(q.a, q.s) })).sort((a, b) => a.deep - b.deep);
}
/** Nét chung của những lúc dùng một thao tác. need: chỉ số dòng luôn đã có, miss: luôn chưa có. P, S: khoảng số dòng thừa mỗi bên. */
function about(at, n, F) {
  const L = at.filter(([, v]) => v > n * 0.03), S = L.length ? L : at, r = new Set(S.map(([s]) => s.r)), all = f => S.every(([s]) => f(s)), lo = q => Math.min(...S.map(([s]) => s[q])), hi = q => Math.max(...S.map(([s]) => s[q]));
  const hits = S.map(([s]) => s.t.filter(v => v === 1).length);
  return { hits: [Math.min(...hits), Math.max(...hits)], r: r.size === 1 ? [...r][0] : r.has('R') ? 'R' : 'M', mixed: r.size > 1, need: F.goal.map((_, i) => i).filter(i => all(s => s.t[i] === 1)), miss: F.goal.map((_, i) => i).filter(i => all(s => s.t[i] !== 1)), stuck: F.goal.map((_, i) => i).filter(i => all(s => s.t[i] === 2)), help: F.helpers.map((_, i) => i).filter(i => all(s => s.x[i])), P: [lo('P'), hi('P')], S: [lo('S'), hi('S')] };
}
/** Món đồ thật (trạng thái của parse.js) nằm ở đâu trên bản đồ: còn phải tốn bao nhiêu, bước kế tiếp là gì. */
export function locate(F, sol, st) {
  if (st.mods.some(m => m.fr)) return { no: 'fractured' }; const s = F.empty(st.r); let junk = 0;
  for (const m of st.mods) { if (m.cr) { s.c = 1; continue; } const e = F.byMod ??= new Map([...F.cls.keys()].map(x => [x.m, x])), c = F.cls.get(e.get(m.m)); if (m.de) s.d = 1;
    if (c?.[0] === 'h') s.t[+c.slice(1)] = 1; else if (c?.[0] === 'b' && F.side[+c.slice(1)] === m.s) s.t[+c.slice(1)] = 2; else if (c?.[0] === 'x') s.x[+c.slice(1)] = 1; else { s[m.s]++; junk++; } }
  if (F.done(s)) return { s, done: true, left: 0 }; const i = F.idx.get(F.key(s)); if (i === undefined || !(sol.pol[i] >= 0)) return { s, no: 'unknown' };
  return { s, left: sol.V[i], a: F.A[i][sol.pol[i]], save: sol.V[F.start] - sol.V[i], junk, crafted: st.mods.some(m => m.cr) };
}
