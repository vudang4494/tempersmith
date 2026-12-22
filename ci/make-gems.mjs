// Tạo web/gems/<game>.json từ bản clone Path of Building: node ci/make-gems.mjs poe1=/duong/dan poe2=/duong/dan
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { assignments, list, returned } from '../web/luadata.js';

// ---------- Câu mô tả chỉ số, theo src/Modules/StatDescriber.lua ----------
const rnd = (x, d = 0) => Math.round(x * 10 ** d) / 10 ** d, div = (n, d) => x => d == null ? x / n : rnd(x / n, d);
const SPEC = { negate: x => -x, invert_chance: x => 100 - x, negate_and_double: x => -2 * x, divide_by_two_0dp: div(2, 0), divide_by_three: div(3), divide_by_four: div(4), divide_by_five: div(5), divide_by_six: div(6), divide_by_ten_0dp: div(10, 0),
  divide_by_ten_1dp: div(10, 1), divide_by_ten_1dp_if_required: div(10, 1), divide_by_twelve: div(12), divide_by_fifteen_0dp: div(15, 0), divide_by_twenty: div(20), divide_by_fifty: div(50), divide_by_one_hundred: div(100), divide_by_one_hundred_0dp: div(100, 0),
  divide_by_one_hundred_1dp: div(100, 1), divide_by_one_hundred_2dp: div(100, 2), divide_by_one_hundred_2dp_if_required: div(100, 2), divide_by_one_hundred_and_negate: x => -x / 100, divide_by_one_thousand: div(1000), per_minute_to_per_second: div(60, 1),
  per_minute_to_per_second_0dp: div(60, 0), per_minute_to_per_second_1dp: div(60, 1), per_minute_to_per_second_2dp: div(60, 2), per_minute_to_per_second_2dp_if_required: div(60, 2), milliseconds_to_seconds: div(1000), milliseconds_to_seconds_halved: div(2000),
  milliseconds_to_seconds_0dp: div(1000, 0), milliseconds_to_seconds_1dp: div(1000, 1), milliseconds_to_seconds_2dp: div(1000, 2), milliseconds_to_seconds_2dp_if_required: div(1000, 2), deciseconds_to_seconds: div(10), '30%_of_value': x => x * 0.3, '60%_of_value': x => x * 0.6,
  one_hundred_divide_by_value: x => rnd(100 / x, 2), multiplicative_damage_modifier: x => 100 + x, multiplicative_permyriad_damage_modifier: x => 100 + x / 100, times_one_point_five: x => x * 1.5, double: x => x * 2, multiply_by_four: x => x * 4,
  multiply_by_four_and_negate: x => -x * 4, multiply_by_ten: x => x * 10, times_twenty: x => x * 20, multiply_by_one_hundred: x => x * 100, plus_two_hundred: x => x + 200, subtract_one: x => x - 1, add_one: x => x + 1 };
// Game ngắt dòng giữa câu cho vừa khung; nối lại khi dòng trước chưa hết ý
const CUT = /at least \d+$|\b(a|an|the|to|of|for|with|by|have|has|deal|deals|when|while|if|is|are|and|or|on|in|at|from|into|their|your|you|equal|more|less|increased|reduced|chance|per|each|inflict|other|also|can|cannot|Skills|Skill|gain|grant|grants|against|as|than|least|that|which|take|cause|Supported|not|supported|Elemental|within|additional|Consumed|used|will|Shotgun|nearby)$|[,;]$/;
class Describer {
  constructor(root) { this.dir = `${root}/src/Data/StatDescriptions`; this.scopes = new Map(); }
  scope(name) {
    const n = name.replace(/^specific_skill_stat_descriptions\//, '').toLowerCase(); if (this.scopes.has(n)) return this.scopes.get(n);
    const f = [`${this.dir}/Specific_Skill_Stat_Descriptions/${n}.lua`, `${this.dir}/${n}.lua`].find(existsSync); if (!f) throw new Error(`Không thấy file mô tả ${n}`);
    const t = returned(readFileSync(f, 'utf8')), S = [t, ...(t.parent ? this.scope(t.parent) : [])]; this.scopes.set(n, S); return S;
  }
  /** {stat: value} -> các dòng chữ; stat không có câu mô tả thì trả trong `left`. */
  lines(stats, name) {
    const S = this.scope(name), use = new Map(), left = [];
    for (const [s, v] of Object.entries(stats)) { if (!v) continue; const d = S.findIndex(t => t[s] !== undefined); if (d < 0) { left.push(s); continue; } const x = S[d][S[d][s]]; if (x?.[1]) use.set(x, [d, S[d][s]]); }
    const out = [];
    for (const [x] of [...use].sort(([, a], [, b]) => b[0] - a[0] || a[1] - b[1])) {
      const val = list(x.stats).map(s => stats[s] ?? 0), row = list(x[1]).find(q => !q.gem_quality && list(q.limit).every((l, i) => l[1] === '!' ? val[i] !== l[2] : (l[2] === '#' || val[i] <= l[2]) && (l[1] === '#' || val[i] >= l[1]))); if (!row) continue;
      for (const q of list(row)) if (SPEC[q.k]) val[q.v - 1] = SPEC[q.k](val[q.v - 1]);
      const f = (i, sign) => { const v = rnd(val[i], 2); return sign === '+' && v > 0 ? `+${v}` : `${v}`; };
      out.push(...row.text.replace(/\{(\d)?(?::([+-]?)d)?\}/g, (_, n, g) => f(+(n || 0), g)).replace(/%%/g, '%').replace(/\[([^\]|]*)\|?([^\]]*)\]/g, (_, a, b) => b || a).split(/\\n|\n/).map(l => l.trim()).filter(Boolean).reduce((a, l) => { if (a.length && (/^Recently|^[a-z\d(+]/.test(l) || CUT.test(a.at(-1)))) a[a.length - 1] += ` ${l}`; else a.push(l); return a; }, []));
    }
    return { out, left };
  }
}

// Patch notes 1.0 và poe2db ghi "Can no longer be obtained" nhưng dữ liệu không đánh dấu
const GONE = new Set(['Alignment I', 'Alignment II', 'Alignment III', "Brutus' Brain", "Catha's Brilliance"]);
// ---------- Chỉ số theo level và hiệu ứng tính được ----------
const names = v => Object.entries(v || {}).filter(([, on]) => on === true).map(([k]) => k.replace(/^SkillType\./, ''));
const expr = v => list(v).map(x => (x.$ref || x).replace(/^SkillType\./, ''));
const stat20 = (g, s, set, lv, base) => {
  const raw = set.levels?.[lv] || s.levels?.[lv] || {}, how = raw.statInterpolation || {}, actor = raw.actorLevel || s.levels?.[lv]?.levelRequirement || 1, out = {};
  const e = set.baseEffectiveness ?? 1, inc = set.incrementalEffectiveness || 0, eff = g === 'poe2' ? 3.885209 * e * (1 + inc * (actor - 1)) * (1 + (set.damageIncrementalEffectiveness || 0)) ** (actor - 1) : (3.885209 + 0.360246 * (actor - 1)) * e * (1 + inc) ** (actor - 1);
  list(set.stats).forEach((n, i) => { let v = raw[i + 1] ?? (base ? 0 : 1); if (how[i + 1] === 3 && typeof v === 'number') v = Math.floor(eff * v + 0.5); out[n] = v; });
  for (const c of list(set.constantStats)) out[c[1]] = c[2] ?? 1; return out;
};
const flagsOf = x => !x ? [] : x.$ref ? [x.$ref.split('.').pop()] : x.$call ? x.a.flatMap(flagsOf) : [];
function effects(entry, val) {
  const out = [], mult = (entry.mult ?? 1) / (entry.div ?? 1);
  const walk = (x, minion) => {
    if (!x?.$call) return; const a = x.a;
    if (a[0] === 'MinionModifier') { for (const y of a.slice(1)) if (y?.mod) walk(y.mod, 1); return; }
    if (x.$call === 'flag') { const no = /^DealNo(\w+)$/.exec(a[0]); if (no) out.push({ m: no[1] === 'Damage' ? 'Damage' : `${no[1]}Damage`, h: 'MORE', v: -100, ...(minion && { p: 1 }) }); return; }
    if (x.$call !== 'mod' || typeof a[0] !== 'string') return;
    const tags = a.slice(3).filter(t => t && typeof t === 'object' && t.type && t.type !== 'GlobalEffect'), F = flagsOf(a[3]), K = flagsOf(a[4]), v = typeof a[2] === 'number' ? a[2] : typeof val === 'number' ? val * mult : 0;
    out.push({ m: a[0], h: a[1], v: rnd(v, 3), ...(F.length && { f: F }), ...(K.length && { k: K }), ...(tags.length && { c: tags.map(t => [t.type, t.var || t.skillType?.$ref?.replace('SkillType.', '') || t.stat || '', t.neg ? 1 : 0]) }), ...(minion && { p: 1 }) });
  };
  for (const e of list(entry)) walk(e, 0); return out;
}

// ---------- Ai tạo, ai tiêu, ai ăn theo một tài nguyên ----------
const RES = { fire: /fire[_ -]infus/, cold: /cold[_ -]infus/, light: /lightning[_ -]infus/, power: /power_(?:frenzy_endurance_)?charge|power charge/, frenzy: /frenzy_(?:power_and_endurance_)?charge|frenzy charge/, endurance: /endurance_charge|endurance charge/,
  rage: /(?:^|[_ ])rage(?:$|[_ .,])/, corpse: /corpse/, impale: /impale/, abreak: /armour_break|break[_ -](?:\S+[_ ])?armour|breaking (?:their )?armour|broken[_ ]armour/, poison: /poison/, bleed: /bleed/, ignite: /ignit/, freeze: /freez|frozen/, shock: /(?<!after)shock(?!wave)/, chill: /chill/, wither: /wither/, exposure: /exposure/, curse: /(?<!ac)curse/ };
const CONSUME = /consum|spend|spent|requires?_x|extract|expend|remove_/i, PRODUCE = /gain_[x\d]|gain an? |gains? \d|grants?_x|generat|spawn|creat|inflict|apply_|applies_|_on_hit(?:_%)?$|on_hit_magnitude|chance_to_(?:poison|ignite|freeze|shock)|always_(?:ignite|freeze|shock)|global_\w+_on_hit|leav(?:e|ing)|poisoning|breaking|causing them to|as_armour_break|bleed_on_hit|x_times_on_hit/i,
  BLOCK = /cannot|never_|no_longer|quality_display|visual|art_variation|display_fake|threshold|suppress/i;
function roles(texts) {
  const out = { make: new Set(), use: new Set() };
  for (const t of texts) for (const part of t.split(/(?<=[.])\s+/)) { if (BLOCK.test(part)) continue; for (const [r, re] of Object.entries(RES)) if (re.test(part.toLowerCase())) { if (CONSUME.test(part)) out.use.add(r); else if (PRODUCE.test(part)) out.make.add(r); } }
  return { ...(out.make.size && { mk: [...out.make] }), ...(out.use.size && { us: [...out.use] }) };
}

function build(game, root) {
  const data = `${root}/src/Data`, read = f => readFileSync(`${data}/${f}.lua`, 'utf8'), files = ['act_str', 'act_dex', 'act_int', 'other', 'sup_str', 'sup_dex', 'sup_int'], all = {}, D = new Describer(root), map = returned(read('SkillStatMap')), unknown = new Map();
  for (const f of files) Object.assign(all, assignments(read(`Skills/${f}`), 'skills'));
  const skills = [], supports = [], seen = new Set();
  for (const g of Object.values(returned(read('Gems')))) {
    const id = g.grantedEffectId, s = all[id]; if (!s || seen.has(id) || s.hidden || game === 'poe2' && s.support && (g.Tier === 0 && !s.isLineage || GONE.has(g.name))) continue; // Tier 0: gem đã bỏ khỏi game seen.add(id);
    const sets = s.statSets ? list(s.statSets) : [s], scope = q => q.statDescriptionScope || s.statDescriptionScope || 'gem_stat_descriptions', lv = [`${g.naturalMaxLevel || 20}`, '20', '5', '3', '1'].find(n => s.levels?.[n] || sets[0].levels?.[n]) || '1';
    const L = sets.map(q => { const st = stat20(game, s, q, lv, 0); try { const r = D.lines(st, scope(q)); return { st, q, ...r }; } catch (e) { return { st, q, out: [], left: Object.keys(st) }; } });
    const req = [g.reqStr || 0, g.reqDex || 0, g.reqInt || 0], ids = L.flatMap(x => Object.keys(x.st)), common = { i: id, n: g.name.replace(/ Support$/, '').replace(/: \{0\}$/, ''), g: g.tagString || '', d: s.description || '', ...(req.some(Boolean) && { r: req }), ...(g.Tier && { T: g.Tier }), ...roles([s.description || '', ...ids]) };
    if (s.support) {
      const e = [], u = [];
      for (const x of L) for (const [n, v] of Object.entries(x.st)) { const m = x.q.statMap?.[n] || map[n], got = m ? effects(m, v) : []; if (got.length) e.push(...got); else if (v) { u.push(n); unknown.set(n, (unknown.get(n) || 0) + 1); } }
      const lines = [...new Set(L.flatMap(x => x.out))]; if (!lines.length && s.description) lines.push(s.description.replace(/\s*\n\s*/g, ' '));
      // Vài support có câu "deal x% more ..." mà bảng của Path of Building chưa quy ra: đọc thẳng từ câu
      for (const l of lines) { const m = /^(Supported Skills|Detonations from Supported Skills) deal (\d+)% (more|less) (?:(Physical|Fire|Cold|Lightning|Chaos|Elemental|Area|Projectile|Melee|Spell|Attack) )?damage$/i.exec(l); if (!m) continue; const v = m[3] === 'more' ? +m[2] : -m[2], T = m[4] && /Phys|Fire|Cold|Light|Chaos|Elem/.test(m[4]) ? m[4] : '', F = m[4] && !T ? [m[4]] : null; if (!e.some(x => /Damage$/.test(x.m) && x.h === 'MORE' && Math.abs(x.v) === Math.abs(v))) e.push({ m: `${T}Damage`, h: 'MORE', v, ...(F && { f: F }), ...(m[1][0] === 'D' && { c: [['Condition', 'Detonate', 0]] }) }); }
      supports.push({ ...common, l: lines, q: expr(s.requireSkillTypes), x: expr(s.excludeSkillTypes), a: expr(s.addSkillTypes).filter(t => !/^(OR|AND|NOT)$/.test(t)), f: s.gemFamily ? list(s.gemFamily) : [s.plusVersionOf || id], ...(s.ignoreMinionTypes && { im: 1 }), ...(s.isLineage && { li: 1 }), ...(e.length && { e }), ...(u.length && { u }) });
    } else {
      const meta = Object.entries(g).filter(([k]) => /^additionalGrantedEffectId/.test(k)).map(([, v]) => all[v]).find(x => x?.support), top = s.levels?.[lv] || {};
      const types = names(s.skillTypes); if (types.includes('GeneratesInfusion') && /Infusion Remnant/.test(s.description) && !(common.mk || []).some(r => ['fire', 'cold', 'light'].includes(r))) common.mk = [...(common.mk || []), 'fire', 'cold', 'light']; // Snap: loại tuỳ hiệu ứng trên quái
      skills.push({ ...common, t: types, ...(s.minionSkillTypes && { mt: names(s.minionSkillTypes) }), ...(s.cannotBeSupported && { no: 1 }), ...(s.castTime && { c: s.castTime }), ...(top.cooldown && { cd: top.cooldown }), ...(g.weaponRequirements && { w: g.weaponRequirements }), ...(s.fromTree && { tr: 1 }), ...(meta && { h: { q: expr(meta.requireSkillTypes), x: expr(meta.excludeSkillTypes) } }),
        l: L.filter(x => x.out.length).map(x => [x.q.label || s.name, x.out]), F: [...new Set(L.flatMap(x => names(x.q.baseFlags)))] });
    }
  }
  const [commit, date] = execFileSync('git', ['-C', root, 'log', '-1', '--format=%h %cs']).toString().trim().split(' ');
  return { d: { meta: { game, commit, date }, skills, supports }, unknown };
}
mkdirSync(new URL('../web/gems/', import.meta.url), { recursive: true });
for (const arg of process.argv.slice(2)) {
  const [game, root] = arg.split('='), { d, unknown } = build(game, root); if (d.skills.length < 200 || d.supports.length < 150) throw new Error(`Thiếu gem ${game}`);
  const out = new URL(`../web/gems/${game}.json`, import.meta.url); writeFileSync(out, JSON.stringify(d));
  console.log(game, d.meta.commit, `${d.skills.length} skill, ${d.supports.length} support, ${unknown.size} chỉ số không quy ra được, ${(readFileSync(out).length / 1024).toFixed(0)} KB`);
}
