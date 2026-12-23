// Mỗi viên Whetstone, Scrap, Etcher, Catalyst thêm bao nhiêu Quality. Từ PoE1 3.25 số này theo item level, không theo độ hiếm; đồ Unique luôn 1%.
// Công thức: https://www.poewiki.net/wiki/Quality, thử lại khớp bảng ở đó. poedb ghi cùng luật trên từng vật phẩm.
// PoE2: https://www.poe2wiki.net/wiki/Quality cũng nói theo item level nhưng không ghi số, app dùng chung công thức [giả định].
export const perUse = (ilvl, unique) => unique ? 1 : Math.max(1, Math.min(20, 30 * Math.exp(-(ilvl || 100) / 30) - 0.3));
/** Số viên trung bình để lên tới mức to, làm tròn lên. Phần lẻ của perUse là tỉ lệ được thêm 1%. */
export function uses(from, ilvl, unique, to = 20) {
  const f = perUse(ilvl, unique), v = Math.floor(f), p = f - v, n = new Map(), at = q => q >= to ? 0 : n.get(q); for (let q = to - 1; q >= from; q--) n.set(q, 1 + (1 - p) * at(q + v) + p * at(q + v + 1)); return Math.max(0, Math.ceil(at(from) - 1e-9));
}
