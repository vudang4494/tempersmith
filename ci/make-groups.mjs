// Nhóm mod thật của game: một món không bao giờ có hai dòng cùng nhóm. Lấy từ bản xuất file game của RePoE, thay cho bảng chép tay trước 0.26.0 (thiếu 238 cặp ở PoE2, 120 ở PoE1).
//   node ci/make-groups.mjs                 tải rồi ghi web/families-table.js và web/engine/rules.json (bản cho bộ dựng Lua)
//   MODS1=… MODS2=… node ci/make-groups.mjs   dùng file mods.min.json có sẵn
import { readFileSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const HOME = fileURLToPath(new URL('..', import.meta.url)), SITE = 'https://repoe-fork.github.io/', DOMAIN = /^(item|misc|crafted|jewel|abyss_jewel|affliction_jewel|unveiled|veiled|delve|flask|tincture|desecrated|reforged|conquerors)$/;
const get = async p => { const r = await fetch(SITE + p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); };
/** { loại dòng: 'nhóm nhóm' }, chỉ ghi loại có nhóm khác tên của chính nó. */
export function groups(M) { const o = {}; for (const m of Object.values(M)) if (DOMAIN.test(m.domain) && /^(prefix|suffix)$/.test(m.generation_type) && m.groups?.length && m.groups.join(' ') !== m.type) o[m.type] = m.groups.join(' '); return Object.fromEntries(Object.entries(o).sort(([a], [b]) => a < b ? -1 : 1)); }
/** Trọng số ước tính của PoE2 theo loại dòng và bậc, để bộ dựng Lua dùng đúng số của trang Craft. Loại không có tên trong bảng: 1000 ở mọi bậc. */
export function weigh(data, poe2) { const w = {}, T = [1, 2, 3, 4, 5, 6, 7, 8]; for (const g of new Set(data.mods.map(m => m.g))) for (const [key, c] of [[g, 'Belt'], [`${g}@Ring`, 'Ring']]) { const L = T.map(t => poe2.weight({ g, T: t }, { c })); while (L.length > 1 && L[L.length - 1] === L[L.length - 2]) L.pop(); if (c === 'Ring' ? JSON.stringify(L) !== JSON.stringify(w[g] || [1000]) : L.length > 1 || L[0] !== 1000) w[key] = L; } return w; }
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const read = v => process.env[v] && JSON.parse(readFileSync(process.env[v])), F = { poe1: groups(read('MODS1') || await get('mods.min.json')), poe2: groups(read('MODS2') || await get('poe2/mods.min.json')) };
  writeFileSync(`${HOME}web/families-table.js`, `// Do ci/make-groups.mjs ghi, đừng sửa tay. Loại dòng của Path of Building: các nhóm mod thật mà nó chiếm. Nguồn: bản xuất file game của RePoE.\nexport default ${JSON.stringify(F, null, 1)};\n`);
  const [{ poe2 }, { REAL }] = await Promise.all([import('../web/rules-poe2.js'), import('../web/scarce.js')]); // hai file này đọc bảng vừa ghi, nên nạp sau
  writeFileSync(`${HOME}web/engine/rules.json`, JSON.stringify({ poe1: { fam: F.poe1 }, poe2: { fam: F.poe2, w: weigh(JSON.parse(readFileSync(`${HOME}web/data/poe2.json`)), poe2), real: REAL } })); console.log('PoE1', Object.keys(F.poe1).length, 'loại, PoE2', Object.keys(F.poe2).length, 'loại');
}
