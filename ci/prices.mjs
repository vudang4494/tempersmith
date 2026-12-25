// Lấy giá Hardcore từ poe.ninja, ghi ra một file nhỏ cho app tải. Chạy mỗi giờ trên GitHub Actions.
// Tài liệu poe.ninja: app desktop không gọi API từ máy người dùng; dữ liệu PoE1 làm mới khoảng 15 phút, PoE2 khoảng 1 giờ.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fromNinja, hardcoreLeague, TYPES, UNIQUES, uniquePrices } from '../web/prices.js';

const bundled = JSON.parse(readFileSync(new URL('../web/prices.json', import.meta.url), 'utf8')), out = {};
const get = async path => {
  const r = await fetch(`https://poe.ninja/${path}`, { headers: { 'User-Agent': 'Tempersmith price job (+https://github.com/vudang4494/tempersmith/issues)', Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  await new Promise(f => setTimeout(f, 1000)); // gọi lần lượt, cách nhau 1 giây
  return r.json();
};
for (const g of Object.keys(TYPES)) {
  const league = hardcoreLeague(await get(`${g}/api/economy/leagues`)), replies = [];
  if (!league) throw new Error(`${g}: không thấy league Hardcore`);
  for (const t of TYPES[g]) try { const j = await get(`${g}/api/economy/exchange/current/overview?league=${encodeURIComponent(league)}&type=${t}`); replies.push(j); console.log(g, t, j.lines?.length || 0, 'món'); } catch (e) { if (t === 'Currency') throw e; console.log('bỏ qua', e.message); } // thiếu một loại thì vẫn có giá các loại khác
  out[g] = fromNinja(league, replies, bundled[g]);
  const own = [], got = new Set(); for (const t of UNIQUES[g]) try { const j = await get(`${g}/api/economy/stash/current/item/overview?league=${encodeURIComponent(league)}&type=${t}`); own.push(j); got.add(t); console.log(g, t, j.lines?.length || 0, 'Unique'); } catch (e) { console.log('bỏ qua', e.message); }
  const u = uniquePrices(g, own, out[g].divine); if (UNIQUES[g].slice(0, 3).every(t => got.has(t)) && Object.keys(u).length > 20) { out[g].u = u; const miss = UNIQUES[g].filter(t => !got.has(t)); if (miss.length) out[g].part = miss; } // thiếu vũ khí, giáp hay trang sức thì thôi; thiếu jewel, flask thì ghi lại để app đừng nói là không ai bán
  console.log(g, league, `1 Divine = ${out[g].divine}`, `${Object.keys(out[g].p).length} giá,`, 'chưa có giá mới:', out[g].guess.join(', '));
}
mkdirSync('out', { recursive: true }); writeFileSync('out/prices.json', JSON.stringify(out));
