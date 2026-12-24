// Dựng bản chạy trong trình duyệt (không cần Windows) từ thư mục web. node ci/webapp.mjs <thư mục đích> [file nhân vật nạp sẵn hoặc -] [thư mục kho build]
// Nơi đăng trang tĩnh thường không nhận file nhị phân lạ và .lua, nên gói được viết dạng base64 và script đổi đuôi .txt.
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url'; import { shard } from '../web/build-data.js';
const [out, preset, shelf] = process.argv.slice(2), web = fileURLToPath(new URL('../web/', import.meta.url)); if (!out) throw new Error('thiếu thư mục đích');
rmSync(out, { recursive: true, force: true }); cpSync(web, out, { recursive: true }); for (const f of ['panel.html', 'panel.js']) rmSync(join(out, f));
const E = f => join(out, 'engine', f), info = JSON.parse(readFileSync(E('info.json')));
for (const g of ['poe1', 'poe2']) { const t = readFileSync(E(`${g}.pack`)).toString('base64'); writeFileSync(E(`${g}.txt`), t); rmSync(E(`${g}.pack`)); Object.assign(info[g], { size: t.length, file: `${g}.txt` }); }
for (const f of ['boot', 'advise', 'forge']) renameSync(E(`${f}.lua`), E(`${f}.txt`)); writeFileSync(E('info.json'), JSON.stringify({ ...info, lua: '.txt' }));
let html = readFileSync(join(out, 'index.html'), 'utf8').replace('</title>\n', '</title>\n<meta name="claude:search" content="Path of Exile crafting and upgrade planner that runs Path of Building in the browser. Paste a character code, drag a budget slider and see which runes, quality, anoints, support gems and items give the most damage and toughness for the money. Dark forge look with a glowing budget curve, step list and gear slots. Vietnamese and English.">\n');
if (shelf) { // trang web không mở được địa chỉ ngoài nên mang theo cả kho build, gom thành ít file
  const idx = JSON.parse(readFileSync(join(shelf, 'index.json'))), P = {}; for (const [g, x] of Object.entries(idx.games)) for (const b of x.list) { const f = join(shelf, g, b.q, `${b.f}.json`); if (existsSync(f)) (P[`${g}/${b.q}/s${shard(b.f)}`] ??= {})[b.f] = JSON.parse(readFileSync(f)); }
  for (const [k, v] of Object.entries(P)) { const f = join(out, 'builds', `${k}.json`); mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, JSON.stringify(v)); } writeFileSync(join(out, 'builds', 'index.json'), JSON.stringify(idx)); console.log(Object.keys(P).length, 'mảnh kho build');
}
if (preset && preset !== '-') { cpSync(preset, join(out, 'preset.json')); html = html.replace('<html lang="vi"', '<html lang="vi" data-preset'); } writeFileSync(join(out, 'index.html'), html); console.log('xong', out);
