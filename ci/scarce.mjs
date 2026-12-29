// Ghi vào danh mục kho build: mỗi build có mấy món Rare dễ kiếm, tốt, khó kiếm, rất hiếm (so với đồ người chơi Hardcore đang mặc), và có món nào game không bao giờ cho ra không.
//   node ci/scarce.mjs <thư mục kho>
import { readFileSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; import { inflateSync } from 'node:zlib';
import { Game } from '../web/core.js'; import { poe1 } from '../web/rules-poe1.js'; import { poe2 } from '../web/rules-poe2.js'; import { survey, totals } from '../web/scarce.js';
const WEB = fileURLToPath(new URL('../web/', import.meta.url)), dir = process.argv[2], X = JSON.parse(readFileSync(`${dir}/index.json`)), R = { poe1, poe2 };
for (const [g, v] of Object.entries(X.games)) { const game = new Game(JSON.parse(readFileSync(`${WEB}data/${g}.json`)), R[g]); let never = 0; for (const b of v.list) { const t = totals(survey(game, inflateSync(Buffer.from(JSON.parse(readFileSync(`${dir}/${g}/${b.q}/${b.f}.json`)).code, 'base64url')).toString('utf8'))); delete b.never; delete b.rr; if (g === 'poe2') b.rr = t.rr; if (t.never) { b.never = 1; never++; } } console.log(g, v.list.length, 'build,', never, 'build có món không thể tồn tại'); }
writeFileSync(`${dir}/index.json`, JSON.stringify(X));
