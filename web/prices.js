// Bảng giá theo tên tiếng Anh, đơn vị: Exalted Orb (PoE2) hoặc Chaos Orb (PoE1).
/** Trộn giá đã lưu, giá ước tính cho essence PoE1 chưa có người bán, và giá người chơi tự sửa. */
export function table(snap, data, custom = {}) {
  const out = { ...snap.p };
  for (const e of data.essences) if (out[e.n] == null) { const t = Object.entries(snap.tier || {}).find(([k]) => e.n.startsWith(k)); if (t) out[e.n] = t[1]; }
  return { ...out, ...custom };
}
export const isGuess = (snap, name) => !!snap.guess?.includes(name) || (snap.p[name] == null && Object.keys(snap.tier || {}).some(k => name.startsWith(k)));

export const TYPES = { poe2: ['Currency', 'Essences', 'Ritual', 'Abyss'], poe1: ['Currency', 'Essence'] };
export const ninjaUrl = (game, league, type) => `https://poe.ninja/${game}/api/economy/exchange/current/overview?league=${encodeURIComponent(league).replace(/%20/g, '+')}&type=${type}`;
/** Gộp các phản hồi của poe.ninja thành một ảnh chụp giá. */
export function fromNinja(game, league, replies, old) {
  const unit = game === 'poe2' ? 'exalted' : 'chaos', p = {}; let divine = 0;
  for (const j of replies) {
    if (!j?.lines?.length) continue;
    const names = new Map((j.items || []).map(x => [x.id, x.name])), c = j.core || {};
    const v = new Map(j.lines.map(l => [l.id, l.primaryValue])), inPrimary = id => id === c.primary ? 1 : v.get(id) ?? (c.rates?.[id] ? 1 / c.rates[id] : undefined);
    const u = inPrimary(unit); if (!u) continue; // không quy đổi được thì bỏ qua, không đoán
    divine ||= (inPrimary('divine') || 0) / u;
    for (const [id, x] of v) if (names.get(id) && x > 0) p[names.get(id)] = +(x / u).toFixed(4);
  }
  if (Object.keys(p).length < 10) throw new Error('poe.ninja không có đủ giá cho league này');
  p[old.unit] = 1;
  for (const g of old.guess || []) p[g] ??= old.p[g];
  return { ...old, league, divine: +divine.toFixed(2) || old.divine, date: new Date().toISOString().slice(0, 16).replace('T', ' '), p: { ...old.p, ...p } };
}
