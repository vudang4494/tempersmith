// Bảng giá theo tên tiếng Anh, đơn vị: Exalted Orb (PoE2) hoặc Chaos Orb (PoE1).
import { fail } from './words.js';
/** Trộn giá đã lưu, giá ước tính cho essence PoE1 chưa có người bán, và giá người chơi tự sửa. */
export function table(snap, data, custom = {}) {
  const out = { ...snap.p };
  for (const e of data.essences) if (out[e.n] == null) { const t = Object.entries(snap.tier || {}).find(([k]) => e.n.startsWith(k)); if (t) out[e.n] = t[1]; }
  return { ...out, ...custom };
}
export const isGuess = (snap, name) => !!snap.guess?.includes(name) || (snap.p[name] == null && Object.keys(snap.tier || {}).some(k => name.startsWith(k)));

const CHAINED = /^(?!Ancient|Potent).*Liquid (Ire|Guilt|Greed|Paranoia|Envy|Disgust|Despair|Fear|Suffering|Isolation)$|^((Lesser|Greater) )?(\w+ Rune|Essence of .+)$/;
/** Loại giá cần lấy ở poe.ninja (tài liệu: https://poe.ninja/docs/api). */
export const TYPES = { poe2: ['Currency', 'Essences', 'Ritual', 'Abyss', 'Forgemarks', 'Verisium', 'Breach', 'Delirium', 'Runes', 'SoulCores', 'Idols', 'LineageSupportGems'], poe1: ['Currency', 'Essence', 'Fossil', 'Resonator', 'Omen', 'Oil'] };
/** Bảng giá do .github/workflows/prices.yml cập nhật, nhanh nhất mỗi giờ một lần. App không gọi thẳng poe.ninja, đúng yêu cầu trong tài liệu của họ. */
export const PRICE_FILE = 'https://raw.githubusercontent.com/vudang4494/tempersmith/prices/prices.json';
/** League Hardcore có trade của mùa hiện tại; danh sách của poe.ninja xếp mùa hiện tại lên đầu. */
export const hardcoreLeague = list => list.map(x => x.id).find(n => /^(HC|Hardcore) /.test(n) && !/SSF|Ruthless/i.test(n));

/** Gộp các phản hồi của poe.ninja thành một ảnh chụp giá. Món không có giá mới giữ giá cũ và bị đánh dấu là ước tính. */
export function fromNinja(league, replies, old) {
  const unit = old.unit === 'Exalted Orb' ? 'exalted' : 'chaos', p = {}, vol = {}; let divine = 0;
  for (const j of replies) {
    if (!j?.lines?.length) continue;
    const c = j.core || {}, names = new Map([...(c.items || []), ...(j.items || [])].map(x => [x.id, x.name]));
    const v = new Map(j.lines.map(l => [l.id, l.primaryValue])), inPrimary = id => id === c.primary ? 1 : v.get(id) ?? (c.rates?.[id] ? 1 / c.rates[id] : undefined);
    const u = inPrimary(unit); if (!u) continue; // không quy đổi được thì bỏ qua, không đoán
    divine ||= (inPrimary('divine') || 0) / u;
    for (const [id, x] of v) if (names.get(id) && x > 0) p[names.get(id)] = +(x / u).toFixed(4);
    if (unit === 'exalted') for (const l of j.lines) if (CHAINED.test(names.get(l.id)) && l.primaryValue > 0) vol[names.get(l.id)] = +(24 * (l.volumePrimaryValue || 0) / l.primaryValue).toFixed(1); // poe.ninja ghi theo giờ, app dùng số món một ngày: chỉ cần cho phần đổi 3 lấy 1
  }
  if (Object.keys(p).length < 10) throw fail('poe.ninja không có đủ giá cho league này', 'poe.ninja does not have enough prices for this league');
  p[old.unit] = 1;
  const last = old.last || old.league; return { ...old, league, ...(last !== league ? { last } : { last: undefined }), divine: +divine.toFixed(2) || old.divine, date: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC', guess: Object.keys(old.p).filter(n => p[n] == null), p: { ...old.p, ...p }, ...(Object.keys(vol).length && { vol }) };
}

/** Loại đồ Unique ở poe.ninja (tài liệu: https://poe.ninja/docs/api, mục stash item overview). */
export const UNIQUES = { poe1: ['UniqueWeapon', 'UniqueArmour', 'UniqueAccessory', 'UniqueJewel', 'UniqueFlask', 'UniqueTincture'], poe2: ['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueJewels', 'UniqueFlasks', 'UniqueCharms'] };
/** Giá Unique theo "Tên, Base": [giá thấp nhất, số món đang rao, giá từng biến thể, giá bản có sẵn 5 và 6 link, các dòng mà bản Foulborn đổi]. Giá thấp nhất không lấy từ bản nhiều link, trừ khi chỉ có bản đó. Bỏ bản Corrupted nếu còn bản thường. */
export function uniquePrices(game, replies, divine) {
  const out = {}, long = {}, dirty = new Set(), n3 = x => +x.toPrecision(3);
  for (const j of replies) for (const l of j?.lines || []) {
    const c = j.core || {}, v = game === 'poe1' ? l.chaosValue : l.primaryValue * (c.primary === 'exalted' ? 1 : c.rates?.exalted || divine), k = `${l.name}, ${l.baseType}`; if (!(v > 0) || !l.name || !l.baseType) continue; if (l.links >= 5) { if (!l.corrupted) { const q = long[k] ??= { n: 0, p: {} }; q.n += l.listingCount || 0; q.p[l.links] = Math.min(q.p[l.links] ?? Infinity, n3(v)); } continue; }
    if (l.corrupted && out[k] && !dirty.has(k)) continue; if (!l.corrupted && dirty.delete(k)) delete out[k]; if (l.corrupted) dirty.add(k);
    const o = out[k] ??= [Infinity, 0]; o[0] = Math.min(o[0], n3(v)); o[1] += l.listingCount || 0; if (l.variant) (o[2] ??= {})[l.variant] = Math.min(o[2][l.variant] ?? Infinity, n3(v)); if (l.mutatedModifiers?.length) { o[2] ??= null; o[3] ??= null; (o[4] ??= {})[l.variant || ''] = l.mutatedModifiers.map(m => m.text.replace(/\s+/g, ' ')); }
  }
  for (const k in long) { const { n, p } = long[k], o = out[k] ??= [Math.min(...Object.values(p)), n]; o[2] ??= null; o[3] = p; } return out;
}
