// Dựng bản chạy trong trình duyệt (không cần Windows) từ thư mục web. node ci/webapp.mjs <thư mục đích> [file nhân vật nạp sẵn]
// Nơi đăng trang tĩnh thường không nhận file nhị phân lạ và .lua, nên gói được viết dạng base64 và script đổi đuôi .txt.
import { cpSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
const [out, preset] = process.argv.slice(2), web = fileURLToPath(new URL('../web/', import.meta.url)); if (!out) throw new Error('thiếu thư mục đích');
rmSync(out, { recursive: true, force: true }); cpSync(web, out, { recursive: true }); for (const f of ['panel.html', 'panel.js']) rmSync(join(out, f));
const E = f => join(out, 'engine', f), info = JSON.parse(readFileSync(E('info.json')));
for (const g of Object.keys(info)) { const t = readFileSync(E(`${g}.pack`)).toString('base64'); writeFileSync(E(`${g}.txt`), t); rmSync(E(`${g}.pack`)); Object.assign(info[g], { size: t.length, file: `${g}.txt` }); }
for (const f of ['boot', 'advise']) renameSync(E(`${f}.lua`), E(`${f}.txt`)); writeFileSync(E('info.json'), JSON.stringify({ ...info, lua: '.txt' }));
let html = readFileSync(join(out, 'index.html'), 'utf8').replace('</title>\n', '</title>\n<meta name="claude:search" content="Path of Exile crafting and upgrade planner that runs Path of Building in the browser. Paste a character code, drag a budget slider and see which runes, quality, anoints, support gems and items give the most damage and toughness for the money. Dark forge look with a glowing budget curve, step list and gear slots. Vietnamese and English.">\n');
if (preset) { cpSync(preset, join(out, 'preset.json')); html = html.replace('<html lang="vi"', '<html lang="vi" data-preset'); } writeFileSync(join(out, 'index.html'), html); console.log('xong', out);
