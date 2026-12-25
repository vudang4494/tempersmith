// Menu bên trái: nhân vật đang dùng, rồi các mục xếp theo việc người chơi muốn làm. Mỗi mục ghi luôn con số đang có ở đó.
import { E, holds } from './engine.js';
import { GEMS, HOST, LANGS, S, T, areaName, art, char, clock, h, langNow, priceTime } from './common.js';
import { coinPic, framePic, gemPic, heroUrl, itemPic, mapPic } from './art.js';
import { planOf, viewNow } from './me-ui.js';
import { treeOf } from './tree-ui.js';

const GAME = { poe1: 'PoE1', poe2: 'PoE2' };
/** Tranh tròn của nhân vật. */
export const portrait = (ch, cls = '') => { const u = heroUrl(ch.game, holds(ch) ? E.info?.asc || ch.asc : ch.asc, ch.cls); return h('span', { className: `face pic-${ch.game} ${cls}`, style: u ? `background-image:url(${u})` : '', 'aria-hidden': 'true' }); };
export const kindOf = ch => (holds(ch) && E.info?.asc && E.info.asc !== 'None' ? E.info.asc : ch.asc && ch.asc !== 'None' ? ch.asc : ch.cls);

/** Con số ngắn cạnh từng mục. Chưa có thì để trống, không bịa. */
function counts(ch) {
  const out = {}; if (!ch.code) return out; let P; try { P = planOf(ch); } catch { return out; } if (!P.base) return out; const n = P.list().length; if (n) out.gear = `${n}`;
  if (P.R && !P.R[0]?.leg) out.map = P.safe ? T(`an toàn ≤ ${P.safe}`, `safe ≤ ${P.safe}`) : ''; else if (P.aim?.leg) out.map = `Act ${P.aim.leg.act}`;
  const t = treeOf(ch, P.p.taste); if (t?.free) out.tree = T(`trống ${t.free}`, `${t.free} free`); return out;
}
/** game: trạng thái game đang mở { on, game } do bản Windows báo; near: bảng cạnh game có bật không. */
export function menu({ page, go, newer, game, near, pickChar, setLang, redraw, update }) {
  const ch = char(), g = ch.game, v = viewNow(), N = counts(ch), main = GEMS[g]?.get(ch.mainSkill) ? ch.mainSkill : g === 'poe2' ? 'Comet' : 'Fireball', old = Date.now() - priceTime(g) > 12 * 36e5;
  const me = k => page === 'me' && (ch.code ? v === k : k === 'gear'), close = () => document.body.classList.remove('menu-open');
  const item = (on, pic, name, short, f, n = '', cls = '') => h('button', { className: `mi ${cls}`, 'aria-current': on ? 'page' : null, title: name, onclick: () => { close(); f(); } }, h('span', { className: 'ic' }, pic || ''), h('span', { className: 'lb' }, name), h('span', { className: 'sh' }, short), n ? h('small', null, n) : '');
  const group = (name, ...k) => h('section', null, h('h2', null, name), k.filter(Boolean));
  const who = h('details', { className: 'who1' }, h('summary', { title: T('Đổi nhân vật', 'Switch character') }, portrait(ch), h('span', { className: 'nm' }, h('b', null, ch.name), h('small', null, `${kindOf(ch)}, ${ch.level}`), h('small', null, ch.area?.log ? areaName(g, ch.area) : GAME[g]))),
    h('div', { className: 'whos' }, S.chars.map(c => h('button', { 'aria-current': c === ch ? 'true' : null, onclick: () => { close(); pickChar(c.id); } }, portrait(c), h('span', { className: 'nm' }, h('b', null, c.name), h('small', null, `${GAME[c.game]}, ${kindOf(c)}, ${c.level}${c.sample ? T(', mẫu', ', sample') : ''}`)))), h('button', { className: 'add', onclick: () => { close(); go('chars'); } }, T('Thêm, quản lý nhân vật', 'Add or manage characters')), h('button', { className: 'add', onclick: () => { close(); go('char'); } }, T('Sửa nhân vật này', 'Edit this character'))));
  const live = game?.on ? T(`đang thấy ${GAME[game.game] || 'game'}`, `${GAME[game.game] || 'game'} is open`) : HOST ? T('chưa mở game', 'game not open') : T('chỉ bản Windows', 'Windows only');
  return [h('div', { className: 'mtopbar' }, h('button', { className: 'brand', onclick: () => { close(); go('me', 'gear'); } }, h('span', { className: 'lg' }, 'Tempersmith'), h('span', { className: 'sm', 'aria-hidden': 'true' }, 'T')), h('button', { className: 'burger', 'aria-label': 'Menu', onclick: () => document.body.classList.toggle('menu-open') }, 'Menu')), who,
    h('div', { className: 'mgroups' },
      group(T('Nâng nhân vật', 'Your character'), item(me('gear'), coinPic(g, 'Divine Orb'), T('Việc tiếp theo', 'Next steps'), T('Việc', 'Steps'), () => go('me', 'gear'), N.gear), ch.code && item(me('unique'), itemPic(g, { name: 'Headhunter', unique: true }), T('Đồ Unique', 'Uniques'), 'Unique', () => go('me', 'unique'), N.unique), ch.code && item(me('tree'), mapPic(g, 'book'), T('Cây passive', 'Passive tree'), T('Cây', 'Tree'), () => go('me', 'tree'), N.tree), item(page === 'gem', gemPic(g, main), T('Gem', 'Gems'), T('Gem', 'Gems'), () => go('gem'))),
      group(T('Đi map', 'Mapping'), item(page === 'map', mapPic(g, 11, g === 'poe1' ? 'white' : ''), g === 'poe2' ? 'Waystone' : 'Map', 'Map', () => go('map'), N.map), item(page === 'live', coinPic(g, 'Vaal Orb'), T('Khu đang đánh', 'Current area'), T('Khu', 'Area'), () => go('live'))),
      group('Craft', item(page === 'item' || page === 'slot', coinPic(g, 'Scroll of Wisdom'), T('Soi một món', 'Check an item'), T('Soi', 'Check'), () => go('item')), item(page === 'force', coinPic(g, "Blacksmith's Whetstone"), T('Lò rèn', 'Forge'), T('Lò rèn', 'Forge'), () => go('force')), item(page === 'tips', coinPic(g, 'Orb of Alchemy'), T('Kèo và mẹo', 'Finds and tips'), T('Kèo', 'Tips'), () => go('tips')), item(page === 'kho', coinPic(g, 'Orb of Transmutation'), T('Nguyên liệu', 'Materials'), T('Kho', 'Stock'), () => go('kho')), item(page === 'san', coinPic(g, 'Exalted Orb'), T('Sàn giá', 'Market'), T('Sàn', 'Market'), () => go('san'))),
      group(T('Khởi đầu mới', 'Start fresh'), item(page === 'new', framePic(g, 'mid') || coinPic(g, 'Exalted Orb'), T('Dựng build mới', 'Build a character'), T('Dựng', 'Build'), () => go('new')))),
    h('div', { className: 'mfoot' }, newer ? h('button', { className: 'mi newer', onclick: update }, h('span', { className: 'lb' }, T(`Có bản mới ${newer}`, `New version ${newer}`)), h('span', { className: 'sh' }, T('Bản mới', 'Update'))) : '',
      h('button', { className: `mi near${game?.on ? ' seen' : ''}${near ? '' : ' offn'}`, 'aria-current': page === 'near' ? 'page' : null, title: T('Bảng nổi cạnh game', 'Board next to the game'), onclick: () => { close(); go('near'); } }, h('i', { className: 'dot' }), h('span', { className: 'lb' }, T('Cạnh game', 'Beside the game'), h('small', null, live)), h('span', { className: 'sh' }, 'Game')),
      h('div', { className: 'mset' }, h('button', { className: `quiet${old ? ' warn' : ''}`, 'aria-current': page === 'settings' ? 'page' : null, title: T('Giá và cài đặt', 'Prices and settings'), onclick: () => { close(); go('settings'); } }, art('gear'), h('span', null, `${T('Giá', 'Prices')} ${clock(priceTime(g)).replace(/^.* (?=\d+:\d+)/, m => old ? m : '')}`)), h('select', { className: 'lang', 'aria-label': T('Ngôn ngữ', 'Language'), onchange: e => { setLang(e.target.value); redraw(); } }, LANGS.map(([k, n]) => h('option', { value: k, selected: k === langNow() }, n)))),
      h('p', { className: 'legal' }, "This product isn't affiliated with or endorsed by Grinding Gear Games in any way."))];
}
