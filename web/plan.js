// Lập kế hoạch nâng nhân vật: gom mọi việc làm được, hỏi Path of Building từng việc, rồi chọn cách tiêu tiền tốt nhất.
// Không có điểm số tự chế ở đây: mọi con số là chỉ số nhân vật trước và sau do Path of Building tính.
import { fam } from './families.js';
import { mid, template } from './keys.js';
import { uses } from './quality.js';
import { cheapest, conflict } from './solve.js';

export const HITS = ['Physical', 'Fire', 'Cold', 'Lightning', 'Chaos'];
const SHARE = { Physical: 0.35, Fire: 0.15, Cold: 0.15, Lightning: 0.15, Chaos: 0.2 }, ELE = ['Fire', 'Cold', 'Lightning'];
/** Độ trâu: đòn to nhất chịu được của từng loại lấy trung bình điều hoà (loại yếu nhất kéo xuống mạnh nhất), ghép với máu hiệu dụng. */
export function tough(r) { let h = 0; for (const t of HITS) h += SHARE[t] / Math.max(1, r[`${t}MaximumHitTaken`]); return Math.sqrt(Math.max(1, r.TotalEHP) / h); }
/* Hết sạch (cầm gậy thì không bắn cung được): coi như mất 95%, không được coi là "không đổi" */
const ln = (a, b) => b > 0 ? a > 0 ? Math.max(-3, Math.log(a / b)) : -3 : 0, mix = (d, t, taste) => taste * d + (1 - taste) * t;
/** Lời của một thay đổi, thang logarit nên cộng dồn được. taste: 0 chỉ cần trâu, 1 chỉ cần damage. */
export function gain(r, b, taste = 0.35, fast = false) { const dmg = ln(r.dps, b.dps), t = fast ? 0 : ln(tough(r), tough(b)); return { dmg, tough: t, sum: mix(dmg, t, taste) }; }
/** Những thứ không được đánh đổi: kháng tụt dưới trần, thiếu chỉ số để mặc đồ, mất Spirit, chậm đi. */
/** Đổi xong thì thiếu chỉ số nào mà trước đó không thiếu. */
export const lacks = (r, b) => ['Str', 'Dex', 'Int'].find(a => r[`Req${a}`] - r[a] > Math.max(0, b[`Req${a}`] - b[a])) || null;
export function broken(r, b) {
  for (const e of ELE) if (r[e] < Math.min(b[`${e}Max`] || 75, b[e])) return e;
  const a = lacks(r, b); if (a) return a;
  if (r.Spirit < b.Spirit - Math.max(5, b.Spirit * 0.02)) return 'Spirit'; if (r.EffectiveMovementSpeedMod < b.EffectiveMovementSpeedMod - 1e-6) return 'Speed'; if (r.ManaUnreserved < 0 && b.ManaUnreserved >= 0 || r.LifeUnreserved <= 0 && b.LifeUnreserved > 0) return 'Aura'; return null;
}
/** Dòng xuống hàng giữa câu thì nối lại. */
export function whole(lines) { const o = []; for (const x of lines.flatMap(y => y.split('\n'))) if (o.length && /^[a-z]/.test(x)) o[o.length - 1] += ` ${x}`; else o.push(x); return o; }
/** Dòng chỉ có tác dụng khi người chơi làm điều gì đó. */
// Mã xuất từ poe.ninja luôn bật sẵn "địch đang Bleeding, Ignited, Chilled" dù nhân vật không gây được, nên các dòng "against ... Enemies" cũng không được tính là luôn có.
const STATE = '(?:Bleeding|Poisoned|Ignited|Burning|Chilled|Frozen|Shocked|Blinded|Cursed|Hexed|Marked|Maimed|Hindered|Slowed|Stunned|Taunted|Intimidated|Unnerved|Withered|Scorched|Brittle|Sapped|Impaled|Immobilised|Unique|Rare)';
export const conditional = x => /\b(if you|if an?|while (?!Dead)|when|whenever|recently|during|on (hit|kill)|until|every \d|after)\b/i.test(x) || new RegExp(`\\b(?:against|to|from|on|per|by) (?:\\w+ )?${STATE}(?:,? (?:or|and) ${STATE})? Enem|Enemies (?:that are |affected by |you |with )|Marked Enem|Enemies (?:\\w+ (?:or \\w+ )?)?by you|for each \\w+ on (?:the )?Enem`, 'i').test(x);

export const LIQUID = { Ire: 'Diluted Liquid Ire', Guilt: 'Diluted Liquid Guilt', Greed: 'Diluted Liquid Greed', Paranoia: 'Liquid Paranoia', Envy: 'Liquid Envy', Disgust: 'Liquid Disgust', Despair: 'Liquid Despair', Fear: 'Concentrated Liquid Fear', Suffering: 'Concentrated Liquid Suffering', Isolation: 'Concentrated Liquid Isolation', Melancholy: 'Potent Liquid Melancholy', Ferocity: 'Potent Liquid Ferocity', Contempt: 'Potent Liquid Contempt' };
const CATALYST = ['Flesh Catalyst', 'Neural Catalyst', 'Carapace Catalyst', "Uul-Netol's Catalyst", "Xoph's Catalyst", "Tul's Catalyst", "Esh's Catalyst", "Chayula's Catalyst", 'Reaver Catalyst', 'Sibilant Catalyst', 'Skittering Catalyst', 'Adaptive Catalyst', 'Necrotic Catalyst'];
const SOCKETED = ['Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots'], JEWELLERY = /Ring|Amulet|Belt|Quiver/;
/** Số lỗ khảm thêm được bằng Artificer's Orb: áo và vũ khí hai tay 2, còn lại 1. */
export const maxSockets = g => JEWELLERY.test(g.type) ? 0 : /^(Two Hand|Bow|Crossbow|Staff|Warstaff|Quarterstaff|Talisman|Body Armour)/.test(g.type) ? 2 : 1;
const uni = g => /^(UNIQUE|RELIC)$/.test(g.rarity); export const polish = (slot, g) => /^(Wand|Staff|Sceptre)$/.test(g.type) ? "Arcanist's Etcher" : slot.startsWith('Weapon') && !/Focus|Shield|Buckler|Targe/.test(g.type) ? "Blacksmith's Whetstone" : "Armourer's Scrap";
/* Cùng một cơ chế thì cộng dồn kém: chỉ lấy một */
const KIN = [[/taken from Mana before Life/i, 'mana']], kin = L => KIN.find(([re]) => (L || []).some(x => re.test(x)))?.[1] || null;
const count = L => { const m = new Map(); for (const [n, q] of L) m.set(n, (m.get(n) || 0) + q); return [...m]; };

/** Suất mà một rune có giới hạn chiếm: cùng suất thì cả người chỉ được bấy nhiêu, dù khác tên. */
const quota = c => c.lid || c.name;
/** Mọi việc làm được ngay trên đồ và gem đang có. place: hai việc cùng place thì chỉ chọn một. */
export async function chores(ask, info, P, { max = Infinity } = {}) {
  const out = [], add = (o, use) => { const u = count(use); let cost = 0; for (const [n, q] of u) { if (!(P[n] > 0)) return; cost += P[n] * q; } if (cost <= max) out.push({ ...o, use: u, cost, kin: kin(o.lines) }); };
  const G = Object.entries(info.gear).filter(([, g]) => !g.corrupted), S = G.filter(([s, g]) => SOCKETED.includes(s) && !JEWELLERY.test(g.type));
  for (const [slot, g] of S) if (g.quality < 20) add({ kind: 'quality', place: `q:${slot}`, slot, from: Math.round(g.quality), try: { slot, quality: 20 } }, [[polish(slot, g), uses(g.quality, g.ilvl, uni(g))]]);
  const R = S.length ? await ask('runes', { slots: S.map(x => x[0]) }) : {}, FIXED = /additional Crafted|Modifier allowed|Can roll |Transforms|When socketed|Destroys|-Touched/; // rune đổi cấu trúc món đồ: gỡ ra là hỏng món
  for (const [slot, g] of S) { const have = g.runes.slice(0, g.sockets).map(x => x || 'None'), n = Math.max(g.sockets, maxSockets(g)); while (have.length < g.sockets) have.push('None');
    for (let i = 0; i < Math.min(n, g.sockets + 1); i++) { if (i && have.slice(0, i).includes(have[i])) continue; const fresh = i >= g.sockets, twins = [], was = whole(R[slot]?.now?.[i]?.lines || []); if (!fresh && was.some(x => FIXED.test(x))) continue; for (let k = i + 1; k < n; k++) if (fresh || have[k] === have[i]) twins.push(k); // lỗ giống hệt nhau thì chỉ đo một lần
      for (const r of R[slot]?.list || []) { if (have[i] === r.name || r.lines.some(x => FIXED.test(x)) || r.limit && (R.held?.[r.lid || r.name] || 0) - (have[i] !== 'None' && R[slot].now?.[i]?.lid === (r.lid || r.name) ? 1 : 0) >= r.limit) continue; const set = [...have]; set[i] = r.name; const L = whole(r.lines), sure = L.filter(x => !conditional(x)); if (!sure.length) continue; const part = sure.length < L.length, bare = [...have]; bare[i] = 'None'; add({ kind: 'rune', place: `r:${slot}:${i}`, slot, socket: i, fresh, twins: r.limit === 1 ? [] : twins, name: r.name, limit: r.limit, ...(r.lid && r.lid !== r.name && { lid: r.lid }), old: fresh || have[i] === 'None' ? null : have[i], lines: whole(r.lines), was: was.length ? was : null, ...(part && { part, sure }), try: part ? { slot, runes: bare, lines: sure } : { slot, runes: set } }, [[r.name, 1], ...(fresh ? [["Artificer's Orb", 1]] : [])]); } } }
  for (const [slot, g] of G) if (/^(Ring|Amulet)/.test(slot) && !g.catalyst) CATALYST.forEach((c, i) => add({ kind: 'catalyst', place: `c:${slot}`, slot, name: c, try: { slot, catalyst: i + 1 } }, [[c, uses(0, g.ilvl, uni(g))]]));
  const main = info.skills.find(s => s.i === info.main); if (main) main.gems.forEach((x, k) => { if (!x.support && x.id && !x.corrupted && (x.quality || 0) < 20 && k === 0) add({ kind: 'gemq', place: 'gemq', group: main.i, name: x.name, from: x.quality || 0, fast: true, try: { group: main.i, index: k + 1, gem: x.id, level: x.level, quality: 20 } }, [["Gemcutter's Prism", Math.ceil((20 - (x.quality || 0)) / 5)]]); });
  const am = info.gear.Amulet; if (am && !am.corrupted) { const L = [], N = await ask('notables'), was = whole(N.now || []), dup = new Set(); for (const n of N.list) { const lines = whole(n.lines), sure = lines.filter(x => !conditional(x)), use = n.recipe.map(x => [LIQUID[x] || x, 1]); if (sure.length && !dup.has(n.name)) dup.add(n.name) && L.push([{ kind: 'anoint', place: 'anoint', slot: 'Amulet', name: n.name, recipe: n.recipe.map(x => LIQUID[x] || x), lines, old: am.anoint[0] || null, was: am.anoint[0] ? was : null, part: sure.length < lines.length, try: sure.length < lines.length ? { slot: 'Amulet', anoint: [], lines: sure } : { slot: 'Amulet', anoint: [n.name] }, real: { slot: 'Amulet', anoint: [n.name] } }, use]); } const k = out.length; for (const x of L) add(...x); out.push(...out.splice(k).sort((a, b) => a.cost - b.cost)); }
  return out;
}
/* Rune cũ có tác dụng riêng ngoài chỉ số thường thì phải lời rõ mới đổi */
const PLAIN = /^(?:[+\d.%\s-]|to|of|and|increased|maximum|Life|Mana|Resistances?|Fire|Cold|Lightning|Chaos|all|Elemental|Armour|Evasion|Energy|Shield|Rating|Strength|Dexterity|Intelligence|,)*$/;
/** Hỏi Path of Building từng việc, theo lô để giao diện kịp vẽ. Trả về các việc có lời và không làm hỏng gì. */
export async function measure(ask, list, base, { taste, tick = () => {}, size = 10, floor = 0.002 } = {}) {
  const good = []; let done = 0;
  for (let i = 0; i < list.length;) { const fast = !!list[i].fast, part = [], wide = size * (ask.n || 1); while (i < list.length && part.length < wide && !!list[i].fast === fast) part.push(list[i++]); const R = await ask('try', { list: part.map(c => c.try), fast });
    part.forEach((c, k) => { const r = R[k]; done++; if (r.error) { c.error = r.error; return; } c.bad = fast ? null : broken(r, base); Object.assign(c, gain(r, base, taste, fast), fast ? null : split(r, base)); c.d = Object.fromEntries(ELE.concat('Chaos', 'Spirit', 'Str', 'Dex', 'Int', 'Mana').map(k => [k, r[k] - base[k]]).filter(x => x[1])); if (c.bad || Math.max(c.dmg, c.tough) < (c.was && !PLAIN.test(c.was.join(' ')) ? 0.02 : floor) || c.dmg < -0.01 && c.tough < 0.03 || c.tough < -0.01 && c.dmg < 0.03) return; good.push(c); for (const s of c.twins || []) good.push({ ...c, socket: s, twin: c.socket, place: `r:${c.slot}:${s}` }); });
    if (tick(done, list.length, good) === false) return good; }
  return good;
}
/* Path of Building cộng thẳng dù điều kiện hiếm khi giữ được lúc đánh boss: phải có 10 Rage để tiêu mỗi lần dùng, phải chạy một đoạn hay gom đủ Combo mới dùng lại được skill, hoặc mỗi đòn uống hết hơn một phần ba bình (đánh ba đòn là cạn) */
export const HARDLY = new Set(['Rageforged I', 'Rageforged II', 'Hit and Run', "Garukhan's Resolve", 'Ambrosia I', 'Ambrosia II', 'Concoct I', 'Concoct II']);
const lineageOf = (S, n) => S.some(s => s.lineage && s.name === n);
/** Support cho skill chính: đo từng cái trong mỗi ô, giữ cách đổi tốt nhất của từng ô. lin: tên các support Lineage được xét (có giá, trong tầm tiền, lợi ích đều); mỗi loại một nhân vật chỉ gắn được một viên. */
export async function supports(ask, info, base, taste, tick = () => true, P = {}, lin = new Set()) {
  const m = info.skills.find(s => s.i === info.main); if (!m || !(base.dps > 0)) return []; const idx = m.gems.map((g, k) => [g, k + 1]).filter(([g]) => g.support), S = (await ask('supports', { group: m.i })), have = new Set([...m.gems.map(g => g.name), ...info.skills.flatMap(k => (k.gems || []).filter(g => lineageOf(S, g.name)).map(g => g.name))]), famOf = new Map(S.map(s => [s.name, s.family])), F = new Set(m.gems.map(g => famOf.get(g.name)).filter(Boolean)), last = m.gems.length + 1, L = S.filter(s => !have.has(s.name) && !HARDLY.has(s.name) && (!s.lineage || lin.has(s.name))), run = async (list, lab) => { const R = []; for (let i = 0; i < list.length;) { const B = list.slice(i, i + 16 * (ask.n || 1)); R.push(...await ask('try', { list: B, fast: true })); i += B.length; if (tick(lab, i, list.length) === false) return null; } return R; };
  const A = await run(L.map(s => ({ group: m.i, index: last, gem: s.id })), 'add'); if (!A) return []; const rank = L.map((s, i) => ({ s, v: A[i].error ? -9 : ln(A[i].dps, base.dps) })).filter(x => x.v > 0.01).sort((a, b) => b.v - a.v), kind = s => s.lineage ? 'li' : s.color, top = [...new Set(rank.map(x => kind(x.s)))].flatMap(c => rank.filter(x => kind(x.s) === c).slice(0, c === 'li' ? 8 : c ? 7 : 10)); if (!top.length) return [];
  const T = idx.flatMap(([g, k]) => top.filter(x => (!F.has(x.s.family) || x.s.family === famOf.get(g.name)) && (!x.s.color || x.s.color === g.color)).map(x => ({ g, k, x }))), R = await run(T.map(t => ({ group: m.i, index: t.k, gem: t.x.s.id, ...(t.x.s.color && { quality: t.g.quality || 0 }) })), 'swap'); // PoE1: socket có màu, chỉ đổi gem cùng màu
  if (!R) return [];
  const O = await ask('try', { list: idx.map(([, k]) => ({ off: true, group: m.i, index: k })) }), blind = new Map(idx.map((x, i) => [x[1], O[i]]).filter(([, r]) => !r.error && r.dps >= base.dps * 0.995)); // Path of Building không thấy gem này có ích gì, có khi chỉ thấy phần nó trừ đi: chỉ dám nói gem mới hơn ô trống bao nhiêu
  const best = new Map(); T.forEach((t, i) => { const r = R[i]; if (r.error || r.SpiritUnreserved < base.SpiritUnreserved - 1 || r.ManaUnreserved < 0 && base.ManaUnreserved >= 0 || lacks(r, base)) return; const off = blind.get(t.k), shrunk = r.aoe > 0 && base.aoe > 0 ? Math.min(0, Math.log(r.aoe / base.aoe)) : 0; /* vùng đánh nhỏ đi thì clear map chậm hẳn, một mục tiêu không cho thấy */ if (shrunk < -0.15) return; const v = ln(r.dps, off ? Math.max(off.dps, base.dps) : base.dps), was = best.get(t.x.s.name); if (v > 0.015 && (!was || (was.blind === !!off ? v > was.dmg : was.blind))) best.set(t.x.s.name, { kind: 'support', place: `s:${t.k}`, group: m.i, name: t.x.s.name, tier: t.x.s.tier, color: t.x.s.color, old: t.g.name, blind: !!off, ...(t.x.s.lineage ? { li: true, use: [[t.x.s.name, 1]], cost: P[t.x.s.name] } : { use: [], cost: 0, near: P[`Uncut Support Gem (Level ${t.x.s.tier})`] || 0 }), fast: true, dmg: v, tough: 0, sum: mix(v, 0, taste), try: { group: m.i, index: t.k, gem: t.x.s.id, ...(t.x.s.color && { quality: t.g.quality || 0 }) }, d: {} }); });
  const all = [...best.values()].sort((a, b) => a.blind - b.blind || b.dmg - a.dmg); return [...all.filter(c => !c.li).slice(0, 4), ...all.filter(c => c.li && !c.blind).sort((a, b) => b.dmg / Math.sqrt(b.cost) - a.dmg / Math.sqrt(a.cost)).slice(0, 4)];
}

/* ---------- Chọn cách tiêu tiền ---------- */
// Đo từng việc riêng lẻ rồi cộng lại là sai với kháng: ba viên cùng +18% kháng Băng thì viên thứ ba có khi không thêm gì vì đã chạm trần.
// Nên mỗi việc được tách làm hai phần: phần kháng cộng dồn tới trần, và phần còn lại (Life, Energy Shield, giáp) nhân với nhau.
/** Trần kháng thật. Path of Building chỉ đưa ra kháng đang có hiệu lực, nên chỉ khi kháng vượt trần mới biết trần khác 75%. */
export const capOf = (b, e) => b[e] > b[`${e}Max`] + 0.5 ? b[`${e}Max`] : Math.max(75, b[`${e}Max`] || 0);
const RES4 = ['Fire', 'Cold', 'Lightning', 'Chaos'], ATT = ['Str', 'Dex', 'Int'], left = (b, e, add) => 1 - Math.min(capOf(b, e), b[e] + add) / 100;
const harm = f => HITS.reduce((a, t, i) => a + SHARE[t] * f(t, i), 0);
/** Nhân vật để Mana đỡ damage (Mind over Matter): thêm bớt Mana thử vài mức để biết độ trâu đổi ra sao. null: Mana không ảnh hưởng. */
export async function manaCurve(ask, info, base) {
  const slot = Object.keys(info.gear)[0]; if (!slot) return null; const R = await ask('try', { list: [500, -30, -60, -90, -120, -160, -220, -320, -500, -900].map(n => ({ slot, lines: [`${n > 0 ? '+' : ''}${n} to maximum Mana`] })) }), P = R.filter(r => !r.error && r.Mana !== base.Mana).map(r => [r.Mana, ln(tough(r), tough(base))]);
  return P.some(p => Math.abs(p[1]) > 0.004) ? [...P, [base.Mana, 0]].sort((a, b) => a[0] - b[0]) : null;
}
/** Độ trâu (logarit) mất hay được khi Mana còn m. */
const byMana = (b, m) => { const C = b.manaF; if (!C) return 0; if (m <= C[0][0]) { const [p, q] = C; return p[1] + (m - p[0]) * (q[1] - p[1]) / Math.max(1, q[0] - p[0]); } for (let i = 1; i < C.length; i++) if (m <= C[i][0]) { const [p, q] = [C[i - 1], C[i]]; return p[1] + (m - p[0]) * (q[1] - p[1]) / Math.max(1, q[0] - p[0]); } return C[C.length - 1][1]; };
/** Tách tác dụng của một việc: s là phần không do kháng của từng loại đòn, x là phần máu hiệu dụng tăng thêm ngoài kháng. */
export function split(r, b) {
  const lr = HITS.map(t => t === 'Physical' ? 0 : Math.log(left(b, t, 0) / left(b, t, r[t] - b[t]))), s = HITS.map((t, i) => ln(r[`${t}MaximumHitTaken`], b[`${t}MaximumHitTaken`]) - lr[i]), h0 = harm(t => 1 / Math.max(1, b[`${t}MaximumHitTaken`])), hr = harm((t, i) => Math.exp(-lr[i]) / Math.max(1, b[`${t}MaximumHitTaken`]));
  const cut = v => Math.round(v * 1e5) / 1e5; return { s: s.map(cut), x: cut(ln(r.TotalEHP, b.TotalEHP) - Math.log(h0 / hr) - 2 * byMana(b, r.Mana)) };
}
/** Bộ việc đang chọn, cộng trừ từng việc rất nhanh. */
export class Pack {
  constructor(b, L = []) { this.b = b; this.list = []; this.cost = 0; this.dmg = 0; this.x = 0; this.s = [0, 0, 0, 0, 0]; this.r = [0, 0, 0, 0]; this.mana = 0; this.at = [0, 0, 0]; this.h0 = HITS.map(t => SHARE[t] / Math.max(1, b[`${t}MaximumHitTaken`])); this.H = this.h0.reduce((a, v) => a + v, 0); this.cap = RES4.map(e => capOf(b, e)); this.o0 = RES4.map(e => left(b, e, 0)); this.low = ELE.map(e => Math.min(b[`${e}Max`] || 75, b[e])); for (const c of L) this.add(c); }
  add(c, k = 1) { this.cost += k * c.cost; this.dmg += k * c.dmg; if (c.s) { this.x += k * c.x; for (let i = 0; i < 5; i++) this.s[i] += k * c.s[i]; } const d = c.d; if (d) { this.mana += k * (d.Mana || 0); for (let i = 0; i < 4; i++) this.r[i] += k * (d[RES4[i]] || 0); for (let i = 0; i < 3; i++) this.at[i] += k * (d[ATT[i]] || 0); } if (k > 0) this.list.push(c); else this.list.splice(this.list.indexOf(c), 1); }
  copy() { const q = Object.create(Pack.prototype); Object.assign(q, this); q.list = []; q.s = [...this.s]; q.r = [...this.r]; q.at = [...this.at]; return q; }
  set(o) { Object.assign(this, o); }
  /** Độ trâu tăng thêm (logarit) nếu thêm c và bỏ o. */
  tough(c, o) {
    let h = 0, hr = 0; for (let i = 0; i < 5; i++) { let lr = 1; if (i) { const e = RES4[i - 1]; lr = (1 - Math.min(this.cap[i - 1], this.b[e] + this.r[i - 1] + (c?.d?.[e] || 0) - (o?.d?.[e] || 0)) / 100) / this.o0[i - 1]; } hr += this.h0[i] * lr; h += this.h0[i] * lr * Math.exp(-(this.s[i] + (c?.s?.[i] || 0) - (o?.s?.[i] || 0))); }
    return 0.5 * (this.x + (c?.x || 0) - (o?.x || 0) - Math.log(hr / this.H) - Math.log(h / this.H)) + (this.b.manaF ? byMana(this.b, this.b.Mana + this.mana + (c?.d?.Mana || 0) - (o?.d?.Mana || 0)) : 0);
  }
  hurt(c) { return c && (c.d?.Fire < 0 || c.d?.Cold < 0 || c.d?.Lightning < 0 || c.d?.Str < 0 || c.d?.Dex < 0 || c.d?.Int < 0); }
  /** Có làm thủng kháng hay thiếu chỉ số không. */
  holes(c, o) { const b = this.b; for (let i = 0; i < 3; i++) { if (b[ELE[i]] + this.r[i] + (c?.d?.[ELE[i]] || 0) - (o?.d?.[ELE[i]] || 0) < this.low[i] - 1e-6) return true; const a = ATT[i]; if (b[a] >= b[`Req${a}`] && b[a] + this.at[i] + (c?.d?.[a] || 0) - (o?.d?.[a] || 0) < b[`Req${a}`]) return true; } return false; }
}
/* Càng thêm một bên càng ít giá trị, nên bộ cân cả hai bên hơn bộ dồn hết một bên */
const bend = x => Math.sign(x) * Math.abs(x) ** 0.6, worth = (d, t, taste) => mix(bend(d), bend(t), taste);
/** Bỏ các việc thua hẳn việc khác ở cùng chỗ: đắt hơn mà không hơn điểm nào. */
function trim(good) {
  const by = new Map(), out = []; for (const c of good) { if (!by.has(c.place)) by.set(c.place, []); by.get(c.place).push(c); }
  const v = c => c.v ??= [c.dmg, c.x || 0, (c.d?.Mana || 0) / 1e4, ...(c.s || [0, 0, 0, 0, 0]), ...RES4.map(e => (c.d?.[e] || 0) / 300), ...ATT.map(a => (c.d?.[a] || 0) / 900)];
  for (const L of by.values()) { L.sort((a, b) => a.cost - b.cost); const keep = []; for (const c of L) if (!keep.some(k => !k.kin && !k.limit && v(k).every((x, i) => x >= v(c)[i] - 1e-4))) keep.push(c); out.push(...keep); } for (const c of good) delete c.v; return out;
}
/* Không kế hoạch nào được làm damage hay độ trâu tụt quá mức này so với lúc chưa làm gì */
const LOW = [-0.02, -0.01];
/** Món thay chiếm ô của nó; vũ khí hai tay làm rơi món ở tay kia (drops) nên chiếm cả hai ô. Hai việc đụng nhau khi một bên chiếm ô của bên kia. */
const holds = c => c.kind === 'swap' ? [c.slot, c.drops] : [], clash = (x, c) => !!x.slot && !!c.slot && (holds(x).includes(c.slot) || holds(c).includes(x.slot));
/** Món thay chiếm cả ô, nên các việc đang chọn trên món cũ ở ô đó bị bỏ cùng lúc: gộp chúng thành một. */
function lump(L) { const o = { cost: 0, dmg: 0, x: 0, s: [0, 0, 0, 0, 0], d: {}, name: '' }; for (const c of L) { o.cost += c.cost; o.dmg += c.dmg; o.x += c.x || 0; c.s?.forEach((v, i) => { o.s[i] += v; }); for (const k in c.d || {}) o.d[k] = (o.d[k] || 0) + c.d[k]; } return o; }
/** Lấp dần: mỗi lượt lấy việc (hoặc cách đổi việc) được nhiều nhất trên mỗi đồng, tới khi hết tiền hoặc hết việc có lời. */
function fill(P, C, budget, taste, ban = null, low = LOW) {
  for (let turn = 0; turn < 60; turn++) {
    const now = worth(P.dmg, P.tough(), taste), have = new Map(P.list.map(c => [c.place, c])), full = new Set(P.list.flatMap(holds)), kins = new Map(), names = new Map(); for (const c of P.list) { if (c.kin) kins.set(c.kin, c); if (c.limit) names.set(quota(c), (names.get(quota(c)) || 0) + 1); }
    let best = null, top = 0; for (const c of C) {
      let o = have.get(c.place), all = null; if (o === c || c === ban) continue; if (c.kind === 'swap') { all = P.list.filter(x => clash(x, c)); o = all.length ? lump(all) : undefined; } else if (c.slot && full.has(c.slot)) continue; const pay = c.cost - (o?.cost || 0); if (P.cost + pay > budget + 1e-9) continue; if (c.kin && kins.has(c.kin) && kins.get(c.kin) !== o) continue; if (c.limit && (names.get(quota(c)) || 0) - (o && quota(o) === quota(c) ? 1 : 0) >= c.limit) continue;
      const d = P.dmg + c.dmg - (o?.dmg || 0), t = P.tough(c, o), w = worth(d, t, taste) - now; if (w < 0.0015 || d < low[0] || t < low[1]) continue; const v = w / Math.max(0.5, pay); if (v > top && !((P.hurt(c) || o) && P.holes(c, o))) { top = v; best = [c, all || (o ? [o] : [])]; }
    }
    if (!best) return P; for (const o of best[1]) P.add(o, -1); P.add(best[0]);
  } return P;
}
/** Bỏ thử từng việc rồi lấp lại chỗ tiền đó: thoát khỏi lựa chọn đầu tiên trông rẻ mà chặn mất cách tốt hơn. */
function polish2(P, C, budget, taste) {
  for (const c of [...P.list]) { const Q = new Pack(P.b, P.list.filter(x => x !== c)); if (Q.holes()) continue; fill(Q, C, budget, taste, c); if (worth(Q.dmg, Q.tough(), taste) > worth(P.dmg, P.tough(), taste) + 5e-4) P = Q; } return P;
}
/** Xếp ba lô chính xác, với giá trị mỗi việc là phần nó thêm vào quanh bộ P đang có. Bù cho cách lấp dần, vốn hay kẹt khi hết tiền lẻ. */
function knap(P, C, budget, taste, S = 160) {
  const unit = Math.max(1e-9, budget / S), t0 = P.tough(), wd = taste * Math.max(0.01, P.dmg) ** -0.4, wt = (1 - taste) * Math.max(0.01, t0) ** -0.4, have = new Map(P.list.map(c => [c.place, c])), places = new Map(), own = new Set(P.list.filter(c => c.kind === 'swap').map(c => c.slot)), gone = new Set(P.list.map(c => c.drops).filter(Boolean)), fits = c => c.kind === 'swap' ? own.has(c.slot) && (!c.drops || gone.has(c.drops)) : !own.has(c.slot) && !gone.has(c.slot);
  for (const c of C) { if (c.cost > budget || !fits(c)) continue; const o = have.get(c.place), v = wd * c.dmg + wt * (o ? P.tough(c, o) - P.tough(null, o) : P.tough(c) - t0); if (v <= 1e-3) continue; if (!places.has(c.place)) places.set(c.place, []); places.get(c.place).push([c, v]); }
  let best = new Float64Array(S + 1); const took = []; for (const L of places.values()) { const front = []; for (const x of L.sort((a, b) => a[0].cost - b[0].cost || b[1] - a[1])) if (!front.length || x[1] > front[front.length - 1][1] + 1e-4) front.push(x); const nb = best.slice(), pick = new Int16Array(S + 1).fill(-1); front.forEach(([c, v], k) => { const w = Math.ceil(c.cost / unit - 1e-9); for (let j = S; j >= w; j--) if (best[j - w] + v > nb[j]) { nb[j] = best[j - w] + v; pick[j] = k; } }); best = nb; took.push([front, pick, unit]); }
  let j = S; const out = []; for (let i = took.length - 1; i >= 0; i--) { const [front, pick] = took[i], k = pick[j]; if (k < 0) continue; const c = front[k][0]; out.push(c); j -= Math.ceil(c.cost / unit - 1e-9); }
  const kins = new Set(), names = new Map(), ok = out.sort((a, b) => b.sum / Math.max(0.5, b.cost) - a.sum / Math.max(0.5, a.cost)).filter(c => { if (c.kin) { if (kins.has(c.kin)) return false; kins.add(c.kin); } if (c.limit) { const n = (names.get(quota(c)) || 0) + 1; if (n > c.limit) return false; names.set(quota(c), n); } return true; });
  const Q = new Pack(P.b, ok); while (Q.holes()) { const w = Q.list.filter(c => Q.hurt(c)).sort((a, b) => a.sum - b.sum)[0]; if (!w) break; Q.add(w, -1); } return Q;
}
/** Xếp thứ tự làm: việc được nhiều nhất trên mỗi đồng làm trước. Phần lời ghi trên mỗi việc là phần nó thêm vào sau các việc đứng trước. */
function order(P, taste) {
  const Q = new Pack(P.b), rest = [...P.list], out = []; while (rest.length) { const t0 = Q.tough(); let best = null, top = -Infinity; for (const c of rest) { const t = Q.tough(c) - t0, v = mix(c.dmg, t, taste) / Math.max(0.5, c.cost); if (v > top) { top = v; best = [c, t]; } } const [c, t] = best; Q.add(c); rest.splice(rest.indexOf(c), 1); out.push({ ...c, tough: t, sum: mix(c.dmg, t, taste) }); } return out;
}
/** Các nấc tiền, mỗi nấc là bộ việc tốt nhất trong tầm. Thêm tiền thì không bên nào yếu đi, trừ khi bên kia được lợi gấp ba. */
export function ladder(good, taste, base, top, n = 110) {
  const C = trim(good.filter(c => c.cost > 0 || c.kind !== 'support')), out = []; let last = new Pack(base), keep = { list: [], dmg: 0, tough: 0, cost: 0 };
  for (let i = 0; i < n; i++) {
    const b = top ** (i / (n - 1)), t0 = last.tough(), w0 = worth(last.dmg, t0, taste), val = Q => worth(Q.dmg, Q.tough(), taste), ok = Q => Q.dmg >= last.dmg - 0.012 && Q.tough() >= t0 - 0.012;
    const tried = [fill(new Pack(base, last.list), C, b, taste, null, [Math.max(LOW[0], last.dmg - 0.012), Math.max(LOW[1], t0 - 0.012)])]; let P = polish2(fill(new Pack(base, last.list), C, b, taste), C, b, taste); tried.push(P); for (let k = 0; k < 3; k++) { const Q = fill(knap(P, C, b, taste), C, b, taste); tried.push(Q); if (val(Q) <= val(P) + 2e-4) break; P = Q; }
    const top1 = L => L.reduce((x, y) => !x || val(y) > val(x) ? y : x, null), sane = tried.filter(Q => Q.dmg >= LOW[0] && Q.tough() >= LOW[1]), all = top1(sane), calm = top1(sane.filter(ok));
    // Chịu giảm một bên chỉ khi bên kia được lợi gấp ba (đã nhân mức ưu tiên)
    const trade = Q => { const d = Q.dmg - calm.dmg, t = Q.tough() - calm.tough(); return taste * Math.max(0, d) + (1 - taste) * Math.max(0, t) >= 3 * (taste * Math.max(0, -d) + (1 - taste) * Math.max(0, -t)); }, best = calm ? top1(sane.filter(Q => Q === calm || trade(Q))) : all; if (best && val(best) > w0 + 0.002) { last = best; keep = { list: order(best, taste), dmg: best.dmg, tough: best.tough(), cost: best.cost }; }
    out.push({ ...keep, b });
  }
  return out;
}
/** Nấc ứng với một số tiền. Nấc kế trên mà tiêu vẫn vừa tiền thì lấy luôn, để không lỡ món giá sát ngân sách. */
export const rung = (L, budget) => L.reduce((a, q) => q.b <= budget * 1.09 && q.cost <= budget * 1.0001 ? q : a, L[0]);
export const pick = (good, budget, taste, base) => rung(ladder(good, taste, base, Math.max(2, budget)), budget).list;
/** Gộp nhiều việc thành các lệnh cho Path of Building: mỗi món một lần sửa. */
export function bundle(L, gear, real = false) {
  const by = new Map(), out = []; for (const c of L) {
    if (!c.slot || c.kind === 'swap') { out.push(real && c.real || c.try); continue; } if (!by.has(c.slot)) by.set(c.slot, { slot: c.slot }); const e = by.get(c.slot), g = gear[c.slot], t = real && c.real || c.try; // real: làm thật trên món đồ; không thì chỉ tính phần luôn có tác dụng
    if (c.kind === 'quality') e.quality = 20; else if (c.kind === 'catalyst') e.catalyst = t.catalyst; else if (c.kind === 'bench') e.craft = t.craft; else if (c.kind === 'anoint') { e.anoint = t.anoint; if (t.lines) e.lines = [...e.lines || [], ...t.lines]; }
    else if (c.kind === 'rune') { e.runes ??= Array.from({ length: g.sockets }, (_, i) => g.runes[i] || 'None'); while (e.runes.length <= c.socket) e.runes.push('None'); if (c.part && !real) { e.runes[c.socket] = 'None'; e.lines = [...e.lines || [], ...c.sure]; } else e.runes[c.socket] = c.name; }
  }
  return [...out, ...by.values()];
}

/** Các việc làm cùng nhau có khi không cộng dồn (Mana hụt dần với Mind over Matter, Energy Shield cộng rồi nhân). Bỏ thử từng việc để lấy đóng góp thật của nó trong bộ này. */
export async function inside(ask, L, gear, full, base, taste) {
  const out = []; for (const c of L) { const r = await ask('all', { list: bundle(L.filter(x => x !== c), gear) }), g = gain(full, r, taste); out.push({ place: c.place, name: c.name, dmg: g.dmg, tough: g.tough }); } return out;
}
/** Lời hứa của bộ (plan) lệch với số thật (full): chia phần lệch cho từng việc theo mức nó góp vào chỗ lệch, rồi sửa giá trị trong good. Phần độ trâu áp cho mọi lựa chọn ở cùng chỗ, phần damage chỉ cho đúng việc đó. */
export function correct(good, plan, inside, full) {
  const sum = k => plan.reduce((a, c) => a + c[k], 0), gap = { dmg: full.dmg - sum('dmg'), tough: full.tough - sum('tough') }, off = plan.map(c => { const r = inside.find(x => x.place === c.place && x.name === c.name); return { c, dmg: r ? r.dmg - c.dmg : 0, tough: r ? r.tough - c.tough : 0 }; });
  for (const k of ['dmg', 'tough']) { const L = off.filter(o => o[k] * gap[k] > 0), all = L.reduce((a, o) => a + o[k], 0); if (Math.abs(gap[k]) < 0.004 || !all) continue; for (const o of L) { const v = gap[k] * o[k] / all; for (const c of good) if (c.place === o.c.place) { if (k === 'dmg') { if (c.name === o.c.name) c.dmg += v; } else { c.x = (c.x || 0) + 2 * v; c.tough += v; } } } }
}

/* ---------- Thay món ---------- */
/** Tên ô của app và của Path of Building. */
export const SLOT = { weapon: 'Weapon 1', offhand: 'Weapon 2', helmet: 'Helmet', body: 'Body Armour', gloves: 'Gloves', boots: 'Boots', belt: 'Belt', amulet: 'Amulet', ring: 'Ring 1', ring2: 'Ring 2' };
/** Chỗ yếu nhất so với đòn boss (đòn Chaos của boss nhẹ hơn), lấy trơn để hai loại sát nhau cùng được tính. */
const tight = r => -Math.log(HITS.reduce((a, t) => a + Math.max(1, r[`${t}MaximumHitTaken`] / (t === 'Chaos' ? 0.4 : 1)) ** -5, 0)) / 5;
const combos = (L, n) => n === 0 ? [[]] : L.flatMap((x, i) => combos(L.slice(i + 1), n - 1).map(c => [x, ...c]));
/** Base đáng thử: mỗi kiểu phòng thủ lấy base mạnh nhất nhân vật mặc được; trang sức thử hết vì implicit khác nhau. */
export function basesFor(game, cls, level) {
  const L = game.basesOf(cls).filter(b => (b.r?.level || 0) <= level && !/^Rune(forged|mastered) |Talisman/.test(b.n)), def = b => b.d ? b.d.ar + b.d.ev + b.d.es * 2 : 0; if (/Ring|Amulet|Belt/.test(cls)) return L;
  const by = new Map(); for (const b of L) { const k = b.d ? ['ar', 'ev', 'es'].filter(x => b.d[x] > 0).join('_') : b.n, o = by.get(k); if (!o || def(b) > def(o) || def(b) === def(o) && (b.r?.level || 0) > (o.r?.level || 0)) by.set(k, b); } return [...by.values()].slice(0, 24);
}
/** Kiểu phòng thủ của base, để biết hai base có cùng loại không. */
export const guardOf = b => b.d ? ['ar', 'ev', 'es'].filter(x => b.d[x] > 0).join('_') : '';
/** Bảng giá trị thật của từng loại dòng: { mẫu câu: [giá trị, con số lúc đo] }. Dòng ghép thì trừ phần đã biết ra. */
export function realOf(b, list, base) {
  const v = {}, put = (x, y) => { v[template(x)] = [Math.round(y * 1e5) / 1e5, Math.abs(mid(x)) || 1]; }, left = []; for (const [x, y] of list) x.length === 1 ? put(x[0], y) : left.push([x, y]);
  for (const [x, y] of left) { const known = q => v[template(q)], un = x.filter(q => !known(q)); if (!un.length) continue; const rest = y - x.filter(known).reduce((a, q) => a + known(q)[0] * Math.abs(mid(q)) / known(q)[1], 0); for (const q of un) put(q, rest / un.length); }
  return { d: guardOf(b), dps: base.dps > 0, max: Math.max(0.01, ...Object.values(v).map(q => q[0])), v };
}
/** Một ô: base nào, bộ 3 dòng nào thật sự hơn món đang mặc, tự craft hết bao nhiêu, và dòng nào đáng tiền nhất ở ô này. */
/** Phần cộng dồn được của một món thay cả ô: để kế hoạch theo ngân sách ghép nó với các việc khác. Yêu cầu chỉ số cao hơn thì tính như mất bấy nhiêu chỉ số. */
export function vector(r, b) {
  const d = Object.fromEntries(ELE.concat('Chaos', 'Spirit', 'Mana').map(k => [k, r[k] - b[k]]).filter(x => x[1])); for (const a of ATT) { const v = r[a] - b[a] - Math.max(0, (r[`Req${a}`] || 0) - (b[`Req${a}`] || 0)); if (v) d[a] = v; } return { ...split(r, b), d };
}
/** Hai thứ độ trâu không thể hiện: hồi máu tụt bao nhiêu, minion trâu lên hay yếu đi. */
export const sides = (r, b) => ({ ...(b.heal > 0 && r.heal < b.heal * 0.85 && { heal: r.heal / b.heal - 1 }), ...(b.mob > 0 && r.mob > 0 && Math.abs(r.mob / b.mob - 1) > 0.02 && { mob: Math.log(r.mob / b.mob) }) });
/** PoE1: ô này đang cắm bộ 5 hoặc 6 gem nối liền thì món thay vào cũng phải đủ link. Giá chắc chắn ở Crafting Bench: 5 link là 150 Orb of Fusing và 70 Jeweller's Orb, 6 link là 1.500 và 350 [poedb.tw/us/Orb_of_Fusing]. null: không cần. */
export function relink(info, slot, P) {
  const f = P["Orb of Fusing"]; if (!(f > 0) || !/^(?:Body Armour|Weapon 1)$/.test(slot)) return null; const S = info.skills || [], known = S.some(s => s.slot), L = known ? S.filter(s => s.slot === slot) : slot === 'Body Armour' ? S : [], n = Math.min(6, Math.max(0, ...L.map(s => s.gems.length)));
  return n < 5 ? null : { n, cost: (n === 6 ? 1500 : 150) * f + (n === 6 ? 350 : 70) * (P["Jeweller's Orb"] || 0) };
}
const price1 = (game, P) => (b, want, max) => { try { const s = cheapest(game, b, want, P, { ms: 300, max }); return { cost: s.sol?.cost ?? null, ilvl: s.F.ilvl }; } catch { return null; } }; // null: base này không ra được bộ dòng đó
/** solve: tính giá cách craft rẻ nhất, mặc định làm tại chỗ. later: trả về ngay { later } khi Path of Building đã xong phần mình, để ô sau được đo trong lúc giá còn đang tính. */
export async function renew(ask, info, game, P, slot, cls, base0, { taste = 0.35, keepBase = null, solve = price1(game, P), later = false } = {}) {
  const level = info.level, top = Math.min(game.id === 'poe2' ? 82 : 86, level + 3), old = info.gear[slot], sockets = old && !JEWELLERY.test(old.type) ? old.sockets : 0, mk = (b, mods) => ({ slot, base: b.n, mods, ilvl: top, sockets }), test = async L => { const R = []; for (let i = 0; i < L.length;) { const B = L.slice(i, i + 10 * (ask.n || 1)); R.push(...await ask('try', { list: B })); i += B.length; } return R; };
  const bases = (keepBase ? [game.byName.get(keepBase)] : basesFor(game, cls, level)).filter(Boolean); if (!bases.length) return { slot, none: true }; const B = (await test(bases.map(b => mk(b, [])))).map((r, i) => ({ b: bases[i], r })).filter(x => !x.r.error).map(x => ({ ...x, v: gain(x.r, base0, taste).sum - (x.r.Spirit < base0.Spirit * 0.98 ? 0.5 : 0) })).sort((a, b) => b.v - a.v); if (!B.length) return { slot, none: true };
  const { b, r: r0 } = B[0], F = new Map(); for (const e of game.pool(b)) if (!e.d && e.w > 0 && e.l <= top && Math.floor(e.l * 0.8) <= level) { if (!F.has(e.f)) F.set(e.f, []); F.get(e.f).push(e); }
  const lines = [...F.values()].map(L => { L.sort((a, c) => a.T - c.T); return { f: L[0].f, e: L[Math.min(1, L.length - 1)] }; }), R = await test(lines.map(x => mk(b, x.e.m.x))); lines.forEach((x, i) => { const r = R[i]; x.v = r.error ? -1 : gain(r, r0, taste).sum; x.need = !r.error && (ELE.some(k => r0[k] < Math.min(75, base0[k]) && r[k] > r0[k]) || r0.Spirit < base0.Spirit && r.Spirit > r0.Spirit || r0.EffectiveMovementSpeedMod < base0.EffectiveMovementSpeedMod && r.EffectiveMovementSpeedMod > r0.EffectiveMovementSpeedMod); });
  const seen = new Set(lines.flatMap(x => x.e.m.x.map(template))), more = [...new Map([...game.pool(b).filter(e => e.d && e.l <= top).map(e => e.m), ...game.data.essences.map(x => game.mods.get(x.m[b.c]))].filter(m => m && m.x.some(x => !seen.has(template(x)))).map(m => [m.x.map(template).join('/'), m])).values()], Q0 = await test(more.map(m => mk(b, m.x)));
  const real = realOf(b, [...lines.map((x, i) => [x.e.m.x, R[i].error ? 0 : x.v]), ...more.map((m, i) => [m.x, Q0[i].error ? 0 : gain(Q0[i], r0, taste).sum])], base0);
  const best = lines.filter(x => x.v > 0.003 || x.need).sort((a, c) => c.need - a.need || c.v - a.v).slice(0, 9).sort((a, c) => c.v - a.v), value = best.map(x => ({ id: x.e.m.i, v: x.v, need: x.need })), weigh = [...lines.map(x => [x.e.m, x.v]), ...more.map((m, i) => [m, Q0[i].error ? 0 : gain(Q0[i], r0, taste).sum])].filter(q => q[1] > 0.002 && q[0].i != null).sort((a, c) => c[1] - a[1]).slice(0, 28).map(([m, v]) => ({ id: m.i, v: +v.toFixed(5) })); /* cho link trade có trọng số */ if (best.length < 2) return { slot, base: b.n, keep: true, list: [], value, weigh, real };
  const plug = lines.map((x, i) => ({ x, w: R[i].error ? 0 : tight(R[i]) - tight(r0) })).filter(q => q.w > 0.004).sort((a, c) => c.w - a.w).slice(0, 5).map(q => q.x), patch = combos(plug, 3).filter(c => !conflict(c.map(x => x.e))).slice(0, 6); // các dòng vá đúng loại damage yếu nhất
  const sets0 = combos(best, 3).filter(c => !conflict(c.map(x => x.e)) && ['P', 'S'].every(s => c.filter(x => x.e.s === s).length <= 3)).sort((a, c) => c.reduce((t, x) => t + x.v + (x.need ? 0.05 : 0), 0) - a.reduce((t, x) => t + x.v + (x.need ? 0.05 : 0), 0)).slice(0, 16), same = new Set(sets0.map(c => c.map(x => x.e.m.i).sort().join())), sets = [...sets0, ...patch.filter(c => !same.has(c.map(x => x.e.m.i).sort().join()))], Q = await test(sets.map(c => mk(b, c.flatMap(x => x.e.m.x))));
  const dress = b.d || b.p ? uses(0, top) * (P[polish(slot, { type: cls })] ?? P["Blacksmith's Whetstone"] ?? 0) : 0, link = relink(info, slot, P); // số đo ở trên là lúc đã đủ Quality 20 nên cộng luôn tiền đó
  const all = sets.map((c, i) => ({ c, r: Q[i] })).filter(x => !x.r.error).map(x => ({ ...x, ...gain(x.r, base0, taste), bad: broken(x.r, base0) })).sort((a, c) => c.sum - a.sum), list = [], wait = [];
  const fine = all.filter(x => !x.bad && !(base0.heal > 0 && x.r.heal < base0.heal * 0.7)), show = fine.filter(x => x.sum > 0.01).slice(0, 3), firm = fine.filter(x => x.dmg > -0.02).map(x => [tight(x.r) - tight(base0), x]).sort((a, c) => c[0] - a[0])[0]; if (firm?.[0] > 0.02 && !show.includes(firm[1])) show.push(firm[1]);
  for (const x of show) { const want = x.c.map(y => ({ f: y.e.f, T: y.e.T })); const one = { slot, base: b.n, want, ids: x.c.map(y => y.e.m.i), try: mk(b, x.c.flatMap(y => y.e.m.x)), dmg: x.dmg, tough: x.tough, sum: x.sum, ...sides(x.r, base0), ...vector(x.r, base0), cost: null, ...(link && { relink: link }), ilvl: top, res: Object.fromEntries(ELE.concat('Chaos', 'Spirit').map(k => [k, x.r[k]])) }; list.push(one); wait.push(Promise.resolve(solve(b, want, top)).then(s => { if (s?.cost != null) one.cost = s.cost + dress + (link?.cost || 0); one.ilvl = s?.ilvl ?? top; }, () => {})); }
  const near = all[0], out = { slot, base: b.n, keep: !list.length, list, value, weigh, ...(near && { par: +(near.c.reduce((t, y) => t + y.v, 0) - near.sum).toFixed(4) }), real, ...(near?.bad && { near: { ids: near.c.map(y => y.e.m.i), dmg: near.dmg, tough: near.tough, bad: near.bad } }) };
  const done = Promise.all(wait).then(() => out); return later ? { later: done } : done;
}

/* ---------- Mục tiêu: an toàn ở một bậc map ---------- */
/** Bộ đang chọn chịu được mấy đòn trung bình của boss map, từng loại damage. blow: đòn boss của từng loại, theo thứ tự HITS. */
export function endures(P, blow) { const o = []; for (let i = 0; i < 5; i++) { let lr = 1; if (i) lr = Math.max(0.01, (1 - Math.min(P.cap[i - 1], P.b[RES4[i - 1]] + P.r[i - 1]) / 100) / P.o0[i - 1]); o.push(P.b[`${HITS[i]}MaximumHitTaken`] * Math.exp(P.s[i]) / lr / blow[i]); } return o; }
/* Nhỏ nhất nhưng trơn: vá loại yếu nhất trước, gần bằng nhau thì vá cả hai */
const soft = L => -Math.log(L.reduce((a, x) => a + Math.max(0.01, x) ** -5, 0)) / 5;
/** Bỏ các việc không góp gì vào chỗ yếu nhất, đắt bỏ trước. */
function lean(P, blow, hits) { for (const c of [...P.list].sort((a, b) => b.cost - a.cost)) { const Q = new Pack(P.b, P.list.filter(x => x !== c)); if (!Q.holes() && Q.dmg >= LOW[0] && Math.min(...endures(Q, blow)) >= hits * 0.9995) P = Q; } return P; }
/** Đường rẻ nhất để trâu dần lên ở đúng chỗ yếu nhất. Trả về các nấc [{ cost, hits, list }], hits tăng dần. Không nấc nào làm mất quá 2% damage, thủng kháng hay thiếu chỉ số. */
export function climb(good, base, blow, top, n = 48) {
  const C = trim(good.filter(c => (c.cost > 0 || c.kind === 'tree') && c.s && c.kind !== 'support')), out = [{ cost: 0, hits: Math.min(...endures(new Pack(base), blow)), list: [] }]; let last = new Pack(base);
  const score = P => soft(endures(P, blow)) + 0.05 * P.dmg, grow = (P, b) => {
    for (let turn = 0; turn < 40; turn++) {
      const now = score(P), have = new Map(P.list.map(c => [c.place, c])), full = new Set(P.list.flatMap(holds)), kins = new Map(P.list.filter(c => c.kin).map(c => [c.kin, c])), names = new Map(); for (const c of P.list) if (c.limit) names.set(quota(c), (names.get(quota(c)) || 0) + 1);
      let best = null, most = 0; for (const c of C) {
        const o = have.get(c.place); if (o === c) continue; let away = o ? [o] : []; if (c.kind === 'swap') away = P.list.filter(x => clash(x, c)); else if (c.slot && full.has(c.slot)) continue; const pay = c.cost - away.reduce((a, x) => a + x.cost, 0); if (P.cost + pay > b + 1e-9 || c.kin && kins.has(c.kin) && !away.includes(kins.get(c.kin))) continue; if (c.limit && (names.get(quota(c)) || 0) - away.filter(x => quota(x) === quota(c)).length >= c.limit) continue;
        const Q = P.copy(); Q.list = [...P.list]; for (const x of away) Q.add(x, -1); Q.add(c); if (Q.dmg < LOW[0] || Q.holes()) continue; const w = score(Q) - now, v = w / (Math.max(0.5, pay) + (c.gold ? 1.5 : 0)); /* tốn vàng trong game thì xếp sau thứ miễn phí thật */ if (w > 0.002 && v > most) { most = v; best = Q; }
      }
      if (!best) return P; P = best;
    } return P;
  };
  for (let i = 0; i < n; i++) { const b = top ** ((i + 1) / n), a = grow(last, b), z = grow(new Pack(base), b), P = score(z) > score(a) ? z : a, hits = Math.min(...endures(P, blow)); if (hits > out[out.length - 1].hits * 1.004) { last = P; const Q = lean(P, blow, hits); out.push({ cost: Q.cost, hits, list: [...Q.list] }); } } return out;
}
