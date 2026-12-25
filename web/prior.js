// Thử món hứa hẹn nhất trước. Bảng web/prior/*.json ghi lợi ích của từng Unique, rune và notable trên vài chục build mẫu khác hẳn nhau (ci/make-prior.mjs).
// Vài chục món dò đường cho biết nhân vật này giống pha trộn nào của các build mẫu, từ đó đoán được món nào đáng thử tiếp.
// Đoán chỉ quyết định thứ tự thử. Con số hiện ra luôn là số Path of Building tính thật, và mọi món còn lại vẫn được thử sau.
import { gain } from './plan.js';
/** Tên gọn của một lần thử, giống nhau ở mọi nhân vật. Hai ô nhẫn tính chung. */
export const keyOf = j => j.kind === 'anoint' ? `a|${j.name}` : j.kind === 'rune' ? `r|${j.name}|${j.slot}` : `u|${j.u.name}|${j.v?.i || 0}|${j.try.slot.replace(/^Ring \d$/, 'Ring')}`;
/** Lợi ích ghi trong bảng: phần trăm nhân 2 (thang logarit), chặn hai đầu để một món quá lệch không kéo cả phép đoán. */
export const cell = (r, b) => { const g = gain(r, b), q = v => Math.max(-60, Math.min(100, Math.round(v * 200))); return [q(g.dmg), q(g.tough)]; };
function solve(A, b) {
  const n = b.length; for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; for (let j = i + 1; j < n; j++) { const f = A[j][i] / A[i][i]; if (!f) continue; for (let k = i; k < n; k++) A[j][k] -= f * A[i][k]; b[j] -= f * b[i]; } }
  for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) b[i] -= A[i][k] * b[k]; b[i] /= A[i][i]; } return b;
}
const LAM = 1500, ONE = 8;
export class Guess {
  /** table: { refs, k: { khoá: [damage, độ trâu, ...] } }. keys: các khoá thử được trên nhân vật này. */
  constructor(table, keys) {
    this.n = table.refs; this.K = keys.filter(k => table.k[k]); this.seen = new Map(); const clip = v => Math.max(-60, Math.min(100, v));
    this.M = this.K.map(k => { const v = table.k[k], one = q => { const L = Array.from({ length: this.n }, (_, r) => v[r * 2 + q] == null ? null : clip(v[r * 2 + q])), ok = L.filter(x => x != null), mu = ok.reduce((a, x) => a + x, 0) / Math.max(1, ok.length); return { mu, c: Float64Array.from(L, x => x == null ? 0 : x - mu) }; }; return [one(0), one(1)]; });
  }
  /** Các món dò đường: món nào làm các build mẫu khác nhau rõ nhất, bỏ dần phần đã biết từ món trước. */
  probes(n) {
    const V = this.M.map(m => Float64Array.from([...m[0].c, ...m[1].c])), left = new Set(V.keys()), out = [];
    while (out.length < n && left.size) { let b = -1, top = -1; for (const i of left) { let q = 0; for (const x of V[i]) q += x * x; if (q > top) { top = q; b = i; } } out.push(this.K[b]); left.delete(b); const v = V[b].slice(), size = top + 400; for (const i of left) { const u = V[i]; let d = 0; for (let a = 0; a < u.length; a++) d += u[a] * v[a]; d /= size; if (d) for (let a = 0; a < u.length; a++) u[a] -= d * v[a]; } } return out;
  }
  /** Món không mặc được trên nhân vật này: bỏ khỏi danh sách. */
  drop(key) { const i = this.K.indexOf(key); if (i >= 0) this.seen.set(i, null); }
  tell(key, y) { const i = this.K.indexOf(key); if (i >= 0) this.seen.set(i, y); }
  /** Điểm đoán của một khoá, sau lần next gần nhất. Món không có trong bảng thì thử sớm. */
  rank(k) { return this.score?.get(k) ?? (this.K.includes(k) ? -1e9 : 1e9); }
  /** Phần đầu danh sách của một loại (u: Unique), theo điểm đoán. Kiểm bằng cách bỏ từng build mẫu ra: 40% đầu có 97% của 30 món Unique tốt nhất. */
  head(kind, part) { const L = this.K.filter(k => k[0] === kind).sort((a, b) => this.rank(b) - this.rank(a)); return new Set(L.slice(0, Math.ceil(L.length * part))); }
  /** n món chưa thử hứa hẹn nhất. weigh(khoá, damage, độ trâu): điểm để xếp. */
  next(n, weigh) {
    const W = [0, 1].map(q => { const m = this.n + 1, A = Array.from({ length: m }, () => Array(m).fill(0)), b = Array(m).fill(0); for (const [i, y] of this.seen) { if (!y) continue; const c = this.M[i][q].c, e = y[q] - this.M[i][q].mu, x = [...c, ONE]; for (let a = 0; a < m; a++) if (x[a]) { b[a] += x[a] * e; for (let k = 0; k < m; k++) A[a][k] += x[a] * x[k]; } } for (let a = 0; a < m; a++) A[a][a] += LAM; return solve(A, b); });
    const say = (i, q) => { const m = this.M[i][q], w = W[q]; let s = m.mu + ONE * w[this.n]; for (let r = 0; r < this.n; r++) s += w[r] * m.c[r]; return s; };
    const all = this.K.map((k, i) => [k, weigh(k, say(i, 0), say(i, 1)), i]); this.score = new Map(all); return all.filter(x => !this.seen.has(x[2])).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]);
  }
}
