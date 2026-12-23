// Sống sót: một cú đánh to nhất chịu được của từng loại sát thương, quái ở khu này đánh mạnh cỡ nào, mỗi dòng đồ vá được bao nhiêu.
// Công thức lấy từ mã nguồn Path of Building của từng game (CalcDefence.lua, Data.lua). App chỉ dùng công thức và bảng số, không chạy Path of Building.
export const TYPES = ['physical', 'fire', 'cold', 'lightning', 'chaos'];
const STAT = { fire: 'fire', cold: 'cold', lightning: 'light', chaos: 'chaos' };
/** armour: giảm = A / (A + armour x damage). life0: Life gốc, cộng 12 mỗi level. str: Life mỗi điểm Strength. chaosEs: 1 Chaos trừ mấy Energy Shield (0 = đi xuyên qua). */
export const RULE = { poe2: { armour: 10, life0: 16, str: 2, chaosEs: 2 }, poe1: { armour: 5, life0: 38, str: 0.5, chaosEs: 0 } };
// Đòn trung bình của boss theo Path of Building: 1.5 x bảng damage quái x 4 = 6 lần bảng; Chaos lấy 1/2.5 như họ. Boss pinnacle gấp đôi (12 lần, level 82 là 4.244, khớp mức "up to about 4,200" người chơi 1.0 ghi lại).
const BOSS = 6, RARE = 1.5, SHARE = { physical: 0.4, fire: 0.18, cold: 0.18, lightning: 0.18, chaos: 0.06 }, POWER = 4;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), num = v => v == null || v === '' || !Number.isFinite(+v) ? null : +v;

// ---------- Nhân vật ----------
/** Đủ số để tính chưa: cần Life và ba kháng nguyên tố. */
export const ready = ch => num(ch.stats?.life) > 0 && ['fire', 'cold', 'light'].every(k => num(ch.stats?.[k]) != null);
export function sheetOf(ch) {
  const s = ch.stats || {}, v = k => num(s[k]) ?? 0;
  return { life: Math.max(1, v('life')), es: v('es'), armour: v('armour'), evasion: v('evasion'), fire: v('fire'), cold: v('cold'), light: v('light'), chaos: v('chaos'), max: { fire: 75, cold: 75, light: 75, chaos: 75, ...(ch.maxRes || {}) }, tune: ch.tune || {} };
}
/** Phần sát thương còn lọt qua kháng. */
const through = (s, t) => 1 - clamp(s[STAT[t]], -200, Math.min(90, s.max[STAT[t]])) / 100;
const pool = (s, t, g) => t !== 'chaos' ? s.life + s.es : s.life + (RULE[g].chaosEs ? s.es / RULE[g].chaosEs : 0);
export const reduction = (armour, hit, g) => armour > 0 && hit > 0 ? Math.min(0.9, armour / (armour + RULE[g].armour * hit)) : 0;
/** Cú đánh to nhất (số trước khi giảm) mà không chết khi đầy máu. Infinity: miễn nhiễm. */
export function maxHit(s, t, g) {
  if (t === 'chaos' && s.life <= 1) return Infinity; // Chaos Inoculation
  const P = pool(s, t, g), k = s.tune[t] || 1; if (t !== 'physical') return k * P / Math.max(0.05, through(s, t));
  const D = P / 2 + Math.sqrt(P * P / 4 + P * s.armour / RULE[g].armour); return k * Math.min(D, P * 10);
}
/** Một cú đánh lẫn nhiều loại lấy đi bao nhiêu phần máu (1 = vừa đủ chết). */
export function lost(s, d, mix, g) {
  let out = 0; for (const t in mix) { const D = d * mix[t]; if (!(D > 0) || t === 'chaos' && s.life <= 1) continue; const cut = t === 'physical' ? 1 - reduction(s.armour, D, g) : through(s, t); out += D * cut / pool(s, t, g) / (s.tune[t] || 1); }
  return out;
}
/** Tỉ lệ đòn đánh của quái trúng mình. Evasion không làm cú đánh nhỏ lại, chỉ làm nó ít trúng hơn. */
export function hitChance(ev, acc, g) {
  if (!(ev > 0) || !(acc > 0)) return 1;
  return clamp(g === 'poe2' ? 1 - 0.95 * ev / (ev + 4 * acc) : 1.25 * acc / (acc + (ev / 5) ** 0.9), 0.05, 1);
}

// ---------- Quái ----------
const power = (h, L, T) => h.k ? h.k * T[L - 1] : h.s[0] * (1 + h.s[1] * (L - 1)) * (1 + h.s[2]) ** (L - 1);
/** Level khu mà nhân vật level này thường đang đánh. */
export const usualLevel = (g, lvl) => clamp(Math.round(lvl), 1, g === 'poe2' ? 80 : 83);
/** Mọi đòn cần chịu được ở một khu. area: {id, l}; bỏ trống thì chỉ có đòn boss theo level nhân vật. */
export function foes(D, ch) {
  const a = D.areas[ch.area?.id] || null, L = clamp(num(ch.area?.l) ?? a?.l ?? usualLevel(ch.game, ch.level), 1, 100), T = D.dmg, hits = [];
  if (a) for (const i of a.q) { const [who, H] = D.mon[i]; H.forEach(h => hits.push({ who, d: power(h, L, T), m: h.m, atk: !!h.k, est: !!h.e, f: 0.5 / a.q.length / H.length })); }
  const part = hits.length ? 0.5 : 1, bosses = a?.b || [];
  for (const t of TYPES) hits.push({ boss: true, t, d: BOSS * T[L - 1] * (t === 'chaos' ? 0.4 : 1), m: { [t]: 1 }, atk: t === 'physical', f: part * SHARE[t] });
  return { L, area: a, bosses, hits, acc: D.acc?.[L - 1] || 0 };
}
/** Chiêu lớn của boss cuối (PoE1): mỗi chiêu lấy bao nhiêu phần máu. */
export const bigHits = (D, s, F, g) => F.L < 78 ? [] : (D.big || []).map(([n, k, m, pen, uber]) => { const p = { ...s, max: { ...s.max } }; if (pen) for (const e of ['fire', 'cold', 'light']) { p[e] = Math.min(s[e], s.max[e]) - pen; } return { n, d: k * D.dmg[F.L - 1], m, pen, uber, x: lost(p, k * D.dmg[F.L - 1], m, g) }; }).sort((a, b) => b.x - a.x);
/** Đòn mạnh nhất của mỗi loại: quái Rare trong khu và boss. */
export function peaks(F) {
  const out = Object.fromEntries(TYPES.map(t => [t, { rare: 0, who: null, boss: 0 }]));
  for (const h of F.hits) { if (h.boss) { out[h.t].boss = h.d; continue; } for (const t in h.m) { const d = h.d * h.m[t] * RARE; if (h.m[t] >= 0.3 && d > out[t].rare) Object.assign(out[t], { rare: d, who: h.who, est: h.est }); } }
  return out;
}
/** Các con nguy hiểm nhất ở khu này với đúng nhân vật này. */
export function killers(s, F, g, n = 5) {
  const best = new Map(); for (const h of F.hits) if (!h.boss) { const x = lost(s, h.d * RARE, h.m, g); if (!best.has(h.who) || best.get(h.who).x < x) best.set(h.who, { who: h.who, x, d: h.d * RARE, m: h.m, est: h.est }); }
  return [...best.values()].sort((a, b) => b.x - a.x).slice(0, n);
}
/** Chỉ số chịu đòn: các đòn dễ lấy mạng nhất quyết định gần hết. Gấp đôi máu thì gấp đôi chỉ số. */
export function toughness(s, F, g) {
  const seen = hitChance(s.evasion, F.acc, g); let sum = 0;
  for (const h of F.hits) sum += h.f * (h.atk ? seen : 1) * lost(s, h.boss ? h.d : h.d * RARE, h.m, g) ** POWER;
  return sum > 0 ? sum ** (-1 / POWER) : Infinity;
}
/** Từng loại: chịu được bao nhiêu, phải chịu bao nhiêu. Loại yếu nhất đứng đầu. */
export function holes(s, F, g) {
  const P = peaks(F); return TYPES.map(t => { const can = maxHit(s, t, g), need = Math.max(P[t].boss, P[t].rare); return { t, can, need, ...P[t], ratio: can / need }; }).sort((a, b) => a.ratio - b.ratio);
}

// ---------- Món đồ ----------
const EL = { Fire: 'fire', Cold: 'cold', Lightning: 'light', Chaos: 'chaos' }, ARMOUR = /Armour|Helmet|Gloves|Boots|Shield|Targe|Buckler|Focus/, blank = () => ({ life: 0, lifePct: 0, es: 0, armour: 0, evasion: 0, esPct: 0, fire: 0, cold: 0, light: 0, chaos: 0, str: 0, max: {} });
/** Các dòng của món đồ -> phần chúng cộng vào nhân vật. local: món giáp, ba chỉ số phòng thủ trên nó tính riêng ở defOf. */
export function linesGive(lines, local = false) {
  const o = blank();
  for (const raw of lines) for (const l of raw.split('\n')) {
    let m; const x = l.replace(/\(([\d.]+)-([\d.]+)\)/g, (_, a, b) => String((+a + +b) / 2)); // "(20-30)" lấy giữa
    if ((m = /^\+?(-?[\d.]+) to maximum Life$/.exec(x))) o.life += +m[1];
    else if ((m = /^([\d.]+)% increased maximum Life$/.exec(x))) o.lifePct += +m[1];
    else if ((m = /^([+-]?[\d.]+)% to all Elemental Resistances$/.exec(x))) for (const k of ['fire', 'cold', 'light']) o[k] += +m[1];
    else if ((m = /^([+-]?[\d.]+)% to all maximum Elemental Resistances$/.exec(x)) || (m = /^([+-]?[\d.]+)% to all maximum Resistances$/.exec(x))) for (const k of ['fire', 'cold', 'light', ...(/Elemental/.test(x) ? [] : ['chaos'])]) o.max[k] = (o.max[k] || 0) + +m[1];
    else if ((m = /^([+-]?[\d.]+)% to maximum (Fire|Cold|Lightning|Chaos) Resistance$/.exec(x))) o.max[EL[m[2]]] = (o.max[EL[m[2]]] || 0) + +m[1];
    else if ((m = /^([+-]?[\d.]+)% to ((?:Fire|Cold|Lightning|Chaos)(?:(?:, | and )(?:Fire|Cold|Lightning|Chaos))*) Resistances?$/.exec(x))) for (const e of m[2].split(/, | and /)) o[EL[e]] += +m[1];
    else if ((m = /^\+?(-?[\d.]+) to (?:Strength(?: and \w+)?|all Attributes)$/.exec(x))) o.str += +m[1];
    else if (!local && (m = /^\+?(-?[\d.]+) to (maximum Energy Shield|Armour|Evasion Rating)$/.exec(x))) o[{ m: 'es', A: 'armour', E: 'evasion' }[m[2][0]]] += +m[1];
    else if (!local && (m = /^([\d.]+)% increased maximum Energy Shield$/.exec(x))) o.esPct += +m[1];
  }
  return o;
}
/** Armour, Evasion, Energy Shield của một món giáp tự làm: (gốc + cộng thẳng) x (1 + % tăng) x Quality 20%. */
export function defOf(base, lines) {
  const d = base?.d; if (!d) return { armour: 0, evasion: 0, es: 0 }; const f = { armour: 0, evasion: 0, es: 0 }, p = { armour: 0, evasion: 0, es: 0 };
  for (const raw of lines) for (const l0 of raw.split('\n')) { const l = l0.replace(/\(([\d.]+)-([\d.]+)\)/g, (_, a, b) => String((+a + +b) / 2)), has = k => ({ armour: /Armour/, evasion: /Evasion/, es: /Energy Shield/ })[k].test(l); let m;
    if ((m = /^\+?([\d.]+) to (?:maximum Energy Shield|Armour|Evasion Rating)$/.exec(l))) for (const k in f) { if (has(k)) f[k] += +m[1]; }
    else if ((m = /^([\d.]+)% increased (?:Armour|Evasion|Energy Shield)[\w, ]*$/.exec(l)) && !/Recharge|Recovery|maximum/.test(l)) for (const k in p) if (has(k)) p[k] += +m[1]; }
  const one = (b, k) => b > 0 ? (b + f[k]) * (1 + p[k] / 100) * 1.2 : 0; return { armour: one(d.ar, 'armour'), evasion: one(d.ev, 'evasion'), es: one(d.es, 'es') };
}
/** Món đồ người chơi copy -> phần nó cộng vào nhân vật. Chỉ số phòng thủ lấy đúng số ghi trên món. */
export function itemGives(it) {
  if (!it || it.error || !it.base) return blank(); const local = ARMOUR.test(it.base.c), lines = [...it.implicits.flatMap(m => m.lines), ...it.mods.flatMap(m => m.lines), ...(it.loose || []).map(l => l.line), ...(it.bonus || [])], o = linesGive(lines, local);
  if (local) { const d = it.def && it.def.armour + it.def.evasion + it.def.es > 0 ? it.def : defOf(it.base, lines); for (const k of ['armour', 'evasion', 'es']) o[k] += d[k] || 0; } return o;
}
/** Món do app craft thử (các dòng ghi ở dạng khoảng). */
export function stateGives(base, st) { const lines = [...(base.m || []), ...st.mods.flatMap(m => m.txt || m.m.x)], local = ARMOUR.test(base.c), o = linesGive(lines, local); if (local) { const d = defOf(base, lines); for (const k in d) o[k] += d[k]; } return o; }

/** Một điểm trên đồ thành mấy điểm trên nhân vật, vì cây passive còn nhân lên. Suy ra từ tổng người chơi nhập; thiếu món nào thì ước tính món đó. */
export function multipliers(ch, worn) {
  const g = ch.game, s = sheetOf(ch), r = RULE[g], W = Object.values(worn).filter(Boolean), miss = Math.max(0, 9 - W.length), flat = W.reduce((a, w) => a + w.life + w.str * r.str, 0) + miss * 0.8 * ch.level;
  const base = r.life0 + 12 * ch.level + flat, out = { life: clamp(s.life / base, 1, g === 'poe1' ? 3 : 1.6) };
  for (const k of ['armour', 'evasion', 'es']) { const sum = W.reduce((a, w) => a + w[k], 0), all = ['helmet', 'body', 'gloves', 'boots'].every(q => worn[q]); out[k] = all && sum > 0 && s[k] > 0 ? clamp(s[k] / sum, 1, 6) : 1.5; }
  return out;
}
/** Cộng (sign 1) hoặc bỏ (sign -1) một món khỏi nhân vật. */
export function put(s, c, sign, mult, g) {
  const o = { ...s, max: { ...s.max } }; for (const k of ['fire', 'cold', 'light', 'chaos']) { o[k] += sign * c[k]; if (c.max[k]) o.max[k] += sign * c.max[k]; }
  if (s.life > 1) o.life = Math.max(1, (s.life + sign * (c.life + c.str * RULE[g].str) * mult.life) * (1 + sign * c.lifePct / 100 / mult.life));
  for (const k of ['armour', 'evasion', 'es']) o[k] = Math.max(0, s[k] + sign * c[k] * mult[k]); if (c.esPct) o.es = Math.max(0, o.es * (1 + sign * c.esPct / 100 / mult.es)); return o;
}

// ---------- Trọng số phòng thủ theo đúng nhân vật ----------
export const DEFEND = ['life', 'lifePct', 'es', 'armour', 'evasion', 'fireRes', 'coldRes', 'lightRes', 'chaosRes', 'allRes', 'maxRes'];
/** Dòng tiêu biểu khi không biết cụ thể loại đồ. */
const COMMON = lvl => { const f = clamp(lvl / 80, 0.25, 1), n = x => Math.round(x * f); return { life: `+${n(110)} to maximum Life`, lifePct: '7% increased maximum Life', es: `+${n(80)} to maximum Energy Shield`, armour: `+${n(300)} to Armour`, evasion: `+${n(300)} to Evasion Rating`, fireRes: `+${n(40)}% to Fire Resistance`, coldRes: `+${n(40)}% to Cold Resistance`, lightRes: `+${n(40)}% to Lightning Resistance`, chaosRes: `+${n(24)}% to Chaos Resistance`, allRes: `+${n(16)}% to all Elemental Resistances`, maxRes: '+1% to all maximum Elemental Resistances' }; };
/** Mỗi loại dòng phòng thủ đáng bao nhiêu với nhân vật này ở khu này. Dòng vá được nhiều nhất giữ nguyên mức cao nhất cũ (full), các dòng khác tính theo nó.
 *  gear: phần món đang mặc ở ô này cho (đã tính trong số người chơi nhập nên phải bỏ ra trước). lines: dòng bậc cao nhất của từng loại trên base này. */
export function defend(ch, D, { gear = null, lines = {}, base = null, mult = null, full = 98 } = {}) {
  if (!D || !ready(ch)) return null; const g = ch.game, m = mult || multipliers(ch, {}), F = foes(D, ch), local = !!base && ARMOUR.test(base.c); let s = sheetOf(ch); if (gear) s = put(s, gear, -1, m, g);
  const now = toughness(s, F, g), any = COMMON(ch.level), gain = {};
  for (const k of DEFEND) { let best = 0; for (const l of [lines[k] || any[k]].flat()) { const c = linesGive([l], local && !!lines[k]); if (local && lines[k]) { const a = defOf(base, [l]), b = defOf(base, []); for (const q in a) c[q] += a[q] - b[q]; } best = Math.max(best, Math.log(toughness(put(s, c, 1, m, g), F, g) / now)); } gain[k] = Number.isFinite(best) ? best : 0; }
  const top = Math.max(...Object.values(gain)); if (!(top > 0)) return null;
  // Mô hình không biết hết mọi cách chết, nên kéo các dòng lại gần nhau một chút và không dòng nào về 0 hẳn.
  // Kháng nguyên tố dưới mức cần giữ luôn được coi là cần: các chiêu lớn của boss và modifier của bản đồ không nằm trong số đo ở trên.
  const keep = Math.max(s.fire, s.cold, s.light) > -200 ? target(ch.level) : 0, floor = k => { const e = { fireRes: 'fire', coldRes: 'cold', lightRes: 'light' }[k], need = q => clamp((keep - s[q]) / 30, 0, 1); return e ? 0.62 * need(e) : k === 'allRes' ? 0.7 * (need('fire') + need('cold') + need('light')) / 3 : k === 'chaosRes' ? 0.3 * clamp((keep - 25 - s.chaos) / 30, 0, 1) : 0; };
  return Object.fromEntries(DEFEND.map(k => [k, Math.max(0.06, floor(k), (gain[k] / top) ** 0.7) * full]));
}
/** Kháng nguyên tố nên giữ: 75% khi vào bản đồ, trong campaign thấp hơn vì đồ đổi liên tục. */
export const target = lvl => lvl >= 60 ? 75 : lvl >= 40 ? 50 : 35;
/** Đổi đồ xong thì tổng phần kháng nguyên tố còn thiếu (so với mức nên giữ) có tăng lên không. Lấy bớt chỗ dư đắp vào chỗ thiếu thì được. */
export const breaksCap = (a, b, lvl) => { const short = s => ['fire', 'cold', 'light'].reduce((x, k) => x + Math.max(0, target(lvl) - s[k]), 0); return short(b) > short(a) + 2; };
/** So hai trạng thái nhân vật: từng loại chịu hơn kém bao nhiêu phần trăm, và chỉ số chung. */
export function change(a, b, F, g) { return { all: toughness(b, F, g) / toughness(a, F, g) - 1, by: TYPES.map(t => { const x = maxHit(a, t, g), y = maxHit(b, t, g); return [t, Number.isFinite(x) ? y / x - 1 : 0]; }) }; }
