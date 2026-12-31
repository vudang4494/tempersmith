// Build có nhiều mốc (loadout của Path of Building: mỗi mốc một cây, một bộ gem, một bộ đồ). Đọc các mốc, chuyển mốc, và so hai mốc với nhau. Không có giao diện.
import { decode } from './pob.js';

const XML = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }, plain = s => s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (a, d, x, n) => d ? String.fromCodePoint(+d) : x ? String.fromCodePoint(parseInt(x, 16)) : XML[n] ?? a);
const attrs = s => Object.fromEntries([...(s || '').matchAll(/([\w:]+)="([^"]*)"/g)].map(m => [m[1], plain(m[2])]));
const tags = (xml, name) => [...xml.matchAll(new RegExp(`<${name}(\\s[^>]*?)?(?:/>|>([^]*?)</${name}>)`, 'g'))].map(m => ({ a: attrs(m[1]), in: m[2] || '' }));
const ids = s => (s || '').split(',').map(Number).filter(n => n > 0), ATT = { strNodes: 'Str', dexNodes: 'Dex', intNodes: 'Int' };
const name = t => (t || '').replace(/\^(?:x[\da-f]{6}|\d)/gi, '').trim(), marks = t => [...(t || '').matchAll(/\{([\w,]+)\}/g)].flatMap(m => m[1].split(','));
/** Level của một mốc: ghi trong tên ("Level 75", "lv 60-75" thì lấy số đầu), không thì null. */
export const levelIn = t => { const m = /(?:level|lvl?|cấp)\.?\s*(\d{1,3})/i.exec(t || '') || /^\D{0,3}(\d{1,3})(?=\D|$)/.exec(t || ''); const n = m ? +m[1] : 0; return n >= 1 && n <= 100 ? n : null; };
/** Bộ gem, bộ đồ, bộ cấu hình đi cùng một cây: cùng tên, cùng ký hiệu {1}, hoặc cả build chỉ có một bộ. */
const mate = (L, t) => { if (L.length < 2) return L[0]?.a.id ?? null; const k = marks(t); return (L.find(x => name(x.a.title) === name(t)) || k.length && L.find(x => marks(x.a.title).some(m => k.includes(m))))?.a.id ?? null; };
/** Các mốc của build: [{ name, level, spec, skill, item, cfg }] và mốc đang mở. Chỉ có một cây thì không coi là có mốc. */
export function stagesOf(xml) {
  const S = tags(xml, 'Spec'), at = (+/<Tree\b[^>]*?activeSpec="(\d+)"/.exec(xml)?.[1] || 1) - 1; if (S.length < 2) return { list: [], at: 0 };
  const K = tags(/<Skills\b[^>]*>([^]*?)<\/Skills>/.exec(xml)?.[1] || '', 'SkillSet'), I = tags(/<Items\b[^>]*>([^]*?)<\/Items>/.exec(xml)?.[1] || '', 'ItemSet'), C = tags(/<Config\b[^>]*>([^]*?)<\/Config>/.exec(xml)?.[1] || '', 'ConfigSet');
  return { at: Math.min(at, S.length - 1), list: S.map((s, i) => { const t = s.a.title || ''; return { name: name(t).replace(/\s*\{[\w,]+\}\s*/g, ' ').trim() || String(i + 1), level: levelIn(name(t)), spec: i + 1, skill: mate(K, t), item: mate(I, t), cfg: mate(C, t) }; }) };
}
const set = (xml, tag, key, v) => v == null ? xml : xml.replace(new RegExp(`<${tag}\\b[^>]*>`), t => new RegExp(`\\s${key}="`).test(t) ? t.replace(new RegExp(`(\\s${key}=")[^"]*`), `$1${v}`) : t.replace(/^<\w+/, `$& ${key}="${v}"`));
/** Chuyển build sang mốc x: đổi cây, bộ gem, bộ đồ, bộ cấu hình và level ngay trong XML, để Path of Building mở lại từ đầu đúng mốc đó. */
export function pickStage(xml, x) { let o = set(xml, 'Tree', 'activeSpec', x.spec); o = set(o, 'Skills', 'activeSkillSet', x.skill); o = set(o, 'Items', 'activeItemSet', x.item); o = set(o, 'Config', 'activeConfigSet', x.cfg); return x.level ? set(o, 'Build', 'level', x.level) : o; }
/** Điểm passive của một cây trong mã: chung, riêng từng weapon set, và điểm thuộc tính đã chọn gì. */
export function pointsOf(xml, spec = null) {
  const at = spec ?? +(/<Tree\b[^>]*?activeSpec="(\d+)"/.exec(xml)?.[1] || 1), s = tags(xml, 'Spec')[at - 1]; if (!s) return { all: [], set: new Map(), att: new Map() };
  const w = new Map(); for (const k of [1, 2, 3]) for (const i of ids(tags(s.in, `WeaponSet${k}`)[0]?.a.nodes)) w.set(i, k); const att = new Map(); for (const o of tags(s.in, 'AttributeOverride')) for (const [k, v] of Object.entries(ATT)) for (const i of ids(o.a[k])) att.set(i, v);
  return { all: [...new Set([...ids(s.a.nodes), ...w.keys()])].filter(i => i < 65536), set: w, att };
}
/** Lời người làm build ghi: phần viết riêng cho app (có ngôn ngữ, có mốc) và ô Notes của Path of Building. */
export function wordsOf(xml) {
  const G = tags(xml, 'Guide').map(g => ({ lang: g.a.lang || 'en', stage: g.a.stage || '', text: plain(g.in).trim() })).filter(g => g.text), n = /<Notes>([^]*?)<\/Notes>/.exec(xml)?.[1] || '';
  return { guide: G.slice(0, 60), notes: plain(n).replace(/\^(?:x[\da-f]{6}|\d)/gi, '').replace(/\r/g, '').trim().slice(0, 12000) };
}
/** Phần viết riêng cho app, đúng mốc và đúng ngôn ngữ; không có tiếng đang dùng thì lấy tiếng còn lại. */
export const guideFor = (W, stage, lang) => { const L = (W?.guide || []).filter(g => !g.stage || g.stage === stage), own = L.filter(g => g.lang === lang); return (own.length ? own : L).sort((a, b) => !a.stage - !b.stage).map(g => g.text); };

/** Đường từ cây này sang cây kia, chia thành từng bước như người chơi bấm: mỗi bước đi tới một điểm lớn gần nhất, chỉ qua những điểm có trong cây đích.
 *  map: bản đồ của Path of Building [[id, x, y, loại, đang có, [nối]]]; names: Map id -> { n, sd, k, asc }. */
export function leap(from, to, map, names) {
  const gift = i => !!names?.get(i)?.quest; /* phần thưởng nhiệm vụ: tự có, không phải bấm */
  const root = new Set(map.start || []), doors = map.nodes.filter(q => q[5].some(j => root.has(j))).map(q => q[0]), links = i => root.has(i) ? doors : by.get(i)?.[5] || []; /* chỗ xuất phát của class không phải một điểm nên không có trong bản đồ */ const by = new Map(map.nodes.map(q => [q[0], q])), have = new Set([...from.all, ...(map.start || [])]), goal = new Set(to.all), miss = new Set(to.all.filter(i => !have.has(i) && by.has(i) && !gift(i))), gone = from.all.filter(i => !goal.has(i) && by.has(i) && !gift(i)), out = [];
  const node = i => { const q = by.get(i), n = names?.get(i) || {}, a = to.att.get(i) || from.att.get(i); return { i, x: q[1], y: q[2], k: q[3], name: a ? { Str: '+5 Strength', Dex: '+5 Dexterity', Int: '+5 Intelligence' }[a] : n.n || '', sd: a ? [] : n.sd || [], set: to.set.get(i) || null, ...(a && { attr: { Str: 'Strength', Dex: 'Dexterity', Int: 'Intelligence' }[a] }) }; };
  const near = () => { const seen = new Map(), Q = []; for (const i of have) if (goal.has(i) || (map.start || []).includes(i)) { seen.set(i, null); Q.push(i); } let small = null; for (let h = 0; h < Q.length; h++) { const i = Q[h]; if (miss.has(i)) { if (by.get(i)[3] !== 's') return [i, seen]; small ??= i; } for (const j of links(i)) if (!seen.has(j) && (miss.has(j) || have.has(j) && goal.has(j))) { seen.set(j, i); Q.push(j); } } return small == null ? null : [[...seen.keys()].filter(i => miss.has(i)).pop(), seen]; };
  for (let r = near(); r; r = near()) { const [t, seen] = r, path = []; for (let i = t; i != null && !have.has(i); i = seen.get(i)) path.unshift(i); if (!path.length) break; for (const i of path) { have.add(i); miss.delete(i); } out.push({ goal: node(t), add: path.map(node), drop: [], dmg: 0, tough: 0 }); }
  /* Điểm không nối được (ổ jewel nhảy xa, điểm khắc) vẫn phải kể ra */
  if (miss.size) { const L = [...miss].map(node); out.push({ goal: L.find(q => q.k !== 's') || L[0], add: L, drop: [], dmg: 0, tough: 0, loose: true }); }
  if (gone.length) { const L = gone.map(node); /* vài điểm thì bỏ ngay ở bước đầu, nhiều thì thành một bước riêng ở cuối */ if (out.length && gone.length <= 6) out[0].drop = L; else out.push({ goal: L.find(q => q.k !== 's') || L[0], add: [], drop: L, dmg: 0, tough: 0 }); }
  return out;
}
/** Mốc hợp với level này: mốc cao nhất đã tới, chưa tới mốc nào thì mốc đầu. */
export const stageAt = (L, level) => { const K = L.map((x, i) => [x.level, i]).filter(x => x[0]); if (!K.length) return 0; const ok = K.filter(x => x[0] <= level); return (ok.length ? ok[ok.length - 1] : K[0])[1]; };
/** XML của một mã, giữ lại bản vừa mở để không phải giải nén nhiều lần. */
let last = { code: '', xml: '' };
export async function xmlFrom(code) { if (last.code === code) return last.xml; const xml = /<PathOfBuilding/.test(code) ? code : await decode(code); last = { code, xml }; return xml; }
