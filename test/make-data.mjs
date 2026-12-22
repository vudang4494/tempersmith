// Tạo web/data/<game>.json từ bản clone Path of Building: node test/make-data.mjs poe1=/duong/dan poe2=/duong/dan
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { buildData, dataFiles } from '../web/build-data.js';

const out = new URL('../web/data/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const arg of process.argv.slice(2)) {
  const [game, root] = arg.split('=');
  const files = Object.fromEntries(dataFiles(game).map(f => [f, readFileSync(`${root}/src/Data/${f}.lua`, 'utf8')]));
  const [commit, date] = execFileSync('git', ['-C', root, 'log', '-1', '--format=%h %cs']).toString().trim().split(' ');
  const d = buildData(game, files, { commit, date });
  writeFileSync(new URL(`${game}.json`, out), JSON.stringify(d));
  console.log(game, commit, date, Object.entries(d).filter(([, v]) => Array.isArray(v)).map(([k, v]) => `${k} ${v.length}`).join(', '));
}
