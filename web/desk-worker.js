// Luồng riêng chạy trọn chương trình Path of Building, cả giao diện: Lua trên WebAssembly, vẽ thẳng lên khung hình của trang bằng WebGL.
import { gather } from './check.js';
import { painter, typeface } from './desk-gl.js';
import { lua, unpack } from './lua.js';
import { tidyXml } from './pob.js';
import { fail, wrap } from './words.js';
import { gunzipSync, gzipSync, unzlibSync, zlibSync } from './zlib.js';

const at = p => new URL(p, import.meta.url), say = m => postMessage(m), enc = new TextEncoder(), dec = new TextDecoder(), r5 = x => Math.round(x * 1e5) / 1e5;
const get = async p => { const r = await fetch(at(p)); if (!r.ok) throw fail(`thiếu file ${p}`, `file ${p} is missing`); return r; }, bitmap = async p => createImageBitmap(await (await get(p)).blob(), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' });
async function pull(p, size) { const r = await get(p), rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; say({ ev: 'load', at: 'pull', done: n, total: size }); } let b = new Uint8Array(await new Blob(parts).arrayBuffer()); if (b[0] === 0x48 && b[1] === 0x34 && b[2] === 0x73) b = Uint8Array.from(atob(dec.decode(b)), c => c.charCodeAt(0)); return b[0] === 0x1f && b[1] === 0x8b ? new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : b; }

/* File của người dùng: giữ hết trong bộ nhớ vì giao diện gốc đọc ghi kiểu chờ xong mới làm tiếp; thay đổi báo ra trang để cất xuống máy. */
const FS = new Map(), DIRS = new Set(['/pob']), up = p => p.slice(0, p.lastIndexOf('/')), clean = p => p.replace(/\/+$/, '') || '/';
function files(op, a, body) {
  const p = clean(a[0] || ''), now = Date.now();
  if (op === 'read') return FS.get(p)?.data ?? null;
  if (op === 'write') { if (!DIRS.has(up(p))) return 'No such file or directory'; FS.set(p, { data: body, at: now }); say({ ev: 'file', op, path: p, data: body }); return ''; }
  if (op === 'mkdir') { for (let q = p; q.length > 1 && !DIRS.has(q); q = up(q)) DIRS.add(q); say({ ev: 'file', op, path: p }); return ''; }
  if (op === 'remove') { if (!FS.delete(p)) return 'No such file or directory'; say({ ev: 'file', op, path: p }); return ''; }
  if (op === 'rmdir') { for (const k of [...FS.keys()]) if (k.startsWith(p + '/')) FS.delete(k); for (const k of [...DIRS]) if (k === p || k.startsWith(p + '/')) DIRS.delete(k); say({ ev: 'file', op, path: p }); return ''; }
  if (op === 'rename') { const q = clean(a[1]); let n = 0; for (const [k, v] of [...FS]) if (k === p || k.startsWith(p + '/')) { FS.delete(k); FS.set(q + k.slice(p.length), v); n++; } for (const k of [...DIRS]) if (k === p || k.startsWith(p + '/')) { DIRS.delete(k); DIRS.add(q + k.slice(p.length)); n++; } if (!n) return 'No such file or directory'; say({ ev: 'file', op, path: p, to: q }); return ''; }
  if (op === 'list') { const q = a[1], dir = clean(up(q)), pat = new RegExp('^' + q.slice(q.lastIndexOf('/') + 1).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i'), L = []; if (a[0] === 'd') { for (const k of DIRS) if (up(k) === dir && pat.test(k.slice(dir.length + 1))) L.push([k.slice(dir.length + 1), 0, 0]); } else for (const [k, v] of FS) if (up(k) === dir && pat.test(k.slice(dir.length + 1))) L.push([k.slice(dir.length + 1), v.data.length, Math.floor(v.at / 1000)]); return L.map(x => x.join('\t')).join('\n'); }
}

/* Hình: tên file trong Path of Building → ô nào trên tấm nào */
let L = null, G = null, clip = '', ids = [null], art = null, cache = new Map(), screen = { w: 1280, h: 720, scale: 1 }, last = 0, prints = null;
const idOf = f => { const k = f.replace(/^\.?\//, ''); let i = ids.indexOf(k); if (i < 0) i = ids.push(k) - 1; return i; };
function find(t, layer, a, b, c, d) {
  a = r5(a); b = r5(b); c = r5(c); d = r5(d); const f = ids[t], k = `${t}|${layer}|${a}|${b}|${c}|${d}`; let r = cache.get(k); if (r !== undefined) return r; const M = (art.at[f] || art.at[`TreeData/${art.version}/${f.slice(9)}`] || []).filter(x => x[0] === layer);
  const x = M.find(x => x[1] === a && x[2] === b && x[3] === c && x[4] === d) || M.find(x => x[1] <= a + 1e-3 && x[2] <= b + 1e-3 && x[3] >= c - 1e-3 && x[4] >= d - 1e-3) || M.find(x => x[1] === 0 && x[2] === 0 && x[3] === 1 && x[4] === 1); r = x ? x.slice(1) : null; if (!r) say({ ev: 'miss', file: f, layer, box: [a, b, c, d] }); if (cache.size > 40000) cache.clear(); cache.set(k, r); return r;
}
function answer(bytes) {
  let e = bytes.indexOf(10); if (e < 0) e = bytes.length; const op = dec.decode(bytes.subarray(0, e)), body = bytes.subarray(e + 1), text = () => dec.decode(body);
  switch (op) {
    case 'tex': return String(idOf(text())); case 'size': { const f = text(), q = art.at[f] || art.at[`TreeData/${art.version}/${f.slice(9)}`]; return q ? `${q[0][7]} ${q[0][8]}` : null; }
    case 'copy': clip = text(); say({ ev: 'copy', text: clip }); return ''; case 'paste': return clip; case 'url': say({ ev: 'url', url: text() }); return '';
    case 'inflate': try { const r = body[0] === 0x1f ? gunzipSync(body) : unzlibSync(body); if (r[0] !== 60 || r.length > 2e7) return r; const t = dec.decode(r), u = tidyXml(t); return u === t ? r : enc.encode(u); /* dán mã poe.ninja kiểu mới vào tab Import */ } catch { return null; } case 'deflate': return zlibSync(body, { level: 9 }); case 'gzip': return gzipSync(body, { level: 9 });
    case 'app': { const s = text(), n = s.indexOf('\n'); say({ ev: 'app', what: s.slice(0, n), data: s.slice(n + 1) }); return ''; }
    case 'fetch': { const [id, url, ...r] = text().split('\n'), k = r.indexOf(''); say({ ev: 'fetch', id, url, header: r.slice(0, k).join('\n'), body: r.slice(k + 1).join('\n') }); return ''; }
    case 'write': { const n = body.indexOf(10); return files(op, [dec.decode(body.subarray(0, n))], body.slice(n + 1)); }
    default: return files(op, text().split('\n')) ?? null;
  }
}

/* Khung hình: chỉ vẽ khi có việc. Vẽ tới lúc hai khung liền nhau giống hệt thì nghỉ, thỉnh thoảng ngó lại cho con trỏ chữ nhấp nháy. */
let inbox = [], due = 0, dead = false, resting = false; // resting: không ai nhìn vào trang (đang chơi game, sang trang khác) thì thôi cả nhịp ngó lại
const same = b => { if (!prints || prints.length !== b.length) return false; for (let i = 0; i < b.length; i++) if (prints[i] !== b[i]) return false; return true; };
function paint() {
  due = 0; if (!L || dead) return; const t = performance.now();
  try {
    if (inbox.length) { const s = inbox.join('\n'); inbox = []; L.call('desk_input', s); }
    L.x.frame(); const busy = L.call('desk_frame') === '1', n = L.x.drawnLen(), p = L.x.drawn() >>> 0, u32 = new Uint32Array(L.x.memory.buffer, p, n), still = same(u32);
    if (!still) { prints = u32.slice(); const q = G.draw(new Float32Array(prints.buffer), new Uint8Array(prints.buffer), screen.w, screen.h); last = performance.now() - t; say({ ev: 'frame', ms: last, quads: q }); }
    look(); if (!due && !(resting && still && !busy && !inbox.length)) plan(inbox.length ? 0 : busy ? 0 : still ? 400 : 16);
  } catch (e) { dead = true; say({ ev: 'dead', error: e.message || String(e) }); }
}
/* Báo trạng thái mỗi khi build đổi. Tính lại rồi thì đợi người chơi ngừng tay mới kiểm cả build, mỗi lần một phép tính nhỏ để chuột không khựng. */
let state = '', touched = 0, round = 0; const nap = ms => new Promise(r => setTimeout(r, ms));
function look() { const s = L.call('desk_state'); if (s === state) return; const [rev, , home] = s.split('\t'), old = state.split('\t'); state = s; say({ ev: 'state', text: s }); if (s === 'LIST') { round++; return; } if (rev !== old[0] || home !== old[2] || old.length < 2) review(); }
async function review() {
  const me = ++round, calm = async () => { do await nap(Math.max(30, 700 - (performance.now() - touched))); while (performance.now() - touched < 700 && me === round); return me === round && !dead; }; if (!await calm()) return; const rev = state;
  try { for await (const F of gather(async (f, a) => { if (!await calm()) throw 0; return L.call(f, a); })) { if (me !== round) return; say({ ev: 'audit', state: rev, facts: F }); } } catch (e) { if (e) say({ ev: 'log', text: `audit: ${e.message || e}` }); }
}
let timer = 0; const plan = ms => { clearTimeout(timer); due = 1; timer = setTimeout(paint, ms); }, wake = () => plan(0);
const input = s => { touched = performance.now(); if (s.startsWith('move') && inbox.at(-1)?.startsWith('move')) inbox[inbox.length - 1] = s; else inbox.push(s); wake(); };

async function start({ game, canvas, size, files: F = [], open }) {
  screen = size; const meta = await (await get('engine/info.json')).json(), ext = meta.lua || '.lua'; if (!meta[game]) throw fail('game này chưa có bộ máy', 'there is no Path of Building package for this game');
  const [pack, code, init, desk, link, audit, tree, ui, type] = await Promise.all([pull(`engine/${meta[game].file || game + '.pack'}`, meta[game].size), get('engine/lua.wasm').then(r => r.arrayBuffer()), get(`engine/boot${ext}`).then(r => r.text()), get(`engine/desk${ext}`).then(r => r.text()), get(`engine/link${ext}`).then(r => r.text()), get(`engine/audit${ext}`).then(r => r.text()), get(`tree/tree-${game}.json`).then(r => r.json()), get('desk/ui.json').then(r => r.json()), get('desk/fonts.json').then(r => r.json())]); say({ ev: 'load', at: 'boot' });
  const imgs = await Promise.all([...tree.pages.map(p => bitmap(`tree/${p[0]}`)), bitmap('desk/ui.webp'), bitmap('desk/fonts.webp')]), pages = imgs.map(img => ({ img, w: img.width, h: img.height })), U = tree.pages.length, face = typeface(type); art = { version: tree.version, at: { ...tree.at } }; for (const [n, [x, y, w, h]] of Object.entries(ui.at)) art.at[n] = [[0, 0, 0, 1, 1, U, x, y, w, h]];
  G = painter(canvas, pages, face, U + 1, find); if (!G) throw fail('máy này không có WebGL2', 'this computer has no WebGL2'); imgs.forEach(i => i.close());
  for (const f of F) { for (let q = up(f.path); q.length > 1; q = up(q)) DIRS.add(q); FS.set(f.path, { data: typeof f.data === 'string' ? enc.encode(f.data) : new Uint8Array(f.data), at: f.at || Date.now() }); } DIRS.add('/pob/Builds');
  L = await lua(await WebAssembly.compile(code), unpack(pack), s => say({ ev: 'log', text: s }), null, answer);
  const b = face.bytes, p = L.x.alloc(b.length) >>> 0; new Uint8Array(L.x.memory.buffer).set(b, p); L.x.fonts(p, b.length); L.x.release(p); L.x.screen(size.w, size.h, size.scale);
  L.run('__DESK = true'); L.run(init, '=boot'); L.x.frame(); L.run(desk, '=desk'); L.run(link, '=link'); L.run(audit, '=audit'); if (open) L.call('desk_open', `${open.name || 'Build'}\n${open.xml}`); say({ ev: 'ready' }); wake();
}
let waits = Promise.resolve();
onmessage = ({ data: m }) => {
  if (m.op === 'input') return input(m.text);
  if (m.op === 'clip') { clip = m.text; return; }
  if (m.op === 'rest') { if (resting !== m.on) { resting = m.on; if (!m.on) wake(); } return; }
  if (m.op === 'size') { screen = m.size; const c = G?.gl.canvas; if (c) { c.width = screen.w; c.height = screen.h; } L?.x.screen(screen.w, screen.h, screen.scale); prints = null; return wake(); }
  waits = waits.then(async () => {
    try {
      if (m.op === 'start') { await start(m); return say({ id: m.id, ok: '' }); }
      if (!L) throw fail('Path of Building chưa mở', 'Path of Building is not open');
      if (m.op === 'call') { const ok = L.call(m.fn, m.arg ?? ''); prints = null; wake(); say({ id: m.id, ok }); }
      if (m.op === 'run') { const ok = L.run(m.src, '=page'); prints = null; wake(); say({ id: m.id, ok }); }
      if (m.op === 'fetched') { L.call('desk_fetched', `${m.key}\n${(m.error || '').replace(/\n/g, ' ')}\n${m.body || ''}`); wake(); }
    } catch (e) { say({ id: m.id, err: m.op === 'start' ? wrap('Path of Building không mở được', 'Path of Building could not open', e) : e.message }); }
  });
};
