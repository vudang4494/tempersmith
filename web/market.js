// Chợ Currency Exchange theo dữ liệu công khai của GGG (pathofexile.com/developer/docs/reference#currencyexchange): mỗi giờ một file, ai cũng đọc được.
// Mỗi dòng là một cặp hàng đã đổi trong giờ đó: bao nhiêu món, còn bao nhiêu món đang xếp hàng. Từ đó app giải ra giá, xu hướng, và nên đổi lấy orb nào.
export const FEED = 'https://web.poecdn.com/api/currency-exchange', HOUR = 3600, KEEP = 48;
/** File do .github/workflows/prices.yml gom sẵn 48 giờ gần nhất, để mở app lần đầu không phải tải 48 lần. */
export const MARKET_FILE = 'https://raw.githubusercontent.com/vudang4494/tempersmith/prices/market.json';
export const COINS = { poe2: ['Exalted Orb', 'Divine Orb', 'Chaos Orb'], poe1: ['Chaos Orb', 'Divine Orb'] };
export const feedUrl = (g, t) => `${FEED}${g === 'poe2' ? '/poe2' : ''}/${t}`;
const REC = 6; // món A, món B, số A đã đổi, số B đã đổi, số A đang xếp hàng, số B đang xếp hàng

export const emptyMarket = league => ({ league, names: [], h: {}, d: {}, ids: {} });
/** Đọc file một giờ của GGG vào M, chỉ giữ league đang chơi. Trả về các mã món chưa biết tên. */
export function take(M, t, json, name = () => null) {
  const at = new Map(M.names.map((n, i) => [n, i])), no = n => { if (!at.has(n)) { at.set(n, M.names.length); M.names.push(n); } return at.get(n); }, out = [], lost = new Set();
  for (const m of json.markets || []) {
    const [a, b] = m.market_pair || []; if (!a || !b) continue; for (const x of [a, b]) if (!M.ids[x]) { const n = name(x); if (n) M.ids[x] = n; else if (m.league === M.league) lost.add(x); }
    if (m.league !== M.league) continue; const A = M.ids[a], B = M.ids[b], va = m.volume_traded?.[a] || 0, vb = m.volume_traded?.[b] || 0, sa = m.highest_stock?.[a] || 0, sb = m.highest_stock?.[b] || 0;
    if (A && B && A !== B && (va && vb || sa || sb)) out.push(no(A), no(B), va && vb ? va : 0, va && vb ? vb : 0, sa, sb);
  }
  M.h[t] = out; for (const k of Object.keys(M.h)) if (+k <= t - KEEP * HOUR) delete M.h[k]; return lost;
}
/** Giờ mới nhất đã có, và các giờ còn thiếu tính tới lúc này (giờ đang chạy thì GGG chưa công bố). */
export const lastHour = M => Math.max(0, ...Object.keys(M?.h || {}).map(Number));
export function missing(M, now = Date.now() / 1000, most = KEEP) { const end = Math.floor(now / HOUR) * HOUR - HOUR, out = []; for (let t = end; t > end - most * HOUR; t -= HOUR) if (!M.h[t]) out.push(t); return out; }

const middle = L => { L.sort((x, y) => x[0] - y[0]); let all = 0, c = 0; for (const x of L) all += x[1]; for (const x of L) { c += x[1]; if (c >= all / 2) return x[0]; } return null; };
/** Giá mọi món quy về một orb, từ các lần đổi trong những giờ cho trước. Trung vị có trọng số: một người đổi hớ không kéo lệch cả bảng. */
export function solve(M, hours, unit, { now = Math.max(...hours) + HOUR, half = 2 } = {}) {
  const E = new Map(), add = (k, o) => { const L = E.get(k); if (L) L.push(o); else E.set(k, [o]); }, u = M.names.indexOf(unit); if (u < 0) return new Map();
  for (const t of hours) { const L = M.h[t]; if (!L) continue; const w = 2 ** ((t + HOUR - now) / HOUR / half); for (let i = 0; i < L.length; i += REC) { const va = L[i + 2], vb = L[i + 3]; if (!va) continue; const r = Math.log(vb / va); add(L[i], [L[i + 1], r, vb, w]); add(L[i + 1], [L[i], -r, va, w]); } }
  const p = new Map([[u, 0]]); // ln giá
  for (let n = 0; n < 30; n++) { let moved = 0; for (const [k, L] of E) { if (k === u) continue; const xs = []; for (const [j, r, v, w] of L) { const q = p.get(j); if (q != null) xs.push([q + r, w * Math.sqrt(Math.min(1e6, v * Math.exp(q)))]); } if (!xs.length) continue; const x = middle(xs); moved = Math.max(moved, Math.abs(x - (p.get(k) ?? 99))); p.set(k, x); } if (moved < 1e-4) break; }
  return new Map([...p].map(([k, x]) => [M.names[k], Math.exp(x)]));
}
const memo = new WeakMap(), hoursOf = M => Object.keys(M.h).map(Number).sort((a, b) => a - b);
/** Cả chợ, đã giải: giá, số món đổi trong 24 giờ, số giờ có người đổi, so với hôm trước, và từng cách đổi. Nhớ lại tới khi có giờ mới. */
export function board(M, g) {
  const T = hoursOf(M), end = T[T.length - 1], key = `${end}|${T.length}`, old = memo.get(M); if (old?.key === key) return old.v; if (!end) return null;
  const coins = COINS[g], unit = coins[0], day = T.filter(t => t > end - 24 * HOUR), P = solve(M, T, unit), D = solve(M, day, unit, { half: 48 }), was = solve(M, T.filter(t => t <= end - 20 * HOUR && t > end - 32 * HOUR), unit, { half: 12 }), rates = new Map(day.map(t => [t, solve(M, T.filter(x => x <= t && x > t - 8 * HOUR), unit, { now: t + HOUR, half: 2 })]));
  const S = new Map(), of = n => { let s = S.get(n); if (!s) S.set(n, s = { n: 0, on: new Set(), early: new Set(), via: new Map() }); return s; }, coin = n => coins.includes(n);
  const deal = (item, cur, vi, vc, stock, t) => { let v = of(item).via.get(cur); if (!v) of(item).via.set(cur, v = { cur, n: 0, L: [], stock: 0, wait: 0 }); v.stock = stock; if (vi) { const r = rates.get(t)?.get(cur); if (r) { v.n += vi; v.L.push([Math.log(vc / vi * r), Math.sqrt(vi), t, vc / vi]); } } };
  for (const t of T) { const L = M.h[t], today = t > end - 24 * HOUR; for (let i = 0; i < L.length; i += REC) { const A = M.names[L[i]], B = M.names[L[i + 1]], va = L[i + 2], vb = L[i + 3]; for (const [x, v] of [[A, va], [B, vb]]) if (v) { const s = of(x); if (today) { s.n += v; s.on.add(t); } else if (t <= end - 20 * HOUR) s.early.add(t); } if (!today) continue; if (coin(B)) deal(A, B, va, vb, L[i + 4], t); if (coin(A) && (!coin(B) || coins.indexOf(A) < coins.indexOf(B))) deal(B, A, vb, va, L[i + 5], t); } }
  const out = {}; for (const [n, s] of S) { const p = P.get(n); if (!(p > 0)) continue; const q = was.get(n), via = [...s.via.values()].filter(v => v.L.length).map(v => ({ cur: v.cur, p: Math.exp(middle(v.L)), each: Math.exp(middle(v.L.map(x => [Math.log(x[3]), x[1]]))), n: v.n, hours: v.L.length, stock: v.stock, at: new Map(v.L.map(x => [x[2], x[0]])) })).sort((x, y) => y.n * y.p - x.n * x.p); out[n] = { p, day: D.get(n) || null, n: s.n, hours: s.on.size, was: q > 0 && s.on.size >= 3 && s.early.size >= 2 ? q : null, via }; }
  const v = { at: end + HOUR, unit, divine: P.get('Divine Orb') || 0, dayDivine: D.get('Divine Orb') || 0, items: out }; memo.set(M, { key, v }); return v;
}
/** Bán (hay mua) món này bằng orb nào thì lợi hơn cách đa số đang dùng. Chỉ nói khi cách kia có người đổi ở ít nhất 4 giờ khác nhau trong ngày và hơn ít nhất 10%.
 *  Thử lại trên 48 giờ thật của Hardcore PoE2: 6 giờ sau vẫn lợi hơn ở 9 trên 10 lần bán và 8 trên 10 lần mua (ci/market.mjs check). */
export function route(x, side = 'sell', { hours = 4, over = side === 'sell' ? 1.1 : 1.2 } = {}) {
  const V = x?.via || []; if (V.length < 2) return null; const main = V[0], good = V.filter(v => v !== main && v.hours >= hours), best = good.sort((a, b) => side === 'sell' ? b.p - a.p : a.p - b.p)[0]; if (!best || main.hours < hours) return null;
  const gain = side === 'sell' ? best.p / main.p : main.p / best.p; if (!(gain >= over)) return null;
  let both = 0, won = 0; for (const [t, a] of best.at) { const b = main.at.get(t); if (b == null) continue; both++; if (side === 'sell' ? a > b : a < b) won++; } if (both < 3 || won / both < 0.6) return null; // chỉ một hai giờ lệch giá thì chưa nói lên gì
  return { side, main, best, gain, both, won, sure: best.hours >= 8 && best.n >= 15 && gain <= 3 && both >= 4 && won / both >= 0.75, days: side === 'sell' ? best.stock / Math.max(1, best.n) : 0 };
}
/** Các chỗ đáng đổi khác số đông nhất lúc này. Hàng xếp chờ quá lâu thì không tính là lợi. */
export function routes(B, side = 'sell', { least = 1, days = 1.5 } = {}) {
  const out = []; for (const [n, x] of Object.entries(B?.items || {})) { const r = route(x, side); if (!r || r.main.p < least || r.days > days) continue; out.push({ n, ...r, each: Math.abs(r.best.p - r.main.p) }); }
  return out.sort((a, b) => b.each * Math.min(b.best.n, 20) - a.each * Math.min(a.best.n, 20));
}
/** Cách đặt lệnh dễ đọc: bao nhiêu món đổi bao nhiêu orb. */
export function deal(each) { if (each >= 1) { const r = Math.round(each); if (Math.abs(r / each - 1) < 0.08) return [1, r]; for (const k of [2, 3, 4, 5]) if (Math.abs(Math.round(each * k) / k / each - 1) < 0.04) return [k, Math.round(each * k)]; return [1, Math.round(each)]; } const r = Math.max(1, Math.round(1 / each)); if (Math.abs(1 / r / each - 1) < 0.08) return [r, 1]; for (const k of [2, 3, 4, 5]) if (Math.abs(k / Math.round(k / each) / each - 1) < 0.04) return [Math.round(k / each), k]; return [r, 1]; }
/** Đè giá chính thức lên bảng giá cũ. Món không ai đổi trong 48 giờ thì giữ nguyên bảng cũ. */
export function overlay(snap, M, g) {
  if (!M || M.league !== snap.league) return snap; const B = board(M, g); if (!B || Object.keys(B.items).length < 10 || !(B.divine > 0)) return snap; const at = new Date(B.at * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'; if (!(at >= snap.date)) return snap;
  const p = { ...snap.p }, vol = {}; for (const [n, x] of Object.entries(B.items)) { p[n] = +x.p.toPrecision(4); vol[n] = x.n; } p[B.unit] = 1;
  return { ...snap, p, vol, divine: +B.divine.toFixed(2), date: at, official: true, guess: (snap.guess || []).filter(n => !B.items[n]) };
}
const names = new WeakMap(), indexOf = (M, n) => { let m = names.get(M); if (!m || m.size !== M.names.length) names.set(M, m = new Map(M.names.map((x, i) => [x, i]))); return m.get(n); };
/** Giá từng ngày của một món, kèm tỉ giá Divine hôm đó, ngày cũ trước, cuối cùng là lúc này. Ngày không ai đổi thì bỏ qua. */
export function past(M, g, n) {
  const B = board(M, g), i = indexOf(M, n), d = indexOf(M, 'Divine Orb'), out = []; for (const [day, P] of Object.entries(M.d || {}).sort()) { const p = n === B.unit ? 1 : P[i], v = P[d]; if (p > 0 && v > 0) out.push({ at: Date.parse(`${day}T12:00:00Z`) / 1000, p, divine: v }); }
  const x = n === B.unit ? { p: 1 } : B.items[n]; if (x?.p > 0) out.push({ at: B.at, p: x.p, divine: B.divine, now: true }); return out;
}
/** Giá trung bình 24 giờ qua so với khoảng days ngày trước, tính bằng Divine để không lẫn phần orb nhỏ mất giá. Mốc cũ lấy hai ngày liền nhau, vì một ngày lẻ hay bị một lần đổi hớ kéo lệch. */
export function moved(M, g, n, days = 3) {
  const B = board(M, g), x = B?.items[n]; if (!x?.day || !B.dayDivine) return null; const was = past(M, g, n).filter(q => !q.now && B.at - q.at >= (days - 0.5) * 86400 && B.at - q.at < (days + 1.5) * 86400); if (was.length < 2) return null;
  const ref = Math.exp(was.reduce((a, q) => a + Math.log(q.p / q.divine), 0) / was.length), day = x.day / B.dayDivine / ref, now = x.p / B.divine / ref; if ((day - 1) * (now - 1) <= 0) return 1; return day > 1 ? Math.min(day, now) : Math.max(day, now); // vừa tăng vọt rồi rớt lại thì không tính là đang lên
}
