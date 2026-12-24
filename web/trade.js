// Mở trang tìm đồ của GGG với đúng các dòng đang muốn. App chỉ tạo đường link cho trình duyệt, không gọi API của trang trade.
/* Vài mã trong dữ liệu game không có trên trang trade: đổi sang mã tương ứng. */
const SAME = { 1805374733: 1509134228 };
const W = 'weapon.', A = 'armour.', J = 'accessory.';
const CATEGORY = { Ring: `${J}ring`, Amulet: `${J}amulet`, Belt: `${J}belt`, 'Body Armour': `${A}chest`, Helmet: `${A}helmet`, Gloves: `${A}gloves`, Boots: `${A}boots`, Quiver: `${A}quiver`, Focus: `${A}focus`, Buckler: `${A}buckler`, Shield: `${A}shield`, Targe: `${A}shield`, CrestShield: `${A}shield`, TowerShield: `${A}shield`, Jewel: 'jewel',
  Wand: `${W}wand`, Sceptre: `${W}sceptre`, Staff: `${W}staff`, Warstaff: `${W}warstaff`, Bow: `${W}bow`, Crossbow: `${W}crossbow`, Spear: `${W}spear`, Flail: `${W}flail`, Talisman: `${W}talisman`, TrapTool: `${W}trap`, Claw: `${W}claw`, Dagger: `${W}dagger`,
  'One Hand Sword': `${W}onesword`, 'One Hand Axe': `${W}oneaxe`, 'One Hand Mace': `${W}onemace`, 'Two Hand Sword': `${W}twosword`, 'Two Hand Axe': `${W}twoaxe`, 'Two Hand Mace': `${W}twomace`,
  'One Handed Sword': `${W}onesword`, 'Thrusting One Handed Sword': `${W}onesword`, 'One Handed Axe': `${W}oneaxe`, 'One Handed Mace': `${W}onemace`, 'Two Handed Sword': `${W}twosword`, 'Two Handed Axe': `${W}twoaxe`, 'Two Handed Mace': `${W}twomace` };

/** Số thấp nhất của một dòng, theo cách trang trade tính: dòng "từ a đến b" lấy trung bình hai đầu. null: không nên đặt mức tối thiểu. */
export function least(x) {
  if (/reduced|less |no longer/i.test(x)) return null; const n = [...x.matchAll(/\((-?[\d.]+)-(-?[\d.]+)\)|(-?\d+(?:\.\d+)?)/g)].map(m => +(m[1] ?? m[3])); if (!n.length) return null;
  return / to \(?\d/.test(x) && n.length >= 2 ? (n[0] + n[1]) / 2 : n[0];
}
const page = (game, league, q) => `https://www.pathofexile.com/${game === 'poe2' ? 'trade2/search/poe2' : 'trade/search'}/${encodeURIComponent(league)}?q=${encodeURIComponent(JSON.stringify(q))}`;
/** Trang tìm đúng một món Unique. */
export const uniqueUrl = (game, league, name, base) => league ? page(game, league, { query: { status: { option: 'available' }, name, type: base, stats: [{ type: 'and', filters: [] }] }, sort: { price: 'asc' } }) : null;
/** mods: các mod muốn có (bậc thấp nhất còn nhận). Trả về null nếu mod không có mã trade. */
export function tradeUrl(game, league, cls, mods) {
  const filters = []; for (const m of mods) m.x.forEach((x, i) => { const id = SAME[m.h?.[i]] || m.h?.[i]; if (!id) return; const min = least(x); filters.push({ id: `${m.d ? 'desecrated' : 'explicit'}.stat_${id}`, ...(min != null && { value: { min } }) }); });
  if (!filters.length || !league) return null; const type = CATEGORY[cls];
  const q = { query: { status: { option: 'available' }, stats: [{ type: 'and', filters }], ...(type && { filters: { type_filters: { filters: { category: { option: type } } } } }) }, sort: { price: 'asc' } };
  return page(game, league, q);
}
