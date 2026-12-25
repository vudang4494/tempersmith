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
  // Xuyên kháng của quái không phải là kháng của mình; Armour bị phá là của quái; Life của Companion, xác, Offering không phải Life của mình
  [/with this weapon penetrate #% (fire|cold|lightning|chaos) resist/, m => `penW_${m[1]}`], [/penetrates? #% (fire|cold|lightning|chaos) resist/, m => `pen_${m[1]}`], [/broken armour/, 'brokenArm'], [/^companions .*maximum life/, 'companion'], [/^offerings .*maximum life/, 'offering'], [/^(shades|corpses) .*maximum life/, 'niche'], [/^enemies .*life regeneration/, 'debuff'], [/mana as armour/, 'manaArm'], [/spell damage while on full energy shield/, 'spellDmg'],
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
  // Từ đây trở xuống: dòng jewel, dòng influence và dòng cho skill riêng
  [/socketed gems are supported by|to quality of socketed/, 'sockSup'], [/^socketed |from socketed gems/, 'sockGem'], [/damage is taken from mana before life/, 'mom'], [/remnants?/, 'remnant'], [/^offering|effect of offerings/, 'offering'], [/^companions?|companion/, 'companion'], [/arcane surge/, 'arcane'],
  [/reservation efficiency/, 'resv'], [/cost efficiency|mana cost of skills|total mana cost/, 'manaEff'], [/costs? converted to life|skills cost life/, 'lifeCost'], [/skill speed/, 'skillSpd'], [/^meta skills|consume half as much energy/, 'energy'], [/cooldown recovery|cooldown use/, 'cdr'],
  [/unaffected by|cannot be (inflicted|poisoned|chilled)|avoid (being|bleeding|blind)|ailment threshold|(ailments?|debuffs?) on you|chill on you|bleed duration on you|ailment duration on you|immune to|removes bleeding/, 'ailDef'], [/debuffs on you/, 'ailDef'], [/avoid .*damage|evade attack hits|avoid projectiles/, 'avoid'], [/physical damage taken from|damage taken (from|over|while)|damage taken over|defend with #% of armour|deflected hits|taken as .* while blocking|damage from blocked/, 'lessTaken'], [/reflected/, 'reflect'],
  [/leech life|life leeched|life leech|recovery per second from leech|leech is instant/, 'lifeLeech'], [/mana leeched/, 'manaLeech'], [/leeched as energy shield|energy shield recovery|recover .*energy shield|energy shield per (second|enemy)|regenerate .*energy shield/, 'esRecov'], [/life recovery rate|of life per second|# life when you block|of (maximum )?life when/, 'recov'], [/recover .*life on kill/, 'lifeKill'], [/recover .*mana on kill/, 'manaKill'], [/mana (recovery rate|per second)|recover .*mana|mana gained|mana per enemy hit|maximum mana as armour/, 'manaRegen'],
  [/^#% increased attributes/, 'allAttr'], [/^#% increased strength/, 'str'], [/^#% increased dexterity/, 'dex'], [/^#% increased intelligence/, 'int'], [/spell damage per |damage per # (str|dex|int)/, 'perAttr'],
  [/explode/, 'explode'], [/onslaught/, 'onslaught'], [/unholy might/, 'unholy'], [/culling/, 'cull'], [/phasing|tailwind|elusive|conflux|movement penalties/, 'haste'], [/movement speed/, 'msIf'], [/blind/, 'blind'], [/extra damage of a random element/, 'extraRandom'], [/ignore enemy physical/, 'ignorePhys'], [/converted to .* damage/, 'conv'],
  [/impale/, 'impale'], [/bleed|poison|burning damage|aggravate|damage with ailments|chance to inflict ailments|ailments (you inflict|on enemies)|faster$/, 'ailMag'], [/effect of (lightning|cold) ailments|chill (duration|enemies|attackers)/, 'ailAtk'], [/damage over time$/, 'dotInc'], [/maim|intimidate|unnerve|taunt|hinder|crush|daze|incision|debilitate|enemies within|mark skills|marks?\b|enemies (have|maimed)/, 'debuff'],
  [/damage with (bow|crossbow|dagger|mace|quarterstave|spear|sword|axe|claw|wand|stave)s?(?: or sceptres)?$/, m => `wpn_${m[1]}`], [/trap/, 'dmgTrap'], [/\bmines?\b/, 'dmgMine'], [/totem/, 'dmgTotem'], [/^#% increased (global )?elemental damage/, 'dmgEle'], [/global physical damage/, 'dmg_physical'], [/projectile (attack )?damage|^projectiles deal/, 'dmgProj'], [/melee damage/, 'dmgMelee'], [/area damage/, 'dmgArea'], [/attack damage/, 'dmgAtk'], [/^adds # to #/, 'flatIf'], [/spell damage/, 'spellDmg'], [/damage with (one|two) handed weapons/, 'dmgAtk'], [/^#% (increased|more) damage|^hits/, 'dmgAll'], [/grants level|triggers? level|cast level/, 'grants'],
  [/aura|heralds?\b/, 'aura'], [/warcry|exerted|empowered attacks/, 'warcry'], [/combo|parr(y|ied)|hazard|plant|fragment|invocat|sand disk|banner|buried blade|ready stance|readied|puppet|ambush|archon|\bpin|immobilisation|knockback|knock enemies|bells?\b|vaal|focus|brand|fortif|quiver|linked|valour|channelling|charges|dodge roll|sprint|strike skills|reload|dagger skills|life cost|seals|convocation|chain an additional|offerings/, 'niche'],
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
  if (/^(# to |#% (increased|more) )/.test(t) && /armour|evasion|energy shield/.test(t) && !/recharge|recovery|deflection|applies|faster|break|broken|damage|mana as|per |if /.test(t)) {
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
  life: ['Life', 'Life'], lifePct: ['% Life', '% Life'], mana: ['Mana', 'Mana'], manaPct: ['% Mana', '% Mana'], manaRegen: ['Hồi mana', 'Mana Regeneration'], lifeRegen: ['Hồi Life', 'Life Regeneration'],
  es: ['Energy Shield', 'Energy Shield'], armour: ['Armour', 'Armour'], evasion: ['Evasion', 'Evasion'], esRecharge: ['Energy Shield nạp nhanh', 'Energy Shield Recharge'], deflect: ['Deflection', 'Deflection'],
  armEle: ['Armour chặn nguyên tố', 'Armour applies to Elemental Damage'], physRed: ['Giảm damage vật lý', 'Physical Damage Reduction'], critDef: ['Giảm damage chí mạng nhận vào', 'Reduced Extra Damage from Criticals'], suppress: ['Chặn Spell (Suppress)', 'Spell Suppression'], block: ['Block', 'Block'],
  fireRes: ['Kháng Lửa', 'Fire Resistance'], coldRes: ['Kháng Băng', 'Cold Resistance'], lightRes: ['Kháng Sét', 'Lightning Resistance'], chaosRes: ['Kháng Chaos', 'Chaos Resistance'], allRes: ['Mọi kháng nguyên tố', 'All Elemental Resistances'], maxRes: ['Kháng tối đa', 'Maximum Resistances'],
  str: ['Strength', 'Strength'], dex: ['Dexterity', 'Dexterity'], int: ['Intelligence', 'Intelligence'], allAttr: ['Mọi thuộc tính', 'All Attributes'],
  ms: ['Movement Speed', 'Movement Speed'], spirit: ['Spirit', 'Spirit'], spiritPct: ['% Spirit', '% Spirit'], rarity: ['Độ hiếm đồ rơi', 'Rarity of Items found'], stunThr: ['Chống choáng', 'Stun Threshold'], stunRec: ['Hồi choáng', 'Stun Recovery'], ailDef: ['Giảm hiệu ứng xấu', 'Ailment protection'],
  recoupLife: ['Damage nhận hồi thành Life', 'Damage Recouped as Life'], recoupMana: ['Damage nhận hồi thành mana', 'Damage Recouped as Mana'], lifeLeech: ['Hút Life', 'Life Leech'], manaLeech: ['Hút mana', 'Mana Leech'], lifeKill: ['Life khi giết', 'Life per Enemy Killed'], manaKill: ['Mana khi giết', 'Mana per Enemy Killed'], lifeHit: ['Life khi đánh trúng', 'Life per Enemy Hit'],
  lvlMinion: ['+Level Minion', '+Level of Minion Skills'], lvlTrap: ['+Level Trap', '+Level of Trap Skills'], lvlMelee: ['+Level Melee', '+Level of Melee Skills'], lvlProj: ['+Level Projectile', '+Level of Projectile Skills'], lvlAttack: ['+Level Attack', '+Level of Attack Skills'], lvlSpell: ['+Level mọi Spell', '+Level of all Spell Skills'], lvlAll: ['+Level mọi Skill', '+Level of all Skills'], lvlSock: ['+Level gem trong đồ', '+Level of Socketed Gems'],
  minDmg: ['Damage Minion', 'Minion Damage'], minAS: ['Tốc độ đánh và cast Minion', 'Minion Attack and Cast Speed'], minLife: ['Life Minion', 'Minion Life'], minCrit: ['Chí mạng Minion', 'Minion Critical Chance'], minMS: ['Movement Speed Minion', 'Minion Movement Speed'], minDef: ['Phòng thủ Minion', 'Minion defences'],
  allyDmg: ['Damage đồng minh gần bạn', 'Damage of Allies in your Presence'], allyAS: ['Tốc độ đánh đồng minh', 'Attack Speed of Allies'], allyCS: ['Tốc độ cast đồng minh', 'Cast Speed of Allies'], allyCrit: ['Chí mạng đồng minh', 'Critical Chance of Allies'], allyCritDmg: ['Damage chí mạng đồng minh', 'Critical Damage of Allies'], allyRegen: ['Hồi Life đồng minh', 'Life Regeneration of Allies'], allyRes: ['Kháng đồng minh', 'Resistances of Allies'], presArea: ['Vùng Presence', 'Presence Area of Effect'],
  eleAtk: ['% damage nguyên tố đòn đánh', '% Elemental Damage with Attacks'], spellDmg: ['% Spell Damage', '% Spell Damage'], bowDmg: ['Damage Bow', 'Bow Damage'], locPhysPct: ['% damage vật lý vũ khí', '% Physical Damage on the weapon'],
  as: ['Tốc độ đánh', 'Attack Speed'], cs: ['Tốc độ cast', 'Cast Speed'], acc: ['Accuracy', 'Accuracy'], crit: ['Tỉ lệ chí mạng', 'Critical Chance'], critDmg: ['Damage chí mạng', 'Critical Damage'], critSpell: ['Chí mạng Spell', 'Critical Chance for Spells'], critDmgSpell: ['Damage chí mạng Spell', 'Critical Damage for Spells'],
  projSpeed: ['Tốc độ đạn', 'Projectile Speed'], pierce: ['Xuyên mục tiêu', 'Pierce'], addProj: ['Thêm đạn / mũi tên', 'Additional Projectiles'], spellProj: ['Thêm đạn Spell', 'Additional Spell Projectiles'], bolts: ['Thêm bolt', 'Additional Bolts'],
  flask: ['Flask', 'Flask'], charm: ['Charm', 'Charm'], curse: ['Curse mạnh hơn', 'Effect of Curses'], wither: ['Withered', 'Withered'], decay: ['Decay', 'Decay'], exposure: ['Exposure', 'Exposure'], infusion: ['Infusion', 'Infusion'], ailAtk: ['Gây hiệu ứng nguyên tố', 'Chance to inflict Ailments'], ailMag: ['Bleed / Poison / Ignite mạnh hơn', 'Magnitude of Ailments'],
  trapLimit: ['Giới hạn Trap', 'Trap limit'], trapCd: ['Hồi chiêu Trap', 'Trap Cooldown Recovery'], powerCh: ['Power Charge', 'Power Charge'], frenzyCh: ['Frenzy Charge', 'Frenzy Charge'], enduCh: ['Endurance Charge', 'Endurance Charge'], rage: ['Rage', 'Rage'], weaponSpec: ['Dòng riêng của vũ khí', 'Weapon special'],
  minAil: ['Bleed / Poison / Ignite của Minion', 'Ailments inflicted by Minions'], minLimit: ['Giới hạn Minion tạm thời', 'Limit of temporary Minions'], minCount: ['Thêm số Minion tối đa', 'Maximum number of Minions'], pen: ['Xuyên kháng nguyên tố', 'Elemental Penetration'], resEff: ['Dòng kháng trên món này mạnh hơn', 'Resistance mods stronger'], augEff: ['Rune, Soul Core trong món mạnh hơn', 'Socketed augments stronger'],
  slow: ['Ít bị làm chậm', 'Slow resistance'], physTaken: ['Đổi damage vật lý nhận vào sang nguyên tố', 'Physical Damage taken as Elemental'], dbl: ['Cơ hội gây damage gấp đôi', 'Chance to deal Double Damage'], actSpd: ['Action Speed', 'Action Speed'], manaEff: ['Skill tốn ít mana', 'Mana Cost Efficiency'], range: ['Tầm đánh', 'Weapon Range'],
  skillLimit: ['Giới hạn skill', 'Skill limit'], totemSpd: ['Tốc độ đặt Totem', 'Totem Placement Speed'], aoe: ['Vùng ảnh hưởng', 'Area of Effect'], chain: ['Cơ hội Chain', 'Chance to Chain'], duration: ['Thời lượng skill', 'Skill Effect Duration'],
  sockSup: ['Gem trong món có sẵn support', 'Socketed gems get a support'], sockGem: ['Gem trong món mạnh hơn', 'Socketed gems stronger'], mom: ['Damage trừ vào mana trước Life', 'Damage taken from Mana before Life'], remnant: ['Remnant', 'Remnants'], offering: ['Offering', 'Offerings'], companion: ['Companion', 'Companion'], arcane: ['Arcane Surge', 'Arcane Surge'], resv: ['Giữ chỗ Spirit hoặc mana ít hơn', 'Reservation Efficiency'], lifeCost: ['Trả một phần mana bằng Life', 'Skill Cost paid with Life'], skillSpd: ['Tốc độ đánh và cast', 'Skill Speed'], energy: ['Energy của Meta gem', 'Meta Gem Energy'], cdr: ['Hồi chiêu nhanh hơn', 'Cooldown Recovery'],
  avoid: ['Cơ hội tránh damage', 'Chance to Avoid Damage'], lessTaken: ['Nhận ít damage hơn', 'Less Damage taken'], reflect: ['Giảm damage bị phản lại', 'Reduced Reflected Damage taken'], esRecov: ['Hồi Energy Shield', 'Energy Shield Recovery'], recov: ['Hồi Life', 'Life Recovery'], perAttr: ['Damage theo thuộc tính', 'Damage per Attribute'], explode: ['Quái chết nổ', 'Enemies Explode on Kill'], onslaught: ['Onslaught', 'Onslaught'], unholy: ['Unholy Might', 'Unholy Might'], cull: ['Culling Strike', 'Culling Strike'], haste: ['Phasing, Elusive, Tailwind', 'Phasing, Elusive, Tailwind'], msIf: ['Movement Speed', 'Movement Speed'], blind: ['Làm mù quái', 'Blind'], extraRandom: ['Thêm % damage vật lý thành nguyên tố ngẫu nhiên', '% Physical as a random Element'], ignorePhys: ['Bỏ qua giảm damage vật lý của quái', 'Ignore Enemy Physical Damage Reduction'], conv: ['Đổi loại damage', 'Damage Conversion'],
  brokenArm: ['Damage lên quái đã vỡ giáp', 'Damage against Broken Armour'], manaArm: ['Mana tính thêm thành Armour', 'Mana as Extra Armour'], impale: ['Impale', 'Impale'], dotInc: ['% damage theo thời gian', '% Damage over Time'], debuff: ['Làm yếu quái', 'Weakens enemies'], dmgTrap: ['Trap', 'Traps'], dmgMine: ['Mine', 'Mines'], dmgTotem: ['Totem', 'Totems'], dmgEle: ['% damage nguyên tố', '% Elemental Damage'], dmgProj: ['% damage đạn', '% Projectile Damage'], dmgMelee: ['% damage cận chiến', '% Melee Damage'], dmgArea: ['% damage diện rộng', '% Area Damage'], dmgAtk: ['% damage đòn đánh', '% Attack Damage'], dmgAll: ['% damage', '% Damage'], flatIf: ['Thêm damage khi đủ điều kiện', 'Added Damage under a condition'], grants: ['Cho thêm một skill', 'Grants a Skill'], aura: ['Aura, Herald', 'Auras, Heralds'], warcry: ['Warcry', 'Warcry'], niche: ['Dòng cho skill riêng', 'For specific skills'],
  thorns: ['Phản damage', 'Thorns'], stun: ['Gây choáng', 'Stun'], attrReq: ['Giảm yêu cầu thuộc tính', 'Reduced Attribute Requirements'], light: ['Tầm sáng', 'Light Radius'], ward: ['Ward', 'Ward'], dot: ['Damage theo thời gian', 'Damage over Time Multiplier'],
};
const EN = {
  pen_: ['Xuyên kháng {0}', '{0} Penetration'], penW_: ['Đòn đánh xuyên kháng {0}', '{0} Penetration with Attacks'], lvl_: ['+Level Spell {0}', '+Level of all {0} Spell Skills'], loc_: ['Damage {0} trên vũ khí', 'Adds {0} Damage'], atk_: ['Thêm damage {0} cho đòn đánh', 'Adds {0} Damage to Attacks'], spAdd_: ['Thêm damage {0} cho Spell', 'Adds {0} Damage to Spells'],
  allyAdd_: ['Thêm damage {0} cho đồng minh', 'Added {0} Damage for Allies'], extra_: ['Thêm % damage thành {0}', '% Damage as Extra {0}'], dmg_: ['% damage {0}', '% {0} Damage'], dot_: ['Damage {0} theo thời gian', '{0} Damage over Time'], wpn_: ['% damage với {0}', '% Damage with {0}'],
};
const WPN = { bow: 'Bow', crossbow: 'Crossbow', dagger: 'Dagger', mace: 'Mace', quarterstave: 'Quarterstaff', spear: 'Spear', sword: 'Sword', axe: 'Axe', claw: 'Claw', wand: 'Wand', stave: 'Staff' };
export function keyName(k, lang = 'vi') {
  const i = lang === 'vi' ? 0 : 1;
  if (N[k]) return N[k][i];
  const m = /^([a-zA-Z]+_)(\w+)$/.exec(k);
  return m && EN[m[1]] ? EN[m[1]][i].replace('{0}', WPN[m[2]] || E[m[2]][i]) : k;
}
export const ELEMENTS = Object.keys(E);

/** Dòng làm hại nhân vật ("-10% to all Maximum...", "15% less maximum Life", "25% reduced effect"). */
export const isPenalty = line => !keysOf(line).some(k => k === 'lessTaken' || k === 'niche' || k === 'manaEff') && (/(^|[^\d(])-\d/.test(line) || / less /.test(line) || / reduced /.test(line) && !keysOf(line).some(k => ['attrReq', 'ailDef', 'critDef', 'flask', 'charm', 'stun', 'slow'].includes(k)));

/** Dòng chỉ có tác dụng trong một hoàn cảnh: [hệ số giá trị, tiếng Việt]. null: luôn có tác dụng. */
const WHEN = [[/while (you are )?missing runic ward/i, 0.25, 'khi Runic Ward chưa đầy'], [/while a (rare or )?unique enemy|while a pinnacle/i, 0.5, 'khi gần Rare hoặc Unique'], [/haven't been hit recently/i, 0.5, 'khi gần đây chưa bị đánh trúng'], [/haven't dealt a critical strike recently/i, 0.5, 'khi gần đây chưa đánh chí mạng'], [/dealt a critical strike recently/i, 0.6, 'khi gần đây có đánh chí mạng'], [/while focus|when you focus/i, 0.4, 'khi dùng Focus'],
  [/soul gain prevention/i, 0.25, 'khi đang Soul Gain Prevention'], [/while (using|under).* flask|during any flask/i, 0.6, 'khi flask đang chạy'], [/\b(while|if you|when you|when a|when on|during|recently)\b/i, 0.5, 'có điều kiện']];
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
