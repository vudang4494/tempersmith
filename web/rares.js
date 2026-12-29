// Con Rare nào thì đừng lao vào: đếm dòng "Extra ... Damage" trên con Rare, app nói nhân vật này chịu được tối đa mấy dòng.
// PoE2 1.0.1: riêng việc là Rare không cộng damage (monster_rarity_damage_+%_final = 0 trong file game), nên con Rare đánh đau hơn là do mod của nó. Mỗi dòng Extra cho 40% damage của cả đòn thành nguyên tố đó. Số lấy từ maps/poe2.json (ci/make-maps.mjs).
import { critOf, share, threats } from './maps.js';
import { TYPES } from './survive.js';
/** Chịu được mấy đòn thì mới coi là đánh sát được: Rare nhiều mod hay kèm Hasted, trong khoảng một giây để kịp phản ứng nó đánh trúng hai ba đòn. [giả định] */
export const REACT = 3;
export const EXTRA = { fire: 'Extra Fire Damage', cold: 'Extra Cold Damage', lightning: 'Extra Lightning Damage', chaos: 'Extra Chaos Damage' };
/** st: chỉ số Path of Building. R: { gain: { fire: 0.4, … }, crit: 300 }. Trả về { hits: [số đòn chịu được khi con Rare có 0, 1, 2… dòng Extra xấu nhất], order: thứ tự nguy hiểm, one: từng dòng một, crit: đủ mọi dòng cộng chí mạng, most: tối đa mấy dòng (kèm Extra Crits) mà vẫn chịu được REACT đòn, -1 là không dòng nào cũng chưa đủ } */
export function rares(st, D, level, R) {
  const M = TYPES.map(t => st[`${t[0].toUpperCase()}${t.slice(1)}MaximumHitTaken`]), H = threats(D, level, null, 1).filter(h => !h.boss); if (!H.length || !M.every(x => x > 0)) return null;
  const at = (L, crits = 1) => { const f = { phys: {}, all: Object.fromEntries(L.map(e => [e, R.gain[e]])), any: 0, boss: 0 }, S = H.map(h => share(h, M, f, crits)).sort((a, b) => b - a), x = S[Math.floor(S.length * 0.05)]; return x > 0 ? 1 / x : 99; };
  const one = Object.fromEntries(Object.keys(R.gain).map(e => [e, at([e])])), order = Object.keys(R.gain).sort((a, b) => one[a] - one[b]), hits = [at([])]; for (let k = 1; k <= order.length; k++) hits.push(at(order.slice(0, k)));
  const crit = hits.map((_, k) => at(order.slice(0, k), critOf({ crit: R.crit, bonus: 0 }))); let most = -1; hits.forEach((n, k) => { if ((k ? crit[k] : n) >= REACT && most === k - 1) most = k; }); return { hits, order, one, crit, most };
}
