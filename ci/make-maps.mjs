// Mọi mod của map (PoE1) và waystone (PoE2), lấy từ bản xuất file game của RePoE (repoe-fork.github.io), bản mới nhất của game.
//   node ci/make-maps.mjs                tải rồi ghi web/maps/poe1.json, poe2.json
//   MODS1=… MODS2=… node ci/make-maps.mjs   dùng file mods.min.json có sẵn
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const HOME = fileURLToPath(new URL('..', import.meta.url)), SITE = 'https://repoe-fork.github.io/';
const get = async p => { const r = await fetch(SITE + p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r; };
/* Bậc theo thứ tự yếu tới mạnh; X là mod riêng của map khó nhất (T17 của PoE1) hoặc mod Abyss gắn thêm (PoE2) */
const TIERS = { poe1: ['low_tier_map', 'mid_tier_map', 'top_tier_map', 'uber_tier_map'], poe2: ['map_key_low', 'map_key_medium', 'map_key_high', 'map_key_highest'] };
/* Dòng thưởng, không ảnh hưởng tới việc sống hay chết */
const LOOT = /found in (?:this )?Area|increased Pack size|more Pack size|Atlas Drops|Magic and Rare Monsters$|more chance of Monster Modifiers|more Effectiveness|increased number of Rare Monsters|Experience/i;
/* Hiệu lực quái (PoE2) nằm ở dòng thưởng nhưng làm quái trâu hơn */
const TOUGH = /^Monsters have ([\d.]+)% more Effectiveness$/;
const plain = s => s.replace(/\[([^\]|]+)\|([^\]]+)\]/g, '$2').replace(/\[([^\]]+)\]/g, '$1');
export function pick(game, M) {
  const out = new Map(), groups = []; for (const m of Object.values(M)) {
    const W = Object.fromEntries(m.spawn_weights.map(w => [w.tag, w.weight])), side = { prefix: 'P', suffix: 'S', unique: 'U' }[m.generation_type]; if (!side || !m.text) continue;
    let t = m.domain === 'area' ? TIERS[game].map((k, i) => W[k] > 0 ? i : -1).filter(i => i >= 0) : []; if (game === 'poe2' && m.domain === 'desecrated' && W.map > 0) t = [4]; if (!t.length) continue;
    // Mod chỉ có thưởng vẫn được ghi (không dòng nào), vì nó chiếm chỗ khi rút mod ngẫu nhiên
    const all = plain(m.text).split('\n').map(l => l.trim()).filter(Boolean), x = all.filter(l => !LOOT.test(l)), e = all.reduce((n, l) => n + +(TOUGH.exec(l)?.[1] || 0), 0), gr = (m.groups || []).join(); let g = groups.indexOf(gr); if (g < 0) g = groups.push(gr) - 1; if (/^for \d+ seconds|^after /.test(x[1] || '')) x.splice(0, 2, `${x[0]} ${x[1]}`);
    const k = `${side}|${m.name}|${x.join('|').replace(/[\d.()-]+/g, '#')}`; if (!out.has(k)) out.set(k, { n: m.name, k: side, g, t: {}, w: {} }); const o = out.get(k); for (const i of t) { o.t[i] = x; o.w[i] = (o.w[i] || 0) + (i === 4 ? 0 : W[TIERS[game][i]]); if (e) (o.e ??= {})[i] = e; }
  }
  return [...out.values()].sort((a, b) => a.n < b.n ? -1 : 1);
}
/** Mod làm một đòn của con Rare đau hơn (PoE2): mỗi dòng Extra cho bao nhiêu phần, dòng Extra Crits tăng tỉ lệ chí mạng bao nhiêu. Dùng ở web/rares.js. */
export function harder(M) {
  const gain = {}; let crit = 0; for (const m of Object.values(M)) if (m.domain === 'monster' && /^(prefix|suffix)$/.test(m.generation_type) && m.spawn_weights.some(w => w.weight > 0)) for (const s of m.stats) { const q = /^non_skill_base_all_damage_%_to_gain_as_(fire|cold|lightning|chaos)$/.exec(s.id); if (q) gain[q[1]] = s.max / 100; if (s.id === 'critical_strike_chance_+%') crit = Math.max(crit, s.max); }
  return Object.keys(gain).length === 4 ? { gain, crit } : null;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(`${HOME}web/maps`, { recursive: true }); for (const [g, dir, env] of [['poe1', '', 'MODS1'], ['poe2', 'poe2/', 'MODS2']]) {
    const M = process.env[env] ? JSON.parse(readFileSync(process.env[env])) : await (await get(`${dir}mods.min.json`)).json(), version = (await (await get(`${dir}version.txt`)).text()).trim(), mods = pick(g, M); if (mods.length < 30) throw new Error(`${g}: chỉ thấy ${mods.length} mod map, dữ liệu gốc đã đổi cấu trúc`);
    writeFileSync(`${HOME}web/maps/${g}.json`, JSON.stringify({ meta: { game: g, version }, mods, ...(g === 'poe2' && harder(M) && { rares: harder(M) }) }) + '\n'); console.log(g, version, mods.length, 'mod map');
  }
}
