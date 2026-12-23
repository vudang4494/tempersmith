// Craft thử trên món đồ thật: món là danh sách mod thật, từng dòng rút từ pool, trùng nhóm thì rút lại. Viết độc lập với web/solve.js để đối chứng.
import { fam } from '../web/families.js';
import { rngFrom as R0 } from '../web/core.js';
import { FOSSIL } from '../web/rules-poe1.js';
export function real(F, sol, runs, seed = 5) {
  const rng = R0(seed), pool = F.pool, des = F.desecPool, cap = r => r === 'R' ? F.cap : F.magic;
  const cnt = (it, s) => it.L.filter(m => m.e.s === s).length, room = (it, s) => cap(it.r)[s] - cnt(it, s) - it.meta.filter(x => x === s).length;
  const draw = (it, f = () => true, mul = () => 1, src = pool, side = null, min = 0) => { const have = new Set(it.L.flatMap(m => fam(m.e))); const best = {}; if (min) for (const e of src) best[e.f] = Math.max(best[e.f] || 0, e.l);
    let T = 0; const C = []; for (const e of src) { if (room(it, e.s) <= 0 || side && e.s !== side || fam(e).some(x => have.has(x)) || !f(e.m.k || [])) continue; if (min && !(e.l >= min || best[e.f] < min && e.l === best[e.f])) continue; const w = e.w * mul(e.m.k || []); if (w > 0) { T += w; C.push([e, w]); } } if (!T) return null; let x = rng() * T; for (const [e, w] of C) if ((x -= w) <= 0) return e; return C[C.length - 1][0]; };
  const cum = []; { let c = 0; for (const e of pool) cum.push(c += e.w); } const slow = draw, TOT = cum[cum.length - 1];
  const fast = (it, f, mul, src = pool, side = null, min = 0) => { if (f || mul || src !== pool || side || min) return slow(it, f, mul, src, side, min); for (let g = 0; g < 200; g++) { const x = rng() * TOT; let a = 0, b = cum.length - 1; while (a < b) { const k = a + b >> 1; if (cum[k] > x) b = k; else a = k + 1; } const e = pool[a]; if (room(it, e.s) <= 0) continue; const F0 = fam(e); if (it.L.some(m => fam(m.e).some(q => F0.includes(q)))) continue; return e; } return slow(it); };
  const push = (it, e) => { if (e) it.L.push({ e }); return e; };
  const cls = it => { const s = F.empty(it.r); for (const m of it.L) { const c = F.cls.get(m.e); if (c[0] === 'h') s.t[+c[1]] = 1; else if (c[0] === 'b' && F.side[+c[1]] === m.e.s) s.t[+c[1]] = 2; else if (c[0] === 'x') s.x[+c[1]] = 1; else s[m.e.s]++; } if (it.d) s.d = 1; return s; };
  const rare = (first, f, mul) => { const it = { r: 'R', L: [], meta: [] }; let x = rng(), n = x < 8 / 12 ? 4 : x < 11 / 12 ? 5 : 6; if (first) first(it); while (it.L.length < n) if (!push(it, fast(it, f, mul))) break; return it; };
  const pick = L => L[Math.floor(rng() * L.length)];
  const act = { alt: () => { const it = { r: 'M', L: [], meta: [] }; push(it, fast(it)); if (rng() < 0.5) push(it, fast(it)); return it; }, aug: it => { push(it, fast(it)); return it; }, regal: it => { it.r = 'R'; push(it, fast(it)); return it; }, ex: it => { push(it, fast(it)); return it; }, annul: it => { it.L.splice(Math.floor(rng() * it.L.length), 1); return it; }, scour: () => ({ r: 'N', L: [], meta: [] }), chaos: () => rare() };
  const go = (a, it) => {
    if (act[a.id] && !F.poe2) return act[a.id](it); const p = a.id.split(':');
    if (p[0] === 'harvest') return rare(i => push(i, fast(i, k => k.includes(p[1])))); if (p[0] === 'fossil') { const set = p[1].split('+'); return rare(null, undefined, k => { let x = 1; for (const n of set) for (const t of k) x *= FOSSIL[n][t] ?? 1; return x; }); }
    if (p[0] === 'ess') { const e = pool.find(q => q.m.i === F.game.data.essences.find(z => a.id === `ess:${z.n}`).m[F.base.c]); if (F.poe2) { it.r = 'R'; push(it, e); return it; } return rare(i => push(i, e)); }
    if (a.id.startsWith('wipe')) { const t = a.id[4]; it.L = it.L.filter(m => m.e.s !== t); return it; }
    if (p[0] === 'add') { const k = a.kit; if (k.need.P) for (let i = 0; i < k.need.P; i++) it.meta.push('P'); for (let i = 0; i < k.need.S; i++) it.meta.push('S'); const ghost = (k.help || []).map(i => ({ e: { g: F.helpers[i].f, s: '#' } })); it.L.push(...ghost); const e = fast(it, t => t.includes(p[1]) && !k.block.some(b => t.includes(b))); it.L = it.L.filter(m => !ghost.includes(m)); push(it, e); const nw = it.L[it.L.length - 1];
      const safe = new Set(); for (const s of 'PS') if (k.lock[s]) { const S = it.L.filter(m => m.e.s === s); for (let i = 0; i < k.lock[s] && S.length; i++) safe.add(S.splice(Math.floor(rng() * S.length), 1)[0]); }
      const cand = [...it.L.filter(m => m !== nw && !safe.has(m)), ...it.meta]; const x = pick(cand); if (x !== undefined && typeof x !== 'string') it.L.splice(it.L.indexOf(x), 1); it.meta = []; return it; }
    // ---- PoE2 ----
    const m = /^(trans|aug|regal|ex2|ex|chaos)(\d+)(PS|P|S)?$/.exec(a.id), sd = q => q && q !== 'PS' ? q : null;
    if (m) { const min = +m[2], s = sd(m[3]); if (m[1] === 'trans') { const i = { r: 'M', L: [], meta: [] }; push(i, fast(i, undefined, undefined, pool, null, min)); return i; } if (m[1] === 'regal') it.r = 'R'; if (m[1] === 'chaos') { const c = it.L.filter(q => !s || q.e.s === s); it.L.splice(it.L.indexOf(pick(c)), 1); push(it, fast(it, undefined, undefined, pool, null, min)); return it; } push(it, fast(it, undefined, undefined, pool, s, min)); if (m[1] === 'ex2') push(it, fast(it, undefined, undefined, pool, null, min)); return it; }
    if (a.id === 'base') return { r: 'N', L: [], meta: [] }; const an = /^annul(PS|P|S)?$/.exec(a.id); if (an) { const s = sd(an[1]), c = it.L.filter(q => !s || q.e.s === s); it.L.splice(it.L.indexOf(pick(c)), 1); return it; }
    if (p[0] === 'bone') { const s = sd(/(PS|P|S)$/.exec(p[1])[1]), min = /Ancient/.test(p[1]) ? 40 : 0, first = fast(it, undefined, undefined, des, s, min), side = first.s, C = [first]; while (C.length < 3) C.push(fast(it, undefined, undefined, des, side, min)); const before = cls(it), rank = e => { const c = F.cls.get(e); return c[0] === 'h' && !before.t[+c[1]] ? 0 : c[0] === 'b' ? 2 : 1; }; C.sort((x, y) => rank(x) - rank(y)); push(it, C[0]); it.d = 1; return it; }
    if (p[0].startsWith('forge')) { const min = [0, 35, 50][+a.id[5]], s0 = cls(it), miss = [...new Set(s0.t.map((v, i) => v === 1 ? null : F.side[i]).filter(Boolean))]; const mark = it.L.filter(q => miss.includes(q.e.s) && F.cls.get(q.e)[0] !== 'h'); it.L = it.L.filter(q => !mark.includes(q)); for (const q of mark) push(it, fast(it, undefined, undefined, pool, q.e.s, min)); return F.done(cls(it)) ? it : { r: 'N', L: [], meta: [] }; }
    throw new Error('chưa viết ' + a.id);
  };
  let sum = 0, sq = 0, n = 0, bad = 0; for (let r = 0; r < runs; r++) { let it = { r: 'N', L: [], meta: [] }, c = 0, g = 0; while (g++ < 2e6) { const s = cls(it); if (F.done(s)) break; const i = F.idx.get(F.key(s)); if (i === undefined || sol.pol[i] < 0) { bad++; it = { r: 'N', L: [], meta: [] }; continue; } const a = F.A[i][sol.pol[i]]; c += a.cost; it = go(a, it); } sum += c; sq += c * c; n++; }
  const mean = sum / n; return { mean, se: Math.sqrt((sq / n - mean * mean) / n), bad };
}
