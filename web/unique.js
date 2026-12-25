// Đồ Unique: mặc thử từng món đang có người bán lên đúng nhân vật này, trong Path of Building thật.
import { broken, gain, polish, relink, sides, vector } from './plan.js';
import { keyOf } from './prior.js';
import { uses } from './quality.js';

const ELE = ['Fire', 'Cold', 'Lightning', 'Chaos'], plain = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter(Boolean);
/** Giá của món: biến thể trùng tên thì lấy giá của nó, không thì giá rẻ nhất và đánh dấu chưa chắc. */
/* Bảng giá gộp mọi bản của một món vào một giá: đó là giá của bản rẻ nhất, nên đánh dấu guess */
export function priceOf(table, name, base, variant) {
  const e = table[`${name}, ${base}`]; if (!e) return null; const linked = e[3] && { linked: e[3] }; if (!e[2]) return { cost: e[0], n: e[1], ...(variant && { guess: true }), ...linked }; const V = Object.entries(e[2]); if (variant) { const w = plain(variant), hit = V.find(([k]) => { const p = plain(k); return p.every(x => w.includes(x)) || w.every(x => p.includes(x)); }); if (hit) return { cost: hit[1], n: e[1], ...linked }; }
  return { cost: Math.min(...V.map(x => x[1])), n: e[1], guess: true, ...linked };
}
/* Dòng tự hại mà con số độ trâu không cho thấy: tự gây damage, tự mất Life, tự dính Curse hay hiệu ứng xấu, mất Life Flask. Soạn từ mọi dòng của 1.458 món Unique trong kho. */
const HARM = [/\btake [\d.]+ \w+ Damage per second/i, /Damage taken (?:per second|on Minion Death)/i, /^(?:You )?lose [\d.]+%? (?:of )?(?:your )?(?:maximum )?(?:Life|Energy Shield)\b/i, /\bSacrifice [\d.]+%? (?:of )?(?:your )?(?:maximum )?Life\b/i, /take [\d.]+% of (?:maximum )?Life as/i, /dealing you /i, /\breflect(?:s|ed)?\b.* to you\b/i, /can (?:Chill|Ignite|Shock|Freeze|Poison) you$/i, /^You are (?:Cursed|Chilled|Shocked|Ignited|Poisoned|Blind\b|Blood-Soaked)/i, /^(?!.*cannot).*\binflicts? .* on you\b/i, /^Hits against you are always/i, /increased (?:\w+ )*Damage taken (?:while|when|if|per)/i, /^Every Rage also grants .*Damage Taken/i, /^(?:Cannot|Can't) use Life Flasks/i, /less Life Flask Recovery/i, /Life Recovery other than Flasks cannot/i, /lose all Endurance Charges when Hit/i, /^[\d.]+% increased (?!.*for each).*(?:Ailment|Shock|Chill|Freeze|Ignite|Curses|Stun|Bleed|Poison).* on you\b/i, /Magnitude of Chill (?:inflicted )?on you/i];
/* PoE1: gem cắm ngay trong món đồ. Path of Building không trừ gì khi món mới thiếu lỗ, hay khi nó ép gem trong đó thành Trap, Totem, Blasphemy hoặc chỉ chạy lúc chết. */
const FORCE = /^Socketed (?:Gems|Spells) are Supported by Level [\d.]+ (Cast on Death|Cast when Stunned|Cast when Damage Taken|Trap|Spell Totem|Crab Totem|Blasphemy|Blastchain Mine)(?: Support)?$/i, ROOM = { 'Body Armour': 6, Helmet: 4, Gloves: 4, Boots: 4, 'Weapon 1': 3, 'Weapon 2': 3 };
/** Gem đang cắm ở ô này bị gì khi thay món: { room, n } thiếu lỗ, { by } bị ép đổi cách dùng, null là không sao. Mã không ghi gem nằm ở ô nào thì coi như ô nào cũng đang cắm. */
export function gemsLost(lines, slot, info) {
  if (!ROOM[slot]) return null; const S = info.skills || [], known = S.some(s => s.slot), here = S.filter(s => s.slot === slot), n = here.reduce((a, s) => a + s.gems.length, 0); if (known && !n) return null; const names = here.map(s => s.name);
  for (const l of lines) { const m = /^Has (no|\d) Sockets?$/i.exec(l.trim()), room = m && (+m[1] || 0); if (m && (known ? n > room : room < ROOM[slot])) return { room, ...(known && { n }), names }; }
  const by = lines.map(l => FORCE.exec(l.trim())?.[1]).find(Boolean); return by && !(known && here.every(s => s.i === info.main)) ? { by, names } : null;
}
/* Dòng cấm: Path of Building thường không trừ gì, người chơi phải tự biết trước khi mua */
const BAN = /^(?:You |Your Minions |Minions )?(?:cannot|can't|can only|deal no|have no)\b(?! be\b)/i, FINE = /Crab|\broll\b|sockets?\b|Penalty|cannot Die|Intangibility|Knock/i;
export const banned = lines => lines.filter(l => BAN.test(l) && !FINE.test(l));
export const harmful = lines => lines.filter(l => HARM.some(re => re.test(l)));
/** Độ trâu của minion nặng bằng một phần tư độ trâu của người chơi, như ở mục Cây passive [giả định] */
export const MOB = 0.25;
export const worth = (x, w) => w * x.dmg + (1 - w) * x.tough + MOB * (x.mob || 0);
/** Mặc vào thì thiếu gì so với bây giờ. */
export function lack(r, b) {
  const o = []; for (const e of ELE) { const n = Math.min(b[`${e}Max`] || 75, b[e]) - r[e]; if (n > 0) o.push([e, Math.ceil(n)]); } for (const a of ['Str', 'Dex', 'Int']) { const n = r[`Req${a}`] - r[a] - Math.max(0, b[`Req${a}`] - b[a]); if (n > 0) o.push([a, Math.ceil(n)]); }
  if (r.Spirit < b.Spirit - Math.max(5, b.Spirit * 0.02)) o.push(['Spirit', Math.ceil(b.Spirit - r.Spirit)]); if (r.EffectiveMovementSpeedMod < b.EffectiveMovementSpeedMod - 1e-6) o.push(['Speed', Math.round((b.EffectiveMovementSpeedMod - r.EffectiveMovementSpeedMod) * 100)]); return o;
}
/* Món làm chạy chậm đi tới 5% vẫn tính là mặc được, chỉ ghi chú */
/** Mọi lần mặc thử: từng món, từng bản, từng ô. */
export function jobsOf(L, worn, table, max) { const jobs = []; for (const u of L) { if (worn.has(u.name)) continue; for (const v of (u.variants || [{ i: null, name: null }]).slice(0, 10)) { const p = priceOf(table, u.name, u.base, v.name); if (!p || p.cost > max) continue; for (const slot of u.slots) jobs.push({ u, p, v, try: { slot, unique: u.key, ...(v.i && { variant: v.i }) } }); } } return jobs; }
/** table: giá theo "Tên, Base". max: giá cao nhất còn xét. tick(xong, tổng) trả false thì dừng. */
/** only: chỉ thử các lần mặc này (tập khoá của prior.js). rank(khoá): món hứa hẹn thử trước. */
export async function uniques(ask, info, base, table, P, { max = Infinity, tick = () => {}, only = null, rank = null } = {}) {
  const chosen = only && new Set([...only].map(k => k.split('|')[1])), names = [...new Set(Object.entries(table).filter(([, e]) => e[0] <= max).map(([k]) => k.slice(0, k.lastIndexOf(', '))))].filter(n => !chosen || chosen.has(n)), L = [], worn = new Set(Object.values(info.gear).filter(g => /^(UNIQUE|RELIC)$/.test(g.rarity)).map(g => g.name.split(',')[0]));
  const all = names.length * 2, wide = ask.n || 1; for (let i = 0; i < names.length; i += 12 * wide) { L.push(...await ask('uniques', { names: names.slice(i, i + 12 * wide) })); if (tick(Math.min(names.length, i + 12 * wide) / 2, all) === false) return null; }
  let jobs = jobsOf(L, worn, table, max); if (only) jobs = jobs.filter(j => only.has(keyOf(j))); if (rank) { const v = new Map(jobs.map(j => [j, rank(keyOf(j))])); jobs.sort((a, b) => v.get(b) - v.get(a)); }
  const top = new Map(); for (let i = 0; i < jobs.length; i += 6 * wide) {
    const B = jobs.slice(i, i + 6 * wide), R = await ask('try', { list: B.map(j => j.try) }); B.forEach((j, n) => { const r = R[n]; if (r.error) return; const g = gain(r, base, 0.35), miss = lack(r, base), slow = miss.find(m => m[0] === 'Speed')?.[1] || 0, bad = broken(slow <= 5 ? { ...r, EffectiveMovementSpeedMod: base.EffectiveMovementSpeedMod } : r, base); const mob = base.mob > 0 && r.mob > 0 ? Math.log(r.mob / base.mob) : 0; g.sum += MOB * mob; if (!(g.dmg > 0.01 || g.tough > 0.01 || mob > 0.05)) return; const k = `${j.u.name}|${bad ? 1 : 0}`, was = top.get(k); if (was && was.sum >= g.sum) return;
      const q = polish(j.try.slot, { type: j.u.type }), dress = /Ring|Amulet|Belt|Quiver/.test(j.u.type) ? 0 : uses(0, 80, true) * (P[q] ?? 0), link = relink(info, j.try.slot, P), have = link && j.p.linked?.[link.n], bench = j.p.cost + (link?.cost || 0), ready = have > 0 && have <= bench; top.set(k, { key: j.u.key, name: j.u.name, base: j.u.base, slot: j.try.slot, level: j.u.level, cost: (ready ? have : bench) + dress, n: j.p.n, ...(link && { relink: ready ? { n: link.n, ready } : link }), ...(j.p.guess && { guess: true }), ...(j.v.name && { variant: j.v.i, vname: j.v.name }), dmg: g.dmg, tough: g.tough, sum: g.sum, ...vector(r, base), ...(r.drops && { drops: r.drops }), ...(slow && { slow }), ...sides(r, base), ...(bad && { bad, lack: slow <= 5 ? miss.filter(m => m[0] !== 'Speed') : miss }) }); });
    if (tick(names.length + Math.min(jobs.length, i + 6 * wide) / jobs.length * names.length, all) === false) return null;
  }
  const mix = w => x => worth(x, w), keep = new Set(), S = [...top.values()]; for (const bad of [false, true]) for (const w of [0.15, 0.35, 0.65]) S.filter(x => !!x.bad === bad && mix(w)(x) > 0.01).sort((a, b) => mix(w)(b) - mix(w)(a)).slice(0, bad ? 8 : 30).forEach(x => keep.add(x));
  const list = [...keep], T = []; for (let i = 0; i < list.length; i += 10 * wide) T.push(...await ask('reads', { list: list.slice(i, i + 10 * wide).map(x => ({ unique: x.key, variant: x.variant, slot: x.slot })) })); list.forEach((x, i) => { const J = []; for (const l of T[i].lines) { const o = J[J.length - 1]; if (o && /^[a-z]/.test(l.t)) { o.part.push(l.t); o.t += ` ${l.t}`; o.deaf ||= l.deaf; } else J.push({ ...l, part: [l.t] }); } x.lines = J.map(l => l.t); const d = J.filter(l => l.deaf).map(l => l.t); if (d.length) x.deaf = d; if (T[i].corrupted) x.corrupted = true; const w = J.filter(l => harmful([l.t, ...l.part]).length).map(l => l.t); if (w.length) x.harm = w; const q = gemsLost(x.lines, x.slot, info); if (q) { x.gems = q; if (q.room === 0 && x.relink) { if (!x.relink.ready) x.cost -= x.relink.cost; delete x.relink; } } });
  return { list, names: names.length, tried: jobs.length };
}
/* Dòng không đáng tiếc khi mất, và dòng Path of Building tính theo tên món chứ không theo chữ (Kalandra's Touch) */
const VAIN = /fish|^corrupted$|^mirrored$|anointed by|^reflects opposite ring|^historic$|tormented spirits|^maximum quality is/i;
/** Món Unique đang mặc có dòng Path of Building không tính được: giữ lại tên, các dòng đó và giá thị trường, thứ duy nhất nói được món ấy đáng bao nhiêu. */
export function heldBack(gear, table) {
  const r = {}; for (const [slot, it] of Object.entries(gear || {})) { const L = []; for (const l of it.silent || []) if (L.length && /^[a-z]/.test(l)) L[L.length - 1] += ` ${l}`; else if (!VAIN.test(l)) L.push(l); if (!L.length) continue; const p = priceOf(table || {}, it.name, it.base); r[slot] = { name: it.name, lines: L, ...(p?.cost > 0 && { cost: p.cost }) }; } return r;
}
/** Thay món này có thể là lỗ mà con số không cho thấy: món đang mặc bán được hơn hai lần giá món mới, hoặc không ai rao để biết giá. */
export const keepsake = (held, x) => [held[x.slot], held[x.drops]].find(k => k && !(k.cost <= 2 * x.cost)) || null;
/** Ba dòng đáng đọc nhất của một món: dòng được tính vào con số trước, dòng Path of Building không tính được sau cùng. */
export const lead = (x, n = 3) => { const dull = l => x.deaf?.includes(l) || /^requires? |^\d+% increased (?:rarity|light)/i.test(l); return [...x.lines.filter(l => !dull(l)), ...x.lines.filter(dull)].slice(0, n); };
/** Món thay được đưa vào kế hoạch theo ngân sách: Unique mặc được ngay, và món tự craft có giá. Bỏ món có dòng hại, mất nhiều hồi máu hay làm minion yếu đi. */
export function swapsOf(uniq, slots, held = {}) {
  const ok = x => !keepsake(held, x) && !x.bad && !x.harm && !x.gems && !(x.heal < -0.3) && !(x.mob < -0.05) && x.s && x.cost > 0, one = (x, o) => ({ kind: 'swap', place: `w:${x.slot}`, slot: x.slot, cost: x.cost, dmg: x.dmg, tough: x.tough, sum: x.sum, s: x.s, x: x.x, d: x.d, ...(x.drops && { drops: x.drops }), ...(x.relink && { relink: x.relink }), ...(x.slow && { slow: x.slow }), ...(x.heal && { heal: x.heal }), ...(held[x.slot] && { mute: held[x.slot] }), ...o });
  return [...(uniq?.list || []).filter(ok).map(x => one(x, { name: x.name, base: x.base, uniq: true, ...(x.vname && { vname: x.vname }), ...(x.guess && { guess: true }), use: [[x.vname ? `${x.name} (${x.vname})` : x.name, 1]], try: { slot: x.slot, unique: x.key, ...(x.variant && { variant: x.variant }) } })), ...(slots || []).flatMap(r => (r.list || []).filter(x => ok(x) && x.try).map(x => one({ ...x, slot: r.slot }, { name: x.base, base: x.base, ids: x.ids, want: x.want, use: [], try: x.try })))];
}
