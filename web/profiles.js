// Hồ sơ nhân vật: mỗi khoá có trọng số 0-100 (giá trị của một dòng bậc cao nhất).
import { ELEMENTS } from './keys.js';

export const SLOTS = [
  ['weapon', 'Vũ khí', 'Weapon'], ['offhand', 'Tay trái', 'Off-hand'], ['helmet', 'Mũ', 'Helmet'], ['body', 'Áo', 'Body Armour'], ['gloves', 'Găng', 'Gloves'],
  ['boots', 'Giày', 'Boots'], ['belt', 'Đai', 'Belt'], ['amulet', 'Dây chuyền', 'Amulet'], ['ring', 'Nhẫn 1', 'Ring 1'], ['ring2', 'Nhẫn 2', 'Ring 2'],
];
export const WEAPONS = {
  poe2: { Wand: 'Wand', Staff: 'Staff', Sceptre: 'Sceptre', Bow: 'Bow', Crossbow: 'Crossbow', Spear: 'Spear', Warstaff: 'Quarterstaff', 'One Hand Mace': 'One Hand Mace', 'Two Hand Mace': 'Two Hand Mace',
    'One Hand Sword': 'One Hand Sword', 'Two Hand Sword': 'Two Hand Sword', Talisman: 'Talisman', Dagger: 'Dagger', TrapTool: 'Trap' },
  poe1: { Wand: 'Wand', Staff: 'Staff', Sceptre: 'Sceptre', Dagger: 'Dagger', Bow: 'Bow', Claw: 'Claw', 'One Handed Sword': 'One Handed Sword', 'Two Handed Sword': 'Two Handed Sword', 'One Handed Axe': 'One Handed Axe',
    'Two Handed Axe': 'Two Handed Axe', 'One Handed Mace': 'One Handed Mace', 'Two Handed Mace': 'Two Handed Mace' },
};
export const OFFHANDS = { poe2: { none: '—', Focus: 'Focus', TowerShield: 'Tower Shield', CrestShield: 'Crest Shield', Targe: 'Targe', Buckler: 'Buckler', Quiver: 'Quiver' }, poe1: { none: '—', Shield: 'Shield', Quiver: 'Quiver' } };
const TWO_HAND = /Staff|Two Hand|Bow|Crossbow|Talisman|TrapTool/;
export const needsOffhand = w => w === 'Bow' ? 'Quiver' : TWO_HAND.test(w) ? null : 'any';

export const DEFENCES = { es: ['Energy Shield', ['es'], 'int_armour'], ar: ['Armour', ['armour'], 'str_armour'], ev: ['Evasion', ['evasion'], 'dex_armour'],
  ar_es: ['Armour + Energy Shield', ['armour', 'es'], 'str_int_armour'], ar_ev: ['Armour + Evasion', ['armour', 'evasion'], 'str_dex_armour'], ev_es: ['Evasion + Energy Shield', ['evasion', 'es'], 'dex_int_armour'] };

const els = (prefix, on, w, off = 0) => Object.fromEntries(ELEMENTS.map(e => [`${prefix}_${e}`, on.includes(e) ? w : off]));
const ELE = ['fire', 'cold', 'lightning'];
const spell = el => ({ lvlSpell: 95, lvlAll: 95, ...els('lvl', [el], 100), spellDmg: 78, ...els('dmg', [el], 60), ...els('extra', ELEMENTS, 62), extra_physical: 40, ...els('spAdd', ELEMENTS, 45, 0), [`spAdd_${el}`]: 65,
  cs: 70, crit: 40, critSpell: 48, critDmg: 38, critDmgSpell: 48, mana: 42, manaRegen: 32, spellProj: 35, infusion: 30, exposure: ELE.includes(el) ? 28 : 0, curse: 15, powerCh: 15, wither: el === 'chaos' ? 30 : 0, minDmg: 0, pen: ELE.includes(el) ? 62 : 0, ...els('pen', [el], 62), aoe: 30, dbl: 45, manaEff: 22, duration: 10, skillLimit: 18, totemSpd: 6,
  skillSpd: 70, arcane: 26, dmgEle: ELE.includes(el) ? 52 : 0, dmgArea: 28, dmgProj: 18, dmgAll: 45, perAttr: 26, remnant: 14, energy: 10, extraRandom: el === 'physical' ? 46 : 0, conv: 6, resv: 26, unholy: el === 'chaos' ? 30 : 14, explode: 40, sockSup: 34, sockGem: 28 });
const attack = ele => ({ as: 72, crit: 52, critDmg: 50, critDmgAtk: 50, lvlMelee: 75, lvlProj: 75, lvlAttack: 78, lvlAll: 60, lvlSock: 45, acc: 34, addProj: 70, bolts: 60, bowDmg: 55, pierce: 25, projSpeed: 20, lifeLeech: 28, manaLeech: 15, lifeHit: 15, weaponSpec: 25, rage: 20, frenzyCh: 20, ailMag: 15, aoe: 26, chain: 40, dbl: 50, range: 20, skillLimit: 12, totemSpd: 6, pen: ele ? 62 : 6,
  skillSpd: 72, dmgProj: 32, dmgMelee: 32, dmgArea: 22, dmgAtk: 38, dmgAll: 40, dmgEle: ele ? 40 : 0, onslaught: 26, explode: 40, cull: 20, impale: ele ? 0 : 28, ignorePhys: ele ? 0 : 38, extraRandom: 56, conv: 8, perAttr: 22, flatIf: 26, sockSup: 34, sockGem: 28, unholy: 14, debuff: 12,
  ...(ele ? { ...els('loc', ELE, 82), loc_physical: 25, locPhysPct: 15, eleAtk: 76, ...els('atk', ELE, 60), atk_physical: 30, ...els('dmg', ELE, 40), ...els('extra', ELE, 60), ...els('pen', ELE, 34), ...els('penW', ELE, 48), brokenArm: 14 }
    : { loc_physical: 90, locPhysPct: 100, ...els('loc', ELE, 18), atk_physical: 62, ...els('atk', ELE, 20), dmg_physical: 40, dot: 20, extra_physical: 60, brokenArm: 36 }) });
const minion = { lvlMinion: 100, spirit: 88, spiritPct: 100, allyDmg: 85, allyAS: 58, allyCrit: 32, allyCritDmg: 28, allyCS: 18, ...els('allyAdd', ELEMENTS, 30), minLife: 45, presArea: 22, minDmg: 85, minAS: 62, minCrit: 30, minMS: 25, minDef: 30, minAil: 18, minLimit: 34, minCount: 60, allyRes: 12, duration: 8, lvlAll: 95, mana: 25, cs: 15, resv: 64, offering: 24, companion: 26, skillSpd: 12, sockSup: 30, sockGem: 24, aura: 18 };

// w: vũ khí hợp lệ; d: mặc định
export const STYLES = {
  minion: { n: ['Minion', 'Minions'], k: minion, w: { poe2: ['Sceptre', 'Wand', 'Staff'], poe1: ['Wand', 'Sceptre', 'Staff'] } },
  minion_magus: { only: 'poe2', n: ['Minion + Demon Magus', 'Minions + Demon Magus'], k: { ...minion, lvlSpell: 45, mana: 45, manaRegen: 36, remnant: 14, manaEff: 26 }, w: { poe2: ['Sceptre', 'Wand', 'Staff'] } },
  spell_fire: { n: ['Spell Lửa', 'Fire spells'], k: spell('fire') }, spell_cold: { n: ['Spell Băng', 'Cold spells'], k: spell('cold') }, spell_lightning: { n: ['Spell Sét', 'Lightning spells'], k: spell('lightning') },
  spell_physical: { n: ['Spell vật lý', 'Physical spells'], k: spell('physical') },
  chaos_dot: { n: ['Chaos theo thời gian', 'Chaos damage over time'], k: { ...spell('chaos'), crit: 0, critSpell: 0, critDmg: 0, critDmgSpell: 0, cs: 40, dot: 80, dot_chaos: 95, dotInc: 62, dmgArea: 24, decay: 40, wither: 45, curse: 25, spAdd_chaos: 0, ...els('extra', ELEMENTS, 10) } },
  attack_phys: { n: ['Đòn đánh vật lý', 'Physical attacks'], k: attack(false), atk: 1 }, attack_ele: { n: ['Đòn đánh nguyên tố', 'Elemental attacks'], k: attack(true), atk: 1 },
  trap: { only: 'poe2', n: ['Trap (Shadow)', 'Traps (Shadow)'], k: { ...attack(true), lvlTrap: 100, trapLimit: 80, trapCd: 55, dmgTrap: 60, loc_physical: 60, locPhysPct: 60 }, w: { poe2: ['TrapTool'] } },
};
const CASTER = { poe2: ['Wand', 'Staff', 'Sceptre'], poe1: ['Wand', 'Sceptre', 'Staff', 'Dagger'] };
export function weaponsFor(game, style) {
  const s = STYLES[style]; if (s.w) return s.w[game];
  return s.atk ? Object.keys(WEAPONS[game]).filter(c => !(game === 'poe2' ? ['Wand', 'Staff', 'Sceptre', 'TrapTool'] : []).includes(c)) : CASTER[game];
}

// Class -> thiết lập ban đầu hợp lý, người chơi sửa được
export const CLASSES = {
  poe2: { Witch: ['minion', 'es', 'Sceptre', 'Focus'], Sorceress: ['spell_lightning', 'es', 'Wand', 'Focus'], Monk: ['attack_ele', 'ev_es', 'Warstaff'], Shadow: ['trap', 'ev_es', 'TrapTool'], Ranger: ['attack_ele', 'ev', 'Bow', 'Quiver'],
    Huntress: ['attack_phys', 'ev', 'Spear', 'Buckler'], Warrior: ['attack_phys', 'ar', 'Two Hand Mace'], Duelist: ['attack_phys', 'ar_ev', 'Two Hand Sword'], Mercenary: ['attack_phys', 'ar_ev', 'Crossbow'], Druid: ['attack_phys', 'ar_es', 'Talisman'] },
  poe1: { Witch: ['spell_cold', 'es', 'Wand', 'Shield'], Shadow: ['spell_lightning', 'ev_es', 'Dagger', 'Shield'], Ranger: ['attack_ele', 'ev', 'Bow', 'Quiver'], Duelist: ['attack_phys', 'ar_ev', 'Two Handed Axe'],
    Marauder: ['attack_phys', 'ar', 'Two Handed Mace'], Templar: ['spell_lightning', 'ar_es', 'Sceptre', 'Shield'], Scion: ['attack_ele', 'ar_ev', 'Wand', 'Shield'] },
};

const COMMON = { life: 82, lifePct: 62, fireRes: 60, coldRes: 60, lightRes: 60, allRes: 68, chaosRes: 48, maxRes: 62, ms: 100, str: 14, dex: 14, int: 14, allAttr: 28, mana: 18, manaRegen: 14, lifeRegen: 22, rarity: 8, stunThr: 14, stunRec: 6,
  resEff: 30, augEff: 26, slow: 12, physTaken: 46, actSpd: 60,
  recoupLife: 20, mom: 26, avoid: 14, lessTaken: 34, reflect: 8, recov: 24, resv: 24, cdr: 14, msIf: 26, haste: 12, aura: 12, blind: 12, grants: 10, sockGem: 14, remnant: 6, niche: 6, onslaught: 14, arcane: 8, warcry: 6, critDef: 26, physRed: 34, ailDef: 12, block: 46, flask: 12, charm: 8, lifeKill: 6, manaKill: 6, recoupMana: 8 };

/** Bốn mức người chơi chọn cho từng loại dòng. */
export const LEVELS = [['Không cần', 'Not needed', 0], ['Có thì tốt', 'Nice to have', 26], ['Cần', 'Wanted', 62], ['Bắt buộc', 'Must have', 100]];
export const levelOf = w => w >= 88 ? 3 : w >= 44 ? 2 : w >= 13 ? 1 : 0;
const RES = { fireRes: 'fire', coldRes: 'cold', lightRes: 'light', chaosRes: 'chaos' }, CAP = 75;
/** Còn thiếu bao nhiêu kháng nếu bỏ món đang mặc ở ô này ra. null: người chơi chưa nhập chỉ số. */
export function resGap(ch, k, worn = 0) { const v = ch.stats?.[RES[k]]; return v == null || v === '' ? null : CAP - (+v - worn); }

/** Bảng trọng số cuối cùng của một nhân vật. wornRes: kháng do món đang mặc ở ô này cho. */
export function weights(ch, wornRes = {}) {
  const w = { ...COMMON };
  for (const [k, v] of Object.entries(STYLES[ch.style].k)) w[k] = Math.max(w[k] || 0, v);
  const def = DEFENCES[ch.def][1];
  for (const k of def) w[k] = def.length > 1 ? 58 : 64;
  if (def.includes('es')) { w.esRecharge = 24; w.esRecov = 26; }
  // "damage với kiếm" chỉ có ích cho người cầm kiếm
  const hand = Object.entries({ bow: /^Bow/, crossbow: /Crossbow/, dagger: /Dagger/, mace: /Mace|Sceptre/, quarterstave: /Warstaff/, spear: /Spear/, sword: /Sword/, axe: /Axe/, claw: /Claw/, wand: /Wand/, stave: /^Staff/ }).find(([, re]) => re.test(ch.weapon)); if (hand && STYLES[ch.style].atk) w[`wpn_${hand[0]}`] = 36; if (ch.weapon !== 'Bow') w.bowDmg = 0;
  if (def.includes('evasion')) { w.deflect = 34; w.suppress = 72; }
  if (def.includes('armour')) w.armEle = 40;
  // Mức ưu tiên sống sót: hc 1.2, cân bằng 1, damage 0.75
  const f = { hc: 1.2, mid: 1, dmg: 0.75 }[ch.safety] ?? 1;
  for (const k of [...Object.keys(COMMON), 'es', 'armour', 'evasion', 'esRecharge', 'deflect', 'suppress', 'armEle'])
    if (!['mana', 'manaRegen', 'rarity', 'str', 'dex', 'int', 'ms'].includes(k)) w[k] = Math.min(100, (w[k] || 0) * f);
  // Kháng: tính theo số còn thiếu tới 75%. Dư rồi thì gần như vô giá trị, thiếu nhiều thì quan trọng ngang Life.
  const need = []; for (const k of Object.keys(RES)) { const g = resGap(ch, k, wornRes[k]); if (g == null) { if (k !== 'chaosRes') need.push(1); continue; } const q = Math.max(0.12, Math.min(1.3, g / 30)); w[k] = Math.min(100, w[k] * q); if (k !== 'chaosRes') need.push(q); }
  w.allRes = Math.min(100, w.allRes * need.reduce((a, x) => a + x, 0) / 3);
  for (const [k, l] of Object.entries(ch.want || {})) w[k] = LEVELS[l][2];
  return w;
}

/** Ngân sách gợi ý cho một món theo level: đồ mặc vài level rồi thay thì không đáng đổ nhiều tiền. Đơn vị Exalted (PoE2) hoặc Chaos (PoE1). */
export function budgetFor(game, level) { const L = game === 'poe2' ? [[45, 3], [60, 10], [75, 40], [101, 100]] : [[45, 5], [68, 20], [80, 60], [101, 150]]; return L.find(([top]) => level < top)[1]; }
/** Đổi level: ngân sách đi theo, trừ khi người chơi đã tự đặt. */
export function setLevel(ch, level) { ch.level = Math.max(1, Math.min(100, Math.round(+level) || 1)); if (!ch.ownBudget) ch.budget = budgetFor(ch.game, ch.level); return ch; }

export function newCharacter(game, cls) {
  const [style, def, weapon, offhand] = CLASSES[game][cls];
  return { id: Math.random().toString(36).slice(2, 9), game, name: cls, cls, style, def, weapon, offhand: offhand || 'none', level: 65, budget: budgetFor(game, 65), safety: 'hc', want: {}, stats: {}, worn: {}, gems: [], deaths: [], ownBudget: false };
}

/** Các lớp đồ của từng ô. */
export function slotClass(ch, slot) {
  return { weapon: ch.weapon, offhand: needsOffhand(ch.weapon) && ch.offhand !== 'none' ? ch.offhand : null, helmet: 'Helmet', body: 'Body Armour', gloves: 'Gloves', boots: 'Boots', belt: 'Belt', amulet: 'Amulet', ring: 'Ring', ring2: 'Ring' }[slot];
}
