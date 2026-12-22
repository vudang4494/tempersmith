// Phân loại dòng mod thành "khoá" (life, fireRes, lvlMinion...) để chấm điểm và dịch. Dùng chung cho PoE1 và PoE2.

export const strip = s => s.replace(/(-?\d[\d.,]*)\((?:-?[\d.]+)(?:[-–](?:-?[\d.]+))?\)/g, '$1');
/** "+(10-20) to Strength" hoặc "+15 to Strength" -> "+# to Strength" */
export const template = s => s.replace(/\(-?[\d.]+-+?-?[\d.]+\)|-?\d[\d.,]*/g, '#').replace(/\+#/g, '#').trim();

/** Mọi con số trong dòng: "(a-b)" -> [a,b], số đơn -> [a,a]. */
export function ranges(s) {
  return [...s.matchAll(/\((-?[\d.]+)-(-?[\d.]+)\)|(-?\d[\d.,]*)/g)].map(m => m[3] !== undefined
    ? [num(m[3]), num(m[3])] : [+m[1], +m[2]]);
}
const num = s => +s.replace(/,/g, '');
export const mid = s => { const r = ranges(s); return r.length ? r.reduce((a, [x, y]) => a + (x + y) / 2, 0) / r.length : 1; };

const EL = 'fire|cold|lightning|chaos|physical';
// Thứ tự quan trọng: luật cụ thể đứng trước.
const RULES = [
  [/^allies in your presence deal .* added attack (\w+) damage/, m => `allyAdd_${m[1]}`],
  [/^allies in your presence deal .*increased damage/, 'allyDmg'],
  [/^allies .*attack speed/, 'allyAS'], [/^allies .*cast speed/, 'allyCS'],
  [/^allies .*critical damage/, 'allyCritDmg'], [/^allies .*critical hit/, 'allyCrit'],
  [/^allies .*regenerate/, 'allyRegen'], [/^allies .*resist/, 'allyRes'],
  [/presence area/, 'presArea'],
  [/^minions (deal|have) .*increased damage/, 'minDmg'], [/^minions .*attack and cast speed/, 'minAS'],
  [/^minions .*magnitude of damaging ailments/, 'minAil'], [/temporary minion skills/, 'minLimit'], [/maximum number of (raised zombies|skeletons|spectres)/, 'minCount'],
  [/^minions .*maximum life/, 'minLife'], [/^minions .*critical/, 'minCrit'], [/^minions .*movement/, 'minMS'], [/^minions/, 'minDef'],
  [/level of all minion/, 'lvlMinion'], [/level of all trap/, 'lvlTrap'], [/level of all melee/, 'lvlMelee'],
  [/level of all projectile/, 'lvlProj'], [/level of all attack/, 'lvlAttack'],
  [new RegExp(`level of all (${EL})( spell)? skill`), m => `lvl_${m[1]}`],
  [/level of all spell/, 'lvlSpell'], [/level of all skill/, 'lvlAll'], [/level of (all|socketed)/, 'lvlSock'],
  [/penetrates? .*elemental resist/, 'pen'], [/explicit resistance modifier/, 'resEff'], [/effect of socketed augment/, 'augEff'], [/slowing potency/, 'slow'],
  [/physical damage from hits taken as/, 'physTaken'], [/double damage/, 'dbl'], [/action speed/, 'actSpd'], [/mana cost efficiency/, 'manaEff'], [/to weapon range|strike range/, 'range'],
  [/ballista totem limit|limit for elemental/, 'skillLimit'], [/totem placement/, 'totemSpd'], [/area of effect/, 'aoe'], [/chance to chain/, 'chain'], [/skill effect duration/, 'duration'],
  [/increased maximum life$/, 'lifePct'], [/to maximum life$/, 'life'],
  [/increased maximum mana$/, 'manaPct'], [/to maximum mana$/, 'mana'], [/mana regeneration rate/, 'manaRegen'],
  [/life regeneration|regenerate # life|# life per second/, 'lifeRegen'],
  [/recharge/, 'esRecharge'], [/deflection/, 'deflect'], [/armour also applies/, 'armEle'], [/additional physical damage reduction/, 'physRed'],
  [/reduced (extra damage from critical|critical damage)/, 'critDef'], [/suppress/, 'suppress'], [/block chance|chance to block/, 'block'],
  [/maximum .*resistance|maximum resistances/, 'maxRes'], [/all elemental resist/, 'allRes'], [/chaos resist/, 'chaosRes'],
  [/fire resist/, 'fireRes'], [/cold resist/, 'coldRes'], [/lightning resist/, 'lightRes'],
  [/to all attributes/, 'allAttr'], [/to strength/, 'str'], [/to dexterity/, 'dex'], [/to intelligence/, 'int'],
  [/increased movement speed$/, 'ms'], [/increased spirit$/, 'spiritPct'], [/to spirit$/, 'spirit'], [/rarity/, 'rarity'],
  [/stun threshold$/, 'stunThr'], [/stun and block recovery/, 'stunRec'],
  [/reduced (duration of bleeding|poison duration|ignite duration|shock duration|chill duration|freeze duration)|avoid elemental ailments/, 'ailDef'],
  [/recouped as life/, 'recoupLife'], [/recouped as mana/, 'recoupMana'],
  [/leech.*as life/, 'lifeLeech'], [/leech.*as mana/, 'manaLeech'], [/life per enemy killed/, 'lifeKill'], [/mana per enemy killed/, 'manaKill'], [/life per enemy hit/, 'lifeHit'],
  [new RegExp(`^adds # to # (${EL}) damage to attacks`), m => `atk_${m[1]}`],
  [new RegExp(`^adds # to # (${EL}) damage to spells`), m => `spAdd_${m[1]}`],
  [new RegExp(`^adds # to # (${EL}) damage$`), m => `loc_${m[1]}`],
  [new RegExp(`gain .* as extra (${EL})`), m => `extra_${m[1]}`],
  [/elemental damage with attack/, 'eleAtk'], [/spell damage$/, 'spellDmg'], [/damage with bow/, 'bowDmg'],
  [new RegExp(`^#% increased (${EL}) damage$`), m => `dmg_${m[1]}`],
  [new RegExp(`(${EL}) damage over time multiplier`), m => `dot_${m[1]}`], [/damage over time multiplier/, 'dot'],
  [/attack speed/, 'as'], [/cast speed/, 'cs'], [/accuracy/, 'acc'],
  [/critical (spell damage|.*spell)|spell critical/, m => /bonus|multiplier/.test(m.input) ? 'critDmgSpell' : 'critSpell'],
  [/critical (hit|strike) chance/, 'crit'], [/critical (damage bonus|strike multiplier)/, 'critDmg'],
  [/projectile speed/, 'projSpeed'], [/pierce/, 'pierce'], [/additional (projectile|arrow)/, m => /spell/.test(m.input) ? 'spellProj' : 'addProj'], [/additional bolt/, 'bolts'],
  [/flask/, 'flask'], [/charm/, 'charm'], [/curse/, 'curse'], [/withered/, 'wither'], [/decay/, 'decay'], [/exposure/, 'exposure'], [/infusion/, 'infusion'],
  [/ignite|flammability|freeze|shock/, 'ailAtk'], [/damaging ailments|magnitude of ailments/, 'ailMag'], [/trap limit/, 'trapLimit'], [/throwing traps/, 'trapCd'],
  [/power charge/, 'powerCh'], [/frenzy charge/, 'frenzyCh'], [/endurance charge/, 'enduCh'], [/rage/, 'rage'],
  [/aftershock|fissure|warcries|break .*armour|glory|shapeshift|shade|darkness|grenade|penalty from using skills/, 'weaponSpec'],
  [/thorns|reflects/, 'thorns'], [/stun/, 'stun'], [/attribute requirements/, 'attrReq'], [/light radius/, 'light'], [/ward/, 'ward'],
];

/** "+10% to Fire and Cold Resistances" tính như hai dòng kháng riêng. */
const DUAL = /^(\+?\S+%) to (Fire|Cold|Lightning) and (Cold|Lightning|Chaos) Resistances?$/;
export const expand = line => { const m = DUAL.exec(line); return m ? [`${m[1]} to ${m[2]} Resistance`, `${m[1]} to ${m[3]} Resistance`] : [line]; };

const cache = new Map();
/** Các khoá của một dòng (đã bỏ số). Dòng phòng thủ lai trả nhiều khoá, chia đều. */
export function keysOf(line) {
  const parts = expand(line); if (parts.length > 1) return parts.flatMap(keysOf);
  const t = template(line).toLowerCase();
  let k = cache.get(t); if (k) return k;
  if (/^(# to |#% (increased|more) )/.test(t) && /armour|evasion|energy shield/.test(t) && !/recharge|recovery|deflection|applies|faster|break|per |if /.test(t)) {
    k = [/armour/.test(t) && 'armour', /evasion/.test(t) && 'evasion', /energy shield/.test(t) && 'es'].filter(Boolean);
  } else {
    k = [];
    for (const [re, v] of RULES) { const m = re.exec(t); if (m) { k = [typeof v === 'function' ? v(m) : v]; break; } }
  }
  cache.set(t, k); return k;
}

// ---- Tên tiếng Việt / tiếng Anh ngắn của từng khoá ----
const E = { fire: ['Lửa', 'Fire'], cold: ['Băng', 'Cold'], lightning: ['Sét', 'Lightning'], chaos: ['Chaos', 'Chaos'], physical: ['vật lý', 'Physical'] };
const N = {
  life: ['Life', 'Life'], lifePct: ['% Life', '% Life'], mana: ['Mana', 'Mana'], manaPct: ['% Mana', '% Mana'], manaRegen: ['Hồi mana', 'Mana regen'], lifeRegen: ['Hồi Life', 'Life regen'],
  es: ['Energy Shield', 'Energy Shield'], armour: ['Armour', 'Armour'], evasion: ['Evasion', 'Evasion'], esRecharge: ['Energy Shield nạp nhanh', 'ES recharge'], deflect: ['Deflection', 'Deflection'],
  armEle: ['Armour chặn nguyên tố', 'Armour to elemental'], physRed: ['Giảm damage vật lý', 'Phys reduction'], critDef: ['Giảm damage chí mạng nhận vào', 'Crit defence'], suppress: ['Chặn Spell (Suppress)', 'Suppress'], block: ['Block', 'Block'],
  fireRes: ['Kháng Lửa', 'Fire res'], coldRes: ['Kháng Băng', 'Cold res'], lightRes: ['Kháng Sét', 'Lightning res'], chaosRes: ['Kháng Chaos', 'Chaos res'], allRes: ['Mọi kháng nguyên tố', 'All ele res'], maxRes: ['Kháng tối đa', 'Max res'],
  str: ['Strength', 'Strength'], dex: ['Dexterity', 'Dexterity'], int: ['Intelligence', 'Intelligence'], allAttr: ['Mọi thuộc tính', 'All attributes'],
  ms: ['Movement Speed', 'Movement Speed'], spirit: ['Spirit', 'Spirit'], spiritPct: ['% Spirit', '% Spirit'], rarity: ['Độ hiếm đồ rơi', 'Rarity'], stunThr: ['Chống choáng', 'Stun threshold'], stunRec: ['Hồi choáng', 'Stun recovery'], ailDef: ['Giảm hiệu ứng xấu', 'Ailment defence'],
  recoupLife: ['Damage nhận hồi thành Life', 'Life recoup'], recoupMana: ['Damage nhận hồi thành mana', 'Mana recoup'], lifeLeech: ['Hút Life', 'Life leech'], manaLeech: ['Hút mana', 'Mana leech'], lifeKill: ['Life khi giết', 'Life on kill'], manaKill: ['Mana khi giết', 'Mana on kill'], lifeHit: ['Life khi đánh trúng', 'Life on hit'],
  lvlMinion: ['+Level Minion', '+Minion level'], lvlTrap: ['+Level Trap', '+Trap level'], lvlMelee: ['+Level Melee', '+Melee level'], lvlProj: ['+Level Projectile', '+Projectile level'], lvlAttack: ['+Level Attack', '+Attack level'], lvlSpell: ['+Level mọi Spell', '+Spell level'], lvlAll: ['+Level mọi Skill', '+All skill level'], lvlSock: ['+Level gem trong đồ', '+Socketed gems'],
  minDmg: ['Damage Minion', 'Minion damage'], minAS: ['Tốc độ đánh và cast Minion', 'Minion speed'], minLife: ['Life Minion', 'Minion life'], minCrit: ['Chí mạng Minion', 'Minion crit'], minMS: ['Movement Speed Minion', 'Minion move speed'], minDef: ['Phòng thủ Minion', 'Minion defence'],
  allyDmg: ['Damage đồng minh gần bạn', 'Ally damage'], allyAS: ['Tốc độ đánh đồng minh', 'Ally attack speed'], allyCS: ['Tốc độ cast đồng minh', 'Ally cast speed'], allyCrit: ['Chí mạng đồng minh', 'Ally crit'], allyCritDmg: ['Damage chí mạng đồng minh', 'Ally crit damage'], allyRegen: ['Hồi Life đồng minh', 'Ally regen'], allyRes: ['Kháng đồng minh', 'Ally res'], presArea: ['Vùng Presence', 'Presence area'],
  eleAtk: ['% damage nguyên tố đòn đánh', '% Ele attack damage'], spellDmg: ['% Spell Damage', '% Spell damage'], bowDmg: ['Damage Bow', 'Bow damage'], locPhysPct: ['% damage vật lý vũ khí', '% Weapon physical'],
  as: ['Tốc độ đánh', 'Attack speed'], cs: ['Tốc độ cast', 'Cast speed'], acc: ['Accuracy', 'Accuracy'], crit: ['Tỉ lệ chí mạng', 'Crit chance'], critDmg: ['Damage chí mạng', 'Crit damage'], critSpell: ['Chí mạng Spell', 'Spell crit'], critDmgSpell: ['Damage chí mạng Spell', 'Spell crit damage'],
  projSpeed: ['Tốc độ đạn', 'Projectile speed'], pierce: ['Xuyên mục tiêu', 'Pierce'], addProj: ['Thêm đạn / mũi tên', 'Extra projectiles'], spellProj: ['Thêm đạn Spell', 'Extra spell projectiles'], bolts: ['Thêm bolt', 'Extra bolts'],
  flask: ['Flask', 'Flask'], charm: ['Charm', 'Charm'], curse: ['Curse mạnh hơn', 'Curse effect'], wither: ['Withered', 'Withered'], decay: ['Decay', 'Decay'], exposure: ['Exposure', 'Exposure'], infusion: ['Infusion', 'Infusion'], ailAtk: ['Gây hiệu ứng nguyên tố', 'Ailment chance'], ailMag: ['Bleed / Poison / Ignite mạnh hơn', 'Ailment magnitude'],
  trapLimit: ['Giới hạn Trap', 'Trap limit'], trapCd: ['Hồi chiêu Trap', 'Trap cooldown'], powerCh: ['Power Charge', 'Power Charge'], frenzyCh: ['Frenzy Charge', 'Frenzy Charge'], enduCh: ['Endurance Charge', 'Endurance Charge'], rage: ['Rage', 'Rage'], weaponSpec: ['Dòng riêng của vũ khí', 'Weapon special'],
  minAil: ['Bleed / Poison / Ignite của Minion', 'Minion ailments'], minLimit: ['Giới hạn Minion tạm thời', 'Temporary minion limit'], minCount: ['Thêm số Minion tối đa', 'Maximum minions'], pen: ['Xuyên kháng nguyên tố', 'Elemental penetration'], resEff: ['Dòng kháng trên món này mạnh hơn', 'Resistance mods stronger'], augEff: ['Rune, Soul Core trong món mạnh hơn', 'Socketed augments stronger'],
  slow: ['Ít bị làm chậm', 'Slow resistance'], physTaken: ['Đổi damage vật lý nhận vào sang nguyên tố', 'Phys taken as element'], dbl: ['Cơ hội gây damage gấp đôi', 'Double damage'], actSpd: ['Action Speed', 'Action speed'], manaEff: ['Skill tốn ít mana', 'Mana cost efficiency'], range: ['Tầm đánh', 'Weapon range'],
  skillLimit: ['Giới hạn skill', 'Skill limit'], totemSpd: ['Tốc độ đặt Totem', 'Totem placement speed'], aoe: ['Vùng ảnh hưởng', 'Area of effect'], chain: ['Cơ hội Chain', 'Chain chance'], duration: ['Thời lượng skill', 'Skill duration'],
  thorns: ['Phản damage', 'Thorns'], stun: ['Gây choáng', 'Stun'], attrReq: ['Giảm yêu cầu thuộc tính', 'Attribute req.'], light: ['Tầm sáng', 'Light radius'], ward: ['Ward', 'Ward'], dot: ['Damage theo thời gian', 'DoT multiplier'],
};
const EN = {
  lvl_: ['+Level Spell {0}', '+{0} skill level'], loc_: ['Damage {0} trên vũ khí', 'Flat {0} (weapon)'], atk_: ['Thêm damage {0} cho đòn đánh', 'Flat {0} to attacks'], spAdd_: ['Thêm damage {0} cho Spell', 'Flat {0} to spells'],
  allyAdd_: ['Thêm damage {0} cho đồng minh', 'Ally flat {0}'], extra_: ['Thêm % damage thành {0}', '% as extra {0}'], dmg_: ['% damage {0}', '% {0} damage'], dot_: ['Damage {0} theo thời gian', '{0} DoT'],
};
export function keyName(k, lang = 'vi') {
  const i = lang === 'vi' ? 0 : 1;
  if (N[k]) return N[k][i];
  const m = /^([a-zA-Z]+_)(\w+)$/.exec(k);
  return m && EN[m[1]] ? EN[m[1]][i].replace('{0}', E[m[2]][i]) : k;
}
export const ELEMENTS = Object.keys(E);

/** Dòng làm hại nhân vật ("-10% to all Maximum...", "15% less maximum Life", "25% reduced effect"). */
export const isPenalty = line => /(^|[^\d(])-\d/.test(line) || / less /.test(line) || / reduced /.test(line) && !keysOf(line).some(k => ['attrReq', 'ailDef', 'critDef', 'flask', 'charm', 'stun', 'slow'].includes(k));

/** Dòng chỉ có tác dụng trong một hoàn cảnh: [hệ số giá trị, tiếng Việt]. null: luôn có tác dụng. */
const WHEN = [[/while (you are )?missing runic ward/i, 0.25, 'khi Runic Ward chưa đầy'], [/while a (rare or )?unique enemy|while a pinnacle/i, 0.5, 'khi gần Rare hoặc Unique'], [/haven't been hit recently/i, 0.5, 'khi gần đây chưa bị đánh trúng'], [/haven't dealt a critical strike recently/i, 0.5, 'khi gần đây chưa đánh chí mạng'], [/dealt a critical strike recently/i, 0.6, 'khi gần đây có đánh chí mạng'], [/while focus|when you focus/i, 0.4, 'khi dùng Focus'],
  [/soul gain prevention/i, 0.25, 'khi đang Soul Gain Prevention'], [/while (using|under).* flask|during any flask/i, 0.6, 'khi flask đang chạy'], [/\b(while|if you|when you|when a|during|recently)\b/i, 0.5, 'có điều kiện']];
export const condition = line => { const c = WHEN.find(([re]) => re.test(line)); return c ? [c[1], c[2]] : null; };

/** Dòng mod diễn giải ngắn bằng tiếng Việt: "Kháng Lửa: +35%". Trả '' nếu chưa có trong từ điển. */
export function viLine(line) { const v = plainVi(line), c = v && condition(line); return c ? `${v} (${c[1]})` : v; }
function plainVi(line) {
  const parts = expand(line); if (parts.length > 1) { const [a, b] = parts.map(plainVi); return `${a.split(':')[0]} và ${b.split(' ').slice(1).join(' ')}`; }
  const ks = keysOf(line); if (!ks.length) return '';
  const name = [...new Set(ks.map(k => keyName(k, 'vi')))].join(' + ');
  const v = r => r[0] === r[1] ? `${r[0]}` : `${r[0]} đến ${r[1]}`, R = ranges(line); if (!R.length) return name;
  if (/# to #/.test(template(line))) return `${name}: ${v(R[0])} – ${v(R[1])}`;
  const t = template(line), x = v(R[0]);
  if (/#% (increased|faster)/.test(t)) return `${name}: tăng ${x}%`;
  if (/#% reduced/.test(t)) return /^#% reduced/.test(t) && /^Giảm/.test(name) ? `${name}: ${x}%` : `${name}: giảm ${x}%`;
  if (/#% more/.test(t)) return `${name}: nhân thêm ${x}%`;
  return `${name}: ${/^\+/.test(line) || /\+[\d(]/.test(line) ? '+' : ''}${x}${/#%/.test(t) ? '%' : ''}`;
}
