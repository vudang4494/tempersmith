// Món Rare này khó kiếm tới mức nào. Không tính bằng điểm tự chế: so với đồ Rare mà người chơi Hardcore đang mặc thật.
// Độ khó của một dòng là -log10 tỉ lệ ra đúng dòng đó, từ bậc đó trở lên, trong số các dòng cùng bên của base. Độ khó của món là tổng các dòng.
import { fam } from './families.js';
import { ranges, template } from './keys.js';

/** Đồ Rare của 30 nhân vật league HC Conquerors of Wraeclast, level 65 tới 97 (poe.ninja, 29/12/2026, 254 món): độ khó ở mức giữa, 75%, 90% và món khó nhất của từng ô. Cả 30 người chơi Earthshatter, nên vũ khí và khiên chỉ là so gần đúng. */
export const REAL = { 'Weapon 1': [8.75, 9.83, 10.53, 13.17], 'Weapon 2': [7.8, 8.52, 9.08, 9.2], Helmet: [7.93, 8.46, 9.76, 10.29], 'Body Armour': [7.27, 7.88, 8.81, 8.94], Gloves: [9.3, 10.03, 10.45, 12.28], Boots: [7.63, 8.41, 8.92, 9.86], Amulet: [8.43, 9.58, 10.87, 12.29], Ring: [8.7, 9.66, 10.46, 11.74], Belt: [7.66, 8.69, 9.27, 9.92] };
/** Số dòng ở hai bậc cao nhất trên một món của họ: ở mức giữa, 75%, 90%. */
export const TOPS = [2, 3, 4];
const within = (line, x, slack) => { const v = ranges(line), r = ranges(x); return v.length === r.length && v.every(([n], i) => { const a = Math.min(...r[i].map(Math.abs)), b = Math.max(...r[i].map(Math.abs)); return Math.abs(n) >= a * (1 - slack) - 1e-6 && Math.abs(n) <= b * (1 + slack) + 1e-6; }); };
/** Ghép các dòng trên món với dòng và bậc trong pool. Quality của trang sức làm số lớn hơn bậc cao nhất, nên lượt cuối nới 26%. */
export function linesOn(game, base, lines) {
  const P = game.pool(base).filter(e => !e.d && e.w > 0), C = [...P.filter(e => e.m.x.length > 1), ...P.filter(e => e.m.x.length === 1)], left = [...lines], got = [];
  for (const slack of [0, 0.02, 0.26]) for (const e of C) { if (e.m.x.length > left.length || got.some(o => o.f === e.f)) continue; const at = []; for (const x of e.m.x) { const i = left.findIndex((l, k) => !at.includes(k) && template(l) === template(x) && within(l, x, e.m.x.length > 1 ? Math.min(slack, 0.02) : slack)); if (i < 0) break; at.push(i); } if (at.length < e.m.x.length) continue; got.push(e); for (const i of at.sort((a, b) => b - a)) left.splice(i, 1); }
  return { got, left };
}
export function odds(game, base, e) { const P = game.pool(base).filter(x => !x.d && x.w > 0 && x.s === e.s), all = P.reduce((a, x) => a + x.w, 0), hit = P.filter(x => x.f === e.f && x.T <= e.T).reduce((a, x) => a + x.w, 0); return hit / all; }
/** Hai dòng trên món thuộc cùng một nhóm: game không bao giờ cho ra. Trả về cặp đầu tiên, hoặc null. Cùng một câu có khi đến từ nhiều nguồn khác nhóm, nên chỉ kết luận khi mọi khả năng đều vướng. */
export function impossible(game, base, got) {
  const kin = got.map(e => game.pool(base).filter(x => !x.d && x.w > 0 && x.m.x.join('|') === e.m.x.join('|'))), hit = (a, b) => a.every(x => b.every(y => fam(x).some(f => fam(y).includes(f)))); for (let i = 0; i < got.length; i++) for (let j = i + 1; j < got.length; j++) if (hit(kin[i], kin[j])) return [got[i], got[j]]; return null;
}
/** { at: 'easy' | 'good' | 'rare' | 'wild' | 'never', sum, tops, hardest }. Xét cả độ khó tổng lẫn số dòng bậc cao, lấy bên khó hơn. null: không đủ căn cứ để nói (PoE1, hoặc đọc không hết dòng). lines: chỉ dòng explicit. */
export function scarce(game, slot, base, lines) {
  const M = linesOn(game, base, lines), no = impossible(game, base, M.got); if (no) return { at: 'never', pair: no }; const ref = REAL[slot.replace(/^Ring \d$/, 'Ring')]; if (game.id !== 'poe2' || !ref || M.got.length < 2) return null;
  const L = M.got.map(e => ({ e, h: -Math.log10(odds(game, base, e)) })).sort((a, b) => b.h - a.h), sum = L.reduce((a, x) => a + x.h, 0), tops = M.got.filter(e => e.T <= 2 && e.nT >= 4).length, step = (v, R) => R.findIndex(x => v <= x + 1e-6) + 1 || 4; return { at: LEVELS[Math.max(step(sum, ref.slice(0, 3)), step(tops, TOPS)) - 1], sum, tops, hardest: L[0] };
}
/** Đồ Rare đang đeo trong một mã Path of Building (XML): chỉ dòng explicit, không lấy implicit, rune hay dòng khắc. Bỏ jewel, flask, charm. */
export function worn(xml) {
  const un = s => s.replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'), I = new Map([...xml.matchAll(/<Item id="(\d+)"[^>]*>([\s\S]*?)<\/Item>/g)].map(m => [m[1], m[2]])), out = [];
  for (const [, t] of xml.matchAll(/<Slot ([^>]*)\/>/g)) { const a = Object.fromEntries([...t.matchAll(/(\w+)="([^"]*)"/g)].map(q => [q[1], q[2]])), r = I.get(a.itemId); if (!r || !/Rarity: RARE/.test(r) || !/^(?:Weapon [12]|Helmet|Body Armour|Gloves|Boots|Amulet|Ring [12]|Belt)$/.test(a.name)) continue; const L = un(r.replace(/<ModRange[^>]*\/>/g, '')).split('\n').map(l => l.trim()).filter(Boolean), i = L.findIndex(l => l.startsWith('Implicits:')); if (i < 0) continue; out.push({ slot: a.name, base: L[L.findIndex(l => l.startsWith('Rarity')) + 2], infl: L.some(l => /^(?:Shaper|Elder|Crusader|Warlord|Hunter|Redeemer) Item$/.test(l)), lines: L.slice(i + 1 + +L[i].slice(10)).filter(l => !/\{(?:rune|enchant|crafted)\}/.test(l)).map(l => l.replace(/\{[^}]*\}/g, '')) }); } return out;
}
/** Độ khó kiếm của mọi món Rare trong một build: { slot: { at, pair… } }. Đồ có influence dùng pool khác nên không chấm. */
export const survey = (game, xml) => Object.fromEntries(worn(xml).map(x => [x.slot, x.infl ? null : game.byName.has(x.base) ? scarce(game, x.slot, game.byName.get(x.base), x.lines) : null]).filter(x => x[1]));
export const LEVELS = ['easy', 'good', 'rare', 'wild'];
/** Đếm: [dễ kiếm, đồ tốt, khó kiếm, rất hiếm], never: có món không thể tồn tại. */
export const totals = S => { const L = Object.values(S); return { rr: LEVELS.map(k => L.filter(x => x.at === k).length), never: L.some(x => x.at === 'never') }; };
