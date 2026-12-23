// Chữ cho bộ giải: tên thao tác, lúc nào dùng, vì sao. Dùng chung cho trang Lò rèn, cái đe và thẻ theo dõi.
import { L, S, T, famName, fmt, givesText, h, head, pct, seg, useName } from './common.js';
import { fam } from './families.js';

export const lineName = (F, i) => givesText(F.goal[i].m), and = L => L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} ${T('và', 'and')} ${L[L.length - 1]}`, span = ([a, b]) => a === b ? `${a}` : T(`${a} đến ${b}`, `${a} to ${b}`);
export const helpName = (F, i) => { const e = F.pool.find(q => fam(q).includes(F.helpers[i].f)); return e ? famName(e) : F.helpers[i].f; };
/** "Khi đang Rare, đã có A, chưa có B, kèm 1 prefix và 2 suffix thừa". */
export function whenText(F, w) {
  const short = i => famName(F.goal[i]); if (w.r === 'N') return T('Base trắng', 'White base'); const parts = [w.mixed ? T('Khi đang Magic hoặc Rare', 'While Magic or Rare') : w.r === 'M' ? T('Khi đang Magic', 'While Magic') : T('Khi đang Rare', 'While Rare')];
  if (w.need.length) parts.push(T(`đã có ${and(w.need.map(short))}`, `with ${and(w.need.map(short))}`)); const miss = w.miss.filter(i => !w.stuck.includes(i)); if (miss.length && w.need.length + miss.length + w.stuck.length > 0) parts.push(T(`chưa có ${and(miss.map(short))}`, `missing ${and(miss.map(short))}`));
  if (w.need.length + miss.length + w.stuck.length < F.goal.length) parts.push(T(`đã có ${span(w.hits)} trên ${F.goal.length} dòng cần`, `with ${span(w.hits)} of ${F.goal.length} wanted modifiers`));
  if (w.stuck.length) parts.push(T(`đang vướng dòng cùng nhóm với ${and(w.stuck.map(short))}`, `blocked by a modifier of the same family as ${and(w.stuck.map(short))}`)); if (w.help.length) parts.push(T(`đã có sẵn dòng ${and(w.help.map(i => helpName(F, i)))} để chặn nhóm`, `with a natural ${and(w.help.map(i => helpName(F, i)))} modifier as a blocker`));
  if (w.r === 'R' && w.P[1] + w.S[1] > 0) parts.push(T(`dòng thừa: ${span(w.P)} prefix, ${span(w.S)} suffix`, `spare modifiers: ${span(w.P)} prefix, ${span(w.S)} suffix`)); return `${parts.join(', ')}.`;
}
export const kitText = kit => kit.names.map((n, i) => T(n, kit.en[i]));
export const NB = '\u00a0', big = n => Math.round(n).toLocaleString('en').replace(/,/g, NB), use1 = q => q.a.id === 'base' ? T('Bỏ, lấy base trắng khác', 'Drop it, take another base') : q.a.id === 'scour' ? T('Orb of Scouring, làm lại', 'Orb of Scouring, start over') : useName(q.a.id === 'alt' ? [['Orb of Alteration', 1]] : q.a.use.filter(([n]) => !/Lifeforce$/.test(n) && !(q.a.kit?.ids.length && /Divine|Sacred Orb|Blessed|Exalted|Scouring|^Bench$/.test(n)))), many = n => n < 1.5 ? +n.toFixed(1) : n < 10 ? +n.toFixed(1) : big(n);
export const lifeText = a => `${a.use.filter(([n]) => /Lifeforce$/.test(n)).map(([n, x]) => `${big(x)}${NB}${n}`).join(' + ')}.`;
export function stepOf(F, q, i, g, aim) {
  const a = q.a, add = a.id.startsWith('add:'), title = add ? T(`Harvest: thêm dòng loại ${a.tag}`, `Harvest: add a ${a.tag} modifier`) : use1(q);
  const body = [h('p', null, whenText(F, q.when))];
  if (add) { const K = kitText(a.kit); body.push(h('p', null, K.length ? [T('Craft tạm ở bench trước: ', 'First craft at the bench: '), h('b', null, K.join(', ')), '. '] : '', T('Rồi dùng ', 'Then use '), h('b', null, `"Add a new ${a.tag} modifier and remove another random modifier"`), T(` (${a.use.filter(([n]) => /Lifeforce$/.test(n)).map(([n, x]) => `${big(x)}${NB}${n}`).join(' + ')}).`, ` (${a.use.filter(([n]) => /Lifeforce$/.test(n)).map(([n, x]) => `${x.toLocaleString('en')} ${n}`).join(' + ')}).`), K.length ? T(' Xong thì gỡ dòng craft bằng Orb of Scouring ở bench.', ' Then remove the crafted modifiers at the bench with an Orb of Scouring.') : '')); }
  else if (!/^(scour|base)$/.test(a.id)) body.push(h('p', { className: 'dim' }, `${L([a.vi, a.en])}.`, aim && /^(ex|annul)$/.test(a.id) ? T(` Mục đích là về ${span(aim.P)} prefix và ${span(aim.S)} suffix thừa, lúc craft Harvest lời nhất.`, ` The aim is ${span(aim.P)} spare prefix and ${span(aim.S)} spare suffix, the best shape for the Harvest craft.`) : ''));
  if (/^forge/.test(a.id)) body.push(h('p', { className: 'dim' }, T(`${pct(a.win)} đủ hết các dòng cần.`, `${pct(a.win)} to complete the goal.`)));
  else if (q.hit > 0.004 || q.lose > 0.004) body.push(h('p', { className: 'dim' }, [q.hit > 0.004 && T(`${pct(q.hit)} ra dòng cần`, `${pct(q.hit)} for a wanted modifier`), q.lose > 0.004 && T(`${pct(q.lose)} mất một dòng đang có`, `${pct(q.lose)} to lose one you have`)].filter(Boolean).join(', '), '.')); else if (q.hit > 0) body.push(h('p', { className: 'dim' }, T(`Khoảng 1 trên ${many(1 / q.hit)} lần ra dòng cần.`, `About 1 in ${many(1 / q.hit)} hits a wanted modifier.`)));
  return seg(q.big ? 'hot' : 'raw', i, head(title, T(`${many(q.n)} lần, ${fmt(q.cost, g)}`, `${many(q.n)}×, ${fmt(q.cost, g)}`)), ...body);
}
/** Vì sao đường này hơn: chỉ nói điều thật sự có trong cách vừa tìm được. */
export function reasons(R, g) {
  const out = [], add = R.plan.find(q => q.a.kit && q.cost > R.sol.cost * 0.05), F = R.F;
  if (add) { const k = add.a.kit, w = add.when;
    if (k.block.length) out.push(T(`Dòng "${k.names.find(n => /Cannot roll/.test(n))}" loại các dòng ${k.block.includes('attack') ? 'Attack' : 'Caster'} khỏi pool, nên craft Harvest chỉ còn rất ít kết quả.`, `"${k.names.find(n => /Cannot roll/.test(n))}" takes every ${k.block.includes('attack') ? 'Attack' : 'Caster'} modifier out of the pool, leaving the Harvest craft very few outcomes.`));
    if (k.help.length || w.help.length) { const i = k.help[0] ?? w.help[0]; out.push(T(`Dòng ${helpName(F, i)} chỉ để chiếm chỗ của nhóm mod nặng nhất: có nó rồi thì cả nhóm đó không ra nữa.`, `${helpName(F, i)} is only there to occupy the heaviest modifier family, so nothing from that family can roll.`)); }
    if (w.S[1] + w.P[1] > 0 && !k.lock.P && !k.lock.S) out.push(T('Các dòng thừa đang che cho dòng tốt: Harvest xoá ngẫu nhiên một dòng khác, càng nhiều dòng thừa thì dòng tốt càng khó bị trúng. Cách này rẻ hơn trả tiền khoá cả bên.', 'Spare modifiers shield the good ones: the craft removes another modifier at random, so more spares means less risk. That is cheaper than paying to lock a side.')); }
  const f = R.plan.find(q => /^forge/.test(q.a.id)); if (f) out.push(T('Forgemark thay dòng thừa bằng dòng mới cùng bên mà không đụng tới dòng tốt, nên dùng ở bước cuối.', 'A Forgemark swaps spare modifiers on the same side without touching the good ones, so it goes last.'));
  if (F.ilvl < 82) out.push(T(`Dùng base item level ${F.ilvl}, đừng lấy base cao nhất: item level càng cao thì càng nhiều dòng tranh chỗ. Đổi lại các dòng khác cũng bị giới hạn theo.`, `Use an item level ${F.ilvl} base, not the highest: a higher level only adds competing modifiers. The other lines are capped too.`));
  if (g === 'poe1' && R.plan.some(q => q.a.kit?.ids.some(x => /^(noAttack|noCaster|lock)/.test(x)) || /^wipe/.test(q.a.id))) out.push(T('Công thức bench loại này ở 3.30 phải mở trong Nightmare Map (Tier 17). Chưa mở thì nhờ người khác craft hộ.', 'Since 3.30 these bench recipes are unlocked in Nightmare Maps (Tier 17).')); return out;
}

