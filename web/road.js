// Đường lên các bậc map: đang an toàn tới bậc nào, bậc kế tiếp phải mua gì và hết bao nhiêu.
// "An toàn" ở đây: map Rare của bậc đó gần như không có cái nào (dưới 2%) để boss giết nhân vật trong một đòn.
import { climb, endures, HITS } from './plan.js';
import { blows, levelOf, SPREAD } from './maps.js';

/** Cần chịu được mấy đòn boss ở map trắng thì map Rare mới an toàn, theo nhóm bậc 1-5, 6-10, 11 trở lên. Đo trên ba nhân vật với 288 map rút ngẫu nhiên mỗi người: 1,8 đến 2,5. Có số của đúng nhân vật thì dùng số đó. */
export const NEED = [2.1, 2.3, 2.4];
/** Từ các map đã đi thử: map xui nhất trong 50 map làm sức chịu đòn còn lại mấy phần, suy ra mức cần có. Cùng luật 2% với trang Map để hai trang không nói khác nhau. */
export const needOf = ratios => { const L = [...ratios].sort((a, b) => a - b), q = L[Math.floor(0.02 * L.length)]; return q > 0 ? Math.min(4, SPREAD / q) : null; };
export const band = t => t <= 5 ? 0 : t <= 10 ? 1 : 2, capOf = g => g === 'poe2' ? 15 : 16;
/** Từng bậc: chịu mấy đòn, cần mấy đòn, nấc mua rẻ nhất để đủ. bias: bộ đồ thật yếu hơn dự tính bao nhiêu lần (đã thử cả bộ trong Path of Building). */
export function road(good, base, foes, game, top, need = NEED, bias = {}) {
  const cap = capOf(game), end = blows(foes, levelOf(game, cap)), L = climb(good, base, end, top), out = [];
  let most = 0; for (let t = 1; t <= cap; t++) { const k = end[0] / blows(foes, levelOf(game, t))[0], n = Math.max(most, (need[band(t)] ?? NEED[band(t)]) / k) * k; most = n / k; const now = L[0].hits * k, ok = now >= n, step = ok ? null : L.find(x => x.hits * k >= n * (bias[t] || 1)) || null; out.push({ t, now, need: n, ok, k, cost: step ? step.cost : ok ? 0 : null, list: step ? step.list : [], best: L[L.length - 1].hits * k, most: L[L.length - 1] }); } return out;
}
/** Chịu mấy đòn boss của từng loại damage, từ chỉ số Path of Building. */
export const guard = (st, foes, game, t) => { const B = blows(foes, levelOf(game, t)); return HITS.map((h, i) => ({ t: h, n: st[`${h}MaximumHitTaken`] / B[i], blow: B[i], max: st[`${h}MaximumHitTaken`] })); };
export const weakest = L => L.reduce((a, x) => x.n < a.n ? x : a);
/** Thứ tự mua: việc kéo chỗ yếu nhất lên nhiều nhất trên mỗi đồng làm trước. hits0, hits1: số đòn boss trước và sau việc đó. */
export function arrange(list, base, foes, game, t, Pack) {
  const B = blows(foes, levelOf(game, t)), P = new Pack(base), rest = [...list], out = [], low = Q => -Math.log(endures(Q, B).reduce((a, x) => a + Math.max(0.01, x) ** -5, 0)) / 5;
  while (rest.length) { const n0 = low(P), hits0 = Math.min(...endures(P, B)), t0 = P.tough(); let best = null, top = -Infinity; for (const c of rest) { const Q = P.copy(); Q.list = []; Q.add(c); const v = (low(Q) - n0) / Math.max(0.5, c.cost); if (v > top) { top = v; best = c; } } P.add(best); rest.splice(rest.indexOf(best), 1); const tough = P.tough() - t0; out.push({ ...best, tough, sum: best.dmg + tough, hits0, hits1: Math.min(...endures(P, B)) }); } return out;
}
