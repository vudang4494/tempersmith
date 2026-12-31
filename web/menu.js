// Thanh trên cùng: nhân vật đang dùng, năm việc lớn, rồi hàng dưới là các mục con của việc đang mở. Mỗi trang chỉ có một chỗ đứng.
import { E, holds } from './engine.js';
import { HOST, S, T, areaName, art, char, clock, h, priceTime } from './common.js';
import { heroUrl } from './art.js';
import { viewNow } from './me-ui.js';
import { treeOf } from './tree-ui.js';
import { U, bare, updateButton } from './update-ui.js';

/** Câu GGG yêu cầu phải có. */
export const LEGAL = "This product isn't affiliated with or endorsed by Grinding Gear Games in any way.";
const GAME = { poe1: 'PoE1', poe2: 'PoE2' };
/** Tranh tròn của nhân vật. */
export const portrait = (ch, cls = '') => { const u = heroUrl(ch.game, holds(ch) ? E.info?.asc || ch.asc : ch.asc, ch.cls); return h('span', { className: `face pic-${ch.game} ${cls}`, style: u ? `background-image:url(${u})` : '', 'aria-hidden': 'true' }); };
export const kindOf = ch => (holds(ch) && E.info?.asc && E.info.asc !== 'None' ? E.info.asc : ch.asc && ch.asc !== 'None' ? ch.asc : ch.cls);

/** Việc lớn và các trang con. at: trang này đang mở; also: trang mở từ bên trong, vẫn thuộc việc đó. */
export const AREAS = (ch, page) => { const g = ch.game, v = viewNow(), me = k => page === 'me' && (ch.code ? v : 'gear') === k, free = ch.code ? treeOf(ch, ch.plan?.taste ?? 0.35)?.free : 0; return [
  { name: T('Nhân vật', 'Character'), also: ['char', 'live'], subs: [[T('Đồ và skill', 'Gear and skills'), me('gear'), 'me', 'gear'], [T('Gem', 'Gems'), page === 'gem', 'gem'], [g === 'poe2' ? 'Waystone' : 'Map', page === 'map', 'map'], ...(ch.code ? [[free ? T(`Cây passive, trống ${free} điểm`, `Passive tree, ${free} free`) : T('Cây passive', 'Passive tree'), me('tree'), 'me', 'tree']] : [])] },
  { name: 'Craft', also: ['slot'], subs: [[T('Soi một món', 'Check an item'), page === 'item', 'item'], [T('Đập thử trên đe', 'Try on the anvil'), page === 'force', 'force'], [T('Nguyên liệu', 'Materials'), page === 'kho', 'kho']] },
  { name: T('Giá', 'Prices'), subs: [[T('Sàn giá', 'Exchange'), page === 'san', 'san'], [T('Đồ Unique', 'Uniques'), me('unique'), 'me', 'unique'], [T('Kèo lời', 'Bargains'), page === 'tips', 'tips']] },
  { name: T('Chọn build', 'Builds'), subs: [['', page === 'new', 'new']] },
  { name: 'Path of Building', subs: [['', page === 'pob', 'pob']] },
  { hidden: true, name: T('Cài đặt', 'Settings'), subs: [[T('Trong game', 'In game'), page === 'near', 'near'], [T('Cài đặt', 'Settings'), page === 'settings', 'settings'], [T('Các nhân vật', 'Characters'), page === 'chars', 'chars']] },
].map(a => ({ ...a, on: a.subs.some(s => s[1]) || a.also?.includes(page) })); };
/** game: trạng thái game đang mở { on, game } do bản Windows báo; near: bảng cạnh game có bật không. */
export function menu({ page, go, game, near, pickChar, redraw, fail, news }) {
  const ch = char(), g = ch.game, A = AREAS(ch, page), cur = A.find(a => a.on), blank = !S.chars.some(c => c.code || c.ign) && S.chars.length < 2, old = Date.now() - priceTime(g) > 12 * 36e5, shut = e => { const d = e.currentTarget.closest('details'); if (d) d.open = false; };
  const who = h('details', { className: 'who1' }, h('summary', { title: T('Đổi nhân vật', 'Switch character') }, portrait(ch), h('span', { className: 'nm' }, blank ? h('b', null, T('Chưa có nhân vật', 'No character yet')) : [h('b', null, ch.name), h('small', null, `${kindOf(ch) === ch.name ? '' : `${kindOf(ch)}, `}${ch.area?.log ? areaName(g, ch.area) : `level ${ch.level}`}`)])),
    h('div', { className: 'whos' }, S.chars.map(c => h('button', { 'aria-current': c === ch ? 'true' : null, onclick: e => { shut(e); pickChar(c.id); } }, portrait(c), h('span', { className: 'nm' }, h('b', null, c.name), h('small', null, `${GAME[c.game]}, ${kindOf(c)}, ${c.level}${c.sample ? T(', mẫu', ', sample') : ''}`)))), h('button', { className: 'add', onclick: e => { shut(e); go('chars'); } }, T('Thêm, quản lý nhân vật', 'Add or manage characters'))));
  const live = game?.on ? T(`Đang thấy ${GAME[game.game] || 'game'}`, `${GAME[game.game] || 'Game'} is open`) : HOST ? T('Chưa mở game', 'Game not open') : T('Trong game', 'In game');
  return [h('div', { className: 'bar1' }, who, h('nav', { className: 'areas', 'aria-label': T('Mục chính', 'Main sections') }, A.filter(a => !a.hidden).map(a => h('button', { 'aria-current': a.on ? 'page' : null, onclick: () => go(...a.subs[0].slice(2)) }, a.name))),
      h('div', { className: 'ends' }, updateButton(redraw, fail), U.have ? h('button', { className: 'ver1', title: T('Bản này có gì mới', 'What is new in this version'), onclick: news }, bare(U.have)) : '', h('button', { className: `near${game?.on ? ' seen' : ''}${near ? '' : ' offn'}`, 'aria-current': page === 'near' ? 'page' : null, title: T('Bảng nổi cạnh game', 'Board next to the game'), onclick: () => go('near') }, h('i', { className: 'dot' }), h('span', null, live)), h('button', { className: `gear${old ? ' warn' : ''}`, 'aria-current': page === 'settings' ? 'page' : null, title: `${T('Cài đặt. Giá lúc', 'Settings. Prices from')} ${clock(priceTime(g))}`, 'aria-label': T('Cài đặt', 'Settings'), onclick: () => go('settings') }, art('gear')))),
    cur?.subs.length > 1 && !(blank && page === 'me') ? h('nav', { className: 'subs', 'aria-label': cur.name }, cur.subs.map(([n, on, p, s]) => h('button', { 'aria-current': on ? 'page' : null, onclick: () => go(p, s) }, n)), h('span', { className: 'legal' }, LEGAL)) : ''].filter(Boolean);
}
