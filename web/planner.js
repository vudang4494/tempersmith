// Mô phỏng trọn quy trình craft từ base trắng.
import { rngFrom, slack } from './core.js';

/** Một lần craft trọn vẹn. floor: giá trị thật của việc làm lại từ đầu; thấp hơn mức này thì bỏ món đang làm. */
function run(ctx, rng, floor, tally, capCost) {
  const rules = ctx.game.rules; let cost = 0, tries = 0, st = null;
  for (let guard = 0; guard < 400; guard++) {
    if (!st) {
      if (tries && cost > capCost) return null;
      const x = rules.newItem(ctx, rng); if (!x) return null; cost += x.cost; tries += x.tries; st = x.st;
    }
    const a = ctx.actions(st).find(x => x.priced && !x.all), go = a && a.net > 0.05 ? a : null, stop = st.r === 'R' ? ctx.sum(st) : -1e9;
    if (Math.max(go ? go.q : -1e9, stop) < floor) { st = null; continue; }
    if (!go) { if (st.r !== 'R') { st = null; continue; } break; }
    if (st.r === 'R' && cost + a.cost > capCost) break; // hết ngân sách: dừng ở món đang có
    if (tally) { const key = `${st.r}${st.mods.length}`; if (!tally.has(key)) tally.set(key, new Map()); const t = tally.get(key), q = t.get(a.id) || { a, c: 0 }; q.c++; t.set(a.id, q); }
    cost += a.cost; st = a.run(rng);
  }
  return st && { cost, tries, score: ctx.sum(st), st };
}

/** Từ món đang có, làm theo app tới khi nên dừng: tốn bao nhiêu, được mấy dòng tốt, và nếu bước đầu trượt thì sao. */
export function route(ctx, st, runs = 60, seed = 11, fresh = ctx.fresh) {
  const rng = rngFrom(seed), first = ctx.best(st), good = s => s.mods.filter(m => m.sc >= ctx.goodSc).length, useful = s => s.mods.filter(m => m.sc >= ctx.goodSc * 0.45).length; if (!first || first.all) return null;
  const before = useful(st), res = [], miss = { go: 0, stop: 0, drop: 0 }; let missed = 0, dropped = 0;
  for (let i = 0; i < runs; i++) {
    let s = st, cost = 0, steps = 0;
    for (; steps < 12; steps++) {
      const a = ctx.best(s), stop = s.r === 'R' ? ctx.sum(s) : -1e9, here = Math.max(a ? a.q : -1e9, stop), dead = s.r !== 'N' && here < fresh - slack(good(s));
      if (steps === 1 && useful(s) <= before) { missed++; miss[dead ? 'drop' : a ? 'go' : 'stop']++; }
      if (dead) { dropped++; break; } if (!a || a.all) break;
      cost += a.cost; s = a.run(rng);
    }
    res.push({ cost, good: good(s), net: ctx.sum(s) - ctx.lambda * cost });
  }
  const mid = f => { const v = res.map(f).sort((a, b) => a - b); return v[v.length >> 1]; }, next = missed ? Object.entries(miss).sort((a, b) => b[1] - a[1])[0][0] : null;
  return { net: res.reduce((a, r) => a + r.net, 0) / runs, score: mid(r => r.net + ctx.lambda * r.cost), cost: mid(r => r.cost), good: mid(r => r.good), best: Math.max(...res.map(r => r.good)), drop: dropped / runs, missP: missed / runs, miss: next };
}

/** Giá trị của "làm món mới" (điểm cuối trừ chi phí), đo bằng mô phỏng không bỏ giữa chừng.
 *  Không vượt giá trị tính bằng công thức, vì món đang làm cũng được định giá bằng công thức đó. */
export function restartValue(ctx) {
  return ctx.restartMemo ??= (() => {
    const rng = rngFrom(5); let s = 0, n = 0;
    for (let i = 0; i < 80; i++) { const r = run(ctx, rng, -1e8, null, ctx.ch.budget * 1.5); if (r) { s += r.score - ctx.lambda * r.cost; n++; } }
    return n ? Math.min(s / n, ctx.game.rules.start(ctx).W) : -1e8;
  })();
}

/** Mô phỏng trọn quy trình từ base trắng tới khi nên dừng. */
export function simulate(ctx, runs = 200, seed = 3) {
  const rng = rngFrom(seed), res = [], tally = new Map(), floor = restartValue(ctx);
  for (let i = 0; i < runs; i++) { const r = run(ctx, rng, floor, tally, ctx.ch.budget * 1.5); if (r) res.push(r); }
  if (!res.length) return null;
  const q = (f, p) => { const v = res.map(f).sort((a, b) => a - b); return v[Math.min(v.length - 1, Math.floor(p * v.length))]; };
  const freq = new Map(); for (const r of res) for (const m of r.st.mods) if (m.sc >= ctx.goodSc) { const k = m.g + m.s, x = freq.get(k) || { m, c: 0 }; x.c++; freq.set(k, x); }
  const total = t => [...t.values()].reduce((s, y) => s + y.c, 0);
  return { runs: res.length, all: res.map(r => ({ st: r.st, cost: r.cost, score: r.score })), cost: { p25: q(r => r.cost, 0.25), p50: q(r => r.cost, 0.5), p90: q(r => r.cost, 0.9) }, score: { p10: q(r => r.score, 0.1), p50: q(r => r.score, 0.5), p90: q(r => r.score, 0.9) },
    tries: res.reduce((a, r) => a + r.tries, 0) / res.length, typical: res.sort((a, b) => a.score - b.score)[res.length >> 1].st,
    freq: [...freq.values()].sort((a, b) => b.c - a.c).slice(0, 8).map(x => ({ m: x.m, p: x.c / res.length })),
    stages: [...tally.entries()].sort().map(([k, t]) => ({ r: k[0], n: +k.slice(1), list: [...t.values()].sort((a, b) => b.c - a.c).slice(0, 3).map(x => ({ a: x.a, p: x.c / total(t) })) })), start: ctx.game.rules.start(ctx) };
}

/** Bước Magic của PoE2. first: ra dòng này thì đáng thêm Augmentation. both: sau Augmentation, giữ khi cả hai dòng nằm trong đây.
 *  fit: luật "cả hai trong danh sách" trùng với quyết định tính chính xác bao nhiêu phần. */
export function keepList(ctx) {
  const rules = ctx.game.rules, s = rules.start(ctx), M0 = { r: 'M', mods: [] }, first = ctx.dist(M0, { min: s.m1 }).list.filter(e => { const st = ctx.with(M0, e); return Math.max(ctx.value(st), rules.afterAug(ctx, st)) > s.W; });
  const pairs = []; for (const a of first) { const st = ctx.with(M0, a); for (const b of ctx.dist(st, { min: s.m2 }).list) pairs.push({ lo: Math.min(a.sc, b.sc), w: a.w * b.w, ok: ctx.value(ctx.with(st, b)) >= s.W }); }
  const total = pairs.reduce((x, q) => x + q.w, 0); let cut = 0, fit = -1;
  for (const t of new Set(first.map(e => e.sc))) { const f = pairs.reduce((x, q) => x + (q.lo >= t === q.ok ? q.w : 0), 0) / (total || 1); if (f > fit) { fit = f; cut = t; } }
  const fams = L => { const m = new Map(); for (const e of L) if (!m.has(e.f) || m.get(e.f).l > e.l) m.set(e.f, e); return [...m.values()].sort((a, b) => b.sc - a.sc); };
  return { first: fams(first), both: fams(ctx.normal.filter(e => e.sc >= cut)), fit };
}
