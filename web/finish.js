// Việc làm sau khi các dòng đã xong: Quality, Catalyst, implicit Eldritch, Divine. Không đổi dòng nào của món đồ.
import { ranges, strip } from './keys.js';
import { uses } from './quality.js';

/** Catalyst: tên, các nhãn dòng được tăng. PoE2: nhẫn, dây chuyền (bản Refined cho jewel). PoE1: nhẫn, dây chuyền, đai. */
export const CATALYST = {
  poe2: [['Flesh Catalyst', ['life'], 'Life'], ['Neural Catalyst', ['mana'], 'Mana'], ['Carapace Catalyst', ['defences'], 'Armour, Evasion, Energy Shield'], ['Adaptive Catalyst', ['attribute'], 'Strength, Dexterity, Intelligence'], ["Xoph's Catalyst", ['fire'], 'Fire'], ["Tul's Catalyst", ['cold'], 'Cold'],
    ["Esh's Catalyst", ['lightning'], 'Lightning'], ["Uul-Netol's Catalyst", ['physical'], 'Physical'], ["Chayula's Catalyst", ['chaos'], 'Chaos'], ['Reaver Catalyst', ['attack'], 'Attack'], ['Sibilant Catalyst', ['caster'], 'Caster'], ['Skittering Catalyst', ['speed'], 'Speed'], ['Necrotic Catalyst', ['minion'], 'Minion']],
  poe1: [['Fertile Catalyst', ['life', 'mana'], 'Life, Mana'], ['Tempering Catalyst', ['defences'], 'Armour, Evasion, Energy Shield'], ['Prismatic Catalyst', ['resistance'], 'Resistance'], ['Intrinsic Catalyst', ['attribute'], 'Strength, Dexterity, Intelligence'], ['Turbulent Catalyst', ['elemental_damage'], 'Elemental Damage'],
    ['Abrasive Catalyst', ['attack'], 'Attack'], ['Imbued Catalyst', ['caster'], 'Caster'], ['Noxious Catalyst', ['physical', 'chaos'], 'Physical, Chaos'], ['Accelerating Catalyst', ['speed'], 'Speed'], ['Unstable Catalyst', ['critical'], 'Critical']],
};
export const EMBER = { x: ['Searing Exarch', 'Eldritch Ember'], e: ['Eater of Worlds', 'Eldritch Ichor'] }, TIERS = ['Lesser', 'Greater', 'Grand', 'Exceptional'];

/** Catalyst có lợi nhất: 20% Quality làm các dòng hợp loại mạnh thêm 20%. */
export function catalysts(ctx, st) {
  const c = ctx.base.c, ok = ctx.game.id === 'poe2' ? /Ring|Amulet|Jewel/ : /Ring|Amulet|Belt/; if (!ok.test(c)) return [];
  return CATALYST[ctx.game.id].map(([n, tags, what]) => {
    const name = c === 'Jewel' ? `Refined ${n}` : n, mods = st.mods.filter(m => m.sc > 0 && tags.some(t => m.m.k?.includes(t)));
    return { name, what, mods, gain: mods.reduce((a, m) => a + m.sc, 0) * (1.2 ** 0.65 - 1), cost: ctx.price(name) };
  }).filter(x => x.gain > 0.4).sort((a, b) => b.gain - a.gain);
}

/** Implicit Eldritch đáng nhắm cho mũ, găng, giày, áo PoE1. chance: tỉ lệ mỗi viên ra đúng dòng đó. */
export function eldritch(ctx) {
  const tag = { Helmet: 'helmet', Gloves: 'gloves', Boots: 'boots', 'Body Armour': 'body_armour' }[ctx.base.c]; if (!ctx.game.data.eldritch || !tag || ctx.inf.length || ctx.ilvl < 75) return [];
  return ['x', 'e'].map(y => {
    const L = ctx.game.data.eldritch.filter(e => e.y === y && e.c[tag]), W = L.reduce((a, e) => a + e.c[tag], 0);
    const best = L.map(e => ({ lines: e.x[0].split('\n'), top: e.x[3].split('\n'), chance: e.c[tag] / W, sc: ctx.norm * e.x[3].split('\n').reduce((a, l) => a + ctx.lineScore(l), 0) })).filter(e => e.sc > 1.5).sort((a, b) => b.sc - a.sc).slice(0, 3);
    return { boss: EMBER[y][0], stone: EMBER[y][1], best, cost: TIERS.map(t => ctx.price(`${t} ${EMBER[y][1]}`)) };
  }).filter(x => x.best.length);
}

/** Con số roll cao hay thấp trong khoảng của bậc, 0 đến 1. null: món không có dòng nào có khoảng. */
export function rollQuality(it, st) {
  const out = [];
  for (const m of st.mods) if (m.txt && m.sc > 0) m.txt.forEach((t, i) => { const x = m.m.x[i]; if (!x) return; const r = ranges(x), v = ranges(strip(t)); r.forEach(([a, b], k) => { if (b > a && v[k]) out.push(Math.max(0, Math.min(1, (Math.abs(v[k][0]) - a) / (b - a)))); }); });
  return out.length ? out.reduce((a, x) => a + x, 0) / out.length : null;
}

/** Danh sách việc hoàn thiện, việc đáng làm trước đứng trước. */
export function finish(ctx, it, st) {
  const out = [], c = it.base.c, poe2 = ctx.game.id === 'poe2', armour = !!it.base.d && (it.base.d.ar || it.base.d.ev || it.base.d.es), weapon = !!it.base.p, caster = poe2 && /^(Wand|Staff|Sceptre)$/.test(c);
  const good = st.mods.filter(m => m.sc >= ctx.goodSc).length;
  if ((armour || weapon || caster) && it.quality < 20) out.push({ k: 'quality', name: armour ? "Armourer's Scrap" : caster ? "Arcanist's Etcher" : "Blacksmith's Whetstone", now: it.quality, n: uses(it.quality, it.ilvl, it.rarity === 'Unique') });
  const cat = catalysts(ctx, st).filter(x => x.cost == null || x.cost <= ctx.ch.budget)[0]; if (cat && good >= 2) out.push({ k: 'catalyst', ...cat });
  for (const e of eldritch(ctx)) if (good >= 3) out.push({ k: 'eldritch', ...e });
  const roll = rollQuality(it, st), divine = ctx.price('Divine Orb'); if (roll != null && roll < 0.35 && good >= 4 && divine <= ctx.ch.budget * 0.5) out.push({ k: 'divine', roll, cost: divine });
  return out;
}
