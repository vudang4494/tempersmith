// Nhật ký chạy map: đối chiếu chỗ app nói "an toàn" với những khu đã vào thật và chỗ đã chết. Chỉ dùng file log mà người chơi tự bật, không gửi đi đâu.
import { NEED, NEED_ACT, band, blowAt, capOf, guard, penaltyAt, shift, weakest } from './road.js';
import { blows, levelOf } from './maps.js';

/** Khu này là map bậc mấy, hay thuộc act nào. null: hideout, thị trấn, khu không xếp được. */
export function placeOf(game, D, area) {
  const a = D.areas[area?.id], l = area?.l ?? a?.l; if (!a || !(l > 0)) return null;
  if (a.m) return /Hideout|Ledge/.test(area.id) ? null : { map: true, t: Math.max(1, Math.min(capOf(game), l - levelOf(game, 1) + 1)), l }; const B = blowAt(game, D, area.id, l); return B && { map: false, act: a.a, l, ...B };
}
/** Với chỉ số này thì khu đó có đủ trâu không: cùng thước với dải đường đi ở màn chính. pen: mức trừ kháng mà base đang tính. */
export function judge(game, D, area, base, pen, need = NEED, more = 1) {
  const p = placeOf(game, D, area); if (!p || !base) return null; const blow = p.map ? blows(D, p.l) : p.blow, x = weakest(guard(shift(base, (p.map ? -60 : penaltyAt(game, p.act)) - pen, game), blow)), want = (p.map ? need[band(p.t)] ?? NEED[band(p.t)] : NEED_ACT) * more, i = ['Physical', 'Fire', 'Cold', 'Lightning', 'Chaos'].indexOf(x.t);
  return { ...(p.map ? { t: p.t } : { act: p.act }), l: p.l, type: x.t, n: x.n, need: want, blow: x.blow, max: x.max, ok: x.n >= want, ...(p.who?.[i] && { who: p.who[i].n }) };
}
/** Mức cần có của game này sau những lần chết ở nơi app xếp là đủ trâu. */
export const margin = (S, game) => S.margin?.[game] || 1;
/** Vừa vào một khu. Ghi số lần theo bậc map; trả về bậc nếu là map. */
export function entered(ch, D) {
  const p = placeOf(ch.game, D, ch.area); if (!p?.map) return null; const R = ch.runs ??= { n: {}, last: [] }; R.n[p.t] = (R.n[p.t] || 0) + 1; R.last = [p.t, ...R.last].slice(0, 10); return p.t;
}
/** Vừa chết. Lấy số của lần quét gần nhất để biết lúc đó app nói gì; app đã nói đủ trâu thì từ nay đòi cao hơn 15%, tối đa 60%. */
export function died(S, ch, D, area = ch.area) {
  const pl = S.plans?.[ch.id], j = area && pl?.base ? judge(ch.game, D, area, pl.base, pl.pen ?? -60, pl.need || NEED, margin(S, ch.game)) : null, raised = !!j?.ok; if (raised) lift(S, ch.game);
  const d = { area: area ? { id: area.id, l: area.l } : null, level: ch.level, at: Date.now(), ...(j && { shot: j }), ...(raised && { raised }) }; ch.deaths = [d, ...(ch.deaths || [])].slice(0, 20); return d;
}
const lift = (S, game) => { S.margin = { ...S.margin, [game]: Math.min(1.6, margin(S, game) * 1.15) }; }, lower = (S, game) => { const m = margin(S, game) / 1.15, { [game]: _, ...rest } = S.margin; S.margin = m > 1.001 ? { ...rest, [game]: m } : rest; };
/** Người chơi nói chết vì gì: 'hit' một đòn, 'many' nhiều đòn liên tiếp, 'dot' mất máu từ từ, 'other' lag hay bấm nhầm. Chỉ chết vì một đòn thì đòi trâu hơn mới đúng thuốc. */
export function because(S, ch, why) { const d = ch.deaths?.[0]; if (!d) return null; if (d.raised && why !== 'hit') { lower(S, ch.game); delete d.raised; } else if (!d.raised && why === 'hit' && d.shot?.ok) { lift(S, ch.game); d.raised = true; } d.why = why; return d; }
/** Bỏ lần ghi nhận chết gần nhất, trả mức cần có về như trước nếu lần đó đã nâng. */
export function undie(S, ch) { const d = ch.deaths?.shift(); if (d?.raised) lower(S, ch.game); return d; }
/** Đang chạy cao hơn mức chịu được không: nhìn 5 map gần nhất. safe: bậc cao nhất app xếp là an toàn. */
export function over(ch, safe) { const L = (ch.runs?.last || []).slice(0, 5); if (L.length < 3) return null; const M = [...L].sort((a, b) => a - b)[L.length >> 1]; return M > safe ? M : null; }
export const total = ch => Object.values(ch.runs?.n || {}).reduce((a, x) => a + x, 0);
