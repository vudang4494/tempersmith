// Craft thử trên món đồ thật bằng web/craft.js theo đúng kế hoạch của web/solve.js, để đối chứng chi phí mà bộ giải tính ra.
import { rngFrom } from '../web/core.js';
import { Smith } from '../web/craft.js';
export function real(F, sol, runs, seed = 5) {
  const w = new Smith(F, rngFrom(seed)); let sum = 0, sq = 0, bad = 0;
  for (let r = 0; r < runs; r++) { let it = w.blank(), c = 0, g = 0; while (g++ < 2e6) { const s = w.state(it); if (F.done(s)) break; const i = F.idx.get(F.key(s)); if (i === undefined || sol.pol[i] < 0) { bad++; it = w.blank(); continue; } const a = F.A[i][sol.pol[i]]; c += a.cost; it = w.strike(a, it); } sum += c; sq += c * c; }
  const mean = sum / runs; return { mean, se: Math.sqrt((sq / runs - mean * mean) / runs), bad };
}
