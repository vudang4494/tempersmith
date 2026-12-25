// Ba câu hỏi cho mọi món vừa copy: mặc được không, bán được không, craft thêm có lời không. Rồi chọn đúng một việc nên làm. Chỉ là luật, không vẽ gì.
/** Trạng thái mỗi câu: 'yes' nên làm, 'no' đừng làm, 'same' ngang nhau, 'wait' đang tính, 'na' không áp dụng, 'who' chưa có nhân vật để so. */
export function answer({ it, r = {}, wear: w, sell: s, cost, mine, versus, hero = true, high = false }) {
  const base = it?.rarity === 'Normal', go = r.status === 'go' && !r.blocked && r.steps?.[0]?.a?.priced !== false, W = cost?.unknown ? { at: 'na', why: 'unid' } : mine ? { at: 'na', why: 'mine' } : base ? { at: 'na', why: 'base' } : r.note === 'foreign' ? { at: 'na', why: 'class' }
    : w === 'wait' ? { at: 'wait' } : w && !w.err ? { at: high && w.good ? 'later' : w.good ? 'yes' : w.trap ? 'trap' : w.bad || w.hot ? 'no' : 'same' } : versus ? { at: versus.diff > 2 ? high ? 'later' : 'yes' : versus.diff < -2 ? 'no' : 'same', rough: true } : { at: hero ? 'na' : 'who' };
  const P = cost ? cost.unknown ? { at: 'maybe', v: cost.all?.[0]?.each || 0 } : { at: cost.each >= 1 ? 'yes' : 'no', v: cost.each * (cost.stack || 1) } : s === 'wait' ? { at: 'wait' } : !s ? { at: 'na' } : s.none || !(s.value >= 1) ? { at: 'no', v: s.value || 0 } : { at: 'yes', v: s.value };
  const own = mine || base || W.at === 'yes', C = cost ? { at: 'na' } : s === 'wait' && !own ? { at: 'wait' } : s && s !== 'wait' && s.craft?.good && !mine && W.at !== 'yes' ? { at: 'yes', kind: 'sell', gain: s.craft.gain } : own && go ? { at: 'yes', kind: 'self' } : { at: 'no' };
  const pick = mine ? C.at === 'yes' ? 'craft' : 'keep' : W.at === 'yes' ? 'wear' : W.at === 'later' ? 'later' : W.at === 'wait' ? 'wait' : C.at === 'yes' && C.kind === 'sell' ? 'craft' : P.at === 'yes' || P.at === 'maybe' ? 'sell' : C.at === 'wait' || P.at === 'wait' ? 'wait' : C.at === 'yes' ? 'craft' : W.at === 'same' || W.at === 'trap' ? 'spare' : 'drop';
  return { pick, wear: W, sell: P, craft: C };
}
/** Tỉ lệ nói thành lời đếm được: 0.38 là "4 trên 10 lần", 0.04 là "1 trên 25 lần". Trả về [trúng, trên]. */
export function outOf(p) { if (!(p > 0)) return [0, 10]; if (p > 0.995) return [10, 10]; if (p >= 0.15) return [Math.min(9, Math.max(1, Math.round(p * 10))), 10]; const n = 1 / p; return [1, n < 20 ? Math.round(n) : Math.round(n / 5) * 5]; }
