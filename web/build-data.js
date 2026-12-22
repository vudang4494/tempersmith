// Gộp các file dữ liệu của Path of Building thành một gói nhỏ cho app.
import { returned, assignments, list } from './luadata.js';

const ARMOUR = ['amulet', 'belt', 'body', 'boots', 'gloves', 'helmet', 'jewel', 'quiver', 'ring', 'shield'];
export const GAMES = {
  poe1: { repo: 'PathOfBuildingCommunity/PathOfBuilding', bases: [...ARMOUR, 'axe', 'bow', 'claw', 'dagger', 'mace', 'staff', 'sword', 'wand'],
    files: ['ModExplicit', 'ModJewel', 'ModMaster', 'Essence'] },
  poe2: { repo: 'PathOfBuildingCommunity/PathOfBuilding-PoE2', bases: [...ARMOUR, 'bow', 'crossbow', 'dagger', 'focus', 'mace', 'sceptre', 'spear', 'staff', 'sword', 'talisman', 'traptool', 'wand', 'axe', 'claw', 'flail'],
    files: ['ModItem', 'ModItemExclusive', 'ModVeiled', 'ModJewel', 'Essence', 'ModRunes'] },
};
export const dataFiles = game => [...GAMES[game].files, ...GAMES[game].bases.map(b => `Bases/${b}`)];
export const rawUrl = (game, ref, f) => `https://raw.githubusercontent.com/${GAMES[game].repo}/${ref}/src/Data/${f}.lua`;

const DROP_TAGS = new Set(['genesis_tree_caster', 'genesis_tree_minion', 'ezomyte_basetype', 'maraketh_basetype', 'vaal_basetype', 'karui_basetype', 'default']);

function mod(id, v, extra) {
  const w = list(v.weightKey), n = list(v.weightVal);
  return { i: id, t: v.type === 'Prefix' ? 'P' : 'S', a: v.affix || '', x: list(v), l: v.level || 1, g: v.group,
    w: w.map((k, j) => [k, n[j] || 0]), ...extra };
}

/** Lớp món đồ dùng trong bảng essence và trong giao diện. */
export function itemClass(b) {
  const t = b.tags || {};
  if (b.type === 'Shield') return t.buckler ? 'Buckler' : t.targe ? 'Targe' : t.crest ? 'CrestShield' : 'TowerShield';
  if (b.type === 'Staff') return t.warstaff ? 'Warstaff' : 'Staff';
  if (b.type === 'Trap') return 'TrapTool';
  return b.type;
}

const explicit = v => v.type === 'Prefix' || v.type === 'Suffix';
const rolls = v => explicit(v) && list(v.weightVal).some(Boolean);

function collect(files, game) {
  const mods = [], byId = {};
  return { mods, byId,
    need: k => { if (!files[k]) throw new Error(`Thiếu file dữ liệu ${game}/${k}`); return files[k]; },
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
    if (explicit(v) && id.startsWith('AbyssMod') && !id.includes('Jewel')) push(mod(id, v, { d: 1 }));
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
  const bases = [];
  for (const f of GAMES.poe2.bases) for (const b of Object.values(assignments(need(`Bases/${f}`), 'itemBases')))
    bases.push(baseItem(b.name, b, itemClass(b), b.tags?.not_for_sale || b.tags?.demigods));
  const runes = [];
  for (const [n, slots] of Object.entries(returned(need('ModRunes')))) for (const [slot, r] of Object.entries(slots)) {
    const x = list(r); if (x.length) runes.push({ n, s: slot, y: r.type, x, l: r.levelReq || 1 });
  }
  return { mods, bases, essences, runes };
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
  const bases = [];
  for (const f of GAMES.poe1.bases) for (const [n, b] of Object.entries(assignments(need(`Bases/${f}`), 'itemBases')))
    bases.push(baseItem(n, b, b.type, b.tags?.demigods || b.tags?.experimental_base));
  return { mods, bases, essences, bench, runes: [] };
}

export function buildData(game, files, meta) {
  const d = game === 'poe1' ? buildPoe1(files) : buildPoe2(files);
  if (d.mods.length < 500 || d.bases.length < 300 || d.essences.length < 20) throw new Error('Dữ liệu tải về thiếu, giữ bản cũ');
  return { meta: { game, ...meta, built: new Date().toISOString() }, ...d };
}
