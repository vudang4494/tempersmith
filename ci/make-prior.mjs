// Học trước món nào hợp kiểu nhân vật nào: cho vài chục build khác hẳn nhau trong kho mặc thử mọi Unique, rune và notable, ghi lại lợi ích.
// App dùng bảng này để thử món hứa hẹn nhất trước (web/prior.js). Món không có trong bảng thì được thử sớm, nên bảng cũ không làm sót đồ mới.
//   node ci/make-prior.mjs one <poe1|poe2> <kho build> <bảng giá> <thư mục tạm> [phần] [số phần]
//   node ci/make-prior.mjs join <poe1|poe2> <thư mục tạm> <web/prior/poeN.json>
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { join } from 'node:path';
import { Game } from '../web/core.js'; import { lua, unpack } from '../web/lua.js'; import { broken, chores, gain } from '../web/plan.js'; import { chores1, filled } from '../web/plan-poe1.js'; import { decode } from '../web/pob.js'; import { keyOf } from '../web/prior.js'; import { poe1 } from '../web/rules-poe1.js'; import { poe2 } from '../web/rules-poe2.js'; import { jobsOf } from '../web/unique.js';
const [, , mode, game, ...a] = process.argv, W = new URL('../web/', import.meta.url), raw = f => readFileSync(new URL(f, W)), J = f => JSON.parse(raw(f)), REFS = 28;
if (mode === 'one') {
  const [dir, price, out, part = 0, parts = 1] = a, P = JSON.parse(readFileSync(price))[game], all = JSON.parse(readFileSync(join(dir, 'index.json'))).games[game].list; mkdirSync(out, { recursive: true });
  // mỗi ascendancy một build, ưu tiên skill và kiểu gem chưa có, để bảng phủ được nhiều kiểu chơi
  const pick = [], skills = new Set(), by = {}; for (const b of all) if (b.q === 'hard' || b.q === 'start') (by[b.asc] ??= []).push(b); const A = Object.keys(by).sort(); for (const l of Object.values(by)) l.sort((x, y) => y.score - x.score);
  for (let n = 0; pick.length < REFS && n < 60; n++) for (const [i, k] of A.entries()) { if (pick.length >= REFS) break; const L = by[k].filter(b => !skills.has(b.n) && (b.q === 'start') === ((n + i) % 4 === 3)), seen = t => pick.filter(p => p.tag === t).length, b = L.sort((x, y) => seen(tag(x)) - seen(tag(y)) || y.score - x.score)[0]; if (b) { pick.push({ ...b, tag: tag(b) }); skills.add(b.n); } }
  function tag(b) { return ['minion', 'totem', 'trap', 'mine', 'bow', 'melee', 'projectile', 'spell', 'attack'].find(t => b.tags.includes(t)) || 'other'; }
  console.log(pick.map(b => `${b.n} (${b.asc}, ${b.q}, ${b.tag})`).join('; '));
  for (const [i, b] of pick.entries()) { const to = join(out, `${game}-${i}.json`); if (i % +parts !== +part || existsSync(to)) continue; const t0 = Date.now(), x = JSON.parse(readFileSync(join(dir, game, b.q, `${b.f}.json`))); const r = await trial(await decode(x.code), P); writeFileSync(to, JSON.stringify(r)); console.log(b.n, Object.keys(r).length, 'khoá', Math.round((Date.now() - t0) / 1000), 'giây'); }
} else {
  const [tmp, out] = a, F = readdirSync(tmp).filter(f => f.startsWith(`${game}-`)).sort((x, y) => +x.match(/-(\d+)/)[1] - +y.match(/-(\d+)/)[1]), R = F.map(f => JSON.parse(readFileSync(join(tmp, f)))), K = {}; R.forEach((r, i) => { for (const k in r) (K[k] ??= Array(R.length * 2).fill(null)).splice(i * 2, 2, ...r[k]); });
  // gọn: mỗi số là phần trăm nhân 2, làm tròn; ô trống là món build đó không mặc được
  writeFileSync(out, JSON.stringify({ refs: R.length, k: K })); console.log(game, R.length, 'build mẫu,', Object.keys(K).length, 'khoá');
}
export async function trial(xml, P) {
  const L = await lua(raw('engine/lua.wasm'), unpack(new Uint8Array(gunzipSync(raw(`engine/${game}.pack`))))); for (const f of ['boot', 'advise']) L.run(raw(`engine/${f}.lua`), `=${f}`); const ask = async (op, x = {}) => JSON.parse(L.call('advise', JSON.stringify({ op, ...x }))), info = await ask('load', { xml }), base = info.stats, out = {}, free = { ...P.p }; for (const k in free) free[k] = 0.01;
  const data = new Game(J(`data/${game}.json`), game === 'poe1' ? poe1 : poe2), C = (game === 'poe1' ? await chores1(ask, info, filled(free), data, J('bench-cost.json')) : await chores(ask, info, free)).filter(c => c.kind === 'anoint' || c.kind === 'rune'), names = [...new Set(Object.keys(P.u).map(k => k.slice(0, k.lastIndexOf(', '))))], U = []; for (let i = 0; i < names.length; i += 24) U.push(...await ask('uniques', { names: names.slice(i, i + 24) }));
  const jobs = [...C, ...jobsOf(U, new Set(), P.u, Infinity)]; for (let i = 0; i < jobs.length; i += 8) { const B = jobs.slice(i, i + 8), R = await ask('try', { list: B.map(j => j.try) }); B.forEach((j, n) => { const r = R[n]; if (r.error) return; const g = gain(r, base, 0.35), q = v => Math.max(-250, Math.min(250, Math.round(v * 200))); out[keyOf(j)] ??= [q(g.dmg), q(g.tough)]; }); } void broken; return out;
}
