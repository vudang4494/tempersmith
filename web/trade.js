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
const NUM = /\((-?[\d.]+)-(-?[\d.]+)\)|(-?\d+(?:\.\d+)?)/g, shape = x => x.replace(/\s*\([a-z ]+\)\s*$/i, '').replace(NUM, '#').replace(/\+(?=#)/g, '').toLowerCase().trim();
/** Con số trang trade gán cho một dòng: khoảng thì lấy giữa, "từ a đến b" thì lấy trung bình hai đầu. null: dòng không có số, hoặc càng ít càng tốt. */
export function middle(x) {
  if (/reduced|less |no longer/i.test(x)) return null; const n = [...x.matchAll(NUM)].map(m => m[3] != null ? +m[3] : (+m[1] + +m[2]) / 2); if (!n.length) return null; return / to \(?\d/.test(x) && n.length >= 2 ? (n[0] + n[1]) / 2 : n[0];
}
/** Tìm món hơn món đang mặc: mỗi dòng có một trọng số theo mức nó giúp đúng nhân vật này, trang trade tự cộng điểm và xếp từ cao xuống.
    Cùng dạng câu hỏi mà Path of Building tạo ra. rows: [{ m, v }], v là phần mạnh lên Path of Building đo được. worn: chữ của món đang mặc. par: món đang mặc đáng bao nhiêu điểm theo Path of Building, dùng khi có vì đếm cả dòng Unique. max: ngân sách. Trả về { url, floor } hoặc null. */
export function upgradeUrl(game, league, cls, rows, { worn = '', par = null, max = 0 } = {}) {
  const type = CATEGORY[cls]; if (!league || !type) return null; const have = new Map(); for (const l of worn.replace(/\r/g, '').split('\n')) { const v = middle(l); if (v != null) { const k = shape(l); have.set(k, (have.get(k) || 0) + v); } }
  const W = new Map(); for (const { m, v } of [...rows].sort((a, b) => b.v - a.v)) { if (m.x.length !== 1 || !(v > 0)) continue; const id = SAME[m.h?.[0]] || m.h?.[0], n = middle(m.x[0]), key = `${m.d ? 'desecrated' : 'explicit'}.stat_${id}`; if (!id || !(n > 0) || W.has(key) || W.size >= 24) continue; W.set(key, { w: v * 1000 / n, k: shape(m.x[0]) }); }
  if (W.size < 2) return null; const mine = [...W.values()].reduce((x, q) => x + q.w * (have.get(q.k) || 0), 0), floor = par == null ? mine : par * 1000, round = x => +x.toPrecision(3);
  const q = { query: { status: { option: 'available' }, stats: [{ type: 'weight', value: { min: Math.max(1, Math.round(floor)) }, filters: [...W].map(([id, q]) => ({ id, value: { weight: round(q.w) } })) }], filters: { type_filters: { filters: { category: { option: type }, rarity: { option: 'nonunique' } } }, ...(max > 0 && { trade_filters: { filters: { price: { max: Math.max(1, Math.round(max)) } } } }) } }, sort: { 'statgroup.0': 'desc' } };
  return { url: page(game, league, q), floor: Math.round(floor), n: W.size };
}
/** Mã trade của từng dạng câu, lập một lần cho mỗi game. */
const codes = new Map(); function codeOf(game, mods) { if (!codes.has(game)) { const m = new Map(); for (const q of mods) if (!q.d) q.x.forEach((x, i) => { const id = SAME[q.h?.[i]] || q.h?.[i]; if (id && q.x.length === 1 && !m.has(shape(x))) m.set(shape(x), id); }); codes.set(game, m); } return codes.get(game); }
/** Tìm món giống món trong build mẫu: cùng loại đồ, đủ gần hết các dòng, mỗi dòng từ 70% con số của build trở lên. text: chữ của món; mods: mọi mod của game. */
export function alikeUrl(game, league, cls, text, mods, { ratio = 0.7, must = null } = {}) {
  const type = CATEGORY[cls], C = codeOf(game, mods), seen = new Map(); if (!league || !type) return null;
  for (const l of text.replace(/\r/g, '').split('\n')) { if (/\((?:implicit|rune|enchant)\)$/.test(l)) continue; const id = C.get(shape(l)), v = middle(l); if (id && v > 0) { const k = `explicit.stat_${id}`, o = seen.get(k); seen.set(k, { v: (o?.v || 0) + v, must: o?.must || !!must?.test(l) }); } }
  const F = [...seen].map(([id, q]) => ({ q, f: { id, value: { min: q.v >= 10 ? Math.floor(q.v * ratio) : Math.max(1, Math.round(q.v * ratio)) } } })); if (!F.length) return null; const hard = F.filter(x => x.q.must), soft = F.filter(x => !x.q.must);
  const stats = [...(hard.length ? [{ type: 'and', filters: hard.map(x => x.f) }] : []), ...(soft.length ? [{ type: 'count', value: { min: Math.max(1, soft.length - 2) }, filters: soft.map(x => x.f) }] : [])];
  return page(game, league, { query: { status: { option: 'available' }, stats, filters: { type_filters: { filters: { category: { option: type } } } } }, sort: { price: 'asc' } });
}
