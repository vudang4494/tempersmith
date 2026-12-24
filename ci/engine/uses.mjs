// Cho Path of Building vẽ cây với mọi class, ascendancy và trạng thái, ghi lại từng ô hình nó dùng để ci/engine/art.py chỉ giữ những ô đó.
// node ci/engine/uses.mjs <poe1|poe2> <gói .pack> <xml bất kỳ> <file ra>
import { readFileSync, writeFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { lua, unpack } from '../../web/lua.js';
const [, , , pack, xml, out] = process.argv, W = new URL('../../web/engine/', import.meta.url), raw = f => readFileSync(new URL(f, W)), L = await lua(raw('lua.wasm'), unpack(new Uint8Array(gunzipSync(readFileSync(pack))))); L.run(raw('boot.lua'), '=boot'); L.run(raw('advise.lua'), '=advise');
const ask = (op, a = {}) => JSON.parse(L.call('advise', JSON.stringify({ op, ...a }))); ask('load', { xml: readFileSync(xml, 'utf8') });
const U = new Map(), r4 = x => Math.round(x * 1e5) / 1e5, see = r => { for (const l of r.quads.split('\n')) { const n = l.split(' ').map(Number), u = [n[10], n[12], n[14], n[16]], v = [n[11], n[13], n[15], n[17]], f = r.tex[n[0]], b = [Math.min(...u), Math.min(...v), Math.max(...u), Math.max(...v)].map(r4); U.set(`${f}|${n[1]}|${b}`, [f, n[1], ...b]); } };
for (const [c, n] of ask('classes')) for (let a = 0; a <= n; a++) { see(ask('draw', { class: c, asc: a })); if (!a) see(ask('draw', { every: true })); }
writeFileSync(out, JSON.stringify([...U.values()])); console.log(U.size, 'ô hình,', new Set([...U.values()].map(x => x[0])).size, 'file');
