// Từ lõi tính toán -> kế hoạch dễ hiểu: tuần tự từng dòng, và mô phỏng cả quy trình.
import { rngFrom } from './core.js';

export const GOOD = 8; // điểm tối thiểu để coi là "dòng tốt" (dòng hoàn hảo trung bình 16.7)

/** Kế hoạch cho món đồ hiện tại: dòng 3 dùng gì, dòng 4 dùng gì... Mỗi bước giả định ra kết quả tốt thường gặp nhất. */
export function linePlan(ctx, st, max = 6) {
  const steps = []; let cur = st;
  for (let i = 0; i < max; i++) {
    const a = ctx.best(cur); if (!a || a.all) { if (a && !steps.length) steps.push({ a, n: cur.mods.length }); break; }
    const good = a.p ? a.p(e => e.sc >= GOOD) : null, hits = topHits(ctx, a);
    steps.push({ a, n: cur.mods.length, good, hits, from: cur });
    let next = null, best = -1; const rng = rngFrom(11 + i);
    for (let k = 0; k < 60; k++) { const s = a.run(rng), v = ctx.value(s); if (v > best && (a.sure || s.mods.length >= cur.mods.length)) { if (k < 12 || v < best + 1) { best = v; next = s; } } }
    if (!next || ctx.sig(next) === ctx.sig(cur)) break;
    const had = new Set(cur.mods.map(m => m.id)); steps[steps.length - 1].adds = next.mods.filter(m => !had.has(m.id)); cur = next;
  }
  return { steps, end: cur };
}

/** Các dòng tốt dễ ra nhất của một hành động, gộp theo loại dòng. */
export function topHits(ctx, a, n = 4) {
  if (!a.p) return [];
  const fam = new Map(); for (const e of ctx.all) if (e.l <= ctx.ilvl && e.sc >= GOOD * 0.6 && !fam.has(e.f)) fam.set(e.f, e);
  return [...fam.values()].map(e => ({ e, p: a.p(x => x.f === e.f && x.sc >= GOOD * 0.6) })).filter(x => x.p > 0.002).sort((x, y) => y.p * y.e.sc - x.p * x.e.sc).slice(0, n);
}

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
  const freq = new Map(); for (const r of res) for (const m of r.st.mods) if (m.sc >= GOOD) { const k = m.g + m.s, x = freq.get(k) || { m, c: 0 }; x.c++; freq.set(k, x); }
  const total = t => [...t.values()].reduce((s, y) => s + y.c, 0);
  return { runs: res.length, cost: { p25: q(r => r.cost, 0.25), p50: q(r => r.cost, 0.5), p90: q(r => r.cost, 0.9) }, score: { p10: q(r => r.score, 0.1), p50: q(r => r.score, 0.5), p90: q(r => r.score, 0.9) },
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
