// Dựng bảng "khu nào có quái gì, mỗi con đánh loại sát thương nào, mạnh cỡ nào" từ dữ liệu game mà Path of Building trích ra.
// Dùng: node ci/make-areas.mjs poe1=<thư mục pob1> poe2=<thư mục pob2>  ->  web/areas/{poe1,poe2}.json
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { assignments, list, returned } from '../web/luadata.js';

// Spell của quái mạnh theo level: PoE2 nhân tuyến tính theo từng skill, PoE1 dùng một hệ số chung (SkillDamageIncrementalEffectiveness) rồi luỹ thừa theo skill.
const EFF = 3.885209, INC1 = 0.360246 / EFF, TYPES = ['physical', 'fire', 'cold', 'lightning', 'chaos'], CAP = t => t[0].toUpperCase() + t.slice(1), r = (x, n = 3) => +x.toFixed(n);
const args = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')));

/** Một đòn: k = bội số của bảng damage quái theo level (đòn đánh); s = [trung bình, a, b] với damage = trung bình x (1 + a(L-1)) x (1 + b)^(L-1) (spell). Kèm tỉ lệ từng loại. */
function hits(mon, S, game) {
  const out = [], mods = list(mon.modList).filter(m => m?.$call === 'mod').map(m => m.a), more = mods.filter(a => a[0] === 'PhysicalDamage' && a[1] === 'MORE').reduce((x, a) => x * (1 + a[2] / 100), 1);
  const base = mon.damage * (mon.baseDamageIgnoresAttackSpeed ? 1 : mon.attackTime) * more;
  for (const id of new Set(list(mon.skillList))) {
    const sk = S[id]; if (!sk) continue; const types = Object.keys(sk.skillTypes || {}).join(' '), L1 = Object.values(sk.levels || {})[0] || {};
    for (const q of sk.statSets ? list(sk.statSets) : [sk]) {
      const names = list(q.stats), K = Object.fromEntries(list(q.constantStats).map(c => [c[1], c[2]])), lv = Object.values(q.levels || {})[0] || {}; if (names.includes('base_deal_no_damage')) continue;
      const conv = {}; let left = 100; for (const t of TYPES.slice(1)) { const c = Math.min(left, (K[`active_skill_base_physical_damage_%_to_convert_to_${t}`] || K[`skill_physical_damage_%_to_convert_to_${t}`] || 0) + mods.filter(a => a[0] === `SkillPhysicalDamageConvertTo${CAP(t)}` || a[0] === `PhysicalDamageConvertTo${CAP(t)}`).reduce((x, a) => x + a[2], 0)); if (c > 0) { conv[t] = c / 100; left -= c; } }
      const gain = Object.fromEntries(TYPES.map(t => [t, mods.filter(a => a[0] === `DamageGainAs${CAP(t)}` || a[0] === `PhysicalDamageGainAs${CAP(t)}`).reduce((x, a) => x + a[2], 0) / 100]).filter(q => q[1])), mix = {};
      const put = (t, x) => { if (x > 0) mix[t] = (mix[t] || 0) + x; };
      if (/Attack/.test(types) && !/\bSpell\b/.test(types)) {
        const k = base * (L1.baseMultiplier || q.baseMultiplier || 1); put('physical', left / 100); for (const t in conv) put(t, conv[t]); for (const t in gain) put(t, gain[t]);
        out.push({ k: r(k), m: mix });
      } else {
        const mean = {}; for (const t of TYPES) { const i = names.indexOf(`spell_minimum_base_${t}_damage`); if (i < 0) continue; const a = lv[i + 1], b = lv[i + 2], eff = lv.statInterpolation?.[i + 1] === 3; if (!(b > 0)) continue; mean[t] = (a + b) / 2 * (eff ? EFF * (q.baseEffectiveness ?? 1) : 0); }
        const T = Object.values(mean).reduce((a, x) => a + x, 0); if (!T) continue; for (const t in mean) if (t === 'physical') { put('physical', mean[t] / T * left / 100); for (const c in conv) put(c, mean[t] / T * conv[c]); } else put(t, mean[t] / T);
        out.push({ s: game === 'poe1' ? [r(T), r(INC1, 4), r(q.incrementalEffectiveness || 0, 4)] : [r(T), r(q.incrementalEffectiveness || 0, 4), r(q.damageIncrementalEffectiveness || 0, 4)], m: mix });
      }
    }
  }
  for (const h of out) for (const t in h.m) h.m[t] = r(h.m[t], 2);
  // Game ghi "fire_affinity" cho quái đánh Lửa. Loại nào có nhãn mà không thấy trong các đòn đọc được thì ước tính bằng đòn trung vị (1.3 lần bảng damage), đánh dấu e.
  const seen = new Set(out.flatMap(h => Object.keys(h.m).filter(t => h.m[t] >= 0.3)));
  for (const t of TYPES) if (list(mon.monsterTags).includes(`${t}_affinity`) && !seen.has(t)) out.push({ k: r(Math.max(base, 1.3)), m: { [t]: 1 }, e: 1 });
  return [...new Map(out.map(h => [JSON.stringify(h), h])).values()];
}
const power = (h, L, table) => h.k ? h.k * table[L - 1] : h.s[0] * (1 + h.s[1] * (L - 1)) * (1 + h.s[2]) ** (L - 1);

for (const [game, root] of Object.entries(args)) {
  const txt = f => readFileSync(`${root}/src/Data/${f}`, 'utf8'), M = assignments(txt('Spectres.lua'), 'minions'), S = Object.assign({}, ...['spectre', 'minion', 'other'].map(f => assignments(txt(`Skills/${f}.lua`), 'skills'))), A = assignments(txt('WorldAreas.lua'), 'worldAreas');
  const nums = name => new RegExp(`${name} = \\{([^}]*)\\}`).exec(txt('Misc.lua'))[1].split(',').map(Number).filter(x => x > 0).map(x => r(x, 1)), dmg = nums('monsterDamageTable'), acc = nums('monsterAccuracyTable');
  // Cùng một tên có thể có nhiều biến thể: gộp mọi đòn của chúng
  const byName = new Map(); for (const m of Object.values(M)) { const h = hits(m, S, game); byName.set(m.name, [...(byName.get(m.name) || []), ...h]); }
  const mon = [], idx = new Map(), areas = {}, use = n => { if (!idx.has(n)) { let h = byName.get(n) || []; h = [...new Map(h.map(q => [JSON.stringify(q), q])).values()]; const at = 60; // chỉ giữ đòn mạnh nhất của từng loại sát thương chính
    const best = new Map(); for (const q of h.sort((a, b) => power(b, at, dmg) - power(a, at, dmg))) { const main = Object.entries(q.m).sort((a, b) => b[1] - a[1])[0]?.[0]; if (main && (!best.has(main) || best.get(main).e && !q.e)) best.set(main, q); } idx.set(n, mon.length); mon.push([n, [...best.values()]]); } return idx.get(n); };
  for (const [id, a] of Object.entries(A)) { const q = list(a.monsterVarieties); if (a.isHideout || !(a.level >= 1 && a.level <= 100) || !a.baseName || !q.length && !list(a.bossVarieties).length) continue; areas[id] = { n: a.baseName, l: a.level, a: a.act, ...(a.isMap && { m: 1 }), q: q.map(use), b: list(a.bossVarieties) }; }
  // Chiêu lớn của boss cuối (chỉ PoE1: bảng trong bản PoE2 vẫn là boss của PoE1). k: bội số của bảng damage ở lần roll cao nhất
  const big = game !== 'poe1' ? [] : Object.entries(returned(txt('BossSkills.lua')).bossSkills).filter(([, b]) => b.DamageType !== 'DamageOverTime').map(([n, b]) => {
    const add = b.additionalStats?.base || {}, m = {}; let k = 0; for (const [t, v] of Object.entries(b.DamageMultipliers)) { const x = v[1] + 100 * v[2]; k += x; const conv = TYPES.slice(1).map(c => [c, add[`PhysicalDamageSkillConvertTo${CAP(c)}`] || 0]), sum = Math.max(100, conv.reduce((a, c) => a + c[1], 0)); if (t !== 'Physical') { m[t.toLowerCase()] = (m[t.toLowerCase()] || 0) + x; continue; } let left = 1; for (const [c, p] of conv) if (p) { m[c] = (m[c] || 0) + x * p / sum; left -= p / sum; } if (left > 0.001) m.physical = (m.physical || 0) + x * left; }
    for (const t in m) m[t] = r(m[t] / k, 2); return [n, r(k, 1), m, Math.max(0, ...Object.values(b.DamagePenetrations || {}).map(Number).filter(Number.isFinite)), r(b.UberDamageMultiplier || 1, 2)]; });
  let commit = ''; try { commit = execFileSync('git', ['-C', root, 'rev-parse', '--short=7', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { /* không phải thư mục git */ }
  mkdirSync('web/areas', { recursive: true }); const out = JSON.stringify({ meta: { game, commit }, dmg, acc, big, mon, areas }); writeFileSync(`web/areas/${game}.json`, out);
  const has = mon.filter(m => m[1].length).length; console.log(`${game}: ${Object.keys(areas).length} khu, ${mon.length} quái (${has} có số damage), ${(out.length / 1024).toFixed(0)} KB, commit ${commit}`);
}
