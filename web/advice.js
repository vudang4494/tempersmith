// Từ món đồ -> lời khuyên có cấu trúc. Không đụng tới giao diện, nên kiểm thử được từng câu trả lời.
import { Ctx, slack } from './core.js';
import { share } from './families.js';
import { isPenalty, keysOf, template } from './keys.js';
import { toState } from './parse.js';
import { STYLES, needsOffhand, weaponsFor } from './profiles.js';
import { change, foes, itemGives, linesGive, multipliers, put, ready, sheetOf } from './survive.js';

const DEAD = ['corrupted', 'mirrored', 'sanctified', 'split', 'unidentified'];
const RES = ['fireRes', 'coldRes', 'lightRes', 'chaosRes'];

/** Kháng mà một món đang cho (cả implicit). */
export function resOf(it) {
  const out = {}; if (!it) return out;
  const lines = [...it.mods.flatMap(m => m.lines), ...it.implicits.flatMap(m => m.lines), ...(it.loose || []).map(l => l.line)];
  for (const l of lines) { const v = +(/(-?\d+)%/.exec(l)?.[1] || 0), ks = keysOf(l); for (const k of ks) if (RES.includes(k)) out[k] = (out[k] || 0) + v; else if (k === 'allRes') for (const r of RES.slice(0, 3)) out[r] = (out[r] || 0) + v; }
  return out;
}

const isAttack = s => !!STYLES[s].atk;
/** Vũ khí được chấm theo đúng kiểu của chính nó: cung Physical không bị chấm bằng thước Elemental. */
function styleFor(game, ch, base) {
  const c = base.c, weapon = weaponsFor(game, 'attack_phys').includes(c) || weaponsFor(game, 'spell_fire').includes(c) || c === 'Talisman' || c === 'TrapTool';
  if (c === 'Quiver') return isAttack(ch.style) ? [ch.style] : ['attack_phys', 'attack_ele'];
  if (!weapon) return [ch.style];
  const fits = s => (!STYLES[s].only || STYLES[s].only === game) && weaponsFor(game, s).includes(c);
  if (fits(ch.style)) return isAttack(ch.style) ? [ch.style, ...['attack_phys', 'attack_ele'].filter(s => s !== ch.style && fits(s))] : [ch.style];
  return Object.keys(STYLES).filter(fits);
}

/** Món đồ -> bộ tính và trạng thái. note: app đã tự đổi cách chấm vì món này không thuộc bộ đồ của nhân vật. */
export function prepare(game, ch, it, prices, worn = null) {
  const opts = styleFor(game.data.meta.game, ch, it.base), res = resOf(worn), gear = worn ? itemGives(worn) : null; let best = null;
  for (const style of opts) {
    const ctx = new Ctx(game, { ...ch, style }, it.base, it.ilvl || 1, prices, it.influences, res, gear), s = toState(ctx, it), v = ctx.sum(s.st) + (style === ch.style ? 6 : 0);
    if (!best || v > best.v) best = { ctx, ...s, v, style };
  }
  const foreign = !opts.includes(ch.style);
  return { ...best, note: foreign ? 'foreign' : best.style !== ch.style ? 'style' : null };
}

export const gradeOf = (ctx, m) => m.sc >= ctx.goodSc ? 'good' : m.sc >= ctx.goodSc * 0.45 ? 'ok' : 'bad';

/** Dòng có ích: đáng giá từ mức "tạm được" và ra ở bậc dùng được. Tỉ lệ chung và danh sách từng dòng đều theo định nghĩa này. */
const useful = (ctx, e) => e.ok !== false && e.sc >= ctx.goodSc * 0.45;
/** Các dòng đáng mong nhất của một hành động, kèm tỉ lệ ra bậc dùng được. */
export function targets(ctx, a, n = 3) {
  if (!a.p) return [];
  const fam = new Map(); for (const e of ctx.all) if (e.l <= ctx.ilvl && useful(ctx, e) && (!fam.has(e.f) || fam.get(e.f).l < e.l)) fam.set(e.f, e);
  return [...fam.values()].map(e => ({ e, p: a.p(x => x.f === e.f && x.ok) })).filter(x => x.p > 0.002).sort((x, y) => y.p * y.e.sc - x.p * x.e.sc).slice(0, n);
}
const hitRate = (ctx, a) => a.sure ? 1 : a.p ? Math.min(1, a.p(e => useful(ctx, e))) : null;
const risky = (ctx, a, st) => a.all ? { all: !!st?.mods.length, mods: [], p: st?.mods.length ? 1 : 0 } : { mods: (a.rm || []).filter(r => gradeOf(ctx, r.m) === 'good').map(r => ({ m: r.m, p: r.p })), p: (a.rm || []).filter(r => gradeOf(ctx, r.m) === 'good').reduce((s, r) => s + r.p, 0) };
export const describe = (ctx, a, st) => ({ a, use: a.use, cost: a.cost, sure: !!a.sure, gives: a.gives || null, chance: hitRate(ctx, a), targets: a.sure ? [] : targets(ctx, a), risk: risky(ctx, a, st) });

const kind = a => a.use[a.use.length - 1][0].replace(/^(Greater|Perfect|Lesser|Preserved|Ancient|Gnawed) /, '').replace(/^Essence of .*/, m => m);
/** Cách làm khác đáng cân nhắc cho cùng bước (Abyss hay Exalted, Essence này hay Essence kia). */
function second(ctx, st, a) {
  const grow = !a.rm, room = st.r !== 'R' || ctx.open(st, 'P') > 0 || ctx.open(st, 'S') > 0; return ctx.actions(st).find(b => b.priced && !b.all && !(b.id === 'forge' && room) && b.id !== a.id && kind(b) !== kind(a) && !b.rm === grow && b.net > 0.05 && b.q > a.q - Math.max(4, Math.abs(a.net) * 0.5) && b.cost <= ctx.ch.budget);
}

/** Kế hoạch từng dòng: dòng 3 dùng gì, dòng 4 dùng gì. Bước sau giả định bước trước ra dòng đáng mong nhất. */
export function plan(ctx, st, max = 6) {
  const steps = []; let cur = st;
  for (let i = 0; i < max; i++) {
    const a = ctx.best(cur); if (!a || i && a.net < 0.4) break;
    const s = describe(ctx, a, cur), b = second(ctx, cur, a); if (i && !s.sure && s.chance < 0.01) break;
    steps.push({ ...s, from: cur.mods.length + 1, count: 1, other: b ? describe(ctx, b, cur) : null, state: cur }); if (a.all || a.rm || a.marks || a.old) break;
    let next = cur;
    if (a.sure) next = a.run(() => 0.5);
    else { const twice = a.id.startsWith('ex2') ? 2 : 1; steps[i].count = twice; next = cur.r === 'N' ? { r: 'M', mods: [] } : /^regal/.test(a.id) ? { ...cur, r: 'R' } : cur;
      for (const t of targets(ctx, a, 12)) { if (next.mods.length - (cur.r === 'N' ? 0 : cur.mods.length) >= twice) break; if (ctx.open(next, t.e.s) > 0 && !next.mods.some(m => share(m, t.e))) next = ctx.with(next, t.e, a.id.startsWith('bone') ? 'de' : undefined); } }
    if (next.mods.length <= cur.mods.length) break; cur = next;
  }
  return steps;
}

/** Đồ đã đầy: thay dòng kém nhất bằng cách nào. Cách nhắm trúng dòng kém nhiều nhất đứng đầu. */
function repairs(ctx, st) {
  const weak = m => !m.mk && gradeOf(ctx, m) !== 'good', seen = new Set(), out = [];
  if (!st.mods.some(weak)) return out;
  for (const a of ctx.actions(st)) {
    if (!a.priced || a.all || a.cost > ctx.ch.budget || !(a.bad || a.rm) || a.sure && ctx.score(a.gives) < ctx.goodSc * 0.6) continue; // chắc chắn ra một dòng vô dụng thì không phải là sửa
    const aim = a.bad ? (a.bad.every(weak) ? 1 : 0) : a.rm.reduce((x, r) => x + (weak(r.m) ? r.p : 0), 0); if (aim < 0.5 && a.net <= 0.05) continue;
    out.push({ ...describe(ctx, a, st), aim });
  }
  return out.sort((x, y) => (y.aim > 0.9) - (x.aim > 0.9) || y.a.q - x.a.q).filter(s => { const k = kind(s.a); return !seen.has(k) && seen.add(k); }).slice(0, 2);
}

/** Dòng chỉ có qua nguyên liệu riêng (Alloy, Perfect Essence): pool thường không ra được nên phải nói riêng. */
function exclusive(ctx, st, n = 3) {
  const seen = new Set(), pool = new Set(ctx.all.map(e => e.f)), out = [];
  for (const a of ctx.actions(st)) {
    if (!a.sure || !a.gives || a.also || !a.priced || a.cost > ctx.ch.budget || a.net < -2 || /^(flux|swap|bench)/.test(a.id)) continue;
    const m = a.gives, sc = ctx.score(m), f = `${m.g}|${m.x.map(template).join('/')}`; if (pool.has(f) || sc < ctx.goodSc * 0.6 || seen.has(m.i)) continue;
    seen.add(m.i); out.push({ ...describe(ctx, a, st), sc });
  }
  return out.sort((a, b) => b.sc - a.sc).slice(0, n);
}

/** Vì sao chọn bước này: các ý có số liệu, giao diện chỉ việc viết thành câu. */
export function reasons(ctx, st, out) {
  const s = out.steps[0], L = []; if (!s || out.status === 'drop' || out.status === 'reroll') return L; const a = s.a;
  if (s.sure && s.gives) {
    const want = out.wants.find(w => w.e.g === s.gives.g && w.e.s === s.gives.t), must = s.gives.x.some(x => Object.keys(ctx.lineParts(x)).some(k => ctx.keyWeight(k) >= 88));
    // Chỉ nói "đáng giá nhất" khi đúng là không có dòng chắc chắn nào khác trong ngân sách đáng hơn
    const mine = ctx.score(s.gives), other = ctx.actions(st).some(b => b.sure && b.gives && b.priced && !b.all && b.cost <= ctx.ch.budget && ctx.score(b.gives) > mine * 1.03);
    L.push({ k: must ? 'must' : other ? 'value' : 'useful', m: s.gives });
    const take = ctx.guarded && swap(ctx.ch, ctx.game.foes, linesGive([]), linesGive(s.gives.x)), top = take && take.by.reduce((a, b) => b[1] > a[1] ? b : a); if (top && top[1] >= 0.02) L.push({ k: 'patch', t: top[0], p: top[1] });
    const luck = want?.ways.filter(w => !w.sure && w.cost <= s.cost).sort((x, y) => y.chance - x.chance)[0], slots = Math.max(1, out.open[s.gives.t]);
    if (luck) L.push({ k: 'wait', use: luck.use, s: s.gives.t, p: 1 - (1 - luck.chance) ** Math.max(1, slots), n: slots, ratio: s.cost / Math.max(0.01, luck.cost) });
    if (st.r === 'M' && a.id.startsWith('ess:')) L.push({ k: 'window' });
  } else if (s.other) {
    const b = s.other; if (b.cost > s.cost) L.push({ k: 'cheaper', use: b.use, times: b.cost / Math.max(0.01, s.cost), mine: s.chance, theirs: b.chance, sure: b.sure }); else L.push({ k: 'stronger', use: b.use, times: s.cost / Math.max(0.01, b.cost), mine: s.chance, theirs: b.chance });
  }
  if (a.id.startsWith('bone')) L.push({ k: 'once' });
  if (!a.rm && !a.all && st.r === 'R' && out.good >= 1) L.push({ k: 'safe' }); else if (a.rm && !a.all) L.push({ k: 'risk', p: s.risk.p });
  if (/^ex2/.test(a.id)) L.push({ k: 'two' });
  return L;
}

/** Lời khuyên đầy đủ cho một món đồ. */
export function advise(x, it) {
  const { ctx, st } = x, caps = ctx.game.rules.caps('R', ctx.base), total = caps.P + caps.S;
  const blocked = it.flags.find(f => DEAD.includes(f)) || (it.rarity === 'Unique' ? 'unique' : null), score = ctx.sum(st);
  const mods = st.mods.filter(m => !m.mk).map(m => ({ m, grade: gradeOf(ctx, m) })), count = g => mods.filter(q => q.grade === g).length;
  const out = { blocked, score, total, mods, good: count('good'), ok: count('ok'), bad: count('bad'), open: { P: Math.max(0, caps.P - st.mods.filter(m => m.s === 'P').length), S: Math.max(0, caps.S - st.mods.filter(m => m.s === 'S').length) }, note: x.note, unsure: x.unsure, needs: it.req ?? Math.max(ctx.base.r.level || 0, ...st.mods.map(m => Math.floor((m.l || 0) * 0.8))), marked: st.mods.filter(m => m.mk).length, steps: [], wants: [], repairs: [], special: [], why: [], status: 'blocked' };
  if (blocked) return out;
  out.steps = plan(ctx, st);
  const a = out.steps[0]?.a, stop = st.r === 'R' ? score : -1e9, here = Math.max(a ? a.q : -1e9, stop), fresh = st.r === 'N' ? -1e9 : ctx.fresh;
  Object.assign(out, { here, fresh });
  const need = slack(out.good); out.soft = here < fresh - need && here >= fresh - need - 6; // món mới hơn không nhiều: vẫn chỉ cách làm tiếp
  out.status = here < fresh - need ? 'drop' : !a ? 'stop' : a.all ? 'reroll' : 'go';
  const room = out.open.P + out.open.S > 0 && st.r === 'R';
  if (!room && st.r === 'R') out.repairs = repairs(ctx, st);
  out.wants = ctx.wants(st, 10).map(w => ({ ...w, ways: ctx.waysFor(st, w.e.f).map(q => ({ ...describe(ctx, q, st), chance: q.chance })) }));
  if (st.r !== 'N') out.special = exclusive(ctx, st);
  out.why = reasons(ctx, st, out);
  return out;
}

/** Đổi món a lấy món b thì chịu đòn hơn kém bao nhiêu. null: chưa nhập Life và kháng. */
export function swap(ch, D, a, b) { if (!D || !ready(ch)) return null; const g = ch.game, m = ch.mult || multipliers(ch, {}), s = sheetOf(ch); return change(s, put(put(s, a, -1, m, g), b, 1, m, g), foes(D, ch), g); }

/** So hai món cùng ô trên cùng một thước. diff > 0: món mới tốt hơn. */
export function compare(x, it, worn) {
  if (!worn?.base || worn.base.c !== it.base.c || !worn.mods.length && !worn.loose?.length) return null;
  const { ctx } = x, c = new Ctx(ctx.game, ctx.ch, worn.base, worn.ilvl || 1, ctx.prices, worn.influences, ctx.wornRes, ctx.gear), s = toState(c, worn);
  const a = ctx.sum(x.st) / ctx.norm, b = c.sum(s.st) / c.norm; if (!b) return null;
  const now = resOf(it), old = resOf(worn), res = RES.map(k => [k, (now[k] || 0) - (old[k] || 0)]).filter(q => q[1]);
  return { diff: (a - b) * ctx.norm, res, take: swap(ctx.ch, ctx.game.foes, itemGives(worn), itemGives(it)) };
}

/** Rune hợp nhất cho món này theo nhân vật. slots: số ô rune. */
export function bestRunes(ctx, prices, n = 3) {
  const R = ctx.game.data.runes, base = ctx.base, c = base.c, tags = base.g; if (!R.length || !base.k) return [];
  const slots = new Set([/Armour|Helmet|Gloves|Boots|Shield|Targe|Buckler|Focus/.test(c) && 'armour', tags.includes('weapon') && 'weapon', ['Wand', 'Staff', 'Sceptre', 'Focus'].includes(c) && 'caster', { TowerShield: 'tower shield', CrestShield: 'crest shield', Warstaff: 'quarterstaff', TrapTool: 'trap' }[c] || c.toLowerCase()].filter(Boolean)), seen = new Set();
  // Rune chưa ai bán thì không biết có đáng không: chỉ nhắc khi không có rune nào có giá
  const known = L => L.some(x => x.cost != null) ? L.filter(x => x.cost != null) : L;
  return known(R.filter(r => slots.has(r.s) && r.l <= ctx.ch.level && !r.x.some(isPenalty) && !/Vision Rune|^Legacy|Masterwork/.test(r.n))
    .map(r => ({ r, sc: ctx.norm * r.x.reduce((a, x) => a + ctx.lineScore(x), 0), cost: prices[r.n] })).filter(x => x.sc > 0.5 && !(x.cost > ctx.ch.budget))).map(x => ({ ...x, v: x.sc - ctx.lambda * (x.cost ?? 0) }))
    .sort((a, b) => b.v - a.v).filter(({ r }) => { const k = r.x.map(template).join(); return !seen.has(k) && seen.add(k); }).slice(0, n);
}
