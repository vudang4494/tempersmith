// Craft trên món đồ thật: món là danh sách mod thật, mỗi nhát rút một dòng từ pool theo tỉ lệ, trùng nhóm thì không ra.
// Viết tách khỏi solve.js (bên đó chỉ đếm tình trạng), nên hai bên đối chứng được với nhau: xem test/craft-sim.mjs.
import { fam } from './families.js';
import { FOSSIL } from './rules-poe1.js';
import { fail } from './words.js';

const only = q => q && q !== 'PS' ? q : null;
/** Người thợ cho một mô hình Force. rng: hàm trả số ngẫu nhiên 0..1. Món đồ: { r, L: [{ e }], meta: dòng craft tạm, d: đã dùng xương }. */
export class Smith {
  constructor(F, rng) { Object.assign(this, { F, rng, pool: F.pool }); this.sum = []; let c = 0; for (const e of F.pool) this.sum.push(c += e.w); this.total = c; }
  blank(r = 'N') { return { r, L: [], meta: [] }; }
  room(it, s) { const cap = it.r === 'R' ? this.F.cap : this.F.magic; return cap[s] - it.L.filter(m => m.e.s === s).length - it.meta.filter(x => x === s).length; }
  pick(L) { return L[Math.floor(this.rng() * L.length)]; }
  /** Rút một dòng. has: phải có đủ điều kiện về tag; mul: hệ số nhân của fossil; src: pool khác; min: item level tối thiểu của dòng. */
  draw(it, { has, mul, src = this.pool, side = null, min = 0 } = {}) {
    const mine = new Set(it.L.flatMap(m => fam(m.e))), ok = e => this.room(it, e.s) > 0 && (!side || e.s === side) && !fam(e).some(x => mine.has(x));
    if (!has && !mul && src === this.pool && !side && !min) for (let g = 0; g < 200; g++) { const x = this.rng() * this.total; let a = 0, b = this.sum.length - 1; while (a < b) { const k = a + b >> 1; if (this.sum[k] > x) b = k; else a = k + 1; } if (ok(this.pool[a])) return this.pool[a]; } // rút thẳng, trúng dòng không hợp lệ thì rút lại
    const best = {}; if (min) for (const e of src) best[e.f] = Math.max(best[e.f] || 0, e.l);
    let T = 0; const C = []; for (const e of src) { const k = e.m.k || []; if (!ok(e) || has && !has(k) || min && !(e.l >= min || best[e.f] < min && e.l === best[e.f])) continue; const w = e.w * (mul ? mul(k) : 1); if (w > 0) { T += w; C.push([e, w]); } }
    if (!T) return null; let x = this.rng() * T; for (const [e, w] of C) if ((x -= w) <= 0) return e; return C[C.length - 1][0];
  }
  add(it, o) { const e = this.draw(it, o); if (e) it.L.push({ e }); return e; }
  remove(it, side) { const C = it.L.filter(m => !side || m.e.s === side); if (C.length) it.L.splice(it.L.indexOf(this.pick(C)), 1); return it; }
  /** Tình trạng của món trên bản đồ của bộ giải. */
  state(it) {
    const F = this.F, s = F.empty(it.r); for (const m of it.L) { const c = F.cls.get(m.e) || 'o'; if (c[0] === 'h') s.t[+c[1]] = 1; else if (c[0] === 'b' && F.side[+c[1]] === m.e.s) s.t[+c[1]] = 2; else if (c[0] === 'x') s.x[+c[1]] = 1; else s[m.e.s]++; } if (it.d) s.d = 1; if (it.c) s.c = 1; return s;
  }
  rare(first, o) { const it = this.blank('R'), x = this.rng(), n = this.F.base.c === 'Jewel' ? x < 0.65 ? 3 : 4 : x < 8 / 12 ? 4 : x < 11 / 12 ? 5 : 6; if (first) first(it); while (it.L.length < n) if (!this.add(it, o)) break; return it; }
  /** Làm một thao tác của bộ giải. Trả về món mới, món cũ giữ nguyên. */
  strike(a, item) { const it = { ...item, L: [...item.L], meta: [] }; return this.F.poe2 ? this.two(a, it) : this.one(a, it); }
  one(a, it) {
    const [k, arg] = a.id.split(':'), F = this.F;
    if (k === 'alt') { const m = this.blank('M'); this.add(m); if (this.rng() < 0.5) this.add(m); return m; }
    if (k === 'aug' || k === 'ex') { this.add(it); return it; } if (k === 'regal') { it.r = 'R'; this.add(it); return it; }
    if (k === 'annul') return this.remove(it); if (k === 'scour') return this.blank(); if (k === 'chaos') return this.rare();
    if (k === 'harvest') return this.rare(i => this.add(i, { has: t => t.includes(arg) }));
    if (k === 'fossil') { const set = arg.split('+'); return this.rare(null, { mul: t => { let x = 1; for (const n of set) for (const q of t) x *= FOSSIL[n][q] ?? 1; return x; } }); }
    if (k === 'ess') { const id = F.game.data.essences.find(z => z.n === arg).m[F.cls1]; return this.rare(i => i.L.push({ e: this.pool.find(q => q.m.i === id) })); }
    if (k.startsWith('wipe')) { it.L = it.L.filter(m => m.e.s !== k[4]); return it; }
    if (k === 'add') return this.harvestAdd(a.kit, arg, it); throw fail(`chưa có thao tác ${a.id}`, `unknown crafting action ${a.id}`);
  }
  /** Harvest thêm một dòng theo loại rồi xoá một dòng khác. Khoá một phần thì các dòng được khoá bị chọn ngẫu nhiên, kể cả dòng mới: đó là trường hợp xấu nhất. */
  harvestAdd(kit, tag, it) {
    for (const s of 'PS') for (let i = 0; i < kit.need[s]; i++) it.meta.push(s);
    const ghost = (kit.help || []).map(i => ({ e: { g: this.F.helpers[i].f, s: '#' } })); it.L.push(...ghost); const e = this.draw(it, { has: t => t.includes(tag) && !kit.block.some(b => t.includes(b)) }); it.L = it.L.filter(m => !ghost.includes(m)); if (e) it.L.push({ e });
    const fresh = e && it.L[it.L.length - 1], safe = new Set(); for (const s of 'PS') if (kit.lock[s]) { const S = it.L.filter(m => m.e.s === s); for (let i = 0; i < kit.lock[s] && S.length; i++) safe.add(S.splice(Math.floor(this.rng() * S.length), 1)[0]); }
    const x = this.pick([...it.L.filter(m => m !== fresh && !safe.has(m)), ...it.meta]); if (x !== undefined && typeof x !== 'string') it.L.splice(it.L.indexOf(x), 1); it.meta = []; return it;
  }
  two(a, it) {
    const F = this.F, id = a.id, m = /^(trans|aug|regal|ex2|ex|chaos)(\d+)(PS|P|S)?$/.exec(id);
    if (m) { const min = +m[2], side = only(m[3]); if (m[1] === 'trans') { const i = this.blank('M'); this.add(i, { min }); return i; } if (m[1] === 'regal') it.r = 'R'; if (m[1] === 'chaos') { this.remove(it, side); this.add(it, { min }); return it; } this.add(it, { min, side }); if (m[1] === 'ex2') this.add(it, { min }); return it; }
    if (id === 'base') return this.blank(); const an = /^annul(PS|P|S)?$/.exec(id); if (an) return this.remove(it, only(an[1]));
    if (id.startsWith('ess:')) { const mod = F.game.data.essences.find(z => id === `ess:${z.n}`).m[F.base.c]; it.r = 'R'; it.L.push({ e: this.pool.find(q => q.m.i === mod) }); return it; }
    if (id.startsWith('sure:')) { this.remove(it, only(a.from)); it.L.push({ e: a.e }); it.c = 1; return it; }
    if (id.startsWith('bone:')) { // ba lựa chọn ở Well of Souls: lấy dòng cần, không có thì lấy dòng không vướng nhóm
      const min = /Ancient/.test(id) ? 40 : 0, first = this.draw(it, { src: F.desecPool, side: only(/(PS|P|S)$/.exec(id)[1]), min }); if (!first) return it; const C = [first]; while (C.length < 3) C.push(this.draw(it, { src: F.desecPool, side: first.s, min }));
      const s = this.state(it), rank = e => { const c = F.cls.get(e); return c[0] === 'h' && !s.t[+c[1]] ? 0 : c[0] === 'b' ? 2 : 1; }; C.sort((x, y) => rank(x) - rank(y)); it.L.push({ e: C[0] }); it.d = 1; return it; }
    if (id.startsWith('forge')) { const min = [0, 35, 50][+id[5]], s0 = this.state(it), miss = [...new Set(s0.t.map((v, i) => v === 1 ? null : F.side[i]).filter(Boolean))], mark = it.L.filter(q => miss.includes(q.e.s) && F.cls.get(q.e)[0] !== 'h'); it.L = it.L.filter(q => !mark.includes(q)); for (const q of mark) this.add(it, { min, side: q.e.s }); return F.done(this.state(it)) ? it : { ...this.blank(), failed: it }; } // rèn trượt thì món đã khoá, phải lấy base khác
    throw fail(`chưa có thao tác ${id}`, `unknown crafting action ${id}`);
  }
}

/** Cái đe: một món đang craft dở, số tiền đã tiêu và lời khuyên cho nhát kế tiếp. all: chi phí của các lần làm thử, đã xếp tăng dần. */
export class Anvil {
  constructor(F, sol, all, rng, item = null) { Object.assign(this, { F, sol, all, smith: new Smith(F, rng), first: item }); this.reset(); }
  reset(item = this.first) { this.first = item; Object.assign(this, { item: item || this.smith.blank(), spent: 0, waste: 0, n: 0, right: 0, log: [], last: null }); return this; }
  get state() { return this.smith.state(this.item); }
  get at() { return this.F.done(this.state) ? this.F.end : this.F.idx.get(this.F.key(this.state)) ?? -1; }
  get done() { return this.at === this.F.end; }
  /** Còn phải tốn trung bình bao nhiêu nữa. */
  get left() { const i = this.at; return i === this.F.end ? 0 : i >= 0 && this.sol.pol[i] >= 0 ? this.sol.V[i] : NaN; }
  value(i, a) { let v = a.cost; for (let x = 0; x < a.to.length; x++) { const j = a.to[x]; if (j !== this.F.end) { if (!(this.sol.pol[j] >= 0)) return Infinity; v += a.p[x] * this.sol.V[j]; } } return v; }
  /** Mọi thao tác làm được lúc này, rẻ nhất trước. extra: đắt hơn cách tốt nhất trung bình bao nhiêu. */
  moves() { const i = this.at; if (i < 0 || i === this.F.end) return []; const best = this.sol.V[i]; return this.F.A[i].map((a, k) => ({ a, best: k === this.sol.pol[i], extra: k === this.sol.pol[i] ? 0 : Math.max(0, this.value(i, a) - best) })).filter(m => Number.isFinite(m.extra)).sort((x, y) => y.best - x.best || x.extra - y.extra); }
  /** Xác suất của một thao tác: ra thêm dòng cần, mất dòng đang có, xong luôn. */
  odds(a) { const s = this.state; let hit = 0, lose = 0, end = 0; a.to.forEach((j, x) => { const z = this.F.S[j], got = z.t.some((v, i) => v === 1 && s.t[i] !== 1), lost = z.t.some((v, i) => v !== 1 && s.t[i] === 1); if (j === this.F.end) end += a.p[x]; if (got) hit += a.p[x]; if (lost) lose += a.p[x]; }); return { hit, lose, end }; }
  strike(m, keep = true) {
    const old = this.item, now = this.smith.strike(m.a, old); this.item = now; this.spent += m.a.cost; this.waste += m.extra; this.n++; if (m.best) this.right++;
    this.last = { a: m.a, extra: m.extra, added: now.L.filter(x => !old.L.includes(x)), lost: old.L.filter(x => !now.L.includes(x)), failed: now.failed }; if (keep) { this.log.unshift(this.last); this.log.length = Math.min(this.log.length, 40); } return this.last;
  }
  best() { return this.moves()[0]; }
  /** Tỉ lệ các lần làm thử tốn nhiều hơn mình: càng cao là càng may. Phần còn lại tính theo lần làm ở giữa, để lúc mới bắt đầu là đúng 50%. */
  luck() { const A = this.all, mean = A.reduce((a, x) => a + x, 0) / (A.length || 1), t = this.spent + (this.left || 0) * (A.length ? A[A.length >> 1] / mean : 1); let a = 0, b = A.length; while (a < b) { const k = a + b >> 1; if (A[k] < t) a = k + 1; else b = k; } return A.length ? 1 - a / A.length : 0.5; }
}
/** Món đồ thật (trạng thái của parse.js) thành món trên đe. null: có dòng mà mô hình không nhận. */
export function fromReal(F, st) {
  const by = new Map([...F.cls.keys()].map(e => [e.m, e])), L = []; let d = 0; if (st.mods.some(m => m.fr)) return null;
  for (const m of st.mods) { if (m.cr) continue; if (m.de) d = 1; L.push({ e: by.get(m.m) || { m: m.m, s: m.s, g: m.m.g, l: m.m.l, f: m.m.i, w: 0, T: 1, nT: 1 }, txt: m.txt }); } return { r: st.r, L, meta: [], d };
}
