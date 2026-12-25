// Gộp các file dữ liệu của Path of Building thành một gói nhỏ cho app.
import { returned, assignments, list } from './luadata.js';
import { fail } from './words.js';

const ARMOUR = ['amulet', 'belt', 'body', 'boots', 'gloves', 'helmet', 'jewel', 'quiver', 'ring'];
export const GAMES = {
  poe1: { repo: 'PathOfBuildingCommunity/PathOfBuilding', bases: [...ARMOUR, 'shield', 'axe', 'bow', 'claw', 'dagger', 'mace', 'staff', 'sword', 'wand'],
    files: ['ModExplicit', 'ModJewel', 'ModMaster', 'Essence', 'ModEldritch', 'ModVeiled'] },
  poe2: { repo: 'PathOfBuildingCommunity/PathOfBuilding-PoE2', bases: [...ARMOUR, 'buckler', 'targe', 'crestshield', 'towershield', 'bow', 'crossbow', 'dagger', 'focus', 'mace', 'sceptre', 'spear', 'staff', 'quarterstaff', 'sword', 'talisman', 'traptool', 'wand', 'axe', 'claw', 'flail'],
    files: ['ModItem', 'ModItemExclusive', 'ModVeiled', 'ModJewel', 'Essence', 'ModRunes', 'LiquidEmotions', 'ModBloodmarked'] },
};
export const dataFiles = game => [...GAMES[game].files, ...GAMES[game].bases.map(b => `Bases/${b}`)];
export const rawUrl = (game, ref, f) => `https://raw.githubusercontent.com/${GAMES[game].repo}/${ref}/src/Data/${f}.lua`;

const DROP_TAGS = new Set(['genesis_tree_caster', 'genesis_tree_minion', 'ezomyte_basetype', 'maraketh_basetype', 'vaal_basetype', 'karui_basetype', 'default']);

/** Mã dòng trên trang trade của GGG, xếp theo từng dòng chữ của mod. */
const trade = v => { const H = Object.entries(v.tradeHashes || {}).map(([k, t]) => [+k, list(t)]), h = list(v).map(x => H.find(([, t]) => t.includes(x))?.[0] || 0); return h.some(Boolean) ? { h } : {}; };
/** Hệ số nhân trọng số theo base, ví dụ dòng Attack trên wand, sceptre, rune dagger và staff caster chỉ còn một nửa. poedb không hiện hệ số này. */
const half = v => { const n = list(v.weightMultiplierVal), y = list(v.weightMultiplierKey).map((k, i) => [k, n[i] / 100]); return y.some(([, x]) => x !== 1) ? { y } : {}; };
function mod(id, v, extra) {
  const w = list(v.weightKey), n = list(v.weightVal);
  return { i: id, t: v.type === 'Prefix' ? 'P' : 'S', a: v.affix || '', x: list(v), l: v.level || 1, g: v.group,
    w: w.map((k, j) => [k, n[j] || 0]), ...(list(v.modTags).length && { k: list(v.modTags) }), ...trade(v), ...half(v), ...extra };
}

/** Lớp món đồ dùng trong bảng essence và trong giao diện. */
export function itemClass(b) {
  const t = b.tags || {};
  const now = { 'Crest Shield': 'CrestShield', 'Tower Shield': 'TowerShield', Quarterstaff: 'Warstaff' }[b.type]; if (now) return now; // tên loại từ bản 0.28.0
  if (b.type === 'Shield') return t.buckler ? 'Buckler' : t.targe ? 'Targe' : t.crest ? 'CrestShield' : 'TowerShield';
  if (b.type === 'Staff') return t.warstaff ? 'Warstaff' : 'Staff';
  if (b.type === 'Trap') return 'TrapTool';
  return b.type;
}

/* Alloy PoE2 1.0: mỗi loại cho một dòng chắc chắn theo lớp đồ. Bảng lớp đồ: allthings.how (đọc 22/12/2026); con số lấy từ Path of Building. */
const BODY = 'Body Armour', MARTIAL = ['Bow', 'Crossbow', 'Spear', 'Warstaff', 'One Hand Mace', 'Two Hand Mace', 'One Hand Sword', 'Two Hand Sword', 'One Hand Axe', 'Two Hand Axe', 'Talisman', 'Dagger', 'Claw', 'Flail', 'TrapTool'], CAST = ['Staff', 'Wand', 'Sceptre'], SHIELD = ['TowerShield', 'CrestShield', 'Targe', 'Buckler'];
const ALLOY = {
  'Runic Alloy': [[['Ring'], 'MaximumRunicWard1'], [['Amulet'], 'MaximumRunicWardPercent1'], [['Belt'], 'RunicWardRechargeRate1']],
  'Adaptive Alloy': [[['Staff'], 'DamageAsExtraFireTwoHandWhileMissingRunicWard1'], [['Wand'], 'DamageAsExtraFireWhileMissingRunicWard1'], [['Gloves'], 'AttackSpeedIfMissingWardRecently1']],
  'Protective Alloy': [[['Belt'], 'RecoverRunicWardOnCharmUse1'], [[...MARTIAL, ...CAST], 'MaximumRunicWardWeapon1'], [SHIELD, 'RunicWardOnBlock1']],
  'Expansive Alloy': [[['Gloves'], 'RemnantPickupRange1'], [[BODY], 'PresenceAreaOfEffect1'], [['Helmet'], 'ManaCostEfficiency1'], [['Boots'], 'TemporaryMinionSkillLimit1']],
  'Swift Alloy': [[['Gloves'], 'CastSpeedGloves1'], [['Ring'], 'AttackSpeedRing1'], [['Belt'], 'FlaskChargesPerSecond1'], [[...SHIELD, 'Focus'], 'TotemPlacementSpeed1']],
  'Cyclonic Alloy': [[[BODY], 'ReducedSlowPotency1'], [['Boots'], 'SkillEffectDuration1'], [['Gloves'], 'DamagingAilmentDuration1'], [['Helmet'], 'ArchonDuration1']],
  'Prismatic Alloy': [[['Gloves'], 'ElementalPenetration1'], [MARTIAL, 'AilmentMagnitude1'], [['Focus', 'Staff', 'Wand'], 'ExposureEffect1'], [['Sceptre'], 'MinionDamagingAilmentMagnitude1']],
  'Mystic Alloy': [[['Helmet'], 'SpellAreaOfEffect1'], [['Gloves'], 'AttackAreaOfEffect1'], [['Boots'], 'SpiritOnBoots1'], [['Quiver'], 'ChanceToChain1'], [CAST, 'MaximumElementalInfusions1']],
  'Sovereign Alloy': [[[...MARTIAL, ...CAST], 'EffectOfSocketedAugments1'], [[BODY, 'Helmet', 'Gloves', 'Boots', ...SHIELD, 'Focus'], 'LocalWardIncreasePercent1'], [['Ring', 'Amulet', 'Belt'], 'EffectOfResistanceMods1']],
  'Celestial Alloy': [[['Staff', 'Wand'], 'SpellLevelManaHybrid1'], [MARTIAL, 'AccuracyCritChanceHybrid1']],
  'Transcendent Alloy': [[['Staff'], 'CastSpeedDamageAsExtraColdHybrid1'], [['Focus', 'Wand'], 'CastSpeedDamageAsExtraColdHybridOneHand1'], [MARTIAL, 'AttributeIncreasedLocalPhysicalDamageHybrid1']],
  "The Runebinder's Alloy": [[['Staff'], 'NaturesArchon1'], [['Wand'], 'ElementalSkillLimit1'], [['Sceptre'], 'PuppeteerStacks1'], [['Crossbow'], 'BallistaLimit1'], [['Bow'], 'MarkEffect']],
  "The Runefather's Alloy": [[['One Hand Mace', 'Two Hand Mace'], 'RetainGlory1'], [['Warstaff'], 'BellLimit1'], [['Spear'], 'MeleeStrikeRange1'], [['Talisman'], 'LightningDamageIgnites1']],
};

const explicit = v => v.type === 'Prefix' || v.type === 'Suffix';
const rolls = v => explicit(v) && list(v.weightVal).some(Boolean);

function collect(files, game) {
  const mods = [], byId = {};
  return { mods, byId,
    need: k => { if (!files[k]) throw fail(`Thiếu file dữ liệu ${game}/${k}`, `Data file ${game}/${k} is missing`); return files[k]; },
    push: m => { if (!byId[m.i]) { byId[m.i] = m; mods.push(m); } } };
}

function baseItem(n, b, cls, hidden) {
  const tags = Object.keys(b.tags || {});
  const a = b.armour, w = b.weapon, top = k => a[k] ?? a[`${k}BaseMax`] ?? 0;
  return { n, c: cls, g: tags.filter(t => !DROP_TAGS.has(t)), ...(b.implicit && { m: b.implicit.split('\n') }), r: b.req || {},
    ...(a && { d: { ar: top('Armour'), ev: top('Evasion'), es: top('EnergyShield') } }),
    ...(w && { p: { d: ((w.PhysicalMin || 0) + (w.PhysicalMax || 0)) / 2 * (w.AttackRateBase || 1), c: w.CritChanceBase, s: w.AttackRateBase } }),
    ...(b.spirit && { s: b.spirit }), k: b.socketLimit || 0, ...(hidden && { h: 1 }), ...(b.tags?.runeforged && { f: 1 }),
    ...(b.influenceTags && { q: b.influenceTags.shaper.replace(/_shaper$/, '') }) };
}

function buildPoe2(files) {
  const { mods, byId, need, push } = collect(files, 'poe2');
  const all = returned(need('ModItem')), extra = returned(need('ModItemExclusive'));
  for (const [id, v] of Object.entries(all)) if (rolls(v)) push(mod(id, v));
  for (const [id, v] of Object.entries(returned(need('ModJewel')))) if (rolls(v)) push(mod(id, v, { j: 1 }));
  for (const [id, v] of Object.entries(returned(need('ModVeiled'))))
    if (explicit(v) && id.startsWith('AbyssMod') && !/Jewel(?!lery)/.test(id)) push(mod(id, v, { d: 1 }));
  const essences = [];
  for (const e of Object.values(returned(need('Essence')))) {
    const by = {};
    for (const [cls, id] of Object.entries(e.mods)) {
      if (id.startsWith('EssenceDisplay')) continue; // dòng "một trong nhiều loại": chưa mô phỏng
      const src = all[id] || extra[id];
      if (!src || !explicit(src)) continue;
      if (!byId[id]) push(mod(id, src, { e: 1 }));
      by[cls] = id;
    }
    if (Object.keys(by).length) essences.push({ n: e.name, l: e.tierLevel, m: by });
  }
  const alloys = [];
  for (const [n, rows] of Object.entries(ALLOY)) {
    const by = {}; for (const [cls, k] of rows) { const id = `Alloy${k}`, src = all[id]; if (!src) continue; if (!byId[id]) push(mod(id, src, { e: 1 })); for (const c of cls) by[c] = id; }
    if (Object.keys(by).length) alloys.push({ n, m: by });
  }
  // Liquid Emotion: Alloy của jewel, tra theo tên jewel. Một loại có thể cho prefix hoặc suffix.
  const jewels = returned(need('ModJewel'));
  for (const e of Object.values(returned(need('LiquidEmotions')))) {
    const by = {};
    for (const [n, sides] of Object.entries(e.mods)) { const ids = Object.values(sides).filter(id => jewels[id] && explicit(jewels[id])); for (const id of ids) if (!byId[id]) push(mod(id, jewels[id], { j: 1, e: 1 })); if (ids.length) by[(e.radiusJewel ? 'Time-Lost ' : '') + n] = ids; }
    if (Object.keys(by).length) alloys.push({ n: e.name, m: by, j: 1 });
  }
  // Dòng Bloodforged: 1 lọ cho 1 dòng ngẫu nhiên trong danh sách của lớp đồ
  const VIAL = { karui: 'Bloodvial of Komaki', ezomyte: 'Bloodvial of Eldra', maraketh: 'Bloodvial of Rithva', vampire: 'Bloodvial of Sevira' };
  const blood = Object.values(returned(need('ModBloodmarked'))).map(v => { const w = list(v.weightKey), n = list(v.weightVal); return { x: list(v), w: w.map((k, i) => [k, n[i] || 0]), v: list(v.modTags).map(t => VIAL[/conquerors_(\w+)_mod/.exec(t)?.[1]]).filter(Boolean) }; });
  const bases = [];
  for (const f of GAMES.poe2.bases) for (const b of Object.values(assignments(need(`Bases/${f}`), 'itemBases')))
    bases.push(baseItem(b.name, b, itemClass(b), b.tags?.not_for_sale || b.tags?.demigods));
  const runes = [];
  for (const [n, slots] of Object.entries(returned(need('ModRunes')))) for (const [slot, r] of Object.entries(slots)) {
    const x = list(r); if (x.length) runes.push({ n, s: slot, y: r.type, x, l: r.levelReq || 1 });
  }
  return { mods, bases, essences, runes, alloys, blood };
}

function buildPoe1(files) {
  const { mods, byId, need, push } = collect(files, 'poe1');
  const all = returned(need('ModExplicit'));
  for (const [id, v] of Object.entries(all)) if (rolls(v)) push(mod(id, v));
  for (const [id, v] of Object.entries(returned(need('ModJewel')))) if (rolls(v)) push(mod(id, v, { j: 1 }));
  const essences = [];
  for (const e of Object.values(returned(need('Essence')))) {
    const by = {};
    for (const [cls, id] of Object.entries(e.mods)) {
      const src = all[id]; if (!src || !explicit(src)) continue;
      if (!byId[id]) push(mod(id, src, { e: 1 }));
      by[cls] = id;
    }
    essences.push({ n: e.name, l: e.tier, m: by });
  }
  const bench = [];
  for (const v of list(returned(need('ModMaster')))) {
    if (!explicit(v)) continue;
    const x = list(v); if (/cannot be changed|Cannot roll|Can have/i.test(x.join())) continue; // metamod: không phải dòng chỉ số
    bench.push({ i: `Bench${bench.length}`, t: v.type === 'Prefix' ? 'P' : 'S', a: v.affix || '', x, l: v.level || 1, g: v.group, w: [], c: Object.keys(v.types || {}) });
  }
  for (const [id, v] of Object.entries(returned(need('ModVeiled')))) if (rolls(v)) push(mod(id, v, { v: 1 }));
  // Implicit Eldritch: gộp 6 bậc của cùng một dòng, bỏ dòng chỉ có tác dụng khi gặp boss
  const eld = new Map();
  for (const [id, v] of Object.entries(returned(need('ModEldritch')))) {
    const T = /EldritchImplicit(?:[A-Za-z]*)(\d)$/.exec(id), x = list(v); if (!T || !/Exarch|Eater/.test(v.type) || /while a (unique|pinnacle)|Presence/i.test(x.join()) || !x.length) continue;
    const key = `${v.type}|${id.slice(0, -1)}`, w = list(v.weightKey), n = list(v.weightVal), c = w.filter((k, j) => n[j] && ['helmet', 'gloves', 'boots', 'body_armour'].includes(k)); if (!c.length) continue;
    const e = eld.get(key) || { y: v.type === 'Exarch' ? 'x' : 'e', c: Object.fromEntries(c.map(k => [k, n[w.indexOf(k)]])), g: v.group, x: [] }; e.x[+T[1] - 1] = x.join('\n'); eld.set(key, e);
  }
  const eldritch = [...eld.values()].filter(e => e.x.length === 6 && !e.x.includes(undefined));
  const bases = [];
  for (const f of GAMES.poe1.bases) for (const [n, b] of Object.entries(assignments(need(`Bases/${f}`), 'itemBases')))
    bases.push(baseItem(n, b, b.type, b.tags?.demigods || b.tags?.experimental_base));
  return { mods, bases, essences, bench, eldritch, runes: [], alloys: [] };
}

export function buildData(game, files, meta) {
  const d = game === 'poe1' ? buildPoe1(files) : buildPoe2(files);
  if (d.mods.length < 500 || d.bases.length < 300 || d.essences.length < 20) throw fail('Dữ liệu tải về thiếu, giữ bản cũ', 'The download was incomplete, so the previous data is kept');
  return { meta: { game, ...meta, built: new Date().toISOString() }, ...d };
}

/** Bản chạy trong trình duyệt gom kho build thành 16 mảnh mỗi hạng; build này nằm ở mảnh nào. */
export const shard = f => [...f].reduce((a, c) => a + c.charCodeAt(0), 0) % 16;
