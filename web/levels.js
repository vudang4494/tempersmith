// "+Level kỹ năng": mỗi +1 level đáng bao nhiêu damage với đúng nhân vật này, ô nào còn lên được, tới mức nào và craft hết bao nhiêu.
// Ô nào có dòng này là đọc từ pool mod thật của base, không ghi cứng: ở PoE2 nhẫn, belt, áo, giày Rare thường không bao giờ ra (dòng đó chỉ có trên đồ sinh ra từ Genesis Tree).
import { fam } from './families.js';
export const LEVEL = /^\+[\d(][\d()-]* to Level of (?:all|Socketed) .*(?:Skills|Gems)$/;
const much = l => Math.max(...[.../^\+[\d()-]+/.exec(l)[0].matchAll(/\d+/g)].map(m => +m[0])), what = l => l.replace(/^\+[\d()-]+ /, ''), ln = (a, b) => a > 0 && b > 0 ? Math.log(a / b) : 0;
/** Các dòng explicit của món, bỏ dấu của Path of Building. */
export function explicit(raw) { const L = raw.replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean), i = L.findIndex(l => l.startsWith('Implicits:')); return i < 0 ? [] : L.slice(i + 1 + +L[i].slice(10)).filter(l => !/\{(?:rune|enchant)\}/.test(l)).map(l => l.replace(/\{[^}]*\}/g, '')); }
/** Các dòng +level ra được trên base này với nhân vật này: { f, tiers } bậc cao trước. */
export function lines(game, base, level) {
  const top = Math.min(game.id === 'poe2' ? 82 : 86, level + 3), F = new Map(); for (const e of game.pool(base)) if (!e.d && e.w > 0 && e.m.x.length === 1 && LEVEL.test(e.m.x[0]) && e.l <= top && Math.floor(e.l * 0.8) <= level) { if (!F.has(e.f)) F.set(e.f, []); F.get(e.f).push(e); }
  return [...F].map(([f, L]) => ({ f, tiers: L.sort((a, b) => a.T - b.T) }));
}
/** Dòng +level đang có trên món mà không đi cùng được với dòng e: muốn dòng này thì mất dòng kia. */
const rivals = (game, b, own, e) => own.filter(l => what(l) !== what(e.m.x[0]) && game.pool(b).some(x => !x.d && x.m.x.length === 1 && LEVEL.test(x.m.x[0]) && what(x.m.x[0]) === what(l) && fam(x).some(f => fam(e).includes(f))));
/** price(base, want, ilvl tối đa): tiền craft trung bình để ra riêng dòng đó, hoặc null. */
export async function levels(ask, info, game, base, price) {
  const main = info.skills.find(s => s.i === info.main), k = main ? main.gems.findIndex(g => !g.support && g.id) : -1, gem = main?.gems[k]; if (!gem || !(base.dps > 0)) return null;
  const at = { group: main.i, index: k + 1, gem: gem.id, quality: gem.quality || 0 }, S = [], never = [], alien = [];
  for (const [slot, g] of Object.entries(info.gear)) { const b = game.byName.get(g.base); if (!b) continue; const F = lines(game, b, info.level); if (!F.length) { never.push(slot); continue; } S.push({ slot, g, b, F, own: explicit(g.raw || '').filter(l => LEVEL.test(l)) }); }
  const J = [{ ...at, level: gem.level + 1 }, at, ...S.flatMap(s => s.F.map(x => ({ slot: s.slot, lines: [`+1 ${what(x.tiers[0].m.x[0])}`] })))], R = await ask('try', { list: J, fast: true }); let i = 2; const one = R[0].error ? 0 : ln(R[0].dps, base.dps), grown = R[1].error ? 0 : ln(R[1].dps, base.dps), rows = [];
  for (const s of S) { let best = null; for (const x of s.F) { const r = R[i++], v = r.error ? 0 : ln(r.dps, base.dps), n = much(x.tiers[0].m.x[0]); if (v > 0.003 && (!best || v * n > best.v * best.n)) best = { x, v, n }; } if (!best) { alien.push(s.slot); continue; } // có dòng +level nhưng không phải loại skill này
    const e = best.x.tiers[0], w = what(e.m.x[0]), same = s.own.find(l => what(l) === w), other = rivals(game, s.b, s.own, e), have = same ? much(same) : 0; rows.push({ slot: s.slot, base: s.b.n, cls: s.b.c, line: w, have, to: best.n, f: e.f, T: e.T, id: e.m.i, each: best.v, other, uniq: /^(UNIQUE|RELIC)$/.test(s.g.rarity) ? s.g.name : null, b: s.b }); }
  const up = rows.filter(r => r.to > r.have), Q = up.length ? await ask('try', { list: up.map(r => ({ slot: r.slot, lines: [`+${r.to - r.have} ${r.line}`, ...r.other.map(l => `-${much(l)} ${what(l)}`)] })), fast: true }) : []; // hai dòng +level không nằm chung một món, nên dòng cũ mất đi
  up.forEach((r, k) => { r.gain = Q[k].error ? 0 : ln(Q[k].dps, base.dps); r.cost = price(r.b, [{ f: r.f, T: r.T }]); }); for (const r of rows) delete r.b;
  return { name: main.name, level: gem.level, one, grown, rows: rows.sort((a, b) => (b.gain || 0) - (a.gain || 0)), never, alien };
}
