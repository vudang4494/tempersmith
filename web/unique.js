// Đồ Unique: mặc thử từng món đang có người bán lên đúng nhân vật này, trong Path of Building thật.
import { broken, gain, polish } from './plan.js';
import { uses } from './quality.js';

const ELE = ['Fire', 'Cold', 'Lightning', 'Chaos'], plain = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter(Boolean);
/** Giá của món: biến thể trùng tên thì lấy giá của nó, không thì giá rẻ nhất và đánh dấu chưa chắc. */
export function priceOf(table, name, base, variant) {
  const e = table[`${name}, ${base}`]; if (!e) return null; if (!e[2]) return { cost: e[0], n: e[1] }; const V = Object.entries(e[2]); if (variant) { const w = plain(variant), hit = V.find(([k]) => { const p = plain(k); return p.every(x => w.includes(x)) || w.every(x => p.includes(x)); }); if (hit) return { cost: hit[1], n: e[1] }; }
  return { cost: Math.min(...V.map(x => x[1])), n: e[1], guess: true };
}
/* Dòng tự hại mà con số độ trâu không cho thấy: tự gây damage, tự mất Life, tự dính Curse hay hiệu ứng xấu, mất Life Flask. Soạn từ mọi dòng của 1.458 món Unique trong kho. */
const HARM = [/\btake [\d.]+ \w+ Damage per second/i, /Damage taken (?:per second|on Minion Death)/i, /^(?:You )?lose [\d.]+%? (?:of )?(?:your )?(?:maximum )?(?:Life|Energy Shield)\b/i, /\bSacrifice [\d.]+%? (?:of )?(?:your )?(?:maximum )?Life\b/i, /take [\d.]+% of (?:maximum )?Life as/i, /dealing you /i, /\breflect(?:s|ed)?\b.* to you\b/i, /can (?:Chill|Ignite|Shock|Freeze|Poison) you$/i, /^You are (?:Cursed|Chilled|Shocked|Ignited|Poisoned|Blind\b|Blood-Soaked)/i, /^(?!.*cannot).*\binflicts? .* on you\b/i, /^Hits against you are always/i, /increased (?:\w+ )*Damage taken (?:while|when|if|per)/i, /^Every Rage also grants .*Damage Taken/i, /^(?:Cannot|Can't) use Life Flasks/i, /less Life Flask Recovery/i, /Life Recovery other than Flasks cannot/i, /lose all Endurance Charges when Hit/i, /^[\d.]+% increased (?!.*for each).*(?:Ailment|Shock|Chill|Freeze|Ignite|Curses|Stun|Bleed|Poison).* on you\b/i, /Magnitude of Chill (?:inflicted )?on you/i];
export const harmful = lines => lines.filter(l => HARM.some(re => re.test(l)));
/** Mặc vào thì thiếu gì so với bây giờ. */
export function lack(r, b) {
  const o = []; for (const e of ELE) { const n = Math.min(b[`${e}Max`] || 75, b[e]) - r[e]; if (n > 0) o.push([e, Math.ceil(n)]); } for (const a of ['Str', 'Dex', 'Int']) { const n = r[`Req${a}`] - r[a] - Math.max(0, b[`Req${a}`] - b[a]); if (n > 0) o.push([a, Math.ceil(n)]); }
  if (r.Spirit < b.Spirit - Math.max(5, b.Spirit * 0.02)) o.push(['Spirit', Math.ceil(b.Spirit - r.Spirit)]); if (r.EffectiveMovementSpeedMod < b.EffectiveMovementSpeedMod - 1e-6) o.push(['Speed', Math.round((b.EffectiveMovementSpeedMod - r.EffectiveMovementSpeedMod) * 100)]); return o;
}
/* Món làm chạy chậm đi tới 5% vẫn tính là mặc được, chỉ ghi chú */
/** table: giá theo "Tên, Base". max: giá cao nhất còn xét. tick(xong, tổng) trả false thì dừng. */
export async function uniques(ask, info, base, table, P, { max = Infinity, tick = () => {} } = {}) {
  const names = [...new Set(Object.entries(table).filter(([, e]) => e[0] <= max).map(([k]) => k.slice(0, k.lastIndexOf(', '))))], L = [], worn = new Set(Object.values(info.gear).filter(g => /^(UNIQUE|RELIC)$/.test(g.rarity)).map(g => g.name.split(',')[0]));
  const all = names.length * 2; for (let i = 0; i < names.length; i += 12) { L.push(...await ask('uniques', { names: names.slice(i, i + 12) })); if (tick(Math.min(names.length, i + 12) / 2, all) === false) return null; }
  const jobs = []; for (const u of L) { if (worn.has(u.name)) continue; for (const v of (u.variants || [{ i: null, name: null }]).slice(0, 10)) { const p = priceOf(table, u.name, u.base, v.name); if (!p || p.cost > max) continue; for (const slot of u.slots) jobs.push({ u, p, v, try: { slot, unique: u.key, ...(v.i && { variant: v.i }) } }); } }
  const top = new Map(); for (let i = 0; i < jobs.length; i += 6) {
    const B = jobs.slice(i, i + 6), R = await ask('try', { list: B.map(j => j.try) }); B.forEach((j, n) => { const r = R[n]; if (r.error) return; const g = gain(r, base, 0.35), miss = lack(r, base), slow = miss.find(m => m[0] === 'Speed')?.[1] || 0, bad = broken(slow <= 5 ? { ...r, EffectiveMovementSpeedMod: base.EffectiveMovementSpeedMod } : r, base); if (!(g.dmg > 0.01 || g.tough > 0.01)) return; const k = `${j.u.name}|${bad ? 1 : 0}`, was = top.get(k); if (was && was.sum >= g.sum) return;
      const q = polish(j.try.slot, { type: j.u.type }), dress = /Ring|Amulet|Belt|Quiver/.test(j.u.type) ? 0 : uses(0, 80, true) * (P[q] ?? 0); top.set(k, { key: j.u.key, name: j.u.name, base: j.u.base, slot: j.try.slot, level: j.u.level, cost: j.p.cost + dress, n: j.p.n, ...(j.p.guess && { guess: true }), ...(j.v.name && { variant: j.v.i, vname: j.v.name }), dmg: g.dmg, tough: g.tough, sum: g.sum, ...(slow && { slow }), ...(base.heal > 0 && r.heal < base.heal * 0.85 && { heal: r.heal / base.heal - 1 }), ...(bad && { bad, lack: slow <= 5 ? miss.filter(m => m[0] !== 'Speed') : miss }) }); });
    if (tick(names.length + Math.min(jobs.length, i + 6) / jobs.length * names.length, all) === false) return null;
  }
  const mix = w => x => w * x.dmg + (1 - w) * x.tough, keep = new Set(), S = [...top.values()]; for (const bad of [false, true]) for (const w of [0.15, 0.35, 0.65]) S.filter(x => !!x.bad === bad && mix(w)(x) > 0.01).sort((a, b) => mix(w)(b) - mix(w)(a)).slice(0, bad ? 8 : 30).forEach(x => keep.add(x));
  const list = [...keep], T = []; for (let i = 0; i < list.length; i += 10) T.push(...await ask('reads', { list: list.slice(i, i + 10).map(x => ({ unique: x.key, variant: x.variant, slot: x.slot })) })); list.forEach((x, i) => { x.lines = T[i].lines.map(l => l.t); const d = T[i].lines.filter(l => l.deaf).map(l => l.t); if (d.length) x.deaf = d; if (T[i].corrupted) x.corrupted = true; const w = harmful(x.lines); if (w.length) x.harm = w; });
  return { list, names: names.length, tried: jobs.length };
}
