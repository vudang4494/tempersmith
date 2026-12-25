// Cây passive: điểm nào đang phí, bỏ điểm nào để lấy điểm nào thì mạnh lên, lên level thì lấy gì. Mọi số do Path of Building đo trên đúng nhân vật.
// Mỗi loại điểm (cùng các dòng) chỉ đo một lần, rồi cộng dồn để tìm bộ đổi tốt nhất. Từng bước tìm được đều được tính lại cả cây trước khi nhận.
import { Pack, broken, conditional, gain, split } from './plan.js';

const ELE = ['Fire', 'Cold', 'Lightning', 'Chaos'], DIFF = [...ELE, 'Spirit', 'Str', 'Dex', 'Int', 'Mana'], HIT = ['Physical', 'Fire', 'Cold', 'Lightning', 'Chaos'], mix = (d, t, w) => w * d + (1 - w) * t, ln = (a, b) => a > 0 && b > 0 ? Math.max(-1, Math.min(1, Math.log(b / a))) : a > 0 ? -1 : b > 0 ? 1 : 0;
/** Chỉ số ngoài damage và độ trâu: trọng số khi bị giảm [giả định], để không đổi chúng lấy một chút damage mà không ai biết. */
export const SIDE = { 'Minion.tough': 0.25, 'Minion.LifeLeechGainRate': 0.08, 'Minion.LifeRegenRecovery': 0.06, LifeRegenRecovery: 0.05, ManaLeechGainRate: 0.03, EnergyShieldLeechGainRate: 0.04, ManaRecoupRecoveryAvg: 0.03, LifeRecoupRecoveryAvg: 0.03, ManaRegenRecovery: 0.05, EnergyShieldRecharge: 0.05, LifeLeechGainRate: 0.04, StunThreshold: 0.04, AilmentThreshold: 0.03, AreaOfEffectMod: 0.12, DurationMod: 0.06, MinionRevivalSpeed: 0.06, ManaPerSecondCost: 0.04 }; export const LESS = new Set(['ManaPerSecondCost']);
/** Phần đổi (logarit) của các chỉ số phụ. */
export function sideOf(raw = {}) {
  const o = {}, m = HIT.map(t => raw[`Minion.${t}MaximumHitTaken`]).filter(Boolean); if (m.length) o['Minion.tough'] = m.reduce((a, [x, y]) => a + ln(x, y), 0) / 5;
  for (const k in SIDE) if (raw[k]) { const v = ln(...raw[k]) * (LESS.has(k) ? -1 : 1); if (Math.abs(v) > 0.002) o[k] = v; } return o;
}
/* Đổi điểm là đánh đổi: phần được phải gấp ba phần mất, đã nhân mức ưu tiên. Riêng từng bước thì gấp đôi là đủ, để còn đi được qua chỗ chưa lời ngay */
export const fair = (d, t, pen, w, k = 3) => w * Math.max(0, d) + (1 - w) * Math.max(0, t) >= k * (w * Math.max(0, -d) + (1 - w) * Math.max(0, -t) + pen) && d > -0.1 && t > -0.05;
const penalty = o => { let p = 0; for (const k in o) if (o[k] < 0) p -= o[k] * SIDE[k]; return p; };
/* Dòng mà Path of Building luôn tính được nếu nó có ích cho skill đang đo: không đổi gì tức là đang phí */
const PLAIN = /^(?:Minions (?:deal|have) )?[+\d.]+%? (?:(?:increased|to) )?(?:(?:Physical|Fire|Cold|Lightning|Chaos|Elemental|Spell|Attack|Projectile|Melee|Global|Cast|and|Critical|Critical Strike|Critical Hit) )*(?:Damage|Speed|Chance|Multiplier|Damage Bonus|Strength|Dexterity|Intelligence|Accuracy Rating|all Attributes)(?: (?:with|for) [\w ]+)?$/i;
const RISK = /applied to You|you take|you deal no|cannot|Hits against you|chance to be/i, key = q => q.sd.join('|');

/* Độ trâu không thấy được hồi máu, nên hồi máu và hồi Mana là luật cứng: không tụt quá 10%, trừ khi Mana hồi vẫn dư hơn tiêu.
   Mana còn trống sau khi giữ aura cũng không tụt quá 25%, trừ khi vẫn đủ đánh 5 giây [giả định] */
const alive = (T, h, m, u, f) => h >= -0.1 * T.heal - 1 && (m >= -0.1 * T.mp - 0.5 || T.mp + m >= T.use + u) && (!(T.free > 0) || f >= -0.25 * T.free || T.free + f >= 5 * (T.use + u)), living = (T, r) => alive(T, r.heal - T.heal, r.mp - T.mp, r.use - T.use, r.ManaUnreserved - T.free);
/* Chống hiệu ứng xấu và các chỉ số khác mà damage lẫn độ trâu không thể hiện */
const WARD = /Avoid\w*Chance$|AvoidChance|Immun/, SELF = /^Self(?:Chill|Shock|Freeze|Ignite|Bleed|Poison)\w*(?:Effect|Duration)$/, PLAINLY = /^(?:Str|Dex|Int|TotalAttr|Lowest\w+|Accuracy\w*|\w*Evasion|\w*Resist(?:OverCap|Total)|SelfStunChance|Mana|ManaCostPayablePool|ManaUnreserved\w*|ManaReserv\w*)$/;
const parts = (r, b, T) => ({ ...gain(r, b), ...split(r, b), h: r.heal - T.heal, m: r.mp - T.mp, u: r.use - T.use, f: r.ManaUnreserved - T.free, d: Object.fromEntries(DIFF.map(k => [k, r[k] - b[k]]).filter(x => x[1])) });
/** Đo mọi loại điểm trong tầm. tick(xong, tổng) trả false thì dừng. */
export async function survey(ask, base, { far = 6, tick = () => {} } = {}) {
  const T = await ask('tree', { far }), on = new Map(), off = new Map(), jobs = []; T.free = base.ManaUnreserved;
  for (const q of T.nodes) { if (!q.name) continue;
    if (q.on) { if ('sNM'.includes(q.k) && !q.set && !on.has(key(q))) { on.set(key(q), null); jobs.push({ m: on, k: key(q), q, call: { drop: [q.i] } }); } if (q.k !== 'M') continue; }
    const put = (sd, call, deaf = []) => { const k = sd.join('|'), skip = sd.map((x, i) => conditional(x) || deaf.includes(i + 1) ? i + 1 : 0).filter(Boolean); if (off.has(k)) return; off.set(k, null); if (skip.length === sd.length || skip.some(i => RISK.test(sd[i - 1]))) return; jobs.push({ m: off, k, skip, call: { add: [{ ...call, skip }] } }); };
    if (q.k === 'M') { if (q.fx) for (const f of q.fx) put(f.sd, { id: q.i, effect: f.e }); } else if (q.attr) { for (const o of q.opt || []) put(o.sd, { id: q.i, attr: o.o }); } else if (!q.granted && 'sN'.includes(q.k)) put(q.sd, { id: q.i }, q.deaf); }
  let done = 0; const wide = 6 * (ask.n || 1); for (const side of [true, false]) { const J = jobs.filter(j => (j.m === on) === side); for (let i = 0; i < J.length; i += wide) { const B = J.slice(i, i + wide), R = await ask('passives', { side, list: B.map(j => j.call) });
    B.forEach((j, n) => { done++; const r = R[n]; if (r.error) return; const c = parts(r, base, T); if (side) { c.side = sideOf(r.side); c.pen = penalty(c.side); c.guard = guard(j.q, r, c, base); } else c.skip = j.skip; c.bad = broken(r, base); j.m.set(j.k, c); }); if (tick(done, jobs.length) === false) return null; } }
  return { T, on, off };
}
/** Vì sao không nên tự ý bỏ điểm này: app không đo được hết tác dụng của nó. null: bỏ được. */
function guard(q, r, c, b) {
  if (q.deaf?.length) return 'deaf'; if ((r.side?.SpiritReserved?.[1] ?? 0) > (r.side?.SpiritReserved?.[0] ?? 0) || r.Spirit < b.Spirit - 1) return 'spirit'; const still = !Object.keys(r.side || {}).length;
  if (Object.entries(r.side || {}).some(([k, [x, y]]) => WARD.test(k) && y < x - 0.5 || SELF.test(k) && y > x + 0.5)) return 'ward'; const flat = Math.abs(c.dmg) < 1e-4 && Math.abs(c.tough) < 1e-4, plain = q.sd.every(x => PLAIN.test(x));
  if (still) return q.sd.some(conditional) ? 'cond' : plain ? null : 'blind'; if (flat && !plain && !Object.keys(c.side).length && Object.keys(r.side).some(k => !PLAINLY.test(k))) return q.sd.some(conditional) ? 'cond' : 'other'; return q.sd.some(x => conditional(x)) && flat ? 'cond' : null;
}

/** Trạng thái cây khi đang tìm: tập điểm, tổng lợi ích ước tính. */
export class Plan {
  constructor(V, base, taste) { this.V = V; this.base = base; this.taste = taste; this.by = V.by ??= new Map(V.T.nodes.map(q => [q.i, q])); this.roots = new Set(V.T.start); this.S = this.reach(new Set(V.T.nodes.filter(q => q.on).map(q => q.i))); this.P = new Pack(base); this.pen = 0; this.flow = [0, 0, 0, 0]; this.add = []; this.drop = []; this.fresh = new Set(); this.used = new Set(V.T.nodes.filter(q => q.on && q.k === 'M').map(key)); }
  /** Các điểm nối được về điểm xuất phát. Điểm thường không mọc ra được từ điểm riêng của một bộ vũ khí, điểm riêng thì mọc từ điểm thường hoặc cùng bộ. */
  reach(S, cut) { const seen = new Set(), st = []; for (const i of S) { const q = this.by.get(i); if (i !== cut && q?.to.some(j => this.roots.has(j))) { seen.add(i); st.push(q); } } while (st.length) { const q = st.pop(); if (q.k === 'M') continue; for (const j of q.to) if (j !== cut && S.has(j) && !seen.has(j) && (!q.set || this.by.get(j).set === q.set)) { seen.add(j); st.push(this.by.get(j)); } } return seen; }
  loss(i) { const q = this.by.get(i); return q.on && !this.fresh.has(i) && 'sNM'.includes(q.k) && !q.set ? this.V.on.get(key(q)) : null; }
  /** Cành bỏ được: bỏ điểm i thì những điểm nào rời cây. Có điểm phải giữ thì cả cành phải giữ. */
  branches(S, most, keep) { const out = []; for (const i of S) { const c = this.loss(i); if (!c || c.guard) continue; const left = this.reach(S, i), D = []; let ok = true; for (const j of S) if (!left.has(j)) { const w = this.loss(j); if (!w || w.guard || j === keep || D.length >= most) { ok = false; break; } D.push(j); } if (ok && D.length) out.push(D); } return out; }
  /** Đường ngắn nhất tới mọi điểm trong tầm, ưu tiên đi qua điểm có ích. */
  paths() {
    const D = new Map(), from = new Map(), Q = [...this.S].map(i => [0, i]).filter(([, i]) => this.by.get(i).k !== 'M' && !this.by.get(i).set); for (const [, i] of Q) D.set(i, 0); for (const q of this.by.values()) if (!q.on && !this.S.has(q.i) && q.name && q.k !== 'K' && !q.granted) { const r = q.to.find(j => this.roots.has(j)); if (r != null) { D.set(q.i, 1); from.set(q.i, r); Q.push([1, q.i]); } } const B = []; const push = (d, i) => { const k = Math.round(d * 20); (B[k] ??= []).push(i); }; for (const [d, i] of Q) push(d, i);
    for (let k = 0; k < B.length; k++) for (let n = 0; n < (B[k]?.length || 0); n++) { const i = B[k][n]; if (Math.round(D.get(i) * 20) !== k) continue; const q = this.by.get(i); if (q.k === 'M') continue; for (const j of q.to) { const w = this.by.get(j); if (!w || w.on || this.S.has(j) || !w.name || w.k === 'K' || w.granted) continue; const v = this.value(w), d = D.get(i) + (v && v.v > 0.002 ? 0.75 : 1); if (d < (D.get(j) ?? 1e9) - 1e-9) { D.set(j, d); from.set(j, i); push(d, j); } } }
    return from;
  }
  /** Lợi ích của việc lấy một điểm: chọn thuộc tính hoặc hiệu ứng mastery tốt nhất. */
  value(q) {
    if (q.k === 'J') return null; const one = (sd, o) => { const c = this.V.off.get(sd.join('|')); return c && !(c.bad && c.bad !== 'Aura') ? { c, v: mix(c.dmg, c.tough, this.taste), ...o } : null; };
    const L = q.k === 'M' ? (q.fx || []).filter(f => !this.used.has(f.sd.join('|'))).map(f => one(f.sd, { effect: f.e, sd: f.sd })) : q.attr ? (q.opt || []).map(o => one(o.sd, { attr: o.o, sd: o.sd, name: o.name })) : [one(q.sd, { sd: q.sd })]; return L.filter(Boolean).sort((a, b) => b.v - a.v)[0] || null;
  }
  score(P, pen) { return mix(P.dmg, P.tough(), this.taste) - pen; }
  ok(P, f) { return !P.holes() && alive(this.V.T, ...f); }
  /** Thử lấy điểm i: đường đi, cành phải bỏ, lợi ích ước tính. */
  move(from, i, room, B0) {
    const path = [], P = this.P.copy(), more = (f, c) => [f[0] + c.h, f[1] + c.m, f[2] + c.u, f[3] + c.f]; let j = i, flow = this.flow; while (j !== undefined && !this.S.has(j) && !this.roots.has(j)) { path.push(j); j = from.get(j); } if (j === undefined || path.length > 7) return null; const add = []; for (const k of path) { const q = this.by.get(k), v = this.value(q); if (v) { P.add(v.c); flow = more(flow, v.c); } add.push({ i: k, attr: v?.attr ?? (q.attr ? q.opt?.[0]?.o : undefined), effect: v?.effect, sd: v?.sd || q.sd, skip: v?.c.skip }); }
    let need = path.length - room, S = this.S, pen = this.pen, cut = [], B = B0; while (need > 0) { let best = null, top = Infinity; for (const D of B) { if (D.length > need || D.includes(j)) continue; const Q = P.copy(); let p = 0, f = flow; for (const k of D) { const c = this.loss(k); Q.add(c); p += c.pen; f = more(f, c); } const l = (this.score(P, 0) - this.score(Q, p)) / D.length; if (l < top && this.ok(Q, f)) { top = l; best = [D, Q, p, f]; } } if (!best) return null; const [D, Q, p, f] = best; P.set(Q); pen += p; flow = f; cut.push(...D); need -= D.length; if (need > 0) { S = new Set([...S].filter(k => !D.includes(k))); B = this.branches(S, need, j); } }
    if (!this.ok(P, flow) || !fair(P.dmg, P.tough(), pen, this.taste) || !fair(P.dmg - this.P.dmg, P.tough() - this.P.tough(), pen - this.pen, this.taste, 2)) return null; return { i, add, drop: cut, P, pen, flow, v: this.score(P, pen) - this.score(this.P, this.pen), used: Math.max(0, path.length - cut.length) };
  }
  take(m) { this.S = new Set([...this.S].filter(k => !m.drop.includes(k))); for (const a of m.add) { this.S.add(a.i); this.fresh.add(a.i); if (a.effect) this.used.add(a.sd.join('|')); } this.P = m.P; this.pen = m.pen; this.flow = m.flow; this.add.push(...m.add); this.drop.push(...m.drop); }
}
const call = (add, drop) => ({ add: add.map(a => ({ id: a.i, attr: a.attr, effect: a.effect, skip: a.skip })), drop });

/** Đổi điểm: mỗi bước bỏ bấy nhiêu lấy bấy nhiêu, bước nào cũng tính lại cả cây. free: điểm chưa dùng. */
export async function swaps(ask, V, base, taste, { free = 0, steps = 7, tick = () => {}, pow = 0.6, first = new Set(), lead = [] } = {}) {
  const X = new Plan(V, base, taste), out = [], path = []; let room = free, was = { dmg: 0, tough: 0, sum: 0 }; const ban = new Set(first), go = C => { X.take(C.m); room -= C.m.used; path.push(C); out.push({ goal: C.m.i, add: C.m.add, drop: C.m.drop, dmg: C.g.dmg - was.dmg, tough: C.g.tough - was.tough }); was = C.g; }; lead.forEach(go);
  for (let n = lead.length, miss = 0; n < steps && miss < 3;) {
    if (tick(n, steps) === false) return null; const from = X.paths(), B = X.branches(X.S, 7), M = []; for (const [i] of from) { const q = X.by.get(i); if (ban.has(i) || !'sNM'.includes(q.k) || !((X.value(q)?.v ?? 0) > 0.004)) continue; const m = X.move(from, i, room, B); if (m && m.v > 0.004) M.push(m); }
    M.sort((a, b) => b.v / b.add.length ** pow - a.v / a.add.length ** pow); const L = M.slice(0, 5); if (!L.length) break; const R = await ask('passives', { list: L.map(m => call([...X.add, ...m.add], [...X.drop, ...m.drop])) });
    const C = L.map((m, k) => { const r = R[k]; if (r.error || broken(r, base) || !living(V.T, r)) return null; const g = gain(r, base, taste); return { m, g, v: g.sum - was.sum - (m.pen - X.pen) }; }).filter(c => c && c.v > 0.004 && fair(c.g.dmg, c.g.tough, c.m.pen, taste) && fair(c.g.dmg - was.dmg, c.g.tough - was.tough, c.m.pen - X.pen, taste, 2)).sort((a, b) => b.v / b.m.add.length ** pow - a.v / a.m.add.length ** pow)[0];
    if (!C) { for (const m of L) ban.add(m.i); miss++; continue; } miss = 0; n++; go(C);
  }
  if (!out.length) return { steps: [], dmg: 0, tough: 0, side: {}, path }; const [r] = await ask('passives', { side: true, list: [call(X.add, X.drop)] }); return { steps: out, dmg: was.dmg, tough: was.tough, side: sideOf(r.side), heal: ln(V.T.heal, r.heal), left: room, path };
}
/** Thử vài thứ tự tìm, rồi quay lại từng ngã rẽ của bộ tốt nhất để đi hướng khác. Bộ đã tính thì không tính lại. */
export async function best(ask, V, base, taste, tick = () => {}, tries = 9) {
  const memo = new Map(), quick = async (op, a) => { if (a.side) return ask(op, a); const K = a.list.map(c => JSON.stringify(c)), need = a.list.filter((c, i) => !memo.has(K[i])); if (need.length) { const R = await ask(op, { list: need }); need.forEach((c, i) => memo.set(JSON.stringify(c), R[i])); } return K.map(k => memo.get(k)); };
  let top = null, n = 0; const done = new Set(), run = async o => { const s = await swaps(quick, V, base, taste, { steps: 10, ...o, tick: () => tick(n, tries) }); if (!s) return false; n++; s.v = mix(s.dmg, s.tough, taste); if (!top || s.v > top.v + 1e-4) { top = s; return 'hơn'; } return true; };
  for (const pow of [0.6, 1, 0]) if (await run({ pow }) === false) return null;
  for (let k = 0; k < top.path.length && n < tries; k++) { const lead = top.path.slice(0, k), key = [...lead, top.path[k]].map(C => C.m.i).join(); if (done.has(key)) continue; done.add(key); const r = await run({ pow: 0.6, lead, first: new Set([top.path[k].m.i]) }); if (r === false) return null; if (r === 'hơn') k = -1; }
  delete top.path; delete top.v; return top;
}
/** Bản gọn để lưu và vẽ: tên, dòng, vị trí từng điểm. */
export function brief(V, r) { const by = new Map(V.T.nodes.map(q => [q.i, q])), one = a => { const q = by.get(a.i ?? a); return { i: q.i, k: q.k, name: q.name === 'Attribute' ? (q.opt || []).find(o => o.o === a.attr)?.name || q.name : q.name, sd: a.sd || q.sd, x: q.x, y: q.y, ...(a.attr && { attr: a.attr }), ...(a.effect && { effect: a.effect }), ...(a.skip?.length && { skip: a.skip }) }; }; return { ...r, steps: r.steps.map(s => ({ ...s, goal: one(s.add.find(a => a.i === s.goal)), add: s.add.map(one).reverse(), drop: s.drop.map(one) })) }; }
/** Các bước đầu gộp thành một lệnh đổi cây. */
export const graft = steps => ({ tree: { drop: steps.flatMap(s => s.drop.map(q => q.i)), add: steps.flatMap(s => s.add.map(q => ({ id: q.i, attr: q.attr, effect: q.effect }))) } });
/** Có thêm điểm khi lên level thì lấy gì, theo thứ tự. */
export async function ahead(ask, V, base, taste, points = 8) {
  const X = new Plan(V, base, taste), out = [], path = []; let was = { dmg: 0, tough: 0, sum: 0 }, room = points; const ban = new Set();
  for (let k = 0; k < Math.max(12, points) && room > 0; k++) { const from = X.paths(), M = []; for (const [i] of from) { if (ban.has(i) || !((X.value(X.by.get(i))?.v ?? 0) > 0.003)) continue; const m = X.move(from, i, 99, []); if (m && m.add.length <= room) M.push(m); } const m = M.sort((a, b) => b.v / b.add.length - a.v / a.add.length)[0]; if (!m) break;
    const [r] = await ask('passives', { list: [call([...X.add, ...m.add], [])] }), g = r.error ? null : gain(r, base, taste); if (!g || broken(r, base) || g.sum - was.sum < 0.002) { ban.add(m.i); continue; } X.take(m); room -= m.add.length; path.push({ m, g }); out.push({ goal: m.i, add: m.add, drop: [], dmg: g.dmg - was.dmg, tough: g.tough - was.tough }); was = g; }
  return { steps: out, dmg: was.dmg, tough: was.tough, path };
}
/** Tiêu hết điểm đang trống rồi mới đổi điểm, trong cùng một bộ: hai việc cùng đụng vào cây nên không cộng số của hai bộ riêng được. null: đổi thêm cũng không lời. */
export async function whole(ask, V, base, taste, next, free, tick = () => {}) {
  const lead = next.path || []; if (!lead.length) return null; let top = null; for (const pow of [0.6, 1]) { const s = await swaps(ask, V, base, taste, { free, lead, steps: lead.length + 8, pow, tick }); if (!s) return undefined; if (s.steps.length > lead.length && (!top || mix(s.dmg, s.tough, taste) > mix(top.dmg, top.tough, taste) + 1e-4)) top = s; } if (top) delete top.path; return top;
}
/** Điểm đang phí thật: bỏ đi không đổi gì. Và điểm app không đo được nên phải giữ. */
export function idle(V) { const by = q => V.on.get(key(q)), L = V.T.nodes.filter(q => q.on && q.to.length && !q.set && 'sNM'.includes(q.k) && by(q)); return { waste: L.filter(q => { const c = by(q); return !c.guard && Math.abs(c.dmg) < 5e-4 && Math.abs(c.tough) < 5e-4 && !(c.pen > 5e-4); }).map(q => q.i), keep: L.filter(q => by(q).guard && Math.abs(by(q).dmg) < 5e-4 && Math.abs(by(q).tough) < 5e-4).map(q => [q.i, by(q).guard]), sockets: V.T.nodes.filter(q => q.on && q.k === 'J' && !q.jewel).map(q => q.i) }; }
