// Đường lên các bậc map: đang an toàn tới bậc nào, bậc kế tiếp phải mua gì và hết bao nhiêu.
// "An toàn" ở đây: map Rare của bậc đó gần như không có cái nào (dưới 2%) để boss giết nhân vật trong một đòn.
import { capOf as resCap, climb, endures, HITS, Pack } from './plan.js';
import { blows, levelOf, SPREAD } from './maps.js';
import { TYPES, foes as beasts, peaks } from './survive.js';

/** Cần chịu được mấy đòn boss ở map trắng thì map Rare mới an toàn, theo nhóm bậc 1-5, 6-10, 11 trở lên. Đo trên ba nhân vật với 288 map rút ngẫu nhiên mỗi người: 1,8 đến 2,5. Có số của đúng nhân vật thì dùng số đó. */
export const NEED = [2.1, 2.3, 2.4];
/** Từ các map đã đi thử: map xui nhất trong 50 map làm sức chịu đòn còn lại mấy phần, suy ra mức cần có. Cùng luật 2% với trang Map để hai trang không nói khác nhau. */
export const needOf = ratios => { const L = [...ratios].sort((a, b) => a - b), q = L[Math.floor(0.02 * L.length)]; return q > 0 ? Math.min(4, SPREAD / q) : null; };
export const band = t => t <= 5 ? 0 : t <= 10 ? 1 : 2, capOf = g => g === 'poe2' ? 15 : 16;
// ---------- Campaign ----------
/** Các chặng của campaign: boss cuối mỗi act và vài boss lớn giữa đường. [mã khu, thứ tự tên boss trong dữ liệu]. Level và tên lấy từ dữ liệu khu của game. */
export const ACTS = {
  poe1: [['1_1_7_2', 1], ['1_1_11_2', 1], ['1_2_14_3', 0], ['1_3_18_2', 1], ['1_4_6_3', 0], ['1_5_8', 0], ['2_6_15', 0], ['2_7_12_2', 0], ['2_8_13', 0], ['2_9_10_2', 0], ['2_10_6', 0]],
  poe2: [['G1_15', 1], ['G2_3', 0], ['G2_12', 0], ['G3_6_2', 0], ['G3_17', 0], ['G4_11_2', 0], ['G5_16', 0], ['G6_6_2', 0]],
};
const STORY = { poe1: /^[12]_\d+_/, poe2: /^G\d+_/ }, MAPS = { poe1: 68, poe2: 65 }, clean = (g, id, a) => !!a && !a.m && STORY[g].test(id) && !/Endless Ledge/.test(a.n);
/** Kháng bị trừ khi đã tới act này. PoE1 trừ 30% sau act 5 và 30% nữa sau act 10. PoE2 trừ 10% sau mỗi act. Cùng bảng với phần Configuration của Path of Building. */
export const penaltyAt = (game, act) => game === 'poe2' ? -10 * Math.min(6, act - 1) || 0 : act <= 5 ? 0 : act <= 10 ? -30 : -60;
/** Nhân vật đang ở act nào; 0 là đã xong campaign. Biết khu đang đứng thì theo khu, người chơi tự chọn thì theo đó, còn lại đoán theo level. */
export function actOf(game, D, ch) {
  const lv = ch.level || 1; if (lv >= MAPS[game] + 12) return 0; const id = ch.area?.id, a = D.areas[id]; if (a?.m) return 0; if (ch.area?.log && clean(game, id, a)) return a.a; if (ch.act != null) return ch.act; if (clean(game, id, a) && Math.abs(a.l - lv) <= 12) return a.a;
  if (lv >= MAPS[game]) return 0; const E = ACTS[game].map(([k]) => D.areas[k]); return (E.find(x => x.l >= lv - 1) || E[E.length - 1]).a;
}
/** Đòn phải chịu ở một chặng: mỗi loại damage lấy đòn mạnh hơn giữa boss và con Rare đánh đau nhất trong các khu tới chặng đó của act. */
function leg(game, D, [id, n]) {
  const a = D.areas[id], B = blows(D, a.l), who = [null, null, null, null, null], seen = new Set();
  for (const [k, x] of Object.entries(D.areas)) { if (!clean(game, k, x) || x.a !== a.a || x.l > a.l) continue; const key = `${x.l}|${x.q}`; if (seen.has(key)) continue; seen.add(key); const P = peaks(beasts(D, { game, level: x.l, area: { id: k, l: x.l } })); TYPES.forEach((t, i) => { if (P[t].rare > B[i]) { B[i] = P[t].rare; who[i] = { n: P[t].who, at: x.n, est: !!P[t].est }; } }); }
  return { id, act: a.a, l: a.l, at: a.n, boss: a.b[n] || a.b[0], blow: B, who, pen: penaltyAt(game, a.a) };
}
/** Đòn phải chịu ở đúng một khu campaign: boss hoặc con Rare mạnh nhất ở đó. */
export function blowAt(game, D, id, l) { const a = D.areas[id]; if (!clean(game, id, a)) return null; const B = blows(D, l), who = [null, null, null, null, null], P = peaks(beasts(D, { game, level: l, area: { id, l } })); TYPES.forEach((t, i) => { if (P[t].rare > B[i]) { B[i] = P[t].rare; who[i] = { n: P[t].who, at: a.n, est: !!P[t].est }; } }); return { blow: B, who }; }
/** Các con Rare lấy nhiều máu nhất ở chặng này, theo mức chịu đòn Path of Building tính. x: một đòn lấy mấy phần. */
export function prowl(game, D, g, st, n = 4) {
  const best = new Map(); for (const [k, x] of Object.entries(D.areas)) { if (!clean(game, k, x) || x.a !== g.act || x.l > g.l) continue; for (const h of beasts(D, { game, level: x.l, area: { id: k, l: x.l } }).hits) { if (h.boss) continue; let v = 0; TYPES.forEach((t, i) => { v += (h.m[t] || 0) * h.d * 1.5 / Math.max(1, st[`${HITS[i]}MaximumHitTaken`]); }); if (!(best.get(h.who)?.x >= v)) best.set(h.who, { who: h.who, at: x.n, x: v, d: h.d * 1.5, m: h.m, est: !!h.est }); } }
  return [...best.values()].sort((a, b) => b.x - a.x).slice(0, n);
}
const LEGS = new WeakMap();
/** Các chặng campaign còn ở phía trước. */
export function ahead(game, D, ch) {
  const act = actOf(game, D, ch); if (!act) return []; if (!LEGS.has(D)) LEGS.set(D, ACTS[game].filter(([k]) => D.areas[k]).map(x => leg(game, D, x))); const here = D.areas[ch.area?.id], from = here && !here.m && here.a === act ? here.l : ch.level - 6;
  const L = LEGS.get(D).filter(x => x.act > act || x.act === act && x.l >= from); return L.length || act < 6 ? L : LEGS.get(D).slice(-1);
}
/** Chỉ số khi kháng bị trừ thêm by (âm là trừ). Kháng trên trần thì phần dư chịu trước. */
export function shift(b, by, game) {
  if (!by) return b; const o = { ...b }; for (const e of game === 'poe1' ? ['Fire', 'Cold', 'Lightning', 'Chaos'] : ['Fire', 'Cold', 'Lightning']) { const cap = resCap(b, e), k = `${e}MaximumHitTaken`, was = 1 - Math.min(cap, b[e]) / 100; o[e] = b[e] + by; o[`${e}Max`] = cap; o[k] = b[k] * was / Math.max(0.01, 1 - Math.min(cap, o[e]) / 100); } return o;
}
/** Campaign không có mod map, nhưng con Rare có thể mang mod tăng damage: 1,2 đòn cho độ dao động của một đòn, nhân thêm một phần tư cho mod đó [giả định]. */
export const NEED_ACT = 1.5;

/** Cả con đường: các chặng campaign còn lại (nếu có) rồi tới các bậc map. Mỗi chặng: chịu mấy đòn, cần mấy đòn, nấc mua rẻ nhất để đủ. more: mức cần có nhân thêm bao nhiêu, vì đã chết ở nơi app xếp là đủ trâu. bias: bộ đồ thật yếu hơn dự tính bao nhiêu lần (đã thử cả bộ trong Path of Building). pen: mức trừ kháng mà các chỉ số trong base đang tính. */
export function road(good, base, foes, game, top, need = NEED, bias = {}, { legs = [], pen = -60, more = 1 } = {}) {
  const cap = legs.length ? 5 : capOf(game), out = []; let sag = 1; const at = id => sag = Math.max(sag, bias[id] || 1); // chặng trước đã thử thấy yếu hơn dự tính thì chặng sau cũng phải nhắm cao hơn, nếu không giá chặng sau lại rẻ hơn chặng trước
  for (const g of legs) { const b = shift(base, g.pen - pen, game), L = climb(good, b, g.blow, top, 24), n = NEED_ACT * more, now = L[0].hits, ok = now >= n, up = at(g.id), step = ok ? null : L.find(x => x.hits >= n * up) || null; out.push({ id: g.id, leg: g, l: g.l, base: b, blow: g.blow, by: g.pen - pen, now, need: n, ok, k: 1, cost: step ? step.cost : ok ? 0 : null, list: step ? step.list : [], best: L[L.length - 1].hits, most: L[L.length - 1] }); }
  const by = (legs.length ? -60 : pen) - pen, b = shift(base, by, game), end = blows(foes, levelOf(game, cap)), L = climb(good, b, end, top);
  let most = 0; for (let t = 1; t <= cap; t++) { const blow = blows(foes, levelOf(game, t)), k = end[0] / blow[0], n = Math.max(most, (need[band(t)] ?? NEED[band(t)]) * more / k) * k; most = n / k; const now = L[0].hits * k, ok = now >= n, up = at(t), step = ok ? null : L.find(x => x.hits * k >= n * up) || null; out.push({ id: t, t, l: levelOf(game, t), base: b, blow, by, now, need: n, ok, k, cost: step ? step.cost : ok ? 0 : null, list: step ? step.list : [], best: L[L.length - 1].hits * k, most: L[L.length - 1] }); } return out;
}
/** Chịu mấy đòn của từng loại damage, từ chỉ số Path of Building và đòn của chặng đang xem. */
export const guard = (st, blow) => HITS.map((h, i) => ({ t: h, n: st[`${h}MaximumHitTaken`] / blow[i], blow: blow[i], max: st[`${h}MaximumHitTaken`] }));
/** Số đòn để hiện: đang chịu được thì làm tròn xuống, cần có thì làm tròn lên, để không bao giờ hiện "chịu 1.5, cần 1.5" mà vẫn báo thiếu. */
export const hits = x => x >= 20 ? '20+' : x < 10 ? (Math.floor(x * 10 + 1e-6) / 10).toFixed(1) : String(Math.floor(x + 1e-6));
export const wants = x => hits(Math.ceil(x * 10 - 1e-6) / 10);
/** Mất máu từ từ. blow: đòn Vật lý trung bình (trước giảm trừ). Bleed lấy theo giây 70% đòn ở PoE1, 30% ở PoE2, trong 5 giây trên người chơi (hằng số game Path of Building dùng);
    PoE2: Bleed bỏ qua Energy Shield nên chỉ Life và hồi Life mới tính (poe2db.tw/us/Bleeding). Trả về regen (tự hồi mỗi giây, không tính leech), bleed (máu mất thêm sau khi trừ phần tự hồi), share (so với phần máu phải chịu),
    hold (mỗi loại: đứng yên chịu được bao nhiêu mỗi giây). null: số cũ chưa có phần này. */
export function drain(st, blow, game) {
  if (st?.regen == null || !(st.Life > 0)) return null; const two = game === 'poe2', es = st.EnergyShield || 0, own = st.regen + (st.regenES || 0), raw = blow * (two ? 0.3 : 0.7) * (st.PhysicalDot || 1), bleed = Math.max(0, raw - Math.max(0, two ? st.regen : own)) * 5;
  return { regen: own, rate: raw, bleed, share: bleed / (two ? st.Life : st.Life + es), hold: HITS.map(h => ({ t: h, v: own > 0 && st[`${h}Dot`] > 0 ? own / st[`${h}Dot`] : 0 })) };
}
export const weakest = L => L.reduce((a, x) => x.n < a.n ? x : a);
/** Thứ tự mua: việc kéo chỗ yếu nhất lên nhiều nhất trên mỗi đồng làm trước. hits0, hits1: số đòn boss trước và sau việc đó. */
export function arrange(list, base, B) {
  const P = new Pack(base), rest = [...list], out = [], low = Q => -Math.log(endures(Q, B).reduce((a, x) => a + Math.max(0.01, x) ** -5, 0)) / 5;
  while (rest.length) { const n0 = low(P), hits0 = Math.min(...endures(P, B)), t0 = P.tough(); let best = null, top = -Infinity; for (const c of rest) { const Q = P.copy(); Q.list = []; Q.add(c); const v = (low(Q) - n0) / Math.max(0.5, c.cost); if (v > top) { top = v; best = c; } } P.add(best); rest.splice(rest.indexOf(best), 1); const tough = P.tough() - t0; out.push({ ...best, tough, sum: best.dmg + tough, hits0, hits1: Math.min(...endures(P, B)) }); } return out;
}
