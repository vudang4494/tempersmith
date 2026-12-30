// Mã của rune, soul core, idol trong file game -> tên, để đọc mã nhân vật kiểu mới của poe.ninja (ghi "Rune ID: Metadata/Items/SoulCores/..." thay cho tên). Nguồn: bản xuất file game của RePoE.
//   node ci/make-runes.mjs            tải rồi ghi web/rune-ids.js
//   BASES2=… node ci/make-runes.mjs   dùng file base_items.min.json có sẵn
import { readFileSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const B = process.env.BASES2 ? JSON.parse(readFileSync(process.env.BASES2)) : await fetch('https://repoe-fork.github.io/poe2/base_items.min.json').then(r => { if (!r.ok) throw new Error(`base_items: ${r.status}`); return r.json(); });
/* Path of Building viết không dấu */
const M = Object.fromEntries(Object.entries(B).filter(([k, v]) => k.includes('/SoulCores/') && v.name).map(([k, v]) => [k.split('/').pop(), v.name.replace('Mjölner', 'Mjolner')]).sort(([a], [b]) => a < b ? -1 : 1)); if (Object.keys(M).length < 250) throw new Error('thiếu dữ liệu rune');
writeFileSync(fileURLToPath(new URL('../web/rune-ids.js', import.meta.url)), `// Do ci/make-runes.mjs ghi, đừng sửa tay. Mã trong file game của rune, soul core, idol -> tên. Nguồn: bản xuất file game của RePoE.\nexport default ${JSON.stringify(M, null, 1)};\n`); console.log(Object.keys(M).length, 'mã');
