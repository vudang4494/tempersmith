// Nhập nhân vật từ mã Path of Building (nút Export trong Path of Building, hoặc nút copy mã trên trang nhân vật của poe.ninja).
// Chỉ đọc những gì mã đó ghi sẵn: level, class, chỉ số, đồ đang mặc, gem. Mọi thứ chạy trên máy người chơi, không gửi mã đi đâu.
import { capOf } from './plan.js';
import { TYPES, maxHit, sheetOf } from './survive.js';
import { fail } from './words.js';
import RUNE from './rune-ids.js';

const SLOT = { 'Weapon 1': 'weapon', 'Weapon 2': 'offhand', Helmet: 'helmet', 'Body Armour': 'body', Gloves: 'gloves', Boots: 'boots', Amulet: 'amulet', 'Ring 1': 'ring', 'Ring 2': 'ring2', Belt: 'belt' };
const XML = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }, plain = s => s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (a, d, x, n) => d ? String.fromCodePoint(+d) : x ? String.fromCodePoint(parseInt(x, 16)) : XML[n] ?? a);
const attrs = s => Object.fromEntries([...s.matchAll(/([\w:]+)="([^"]*)"/g)].map(m => [m[1], plain(m[2])]));
/** Mọi thẻ tên name nằm trong đoạn xml: [{a: thuộc tính, in: nội dung}]. */
const tags = (xml, name) => [...xml.matchAll(new RegExp(`<${name}(\\s[^>]*?)?(?:/>|>([^]*?)</${name}>)`, 'g'))].map(m => ({ a: attrs(m[1] || ''), in: m[2] || '' }));

/** Bỏ xuống dòng và dấu ngoặc mà ứng dụng chat hay thêm vào mã. */
export const tidyCode = t => t.replace(/[\s"'`<>]+/g, '');
/** Trông giống mã Path of Building: một chuỗi base64 dài. Mã bị ngắt dòng thì phải mở đầu đúng kiểu nén zlib. */
export const looksLikeCode = t => { const s = tidyCode(t); return s.length > 200 && /^[\w+/=-]+$/.test(s) && (/^\S+$/.test(t.trim()) || /^e[AFJN]/.test(s)); };
export async function decode(code) {
  const raw = atob(tidyCode(code).replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')), bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
  const r = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader(), parts = []; let size = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; if ((size += value.length) > 2e7) throw fail('mã quá lớn', 'the code is too large'); parts.push(value); }
  const all = new Uint8Array(size); let i = 0; for (const p of parts) { all.set(p, i); i += p.length; } return tidyXml(new TextDecoder().decode(all));
}
const NEW = /^[ \t]*(?:Base ID|Rune ID|UniqueID|(?:\w+ )*Word IDs?): |\{stats:\{/m;
/** Từ cuối tháng 12/2026 mã của poe.ninja ghi món đồ kiểu mới: rune ghi bằng mã trong file game, mỗi dòng rune kèm {stats:{...}}. Path of Building 0.28.1 không hiểu, nên tưởng lỗ rune còn trống và bỏ luôn chỉ số của rune.
 *  Đổi về đúng kiểu Path of Building tự ghi. Mã kiểu cũ thì để nguyên. */
export function tidyXml(xml) {
  if (!NEW.test(xml)) return xml;
  return xml.replace(/<Item\b[^>]*>[^]*?<\/Item>/g, t => t.replace(/\{stats:\{[^{}]*\}\}/g, '').replace(/^[ \t]*Rune ID: (?:\S*\/)?([^\/\s]+)[ \t]*\r?\n/gm, (_, id) => RUNE[id] ? `Rune: ${RUNE[id]}\n` : '').replace(/^[ \t]*(?:Base ID|UniqueID|(?:\w+ )*Word IDs?): .*\r?\n/gm, ''));
}

/** Nội dung file .xml thành mã ngắn, đúng dạng Path of Building đọc được. */
export async function encode(xml) {
  const b = new Uint8Array(await new Response(new Blob([xml]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_');
}

/** Món đồ Path of Building ghi -> văn bản giống game copy, để đọc bằng đúng một bộ đọc. */
export function itemText(raw, game, clsOf = () => '') {
  const L = plain(raw).split('\n').map(l => l.trim()).filter(Boolean), at = k => { const l = L.find(x => x.startsWith(`${k}: `)); return l ? l.slice(k.length + 2) : null; }, i0 = L.findIndex(l => l.startsWith('Rarity: ')); if (i0 < 0) return null;
  const rarity = L[i0].slice(8).toLowerCase().replace(/^./, c => c.toUpperCase()), two = /Rare|Unique|Relic/.test(rarity), names = L.slice(i0 + 1, i0 + (two ? 3 : 2)), n = L.findIndex(l => /^Implicits: \d+/.test(l)), count = n < 0 ? 0 : +L[n].slice(11), many = k => L.filter(x => x.startsWith(`${k}: `)).map(x => x.slice(k.length + 2)), pick = at('Selected Variant'), picks = pick ? [pick, ...L.map(l => /^Selected Alt Variant[^:]*: (\d+)/.exec(l)?.[1]).filter(Boolean)] : null, ver = many('Version').length ? at('Selected Version') || String(many('Version').length) : null, sets = new Map(many('Selected Variant Group').map(x => x.split('=')));
  const PROP = /^(Armour|Evasion|Energy Shield|Quality|Sockets|Rune|Item Level|LevelReq|Unique ID|League|Source|Variant|Selected|Prefix|Suffix|Crafted|Catalyst|CatalystQuality|Radius|Limited to|Implicits|Base |Has Alt|Ward|Runic Ward|Spirit|Charm|Talisman|Cluster|Requires|Unreleased|Version|Shaper Item|Elder Item|Crusader Item|Hunter Item|Redeemer Item|Warlord Item|Searing|Eater|ArmourBasePercentile|EvasionBasePercentile|EnergyShieldBasePercentile)\b.*:?/;
  const one = (l, imp) => { const T = []; while (/^\{[^}]*\}/.test(l)) { const m = /^\{([^}]*)\}/.exec(l); T.push(m[1]); l = l.slice(m[0].length); }
    const tag = k => T.find(t => t.startsWith(`${k}:`))?.slice(k.length + 1).split(','), v = tag('variant'), w = tag('version'), grp = tag('group'); if (w && ver && !w.includes(ver) || v && (grp ? sets.size && !grp.some(q => v.includes(sets.get(q))) : picks && !picks.some(q => v.includes(q)))) return null; const r = T.find(t => t.startsWith('range:')), q = r ? +r.slice(6) : 0.5;
    l = l.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, (_, a, b) => { const x = +a + (+b - +a) * q; return String(Number.isInteger(+a) && Number.isInteger(+b) ? Math.round(x) : +x.toFixed(1)); }); if (!l) return null;
    const f = ['rune', 'enchant', 'fractured', 'desecrated', 'crafted'].filter(k => T.includes(k)); return l + (imp && !f.length ? ' (implicit)' : f.length ? ` (${f[0]})` : ''); };
  const imp = L.slice(n + 1, n + 1 + count).map(l => one(l, true)).filter(Boolean), rest = L.slice(n < 0 ? i0 + names.length + 1 : n + 1 + count), flags = rest.filter(l => /^(Corrupted|Mirrored|Sanctified|Split)$/.test(l)), exp = rest.filter(l => !flags.includes(l) && !(n < 0 && PROP.test(l))).map(l => one(l, false)).filter(Boolean), inf = L.filter(l => /^(Shaper|Elder|Crusader|Hunter|Redeemer|Warlord) Item$/.test(l));
  const q = +at('Quality') || 0, props = [q ? `Quality: +${q}%` : '', ...[['Armour', 'Armour'], ['Evasion', 'Evasion Rating'], ['Energy Shield', 'Energy Shield']].map(([k, o]) => at(k) ? `${o}: ${at(k)}` : '')].filter(Boolean), lv = at('LevelReq') || 1;
  return [[`Item Class: ${clsOf(names[names.length - 1]) || 'Items'}`, `Rarity: ${rarity}`, ...names], props, [game === 'poe2' ? `Requires: Level ${lv}` : `Requirements:\nLevel: ${lv}`], at('Sockets') ? [`Sockets: ${at('Sockets')}`] : [], [`Item Level: ${at('Item Level') || 1}`], imp, exp, ...inf.map(l => [l]), ...flags.map(f => [f])].filter(s => s.length).map(s => s.join('\n')).join('\n--------\n');
}

/** Toàn bộ những gì app dùng được trong một file Path of Building. */
/* ---------- Weapon Set ----------
   Path of Building và app luôn coi "Weapon 1", "Weapon 2" là tay đang dùng. Nhân vật đánh bằng Weapon Set II hay III thì phải đưa set đó lên trước, không thì app đi khuyên đổi vũ khí của set không đánh. */
const HAND = { 2: ' Swap', 3: ' Set 3' };
/** Đổi chỗ Weapon Set I và Weapon Set k trong cả mã: đồ, điểm passive, skill. Làm hai lần thì về như cũ. */
export function swapSets(xml, k) {
  if (!HAND[k]) return xml; const slot = n => { const m = /^(Weapon [12])( Swap| Set 3)?$/.exec(n); return !m ? n : !m[2] ? m[1] + HAND[k] : m[2] === HAND[k] ? m[1] : n; }, num = v => +v === 1 ? k : +v === k ? 1 : v, at = (t, key) => new RegExp(`\\s${key}="([^"]*)"`).exec(t)?.[1], put = (t, key, v) => at(t, key) == null ? t.replace(/^<\w+/, `$& ${key}="${v}"`) : t.replace(new RegExp(`(\\s${key}=")[^"]*`), `$1${v}`);
  return xml.replace(/<Slot\s[^>]*>/g, t => t.replace(/(\sname=")([^"]*)/, (_, a, n) => a + slot(n))).replace(/<ItemSet\s[^>]*>/g, t => put(t, 'weaponSet', num(at(t, 'weaponSet') ?? (at(t, 'useSecondWeaponSet') === 'true' ? 2 : 1))))
    .replace(/(<\/?WeaponSet)([123])(?=[\s/>])/g, (_, a, n) => a + num(n)).replace(/<Skill\s[^>]*>/g, t => { const s = [1, 2, 3].map(i => at(t, `set${i}`)); if (s.every(v => v == null)) return t.replace(/(\sslot=")([^"]*)/, (_, a, n) => a + slot(n)); const on = i => s[i - 1] != null ? s[i - 1] : i === 3 && (s[0] === 'false' || s[1] === 'false') ? 'false' : 'true', A = on(1), B = on(k); return put(put(t, 'set1', B), `set${k}`, A).replace(/(\sslot=")([^"]*)/, (_, a, n) => a + slot(n)); });
}
/** Weapon Set mà skill chính dùng, theo đúng cách Path of Building chọn: set đang mở nếu skill dùng được ở đó, không thì set đầu tiên dùng được. */
const handOf = (active, g) => { const ok = i => g?.[`set${i}`] !== 'false'; return ok(active) ? active : [1, 2, 3].find(ok) || active; };
export function read(xml) {
  const game = /<PathOfBuilding2[\s>]/.test(xml) ? 'poe2' : /<PathOfBuilding[\s>]/.test(xml) ? 'poe1' : null; if (!game) return null;
  const b = attrs(/<Build(\s[^>]*)>/.exec(xml)?.[1] || ''), stat = {}; for (const m of xml.matchAll(/<PlayerStat(\s[^>]*?)\/>/g)) { const a = attrs(m[1]); if (a.stat && !(a.stat in stat)) stat[a.stat] = +a.value; }
  const box = /<Items(\s[^>]*)?>([^]*?)<\/Items>/.exec(xml), I = box?.[2] || '', byId = new Map(tags(I, 'Item').map(t => [t.a.id, t.in.replace(/<ModRange[^>]*\/>/g, '')])), sets = tags(I, 'ItemSet'), on = attrs(box?.[1] || '').activeItemSet, set = sets.find(s => s.a.id === on) || sets[0], items = {};
  const K0 = /<Skills(\s[^>]*)?>([^]*?)<\/Skills>/.exec(xml), k0 = tags(K0?.[2] || '', 'SkillSet'), G0 = [...((k0.find(s => s.a.id === attrs(K0?.[1] || '').activeSkillSet) || k0[0])?.in ?? K0?.[2] ?? '').matchAll(/<Skill(\s[^>]*?)>/g)].map(m => attrs(m[1])), hand = game === 'poe2' ? handOf(+set?.a.weaponSet || (set?.a.useSecondWeaponSet === 'true' ? 2 : 1), G0[(+b.mainSocketGroup || 1) - 1]) : 1, own = n => HAND[hand] ? n === `Weapon 1${HAND[hand]}` ? 'Weapon 1' : n === `Weapon 2${HAND[hand]}` ? 'Weapon 2' : /^Weapon/.test(n) ? '' : n : n;
  for (const m of (set?.in || I).matchAll(/<Slot(\s[^>]*?)\/>/g)) { const a = attrs(m[1]), s = SLOT[own(a.name)]; if (s && a.itemId !== '0' && byId.has(a.itemId)) items[s] = byId.get(a.itemId); }
  const K = /<Skills(\s[^>]*)?>([^]*?)<\/Skills>/.exec(xml), ks = tags(K?.[2] || '', 'SkillSet'), act = attrs(K?.[1] || '').activeSkillSet, groups = [...((ks.find(s => s.a.id === act) || ks[0])?.in ?? K?.[2] ?? '').matchAll(/<Skill(\s[^>]*?)>([^]*?)<\/Skill>/g)].filter(m => attrs(m[1]).enabled !== 'false').map(m => tags(m[2], 'Gem').filter(g => g.a.enabled !== 'false').map(g => g.a.nameSpec).filter(Boolean)).filter(g => g.length);
  return { game, level: +b.level || 1, cls: b.className || '', asc: /None/.test(b.ascendClassName || 'None') ? '' : b.ascendClassName, main: +b.mainSocketGroup || 1, stat, items, groups };
}
/** Chỉ số Path of Building đã tính -> ô nhập của app. Kháng cộng cả phần dư, để biết tháo món nào ra vẫn còn đủ. */
export function statsFrom(stat) {
  const v = k => Number.isFinite(stat[k]) ? Math.round(stat[k]) : null, res = k => Number.isFinite(stat[`${k}Resist`]) ? Math.round(stat[`${k}Resist`] + (stat[`${k}ResistOverCap`] || 0)) : null;
  return { life: v('Life'), es: v('EnergyShield'), armour: v('Armour'), evasion: v('Evasion'), fire: res('Fire'), cold: res('Cold'), light: res('Lightning'), chaos: res('Chaos') };
}
/** Trần kháng khác 75% chỉ thấy được khi kháng đang vượt trần. */
export const maxFrom = stat => Object.fromEntries([['fire', 'Fire'], ['cold', 'Cold'], ['light', 'Lightning'], ['chaos', 'Chaos']].filter(([, k]) => stat[`${k}ResistOverCap`] > 0 && stat[`${k}Resist`] > 75 && stat[`${k}Resist`] <= 90).map(([s, k]) => [s, Math.round(stat[`${k}Resist`])]));
/** Path of Building tính cả Guard, Mind over Matter, "damage taken as"... Lấy tỉ lệ giữa số của họ và số của app để những thứ đó không bị bỏ sót. */
export function tuneFrom(stat, ch) {
  const N = { physical: 'Physical', fire: 'Fire', cold: 'Cold', lightning: 'Lightning', chaos: 'Chaos' }, s = { ...sheetOf(ch), tune: {} }, out = {};
  for (const t of TYPES) { const theirs = stat[`${N[t]}MaximumHitTaken`], mine = maxHit(s, t, ch.game); if (theirs > 0 && Number.isFinite(theirs) && Number.isFinite(mine)) { const k = Math.max(0.5, Math.min(6, theirs / mine)); if (Math.abs(k - 1) > 0.03) out[t] = +k.toFixed(3); } } return out;
}

/** Chỉ số của nhân vật theo bộ máy Path of Building đang mở: đúng act, đúng những việc đã đánh dấu làm xong. Trang Khu đang đánh dùng cùng số này với màn chính. */
export function sheetFrom(b, ch) {
  if (!(b?.Life > 0)) return false; const r = k => Number.isFinite(b[k]) ? Math.round(b[k]) : null; ch.stats = { life: r('Life'), es: r('EnergyShield'), armour: r('Armour'), evasion: r('Evasion'), fire: r('Fire'), cold: r('Cold'), light: r('Lightning'), chaos: r('Chaos') };
  ch.maxRes = Object.fromEntries([['fire', 'Fire'], ['cold', 'Cold'], ['light', 'Lightning'], ['chaos', 'Chaos']].map(([s, k]) => [s, Math.round(capOf(b, k))]).filter(x => x[1] !== 75)); ch.statsAt = ch.level; ch.tune = tuneFrom(b, ch); return true;
}

const nameOf = t => { const L = t.split('\n'); return L[2] && !/^-/.test(L[2]) ? [L[2], L[1] === 'Rarity: Unique'] : null; };
/** Mã vừa dán là của nhân vật nào đang có. Level trong PoE không tụt, và nhân vật cũ còn mặc ít nhất một món cũ. Không chắc thì trả null để thêm nhân vật mới, không ghi đè con nào. */
export function ownerOf(chars, { game, cls, level, worn }, cur) {
  const mine = new Map(Object.values(worn).map(nameOf).filter(Boolean)), like = c => { let own = 0, all = 0; const L = Object.values(c.worn || {}).map(nameOf).filter(Boolean); for (const [n, uni] of L) if (mine.has(n)) { all++; if (!uni) own++; } return own ? 1 + own : all >= 0.6 * Math.max(1, Math.min(L.length, mine.size)) ? 1 : 0; };
  const C = chars.filter(c => c.game === game && (!cls || c.cls === cls)), old = C.filter(c => c.code && level >= c.level - 3).map(c => [like(c), c === cur, c]).filter(x => x[0]).sort((a, b) => b[0] - a[0] || b[1] - a[1])[0]; if (old) return old[2];
  const blank = C.filter(c => !c.code); return blank.find(c => c === cur) || blank[0] || null;
}
