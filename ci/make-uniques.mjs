// Sổ tra đồ Unique theo phiên bản: mỗi món đang có dòng nào, dòng nào đã đổi ở bản nào, thuộc mùa nào, lấy ở đâu, còn rớt không.
// Nguồn duy nhất là kho món Unique của Path of Building nằm trong gói bộ máy, nên bản mới của họ ra là sổ này tự đổi theo.
//   node ci/make-uniques.mjs            ghi web/uniques/poe1.json và poe2.json
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { lua, unpack } from '../web/lua.js';

const WEB = new URL('../web/', import.meta.url), raw = p => readFileSync(new URL(p, WEB)), SAMPLE = { poe1: '../test/elementalist.xml', poe2: '../test/witch.xml' };
const HEAD = /^(?:Variant|Version|Source|Note|League|Implicits|Upgrade|Has Alt|Limited to|Radius|Selected|Crafted|Quality|Sockets|LevelReq|Item Level|Unreleased|Catalyst|Talisman Tier|Charm Slots|Rune|Requires \w+ \d+|Spirit|Armour|Evasion|Energy Shield|Ward|Block chance|Physical Damage|Critical|Attacks per Second)\b[^:]*:|^(?:Shaper|Elder|Warlord|Hunter|Crusader|Redeemer|Synthesised|Searing Exarch|Eater of Worlds|Fractured) Item$|^Requires (?:Level|Class)\b|^LevelReq/;
const bare = s => s.replace(/\{[^}]*\}/g, '').trim(), order = v => v.split('.').reduce((a, x) => a * 1000 + (+x || 0), 0) * (v.split('.').length < 3 ? 1000 : 1), num = s => s ? s.split(',').map(Number) : null;
/** "One Abyssal Socket (Pre 3.21.0)" thành ["One Abyssal Socket", "3.21.0"]; "Current" thành ["", null]. */
export const era = v => { const m = /^(.*?)[\s(:]*\bPre (\d[\d.]*)\s*\)?$/.exec(v); return m ? [m[1].trim(), m[2]] : [v.replace(/[\s(]*\bCurrent\)?$/, '').trim(), null]; };
/* Kho gốc có vài số phiên bản gõ nhầm (2.27, 3.37). Số không thể có thì ghi "?" để app chỉ nói "bản cũ", không đoán. */
const REAL = { poe1: v => /^(?:0\.|1\.[0-3]\.|2\.[0-6]\.|3\.)/.test(`${v}.`) && order(v) <= order(LAST.poe1), poe2: v => order(v) <= order(LAST.poe2) };
export const LAST = { poe1: '3.30.99', poe2: '1.0.99' }; // khi chạy thật thì lấy bản mới nhất mà bộ máy biết
export function read(text, game) {
  const tidy = v => v && (REAL[game](v = v.replace(/\.$/, '')) ? v.split('.').length < 3 ? `${v}.0` : v : '?');
  const R = text.trim().split('\n').map(l => l.trim()).filter(Boolean), get = k => R.filter(l => l.startsWith(`${k}: `)).map(l => l.slice(k.length + 2).trim()), W = get('Version').map(v => tidy(era(v)[1])), V = get('Variant').map(v => { const [n, q] = era(v); return [n, tidy(q)]; });
  const only = l => ({ v: num(/\{variant:([\d,]+)\}/.exec(l)?.[1]), w: num(/\{version:([\d,]+)\}/.exec(l)?.[1]) }), old = V.some(v => v[1]), shown = (l, q) => (!l.w || l.w.some(i => (W[i - 1] ?? null) === q)) && (!l.v || !old || l.v.some(i => (V[i - 1]?.[1] ?? null) === q));
  let top = R.findIndex((l, i) => i && !HEAD.test(l)); const bases = [R[top]]; while (/^\{variant:/.test(bases[0]) && /^\{variant:/.test(R[top + 1])) bases.push(R[++top]);
  const at = R.findIndex(l => l.startsWith('Implicits: ')), n = at < 0 ? 0 : +R[at].slice(11), vers = [...new Set([...W, ...V.map(v => v[1])].filter(Boolean))], out = []; if (!vers.includes('?')) vers.sort((a, b) => order(a) - order(b)); // có số gõ nhầm thì theo thứ tự kho gốc ghi
  R.slice(at < 0 ? top + 1 : at + 1).forEach((l, i) => { const t = bare(l); if (t && !HEAD.test(t)) out.push({ t: (at >= 0 && i < n ? '~' : '') + t, ...only(l) }); });
  // Dòng có mặt ngay trước phiên bản q (null: bản đang rớt), rồi so từng bản với bản kế sau nó: mất dòng nào, thêm dòng nào.
  const join = L => { const J = []; for (const t of L) if (J.length && /^[a-z]/.test(t)) J[J.length - 1] += ` ${t}`; else J.push(t); return J; }, lines = q => [...new Set(join(out.filter(l => shown(l, q)).map(l => l.t)))], ch = {}; vers.forEach((q, i) => { const A = lines(q), B = lines(vers[i + 1] ?? null), gone = A.filter(t => !B.includes(t)), more = B.filter(t => !A.includes(t)); if (gone.length || more.length) ch[q] = [gone, more]; });
  return { b: bare(bases.find(l => shown(only(l), null)) || bases[0]), lg: get('League')[0], s: get('Source').map(s => s.replace(/(?:unique|normal|currency|rare|magic|gem|divination)\{([^}]*)\}/g, '$1')).join('; '), lv: +(/Requires Level (\d+)/.exec(text)?.[1] || get('LevelReq')[0] || 0), now: lines(null), ch, vn: [...new Set(V.filter(v => !v[1] && v[0]).map(v => v[0]))] };
}
if (process.argv[1]?.endsWith('make-uniques.mjs')) for (const g of ['poe1', 'poe2']) {
  const L = await lua(raw('engine/lua.wasm'), unpack(new Uint8Array(gunzipSync(raw(`engine/${g}.pack`))))); for (const s of ['boot', 'advise']) L.run(raw(`engine/${s}.lua`), `=${s}`);
  const ask = (op, a = {}) => JSON.parse(L.call('advise', JSON.stringify({ op, ...a }))); ask('load', { xml: raw(SAMPLE[g]).toString() }); const { raw: S, type, v } = ask('raws'), out = {}; LAST[g] = `${v}.99`;
  for (const k of Object.keys(S).sort()) { const u = read(S[k], g), name = S[k].trim().split('\n')[0].trim(), gone = /no longer obtainable/i.test(u.s), many = u.now.length > 24; const id = `${name}, ${u.b}`; if (out[id]) throw new Error(`trùng ${id}`);
    out[id] = { ...(id !== k && { k }), t: type[u.b] || type[u.b.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ \([^)]*\)$/, '')] || '?', ...(u.lv && { lv: u.lv }), ...(u.lg && { lg: u.lg }), ...(u.s && !gone && { s: u.s }), ...(gone && { x: 1 }), l: many ? u.now.slice(0, 24) : u.now, ...(many && { more: u.now.length - 24 }), ...(Object.keys(u.ch).length && { c: u.ch }), ...(u.vn.length > 1 && { v: u.vn.slice(0, 60) }) }; }
  mkdirSync(new URL('uniques/', WEB), { recursive: true }); writeFileSync(new URL(`uniques/${g}.json`, WEB), JSON.stringify({ v, u: out })); const A = Object.values(out); console.log(g, A.length, 'món', A.filter(u => u.x).length, 'đã ngừng rớt', A.filter(u => u.c).length, 'từng đổi chỉ số', JSON.stringify(out).length, 'byte');
}
