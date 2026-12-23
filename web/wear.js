// "Mặc món này thì sao": thử món vừa copy lên đúng nhân vật bằng Path of Building, so với món đang mặc.
import { E, packed, saved, stale, tryItems } from './engine.js';
import { T, char, fmt, h, market, priceSnap, slotClass, slotName } from './common.js';
import { SLOT, ladder, rung } from './plan.js';

const NEED = { Fire: ['Lửa', 'fire'], Cold: ['Băng', 'cold'], Lightning: ['Sét', 'lightning'] }, pc = x => { const v = (Math.exp(x) - 1) * 100; return `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(Math.abs(v) < 9.95 ? 1 : 0)}%`; };
const memo = new Map(), wire = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('tempersmith-wear');
/** Món Path of Building đọc được: bỏ dấu tiếng Anh nâng cao của game thì không cần, bộ đọc của họ tự hiểu. */
export async function wear(ch, slot, text) {
  if (!ch.code || !packed(ch.game) || !slot) return null; const slots = /^ring/.test(slot) ? ['ring', 'ring2'] : [slot], k = [ch.id, ch.code.slice(-30), ch.done?.length, ch.mainSkill, slots.join(), text].join('|'); if (memo.has(k)) return memo.get(k); if (memo.size > 40) memo.clear();
  const p = tryItems(ch, slots.map(s => ({ slot: SLOT[s], raw: text }))).then(R => { const L = R.map((r, i) => ({ ...r, at: slots[i], base: E.info.stats })).filter(r => !r.error); if (!L.length) throw new Error(R[0].error); return L.sort((a, b) => !!a.bad - !!b.bad || b.sum - a.sum)[0]; }); memo.set(k, p); p.catch(() => memo.delete(k)); return p;
}
const COIN = { exalted: 'Exalted Orb', exa: 'Exalted Orb', ex: 'Exalted Orb', divine: 'Divine Orb', div: 'Divine Orb', chaos: 'Chaos Orb', annul: 'Orb of Annulment', regal: 'Regal Orb', alch: 'Orb of Alchemy', aug: 'Orb of Augmentation', transmute: 'Orb of Transmutation', chance: 'Orb of Chance', vaal: 'Vaal Orb' };
/** Giá người bán ghi trên món (dòng Note khi copy từ cửa hàng), đổi ra tiền gốc. */
export function asking(text, g) { const m = /~(?:price|b\/o|skip)\s+([\d.]+)(?:\/([\d.]+))?\s+([a-z-]+)/i.exec(text), n = m && COIN[m[3].toLowerCase()], one = n && (n === (g === 'poe2' ? 'Exalted Orb' : 'Chaos Orb') ? 1 : market(g)[n]); return one > 0 ? +m[1] / (+m[2] || 1) * one : null; }
/** Cùng số tiền đó, làm việc khác thì được gì. */
function instead(ch, cost) { const D = saved(ch) || stale(ch); if (!D?.good?.length || !(cost > 0)) return null; const q = rung(ladder(D.good, ch.plan?.taste ?? 0.35, D.base, Math.max(2, cost)), cost); return { dmg: q.dmg, tough: q.tough }; }
/** Kết quả gọn để gửi sang bảng cạnh chuột. */
export function summary(r, text = '', ch = char()) {
  const b = r.base, lost = Object.keys(NEED).filter(k => r[k] < Math.min(b[`${k}Max`] || 75, b[k])), good = !r.bad && r.sum > 0.005, notes = [];
  for (const k of lost) notes.push(T(`kháng ${NEED[k][0]} còn ${Math.round(r[k])}%`, `${NEED[k][1]} resistance falls to ${Math.round(r[k])}%`)); if (r.Spirit < b.Spirit) notes.push(T(`mất ${Math.round(b.Spirit - r.Spirit)} Spirit`, `loses ${Math.round(b.Spirit - r.Spirit)} Spirit`)); if (r.EffectiveMovementSpeedMod < b.EffectiveMovementSpeedMod - 1e-6) notes.push(T('chạy chậm hơn', 'slower movement')); for (const a of ['Str', 'Dex', 'Int']) if (r[`Req${a}`] - r[a] > Math.max(0, b[`Req${a}`] - b[a])) notes.push(T(`thiếu ${Math.round(r[`Req${a}`] - r[a])} ${a}`, `short ${Math.round(r[`Req${a}`] - r[a])} ${a}`)); if (Math.abs(r.Chaos - b.Chaos) >= 1) notes.push(T(`kháng Chaos ${r.Chaos > b.Chaos ? 'lên' : 'còn'} ${Math.round(r.Chaos)}%`, `chaos resistance ${Math.round(r.Chaos)}%`));
  const cost = asking(text, ch.game), alt = cost && good ? instead(ch, cost) : null, taste = ch.plan?.taste ?? 0.35, mix = x => taste * x.dmg + (1 - taste) * x.tough;
  const deal = cost && good ? { price: fmt(cost, ch.game), ...(alt && { win: mix(r) > mix(alt) * 1.05, alt: `${alt.dmg > 0.001 ? `${pc(alt.dmg)} damage, ` : ''}${T(`${pc(alt.tough)} độ trâu`, `${pc(alt.tough)} toughness`)}` }) } : null;
  return { deal, good, bad: !!r.bad || r.sum < -0.005, dmg: Math.abs(r.dmg) > 0.001 ? pc(r.dmg) : null, tough: pc(r.tough), dmgUp: r.dmg > 0, toughUp: r.tough >= 0, notes, at: /^ring/.test(r.at) ? slotName(r.at) : null, hot: r.bad };
}
export const strip = s => h('div', { className: `wear ${s.good ? 'up' : s.bad ? 'down' : ''}` }, h('b', null, s.good ? T('Nên mặc', 'Wear it') : s.hot ? T('Đừng mặc', 'Do not wear') : s.bad ? T('Kém món đang mặc', 'Worse than yours') : T('Ngang món đang mặc', 'About the same')), h('span', null, s.dmg ? h('i', { className: s.dmgUp ? 'gd' : 'minus' }, `${s.dmg} damage`) : '', h('i', { className: s.toughUp ? 'gt' : 'minus' }, T(`${s.tough} độ trâu`, `${s.tough} toughness`))), s.notes.length || s.at ? h('p', { className: 'dim' }, [s.at ? T(`Thay ${s.at}`, `Replaces ${s.at}`) : '', ...s.notes].filter(Boolean).join('. '), '.') : '', s.deal ? h('p', { className: s.deal.win === false ? 'warn' : '' }, s.deal.alt ? s.deal.win ? T(`Giá rao ${s.deal.price} là đáng: tiêu chừng đó vào việc khác chỉ được ${s.deal.alt}.`, `Worth the ${s.deal.price} asked: spending that elsewhere gives only ${s.deal.alt}.`) : T(`Giá rao ${s.deal.price}: khoan mua, tiêu chừng đó vào việc khác được ${s.deal.alt}.`, `Asking ${s.deal.price}: hold off, spending that elsewhere gives ${s.deal.alt}.`) : T(`Giá rao ${s.deal.price}.`, `Asking ${s.deal.price}.`)) : '');
/** Ở cửa sổ chính: vẽ dải so sánh, tự vẽ lại khi có kết quả. */
export function wearCard(d, done) {
  const { ch, slot, it } = d; if (d.mine || !slot || !slotClass(ch, slot) || it.rarity === 'Normal' || !ch.code || !packed(ch.game)) return null; if (d.wear) return d.wear.err ? null : strip(d.wear);
  if (!d.wearing) { d.wearing = true; wear(ch, slot, d.text).then(r => { d.wear = r ? summary(r, d.text, ch) : { err: true }; done(); }, e => { console.warn(e.message); d.wear = { err: true }; done(); }); } return waiting();
}
export const waiting = () => h('div', { className: 'wear wait' }, h('b', null, T('Đang thử lên nhân vật', 'Trying it on your character')), h('span', null, h('progress', null)));
/** Bảng cạnh chuột không tự chạy bộ máy, nó hỏi cửa sổ chính. */
export function serve(answer) { if (wire) wire.onmessage = async ({ data }) => { if (data.ask) { const s = await answer(data.text).catch(() => null); wire.postMessage({ to: data.ask, s }); } }; }
export const askMain = (text, ms = 40000) => new Promise(ok => { if (!wire) return ok(null); const id = `${Date.now()}${Math.random()}`, end = s => { wire.removeEventListener('message', on); clearTimeout(t); ok(s); }, on = ({ data }) => { if (data.to === id) end(data.s); }, t = setTimeout(end, ms, null); wire.addEventListener('message', on); wire.postMessage({ ask: id, text }); });
