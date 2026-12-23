// Mục Đồ Unique: món nào đang có người bán mà mặc vào là nhân vật này hơn hẳn, giá bao nhiêu, vướng gì.
import { E, seek, uniqTable } from './engine.js';
import { S, SLOTS, T, clock, fmt, h, openLink, priceSnap, priceTime } from './common.js';
import { say } from './lines-vi.js';
import { uniqueUrl } from './trade.js';
import { SLOT } from './plan.js';
import { fair } from './tree.js';

const PLACE = Object.fromEntries(Object.entries(SLOT).map(([a, p]) => [p, a]));
const place = p => { const q = SLOTS.find(([k]) => k === PLACE[p]); return q ? T(q[1], q[2]) : p; };
const pct = x => { const v = (Math.exp(x) - 1) * 100; return `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(Math.abs(v) < 9.95 ? 1 : 0)}%`; };
const MISS = { Fire: n => T(`${n}% kháng Lửa`, `${n}% fire resistance`), Cold: n => T(`${n}% kháng Băng`, `${n}% cold resistance`), Lightning: n => T(`${n}% kháng Sét`, `${n}% lightning resistance`), Chaos: n => T(`${n}% kháng Chaos`, `${n}% chaos resistance`), Str: n => `${n} Strength`, Dex: n => `${n} Dexterity`, Int: n => `${n} Intelligence`, Spirit: n => `${n} Spirit`, Speed: n => T(`${n}% tốc độ chạy`, `${n}% movement speed`) };
const both = x => [Math.abs(x.dmg) >= 0.0005 && h('b', { className: `gd${x.dmg < 0 ? ' minus' : ''}` }, `${pct(x.dmg)} `, h('span', null, 'damage')), Math.abs(x.tough) >= 0.0005 && h('b', { className: `gt${x.tough < 0 ? ' minus' : ''}` }, `${pct(x.tough)} `, h('span', null, T('độ trâu', 'toughness')))];
const mix = w => x => w * x.dmg + (1 - w) * x.tough, cost = (x, g) => `${x.guess ? T('từ ', 'from ') : ''}${fmt(x.cost, g)}`;

let picked = null, cheap = false;
/** Xếp theo mức ưu tiên. Mặc được ngay thì phần được phải gấp ba phần mất; món còn vướng để riêng. */
export function ranked(u, taste) { const by = (a, b) => mix(taste)(b) - mix(taste)(a), ok = u.list.filter(x => !x.bad && mix(taste)(x) > 0.01 && fair(x.dmg, x.tough, 0, taste)).sort(by); return { ok, near: u.list.filter(x => x.bad && mix(taste)(x) > 0.03 && fair(x.dmg, x.tough, 0, taste)).sort(by).slice(0, 8) }; }
const uniqOf = ch => S.plans?.[ch.id]?.uniq || null;
export function uniqueLine(ch, taste) {
  const u = uniqOf(ch), q = E.uniq; if (u) { const { ok } = ranked(u, taste); return ok.length ? T(`${ok.length} món hơn đồ đang mặc, nhất là ${ok[0].name}`, `${ok.length} beat your gear, best is ${ok[0].name}`) : T('không món nào hơn hẳn', 'nothing clearly better'); }
  if (!uniqTable(ch.game)) return T('chưa có giá', 'no prices yet'); return q ? T(`đang mặc thử, ${Math.round(q.done / q.total * 100)}%`, `trying them on, ${Math.round(q.done / q.total * 100)}%`) : T('chờ tới lượt', 'waiting');
}
export function uniquePane(ch, taste, o) {
  const g = ch.game, u = uniqOf(ch), worn = E.info?.gear || {};
  if (!u) return h('div', { className: 'uniq wait' }, !uniqTable(g) ? h('p', { className: 'scan' }, T('Bảng giá đang dùng chưa có giá đồ Unique. App tự lấy lại khi có mạng.', 'The current price table has no unique prices yet. It refreshes when online.')) : h('p', { className: 'scan', role: 'status' }, h('progress', E.uniq ? { max: E.uniq.total, value: E.uniq.done } : {}), E.uniqError ? T(`Chưa thử được: ${E.uniqError} `, `Could not try them: ${E.uniqError} `) : T('Path of Building đang mặc thử từng món Unique có người bán ở Hardcore lên đúng nhân vật này.', 'Path of Building is trying every unique sold in Hardcore on this exact character.'), E.uniqError ? h('button', { className: 'link', onclick: () => { E.uniqError = null; seek(ch); } }, T('Thử lại', 'Try again')) : ''));
  const { ok: all, near } = ranked(u, taste), limit = ch.plan?.budget || 60, ok = cheap ? all.filter(x => x.cost <= limit) : all, list = [...ok, ...near], cur = list.find(x => x.key === picked) || list[0];
  const row = x => h('li', { className: x === cur ? 'on' : '' }, h('button', { 'aria-pressed': String(x === cur), onclick: () => { picked = x.key; o.redraw(); } }, h('span', { className: 'pl' }, place(x.slot)), h('span', { className: 'nm' }, h('b', { className: 'uname' }, x.name), h('small', null, x.bad ? T('còn thiếu ', 'still needs ') + (x.lack.map(([k, n]) => MISS[k](n)).join(', ') || T('Mana để giữ aura', 'Mana for your auras')) : x.base)), h('span', { className: 'pr num' }, cost(x, g)), h('span', { className: 'gn' }, both(x))));
  const left = h('section', { className: 'ulist' }, h('div', { className: 'colh' }, h('h2', null, T('Mặc vào là hơn hẳn', 'Straight upgrades')), h('div', { className: 'taste', role: 'group' }, [[false, T('Mọi giá', 'Any price')], [true, T(`Dưới ${fmt(limit, g)}`, `Under ${fmt(limit, g)}`)]].map(([v, n]) => h('button', { 'aria-pressed': String(cheap === v), onclick: () => { cheap = v; o.redraw(); } }, n)))),
    h('p', { className: 'dim' }, T(`Đã mặc thử ${u.tried} lượt với ${u.names} món Unique đang có người bán. Mỗi dòng lấy giữa khoảng roll, Quality 20. Giá là món rẻ nhất trên poe.ninja lúc ${clock(priceTime(g))}.`, `${u.tried} trials with ${u.names} uniques on sale. Every line at mid roll, 20% quality. Price is the cheapest listing on poe.ninja at ${clock(priceTime(g))}.`)),
    ok.length ? h('ol', null, ok.slice(0, 20).map(row)) : h('p', { className: 'none' }, cheap && all.length ? T('Không có món nào trong mức giá này.', 'Nothing at this price.') : T('Không món Unique nào lời gấp ba phần mất so với đồ đang mặc.', 'No unique gains three times what it costs you.')),
    near.length ? [h('h2', null, T('Mạnh hơn nhưng còn vướng', 'Stronger, but something is missing')), h('p', { className: 'dim' }, T('Chỉ mặc khi đã bù đủ phần thiếu ở món khác. Hardcore đừng mặc khi còn thiếu kháng.', 'Wear these only after other gear covers what is missing. Never go under-resisted in Hardcore.')), h('ol', { className: 'near' }, near.map(row))] : '');
  if (!cur) return h('div', { className: 'uniq' }, left); const old = worn[cur.slot], link = uniqueUrl(g, priceSnap(g).league, cur.name, cur.base), inside = (E.info?.skills || []).filter(s => s.slot === cur.slot), runes = (old?.runes || []).filter(n => n && n !== 'None');
  const card = h('aside', { className: 'ucard' }, h('h2', { className: 'uname' }, cur.name), h('p', { className: 'dim' }, `${cur.base}${cur.vname ? `, ${cur.vname}` : ''}. ${T(`Cần level ${cur.level}. Có ${cur.n} món đang rao.`, `Requires level ${cur.level}. ${cur.n} listed.`)}`), h('p', { className: 'gn' }, both(cur)),
    h('ul', { className: 'ulines' }, cur.lines.map(l => h('li', { className: cur.deaf?.includes(l) ? 'deaf' : '' }, say(l, S.lang)))),
    cur.deaf?.length ? h('p', { className: 'dim' }, T('Dòng chữ mờ là dòng Path of Building không tính được, nên chưa nằm trong con số ở trên.', 'Faded lines cannot be calculated by Path of Building, so they are not in the numbers above.')) : '',
    cur.bad ? h('p', { className: 'caution' }, T('Còn thiếu ', 'Still needs '), cur.lack.map(([k, n]) => MISS[k](n)).join(', ') || T('Mana để giữ aura', 'Mana for your auras'), '.') : cur.slow ? h('p', { className: 'dim' }, T(`Chạy chậm đi ${cur.slow}%.`, `${cur.slow}% slower movement.`)) : '',
    cur.guess ? h('p', { className: 'dim' }, T('Món này có nhiều bản khác dòng nhau. Giá ghi ở đây là của bản rẻ nhất, xem kỹ dòng trước khi mua.', 'This unique has several versions. The price is for the cheapest one, so check the lines before buying.')) : '',
    old ? h('p', { className: 'dim' }, T(`Thay cho ${old.name}.`, `Replaces ${old.name}.`), g === 'poe1' && inside.length ? T(` Đang cắm trong món cũ: ${inside.map(s => `${s.name} (${s.gems.length} gem)`).join(', ')}. Món mới phải đủ ô nối và đúng màu cho các gem này.`, ` Socketed in the old item: ${inside.map(s => `${s.name} (${s.gems.length} gems)`).join(', ')}. The new one needs matching linked sockets.`) : '', runes.length ? T(` Mất ${runes.join(', ')} đang gắn trong món cũ.`, ` You lose the socketed ${runes.join(', ')}.`) : '') : '',
    h('div', { className: 'acts' }, link ? h('button', { className: 'main', onclick: () => openLink(link) }, T('Tìm món này trên trang trade', 'Find it on trade')) : '', h('button', { onclick: async e => { e.currentTarget.disabled = true; e.currentTarget.textContent = '…'; try { await o.wear(cur); } catch (x) { console.warn(x.message); } picked = null; o.redraw(); } }, T('Tôi đã mặc món này', 'I am wearing it now'))));
  return h('div', { className: 'uniq' }, left, card);
}
