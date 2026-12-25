// Luật gem: support nào gắn được, có tác dụng thật không, damage nhân lên bao nhiêu. Dùng chung cho PoE1 và PoE2, không đụng tới giao diện.
import { gemVi } from './gem-vi.js';

const OPS = /^(OR|AND|NOT)$/, DMG = ['Physical', 'Fire', 'Cold', 'Lightning', 'Chaos'], ELE = ['Fire', 'Cold', 'Lightning'];
/** Biểu thức hậu tố của game: các vế còn lại nối bằng HOẶC. */
export function matches(expr, have) {
  const st = []; for (const t of expr) { if (t === 'NOT') st.push(!st.pop()); else if (t === 'AND' || t === 'OR') { const b = st.pop(), a = st.pop(); st.push(t === 'AND' ? a && b : a || b); } else st.push(have.has(t)); }
  return st.some(Boolean);
}
export const RES = { fire: 'Fire Infusion', cold: 'Cold Infusion', light: 'Lightning Infusion', power: 'Power Charge', frenzy: 'Frenzy Charge', endurance: 'Endurance Charge', rage: 'Rage', corpse: ['xác quái', 'corpses'], impale: 'Impale', abreak: ['phá Armour', 'Armour Break'], poison: 'Poison', bleed: 'Bleeding', ignite: 'Ignite', freeze: 'Freeze', shock: 'Shock', chill: 'Chill', wither: 'Withered', exposure: 'Exposure', curse: 'Curse' };
const INFUSION = ['fire', 'cold', 'light'], CHARGE = ['power', 'frenzy', 'endurance'];
// Nền giả định để so support với nhau: người chơi đã có sẵn chừng này từ cây passive và đồ.
export const BASE = { poe1: { inc: 250, speed: 60, crit: 0.35, bonus: 2 }, poe2: { inc: 200, speed: 40, crit: 0.2, bonus: 1 } };

// Hiệu ứng nào chỉ có khi skill gây đúng loại damage: [mẫu câu, loại damage cần, tên hiệu ứng]
const FROM = { poe2: [[/lightning damage hits/i, ['Lightning'], 'damage Sét'], [/(?<!after)shock(?!wave)|electrocut|lightning damage from/i, ['Lightning'], 'Shock'], [/freez|frozen|ice bite|chill the target/i, ['Cold'], 'Freeze'], [/ignit|flammab/i, ['Fire'], 'Ignite'], [/poison/i, ['Physical', 'Chaos'], 'Poison'], [/bleed|aggravat|haemocryst/i, ['Physical'], 'Bleeding']] };
FROM.poe1 = FROM.poe2;
const VN = { Physical: 'vật lý', Fire: 'Lửa', Cold: 'Băng', Lightning: 'Sét', Chaos: 'Chaos' };
const STATE = /consume|on the enemy|\bagainst\b|culling a|culling strike/i; // nói về quái đã dính sẵn, ai gây ra cũng được
const FLAG = { Dot: ['theo thời gian', 'over time'], Hit: ['của cú đánh', 'hit'], Melee: ['cận chiến', 'melee'], Projectile: ['đạn', 'projectile'], Area: ['diện rộng', 'area'], Attack: ['đòn đánh', 'attack'], Spell: ['Spell', 'spell'], Cast: ['Spell', 'spell'], Trap: ['Trap', 'trap'], Thorns: ['Thorns', 'thorns'], Ignite: ['Ignite', 'Ignite'], Bleed: ['Bleeding', 'Bleeding'], Poison: ['Poison', 'Poison'], Ailment: ['Bleed, Poison, Ignite', 'ailment'] };
const ONLY = /damage|\bless\b|cannot|\bcosts?\b|duration|consume|spend|sacrifice|critical/i; // dòng chỉ nói về damage hoặc cái giá phải trả
const MAYBE = /penetrat|culling strike|critical weakness|withered|\bis lucky\b|inverted|deal \d+% more (?!.*less)/i;
// Nhóm hiển thị, xét từ trên xuống theo câu gốc
const KINDS = [['trigger', /\btriggers?\b/i], ['resource', /infusion|remnant|charges?\b|\brage\b|combo|\bseals?\b|glory|\benergy\b(?! shield)|corpse|flask|darkness/i], ['area', /area of effect|projectile|chain|fork|pierce|splash|additional|cascade|echo|repeat|fissure|aftershock|totem|limit/i], ['speed', /speed|cooldown|instant/i], ['other', /accuracy|always hit/i],
  ['debuff', /freeze|frozen|(?<!after)shock(?!wave)|chill|ignite|poison|bleed|maim|blind|slow|\bpin|electrocut|curse|exposure|knock|stun|daze|break .*armour|armour break|wither|impale/i], ['safety', /\blife\b|guard|energy shield|fortify|threshold|leech|recoup|take|defen|resistance|block/i], ['cost', /cost|mana|duration|reserv|level|quality/i]];
// Cái giá: vùng nhỏ đi, chậm lại, tự nhận thêm damage, tốn hơn, không làm được gì đó nữa
const PRICE = /\bless\b|\breduced\b|\bcannot\b|\bno longer\b|take \d+% (more|increased) damage|damage taken|more cost|\d+% (more|increased) .*cost|\bshorter\b|\bslower\b|\blose\b|sacrifice|more .*penalty|corrupted blood on you/i;
const GUARD = /leech .*life|life leech|recoup|recover .*life|gain \d+ life|life .*per enemy hit|\bguard\b|fortify|take \d+% less damage|all elemental resistances/i;
const HURTS = /sacrifice|\blose\b.*life|life and energy shield|reserve/i; // nói về Life nhưng làm mình yếu đi, không phải để sống sót
const PROXY = [['SummonsTotem', 'totem'], ['Trapped', 'trap'], ['RemoteMined', 'mine']];
export const GROUPS = { damage: ['Tăng damage', 'More damage'], maybe: ['Tăng damage khi đủ điều kiện', 'More damage under a condition'], speed: ['Nhanh hơn', 'Faster'], area: ['Đánh rộng hơn, nhiều hơn', 'Wider and more hits'], resource: ['Infusion, Charge, Rage, Remnant', 'Infusions, Charges, Rage, Remnants'], trigger: ['Kích hoạt thêm skill', 'Trigger another skill'], debuff: ['Làm yếu và khống chế quái', 'Weaken and control enemies'], safety: ['Sống sót', 'Survival'], cost: ['Mana, thời lượng, level', 'Cost, duration, level'], other: ['Khác', 'Other'], useless: ['Gắn được nhưng gần như vô ích', 'Fits, but does next to nothing'] };

/* Support Lineage mà con số của Path of Building chỉ đúng khi đủ điều kiện khó giữ: phải góp Glory hay Combo, phải mất Life hay Rage, phải vừa dùng flask, vừa đỡ đòn... */
const SHAKY = /glory|combo|cooldown|\bcannot\b|if able to pay|life costs?\b|sacrifice|consum|lose |recently|in the past|isolated|weapon set|less damage|low life|full life/i;
/** Support Lineage có thể khuyên mua theo damage: lợi ích lúc nào cũng có. */
export const steady = s => !!s.li && (s.e || []).length > 0 && !s.l.some(l => SHAKY.test(l));
export class Gems {
  constructor(data) {
    // Trùng tên: giữ bản người chơi tự gắn được, bỏ bản do đồ hoặc skill khác kích hoạt
    const real = s => (s.T ? 4 : 0) + (s.t.includes('Triggered') || s.t.includes('InbuiltTrigger') ? 0 : 2) + (s.tr ? 0 : 1), best = new Map(); for (const s of data.skills) { const o = best.get(s.n); if (!o || real(s) > real(o)) best.set(s.n, s); }
    this.game = data.meta.game; this.meta = data.meta; this.skills = [...best.values()]; this.supports = data.supports; this.byName = new Map();
    for (const s of this.supports) s.sup = true; for (const x of [...this.supports, ...this.skills]) { x.set = new Set(x.t || []); this.byName.set(plain(x.n), x); }
  }
  /** Game viết "Mórrigan's Insight", Path of Building viết "Morrigan's Insight": bỏ dấu rồi mới tra. */
  get(name) { const n = plain(name); return this.byName.get(n.replace(/^superior /, '').trim()) || this.byName.get(n.replace(/ support$/, '').trim()) || null; }
  vi(x) { return x.vi ??= x.l.map(l => gemVi(l, this.game) || l); }

  /** {ok, need: [loại còn thiếu], ban: [loại bị cấm]} */
  fits(sup, skill, extra = []) {
    const own = new Set([...skill.set, ...extra]), both = sup.im ? own : new Set([...own, ...(skill.mt || [])]);
    if (skill.no) return { ok: false, why: 'closed' }; if (sup.x.length && matches(sup.x, own)) return { ok: false, why: 'ban', types: sup.x.filter(t => own.has(t)) };
    return sup.q.length && !matches(sup.q, both) ? { ok: false, why: 'need', types: sup.q.filter(t => !OPS.test(t)) } : { ok: true };
  }
  /** Skill nào nhét được vào Meta gem này. */
  holds(meta, skill) { return !!meta.h && !skill.sup && skill !== meta && (!meta.h.q.length || matches(meta.h.q, skill.set)) && !(meta.h.x.length && matches(meta.h.x, skill.set)); }

  /** Loại đòn thật của skill: của chính nó hoặc của minion nó gọi ra. */
  view(skill) {
    const by = skill.set.has('CreatesMinion') && !skill.set.has('Hit') && !skill.set.has('Meta'), t = by ? new Set(skill.mt || []) : new Set([...skill.set]), known = !by || t.size > 0, F = new Set();
    for (const f of ['Attack', 'Spell', 'Melee', 'Projectile', 'Area', 'Hit', 'Trap', 'Warcry']) if (t.has(f)) F.add(f); if (t.has('Spell')) F.add('Cast'); if (t.has('ThrowsTrap') || t.has('Trapped')) F.add('Trap'); if (t.has('DamageOverTime') || t.has('DegenOnlySpellDamage')) F.add('Dot'); if (t.has('Damage') || t.has('Attack')) F.add('Hit'); if (t.has('AppliesCurse')) F.add('Curse');
    const said = !by && t.has('Spell') ? DMG.filter(d => (skill.l[0]?.[1] || []).some(l => new RegExp(`^Deals [\\d.,]+ (?:to [\\d.,]+ )?(?:Base |Added )?${d} Damage`, 'i').test(l))) : [];
    const types = said.length ? said : DMG.filter(d => t.has(d)); if (F.has('Attack') && !types.length || by && !types.length) types.push('Physical');
    return { by, known, F, types: new Set(types), hits: F.has('Hit') || F.has('Dot') || t.has('Damage') || by };
  }
  /** Damage nhân lên bao nhiêu khi gắn các support này: sure luôn có, max khi đủ mọi điều kiện, step: max mới tính 1 tầng, còn cộng dồn. */
  power(skill, sups) {
    let step = false; const v = this.view(skill), B = BASE[this.game], run = all => {
      const more = Object.fromEntries(DMG.map(d => [d, 1])); let inc = 0, rep = 1, spI = 0, spM = 1, crI = 0, crM = 1, crB = 0, gain = 0;
      for (const s of sups) { const R = s.l.map(l => /Repeat of Supported Skills deals (\d+)% more/.exec(l)).filter(Boolean).map(m => +m[1]); if (R.length) rep *= 1 + R.reduce((a, x) => a + x, 0) / (R.length + 1) / 100; for (const e of s.e || []) {
        if (!v.by && e.p) continue; if (v.known && e.f && !e.f.every(f => v.F.has(f))) continue; if (v.known && e.k && !e.k.some(f => v.F.has(f))) continue;
        const ifs = (e.c || []).filter(([t, x, neg]) => t === 'SkillType' ? (skill.set.has(x) === !!neg) : t !== 'ModFlagOr'); if ((e.c || []).some(([t, x, neg]) => t === 'SkillType' && skill.set.has(x) === !!neg)) continue;
        if (ifs.length && !all) continue; if (ifs.some(([t]) => !/Condition$|Threshold$|Ramp$/.test(t))) step = true;
        if (/Damage$|DamageGainAs/.test(e.m) && !v.hits) continue; const x = e.v === -100 && e.f && v.F.has('Melee') && v.F.has('Projectile') ? -50 : e.v, one = /^(Physical|Fire|Cold|Lightning|Chaos)Damage$/.exec(e.m), hit = e.m === 'Damage' ? DMG : e.m === 'ElementalDamage' ? ELE : one ? [one[1]] : null, extra = /^(Physical|Elemental|Fire|Cold|Lightning|Chaos|NonChaos)?DamageGainAs(\w+)$/.exec(e.m);
        if (hit && e.h === 'MORE') for (const d of hit) more[d] *= 1 + x / 100; else if (hit && e.h === 'INC') { if (hit.some(d => v.types.has(d))) inc += x; }
        else if (/^(Max|Min)(Physical|Lightning)?Damage$/.test(e.m) && e.h === 'MORE') { const m = /^(Max|Min)(.*)Damage$/.exec(e.m); for (const d of m[2] ? [m[2]] : DMG) more[d] *= 1 + x / 100 * (m[1] === 'Max' ? 0.6 : 0.4); }
        else if (extra && e.h === 'BASE') { const from = extra[1]; if (!from || from === 'NonChaos' || from === 'Elemental' && ELE.some(d => v.types.has(d)) || v.types.has(from)) gain += x / 100; }
        else if (/^(Attack|Cast)?Speed$/.test(e.m)) { if (e.h === 'MORE') spM *= 1 + x / 100; else spI += x; }
        else if (e.m === 'CritChance') { if (e.h === 'MORE') crM *= 1 + x / 100; else if (e.h === 'INC') crI += x; else crM *= 1 + x / 100 / B.crit / 4; } else if (e.m === 'CritMultiplier') crB += x / 100;
      } }
      const T = v.types.size ? [...v.types] : DMG, hitM = T.reduce((a, d) => a + more[d], 0) / T.length + gain, crit = Math.min(1, B.crit * (1 + crI / 100) * crM);
      return hitM * rep * (1 + (B.inc + inc) / 100) / (1 + B.inc / 100) * (1 + (B.speed + spI) / 100) / (1 + B.speed / 100) * spM * (1 + crit * (B.bonus + crB)) / (1 + B.crit * B.bonus);
    };
    const sure = run(false), max = run(true); return { sure, max: Math.max(sure, max), step: step && max > sure + 0.002 };
  }

  /** Support sống nhờ Ignite, Shock... mà skill không gây đúng loại damage. Trả [tên hiệu ứng, damage cần] hoặc null. */
  lacks(sup, skill) {
    const v = this.view(skill); if (!v.known || !v.types.size || v.by) return null; let miss = null, held = null;
    for (const l of sup.l) { if (/cannot|if S would|as extra|converted|instead|also contributes|contributes to/i.test(l) || !/%|when|on |trigger|inflict/i.test(l)) continue; const R = FROM[this.game].filter(([re]) => re.test(l)); if (!R.length) continue; if (R.some(([, need]) => need.some(d => v.types.has(d)))) return null; const x = [R.map(r => r[2]).join(', '), R[0][1]]; if (STATE.test(l)) held ??= x; else miss ??= x; }
    if (sup.l.some(l => /contributes to/i.test(l))) return null; return held ? { held } : miss && { miss };
  }

  /** Những điều người chơi dễ bị lừa khi gắn support này vào skill này. */
  notes(sup, skill) {
    const out = [], txt = sup.l.join(' '), names = a => a.map(r => typeof RES[r] === 'string' ? RES[r] : RES[r]), uses = skill.us || [], v = this.view(skill);
    if (/increased effect/i.test(txt) && /remnant/i.test(txt) && skill.set.has('GeneratesInfusion')) out.push(['weak', 'Infusion chỉ có hoặc không, không có con số để mạnh thêm. Chưa thấy nguồn nào của GGG nói Infusion được lợi.', 'An Infusion is on or off, with no number to scale. No GGG source says Infusions benefit.']);
    if (/occur (\d+) seconds after being collected/i.test(txt) && skill.set.has('GeneratesInfusion')) out.push(['bad', `Infusion đến trễ ${/occur (\d+) seconds/i.exec(txt)[1]} giây, skill tiêu Infusion phải chờ.`, `Infusions arrive ${/occur (\d+) seconds/i.exec(txt)[1]} seconds late, so the skill that uses them has to wait.`]);
    if (/Remnants from Supported Skills affect Allies/i.test(txt)) out.push(['note', 'Người tạo Remnant không được nhận nữa. Nếu chính nó cần Infusion hoặc mana thì đừng gắn.', 'Whoever creates the Remnant no longer gets it. Avoid it if they need it themselves.']);
    for (const m of txt.matchAll(/cannot consume (?:(Fire|Cold|Lightning) )?Infusions/gi)) { const lost = m[1] ? [{ fire: 'fire', cold: 'cold', lightning: 'light' }[m[1].toLowerCase()]] : INFUSION, L = lost.filter(r => uses.includes(r)); if (L.length) out.push(['bad', `${skill.n} mạnh lên nhờ ${names(L).join(', ')}, gắn vào là mất phần đó.`, `${skill.n} is empowered by ${names(L).join(', ')}, which this turns off.`]); }
    if (/cannot consume Charges/i.test(txt) && uses.some(r => CHARGE.includes(r))) out.push(['bad', `${skill.n} cần tiêu Charge, gắn vào là mất phần đó.`, `${skill.n} consumes Charges, which this turns off.`]);
    for (const m of txt.matchAll(/deal no (Elemental|Chaos|Physical|Fire|Cold|Lightning) Damage/gi)) { const D = m[1] === 'Elemental' ? ELE : [m[1]], gone = [...v.types].filter(d => D.includes(d)); if (gone.length && !v.by) out.push(['bad', gone.length === v.types.size ? `${skill.n} gây đúng loại damage bị tắt, gắn vào là gần như hết damage.` : `Một phần damage của ${skill.n} bị tắt.`, `This turns off ${gone.length === v.types.size ? 'the' : 'part of the'} damage ${skill.n} deals.`]); }
    if (/cannot inflict (Freeze, Shock or Ignite|Elemental Ailments)|cannot Ignite/i.test(txt) && (skill.mk || []).some(r => ['ignite', 'freeze', 'shock'].includes(r))) out.push(['note', 'Skill này không còn gây Ignite, Freeze hoặc Shock.', 'This skill can no longer Ignite, Freeze or Shock.']);
    const lack = (sup.us || []).filter(r => [...CHARGE, 'corpse', 'rage'].includes(r) && !(r === 'rage' && /grants? (\d+ )?rage/i.test(txt)) && !(skill.mk || []).includes(r) && !(sup.mk || []).includes(r)); if (lack.length) out.push(['note', `Cần có ${lack.map(r => typeof RES[r] === 'string' ? RES[r] : RES[r][0]).join(', ')} từ skill khác.`, `Needs ${lack.map(r => typeof RES[r] === 'string' ? RES[r] : RES[r][1]).join(', ')} from another skill.`]);
    return out;
  }
  /** Mọi thứ cần biết về một support trên một skill. */
  judge(sup, skill) {
    const p = this.power(skill, [sup]), notes = this.notes(sup, skill), txt = sup.l.join(' '), v = this.view(skill), E = sup.e || [], gain = E.filter(e => (/^(Max|Min)?(Physical|Fire|Cold|Lightning|Chaos|Elemental)?Damage$|DamageGainAs|^Crit/.test(e.m)) && e.v > 0);
    let kind = !v.hits && p.max > 1.005 ? 'speed' : p.sure > 1.005 ? 'damage' : p.max > 1.005 ? 'maybe' : (KINDS.find(([, re]) => re.test(txt)) || ['other'])[0]; if (kind === 'safety' && HURTS.test(txt)) kind = 'cost'; const types = [...v.types], vn = types.map(d => VN[d]).join(', ');
    if (!/damage|maybe/.test(kind) && v.hits && MAYBE.test(txt) && !gain.length) kind = 'maybe';
    // Lợi ích của support chỉ là damage, mà không phần nào áp được vào đòn này
    if ((p.max <= 1.005 || !v.hits) && gain.length && (v.known || !v.hits) && sup.l.every(l => ONLY.test(l))) {
      kind = 'useless'; const F = [...new Set(gain.flatMap(e => [...(e.f || []), ...(e.k || [])]).filter(f => !v.F.has(f)))], bad = E.some(e => e.v < 0 && /Damage$|Speed$/.test(e.m)) && p.sure > 0.9 && !F.length;
      if (!v.hits) notes.push(['weak', `${skill.n} không gây damage nên phần tăng damage không dùng được.`, `${skill.n} deals no damage, so there is nothing to raise.`]);
      else if (F.length) notes.push(['weak', `Chỉ tăng damage ${F.map(f => FLAG[f]?.[0] || f).join(', ')}, ${skill.n} không gây loại đó.`, `Only raises ${F.map(f => FLAG[f]?.[1] || f).join(', ')} damage, which ${skill.n} does not deal.`]);
      else if (bad) notes.push(['weak', `Phần cộng và phần trừ gần như triệt tiêu nhau trên damage ${vn}.`, `On ${types.join(', ')} damage the bonus and the penalty cancel out.`]); else if (p.sure > 0.9) notes.push(['weak', `Không áp được vào damage ${vn} của ${skill.n}.`, `Does not apply to the ${types.join(', ')} damage of ${skill.n}.`]);
    }
    const lack = p.sure <= 1.005 && kind !== 'useless' && this.lacks(sup, skill), no = lack?.miss; if (lack?.held) notes.push(['note', `Quái phải đang dính ${lack.held[0]} do skill khác gây ra.`, `Another skill has to apply ${lack.held[0]} first.`]);
    if (no) { kind = 'useless'; notes.push(['weak', `Cần gây ${no[0]}, mà ${skill.n} chỉ gây damage ${vn}. Chỉ có ích khi đồ của bạn thêm damage ${no[1].map(d => VN[d]).join(' hoặc ')}.`, `Needs ${no[0]}, but ${skill.n} deals only ${types.join(', ')} damage. Useful only if your gear adds ${no[1].join(' or ')} damage.`]); }
    // Totem, trap, mine: hệ số thấp là của một cái, không phải của cả cách đánh, nên không gọi là vô ích
    const by = PROXY.find(([t]) => sup.a?.includes(t)); if (by) { kind = 'other'; notes.push(['note', `Đổi cách đánh: ${by[1]} dùng ${skill.n} thay bạn. Hệ số bên cạnh là của một ${by[1]}.`, `Changes how you play: a ${by[1]} uses ${skill.n} for you. The multiplier is for a single ${by[1]}.`]); }
    else if (notes.some(n => n[0] === 'weak') || p.max < 0.5) kind = 'useless'; return { sup, skill, p, notes, kind, rank: p.sure > 1.005 ? p.sure : p.max };
  }
  /** Mọi support gắn được, xếp theo nhóm rồi theo mức tăng. */
  list(skill, extra = []) {
    const out = this.supports.filter(s => this.fits(s, skill, extra).ok).map(s => this.judge(s, skill)), order = Object.keys(GROUPS);
    return out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || b.rank - a.rank || (b.sup.T || 0) - (a.sup.T || 0) || (a.sup.n < b.sup.n ? -1 : 1));
  }
  /** Danh sách support cho cả bộ. Với Meta gem đã gắn skill: mỗi support được chấm trên từng skill nó chạm tới. */
  forSet(main, parts) {
    const inside = parts.filter(p => !p.sup), targets = main.h && inside.length ? inside : [main], order = Object.keys(GROUPS), add = parts.filter(p => p.sup).flatMap(s => s.a), out = [];
    for (const s of this.supports) { const on = targets.filter(t => this.fits(s, t, add).ok).map(t => this.judge(s, t)), self = !!main.h && targets[0] !== main && this.fits(s, main, add).ok; if (!on.length && !self) continue;
      const best = [...on].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || b.rank - a.rank)[0] || this.judge(s, main); out.push({ ...best, on: on.map(j => j.skill), self, notes: [...new Map(on.flatMap(j => j.notes).map(n => [n[1], n])).values(), ...(on.length ? [] : best.notes)] }); }
    return out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || b.rank - a.rank || (b.sup.T || 0) - (a.sup.T || 0) || (a.sup.n < b.sup.n ? -1 : 1));
  }
  /** Cái giá phải trả của một support: các dòng làm yếu nhân vật hoặc skill. */
  price(sup) { return sup.l.filter(l => PRICE.test(l) && !/enem(y|ies)[^,]*(less|cannot)|less .*(cost|damage taken)|reduced .*cost/i.test(l)); }
  /** Support giữ mạng đáng thử nhất cho bộ này: có hồi hoặc giảm damage nhận vào, không phải đổi gì. null: không có cái nào như vậy. */
  safe(main, parts, tier = 9) {
    const now = parts.filter(p => p.sup), fam = new Set(now.flatMap(s => s.f)); if (now.some(s => s.l.some(l => GUARD.test(l)))) return null;
    return this.forSet(main, parts).find(j => j.kind === 'safety' && !j.sup.li && (j.sup.T || 0) <= tier && !now.includes(j.sup) && !j.sup.f.some(f => fam.has(f)) && !j.notes.length && !this.price(j.sup).length && j.sup.l.some(l => GUARD.test(l) && !/cull|\bmana\b/i.test(l)) && (!/leech/i.test(j.sup.n) || this.game === 'poe1' || j.on.some(t => t.set.has('Attack') && this.view(t).types.has('Physical') && !t.set.has('Minion') && !t.set.has('CreatesMinion'))))?.sup || null; // hút Life của PoE2 chỉ tính trên damage vật lý của đòn đánh
  }
  /** Support nên thử cho ô trống: tăng damage chắc chắn nhiều nhất cho skill gây damage chính. free: không phải đổi gì; list: free trước, rồi cái mạnh nhất phải đổi lấy thứ gì đó (cost). tier: bậc cao nhất có thể cắt. */
  suggest(main, parts, n = 3, tier = 9) {
    const inside = parts.filter(p => !p.sup), now = parts.filter(p => p.sup), t = (main.h && inside.length ? inside : [main]).find(s => this.view(s).hits && !s.set.has('AppliesCurse')); if (!t) return { on: null, list: [] };
    const fam = new Set(now.flatMap(s => s.f)), add = now.flatMap(s => s.a), base = this.power(t, now.filter(s => this.fits(s, t, add).ok)).sure;
    const list = this.supports.filter(s => !s.li && (s.T || 0) <= tier && !now.includes(s) && !s.f.some(f => fam.has(f)) && this.fits(s, t, add).ok && !s.l.some(l => /have a cooldown|cannot (deal|use)|sacrifice|become unusable|\btrigger|while dead/i.test(l)) && !this.check(main, [...parts, s]).warn.some(w => w[3] === s))
      .map(s => ({ sup: s, x: this.power(t, [...now.filter(q => this.fits(q, t, add).ok), s]).sure / base })).filter(q => q.x > 1.02).sort((a, b) => b.x - a.x), seen = new Set();
    const one = list.filter(q => { const k = q.sup.f[0]; if (seen.has(k)) return false; seen.add(k); return true; }).map(q => ({ ...q, cost: this.price(q.sup) })), free = one.filter(q => !q.cost.length), paid = one.filter(q => q.cost.length)[0], swap = paid && (!free[0] || paid.x > free[0].x * 1.03);
    return { on: t, list: [...free.slice(0, swap ? Math.max(1, n - 1) : n), ...(swap ? [paid] : [])].slice(0, n) };
  }
  /** Skill gắn được vào Meta gem này, cái nào nuôi hoặc được nuôi bởi skill đã gắn thì lên đầu. */
  inside(main, parts) {
    const now = parts.filter(p => !p.sup), want = new Set(now.flatMap(s => (s.us || []).filter(r => INFUSION.includes(r) && !now.some(q => (q.mk || []).includes(r))))), have = new Set(now.flatMap(s => (s.mk || []).filter(r => INFUSION.includes(r))));
    return this.skills.filter(s => !now.includes(s) && this.holds(main, s)).map(s => ({ s, feeds: (s.mk || []).filter(r => want.has(r)), eats: (s.us || []).filter(r => have.has(r)) })).sort((a, b) => (b.feeds.length > 0) - (a.feeds.length > 0) || b.eats.length - a.eats.length || (b.s.T || 0) - (a.s.T || 0) || (a.s.n < b.s.n ? -1 : 1));
  }
  /** Skill tạo ra một tài nguyên. */
  makers(r) { return this.skills.filter(s => (s.mk || []).includes(r) && !(INFUSION.includes(r) && !s.set.has('GeneratesInfusion'))); }

  /** Chấm một bộ: gem chính và những gì gắn trong nó. Với Meta gem, support tác động lên mọi skill gắn cùng. */
  check(main, parts) {
    const inside = parts.filter(p => !p.sup), sups = parts.filter(p => p.sup), targets = main.h && inside.length ? inside : [main], out = [], add = sups.flatMap(s => s.a), warn = [];
    for (const s of inside) if (!this.holds(main, s)) warn.push(['bad', `${main.n} không nhận ${s.n}.`, `${main.n} cannot hold ${s.n}.`, s]);
    for (const s of sups) {
      const on = targets.filter(t => this.fits(s, t, add).ok), self = main.h && this.fits(s, main, add).ok, js = on.map(t => this.judge(s, t)); out.push({ sup: s, on: js, off: targets.filter(t => !on.includes(t)), self });
      if (!on.length && !self) warn.push(['bad', `${s.n} không tác dụng lên gem nào trong bộ này.`, `${s.n} supports nothing in this setup.`, s]); else if (on.length && js.every(j => j.kind === 'useless')) warn.push(['bad', `${s.n} gắn được nhưng gần như vô ích ở đây.`, `${s.n} fits but does next to nothing here.`, s]);
      for (const j of js) for (const n of j.notes) if (n[0] === 'bad' && !warn.some(w => w[1].includes(n[1]))) warn.push(['bad', `${s.n}: ${n[1]}`, `${s.n}: ${n[2]}`, s]);
    }
    const fam = new Map(); for (const s of sups) for (const f of s.f) fam.set(f, [...(fam.get(f) || []), s]); for (const [, a] of fam) if (a.length > 1) warn.push(['bad', `${a.map(s => s.n).join(' và ')} cùng loại, chỉ gắn được 1.`, `${a.map(s => s.n).join(' and ')} are the same kind, only one fits.`, a[1]]);
    // Tài nguyên: ai trong bộ tạo, ai tiêu
    const flow = INFUSION.concat(CHARGE).map(r => ({ r, make: targets.filter(s => (s.mk || []).includes(r)), use: targets.filter(s => (s.us || []).includes(r)) })).filter(f => f.make.length || f.use.length);
    return { targets, sups: out, warn, flow, each: targets.map(t => ({ skill: t, p: this.power(t, sups.filter(s => this.fits(s, t, add).ok)) })), count: inside.length };
  }
}

/** Loại skill viết cho người chơi đọc: [tiếng Việt, tiếng Anh]. Loại không có tên riêng thì bỏ qua. */
const KIND = { GeneratesRemnants: ['tạo Remnant', 'creates Remnants'], GeneratesInfusion: ['tạo Infusion', 'creates Infusions'], ConsumesInfusion: ['tiêu Infusion', 'consumes Infusions'], Attack: ['đòn đánh', 'attack'], Spell: ['Spell', 'spell'], Melee: ['cận chiến', 'melee'], Projectile: ['bắn đạn', 'projectile'], Area: ['diện rộng', 'area'], Duration: ['có thời lượng', 'duration'], Minion: ['Minion', 'minion'], CreatesMinion: ['gọi minion', 'summons minions'], Persistent: ['Persistent (duy trì)', 'persistent'], HasReservation: ['giữ chỗ Spirit hoặc mana', 'reservation'], Meta: ['Meta gem', 'Meta gem'], Triggered: ['tự kích hoạt', 'triggered'], Triggerable: ['kích hoạt được', 'triggerable'], InbuiltTrigger: ['tự kích hoạt', 'built-in trigger'], Channel: ['giữ chiêu', 'channelling'], Cooldown: ['có hồi chiêu', 'cooldown'], Warcry: ['Warcry', 'warcry'], Curse: ['Curse', 'curse'], AppliesCurse: ['Curse', 'curse'], Mark: ['Mark', 'mark'], SummonsTotem: ['gọi Totem', 'totem'], Totemable: ['dùng được qua Totem', 'usable by totems'], Slam: ['Slam', 'slam'], Strike: ['Strike', 'strike'], Barrageable: ['bắn liên tiếp được', 'barrageable'], Multicastable: ['lặp lại được', 'repeatable'], Multistrikeable: ['lặp lại được', 'repeatable'], Cascadable: ['lan được (Cascade)', 'cascadable'], Unleashable: ['tích Seal được', 'sealable'], Physical: ['vật lý', 'physical'], Fire: ['Lửa', 'fire'], Cold: ['Băng', 'cold'], Lightning: ['Sét', 'lightning'], Chaos: ['Chaos', 'chaos'], Hit: ['có cú đánh', 'hits'], Damage: ['gây damage', 'deals damage'], DamageOverTime: ['damage theo thời gian', 'damage over time'], Limit: ['có giới hạn số lượng', 'limited count'], CrossbowAmmoSkill: ['đạn Crossbow', 'crossbow ammunition'], CrossbowSkill: ['Crossbow', 'crossbow'], Grenade: ['Grenade', 'grenade'], RangedAttack: ['đòn đánh xa', 'ranged attack'], ThrowsTrap: ['ném Trap', 'traps'], Trapped: ['Trap', 'trap'], Trappable: ['ném được bằng Trap', 'trappable'], Mineable: ['ném được bằng Mine', 'mineable'], RemoteMined: ['Mine', 'mine'], Herald: ['Herald', 'herald'], Aura: ['Aura', 'aura'], Brand: ['Brand', 'brand'], Vaal: ['Vaal', 'Vaal'], Movement: ['di chuyển', 'movement'], Travel: ['di chuyển (Travel)', 'travel'], Blink: ['Blink', 'blink'], Companion: ['Companion', 'companion'], CreatesCompanion: ['gọi Companion', 'companion'], Offering: ['Offering', 'offering'], ConsumesCharges: ['tiêu Charge', 'consumes Charges'], GeneratesCharges: ['tạo Charge', 'generates Charges'], CreatesUndeadMinion: ['gọi minion Undead', 'undead minions'], CreatesSkeletonMinion: ['gọi minion xương', 'skeletal minions'], CommandableMinion: ['minion ra lệnh được', 'commandable minions'], CreatesGroundEffect: ['tạo vùng đất', 'ground effect'], Hazard: ['Hazard', 'hazard'], HasUsageCondition: ['có điều kiện dùng', 'conditional use'], Instant: ['tức thời', 'instant'], NoAttackOrCastTime: ['tức thời', 'instant'], Sustained: ['duy trì tại chỗ', 'sustained'], ComboStacking: ['Combo', 'combo'], PerfectTiming: ['Perfect Timing', 'perfect timing'], Shapeshift: ['đổi dạng', 'shapeshift'], Banner: ['Banner', 'banner'], Totem: ['Totem', 'totem'], Bow: ['Bow', 'bow'], Spear: ['Spear', 'spear'], IceCrystal: ['Ice Crystal', 'ice crystal'], Stage: ['nhiều tầng', 'stages'], GainsStages: ['nhiều tầng', 'stages'] };
export const kindNames = (types, i = 0) => [...new Set(types.map(t => KIND[t]?.[i]).filter(Boolean))];

const plain = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Văn bản gem copy từ game. Meta gem không có dòng "Item Class", gem chưa cắt có Rarity Currency. null: không phải gem. */
export function gemText(text) {
  const L = text.split(/\r?\n/).map(l => l.trim()), i = L.findIndex(l => l.startsWith('Rarity:')); if (i < 0 || i > 1) return null; const cls = /^Item Class: (.*)$/.exec(L[0])?.[1] || '', name = (L[i + 1] || '').replace(/\s*\(Level \d+\)$/, ''), cut = /^Uncut (Skill|Spirit|Support) Gem/i.exec(name);
  if (!cut && !/^Rarity: Gem/i.test(L[i]) && !/\bGems\b/.test(cls)) return null; const lv = +(/\(Level (\d+)\)/.exec(L[i + 1])?.[1] || /^Level: (\d+)/m.exec(L.join('\n'))?.[1] || 0) || null;
  return { name, level: lv, ...(cut && { uncut: cut[1].toLowerCase() }) };
}
