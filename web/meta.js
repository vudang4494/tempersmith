// PoE1 3.30: metamod ở Crafting Bench và nhóm craft Harvest "Add a new X modifier and remove another random modifier".
// Nguồn: poedb.tw (bên của từng metamod, giá Horticrafting), patch notes 3.30.0 (khoá 1 hoặc 2 dòng, giá khoá cả bên), exiledbench.com (Multimod tính là một trong ba dòng craft).
const DIV = n => [['Divine Orb', n]], EQUIP = /Ring|Amulet|Belt/;
/** Giá khoá cả một bên: vũ khí, giáp và quiver, trang sức. */
export const lockCost = b => b.p ? [...DIV(4), ['Sacred Orb', 1]] : EQUIP.test(b.c) ? [...DIV(4), ['Exalted Orb', 8]] : [...DIV(4), ['Blessed Orb', 4]];
/* s: metamod nằm ở bên nào của món đồ. "Prefixes Cannot Be Changed" lại là một suffix, và ngược lại. */
const META = {
  noAttack: { s: 'S', n: 'Cannot roll Attack Modifiers', use: () => DIV(1), block: 'attack' },
  noCaster: { s: 'S', n: 'Cannot roll Caster Modifiers', use: () => DIV(1), block: 'caster' },
  lockP1: { s: 'S', n: '1 Prefix Modifier cannot be changed', use: () => DIV(1), side: 'P', keep: 1 }, lockP2: { s: 'S', n: '2 Prefix Modifiers cannot be changed', use: () => DIV(2), side: 'P', keep: 2 },
  lockP: { s: 'S', n: 'Prefixes Cannot Be Changed', use: lockCost, side: 'P', keep: 9 },
  lockS1: { s: 'P', n: '1 Suffix Modifier cannot be changed', use: () => DIV(1), side: 'S', keep: 1 }, lockS2: { s: 'P', n: '2 Suffix Modifiers cannot be changed', use: () => DIV(2), side: 'S', keep: 2 },
  lockS: { s: 'P', n: 'Suffixes Cannot Be Changed', use: lockCost, side: 'S', keep: 9 },
  fillP: { s: 'P', n: 'prefix bất kỳ', en: 'any prefix', use: () => [['Bench', 1]] }, fillS: { s: 'S', n: 'suffix bất kỳ', en: 'any suffix', use: () => [['Bench', 1]] },
};
export const MULTIMOD = { n: 'Can have up to 3 Crafted Modifiers', use: DIV(2) };

/** Gộp các nguyên liệu cùng tên. */
export const merge = use => { const m = new Map(); for (const [n, q] of use) m.set(n, (m.get(n) || 0) + q); return [...m]; };
/** Mọi bộ dòng craft tạm đặt được lên món đồ. have, open: số dòng đang có và số chỗ trống mỗi bên.
 *  help: dòng craft ở bench chỉ để chiếm nhóm, không cho cả nhóm đó ra nữa: [{ i, s, n }].
 *  Luật: một dòng craft thì không cần gì thêm. Hai dòng thì phải có Multimod, và Multimod chiếm một suffix. Ba dòng (cộng Multimod là bốn) thì không thể. */
export function kits(base, have, open, help = []) {
  const A = { ...META }; help.forEach(q => { A[`block${q.i}`] = { s: q.s, n: q.n, use: () => [['Bench', 1]], help: q.i }; });
  const out = [], put = ids => {
    const M = ids.map(i => A[i]), need = { P: 0, S: ids.length > 1 ? 1 : 0 }; for (const m of M) need[m.s]++;
    if (need.P > open.P || need.S > open.S || need.P + need.S >= open.P + open.S) return;
    const lock = { P: 0, S: 0 }; for (const m of M) if (m.side) { if (lock[m.side] || !have[m.side] || m.keep < 9 && have[m.side] < m.keep) return; lock[m.side] = m.keep; }
    out.push({ id: ids.join('+') || 'none', ids, names: [...(ids.length > 1 ? [MULTIMOD.n] : []), ...M.map(m => m.n)], en: [...(ids.length > 1 ? [MULTIMOD.n] : []), ...M.map(m => m.en || m.n)],
      use: merge([...(ids.length > 1 ? MULTIMOD.use : []), ...M.flatMap(m => m.use(base))]), block: M.map(m => m.block).filter(Boolean), help: M.map(m => m.help).filter(i => i != null), lock, need, meta: need.P + need.S });
  };
  const ids = Object.keys(A); put([]); ids.forEach((a, i) => { put([a]); ids.slice(i + 1).forEach(b => put([a, b])); });
  return out;
}
/** Xác suất MỖI dòng cũ ở từng bên bị xoá, khi dòng mới vừa vào bên `side`. Craft thêm dòng trước rồi mới xoá một dòng khác, nên không bao giờ xoá đúng dòng vừa thêm.
 *  Dòng craft tạm cũng nằm trong số có thể bị xoá, nên càng nhiều dòng tạm thì dòng tốt càng an toàn.
 *  Khoá 1 hoặc 2 dòng: chưa ai đo được game chọn dòng nào khi bên đó có nhiều dòng hơn số khoá. Tính theo trường hợp xấu: chọn ngẫu nhiên, kể cả nhầm vào dòng mới. */
export function losses(kit, have, side) {
  const cases = s => { const a = have[s], N = kit.lock[s], m = a + (s === side ? 1 : 0); if (!N || !a) return [[1, 0]]; if (N >= m) return [[1, a]]; if (s !== side) return [[1, N]]; return [[N / m, N - 1], [1 - N / m, N]]; };
  const out = { P: 0, S: 0 };
  for (const [p, kp] of cases('P')) for (const [q, ks] of cases('S')) { const free = { P: have.P - kp, S: have.S - ks }, n = free.P + free.S + kit.meta; if (!n) continue; for (const s of 'PS') if (have[s]) out[s] += p * q * free[s] / have[s] / n; }
  return out;
}

const W = 'Wild Crystallised Lifeforce', V = 'Vivid Crystallised Lifeforce', R = 'Primal Crystallised Lifeforce';
export const SACRED = 'Sacred Crystallised Lifeforce';
/** [nhãn, tên trong game, lifeforce, số lượng]. Mỗi lần cần thêm 1 Sacred Crystallised Lifeforce, và món đồ không được có influence. */
export const ADDERS = [['fire', 'Fire', W, 15000], ['cold', 'Cold', V, 15000], ['lightning', 'Lightning', R, 15000], ['physical', 'Physical', V, 15000], ['life', 'Life', W, 17500], ['defences', 'Defence', R, 17500], ['chaos', 'Chaos', V, 17500], ['attack', 'Attack', W, 17500], ['caster', 'Caster', R, 17500], ['speed', 'Speed', V, 20000], ['critical', 'Critical', R, 20000]];
/** Dòng này có bị metamod trong bộ chặn không. */
export const stopped = (kit, tags = []) => kit.block.some(b => tags.includes(b));
