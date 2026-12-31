// Thẻ "Có gì mới": hiện một lần sau khi app lên bản, và mỗi khi bấm vào số phiên bản ở góc trên.
import { S, T, art, h, save } from './common.js';
import { bare } from './update-ui.js';

/** Những thay đổi người chơi thấy được. Mỗi dòng có nút dẫn thẳng tới chỗ đó. */
const ITEMS = () => [
  [T('Chọn build, game dẫn từ level 1', 'Pick a build and the game guides you from level 1'), T('Bấm một nút, cây passive thật trong PoE2 sáng đúng điểm cần lấy ở từng level. Gem và ô đồ cũng được đánh dấu.', 'One button, and PoE2’s own passive tree lights up the point to take at every level. Gems and gear slots are marked too.'), T('Chọn build', 'Choose a build'), 'new'],
  [T('Mở app là thấy việc cần làm ngay', 'Open the app and see what to do now'), T('Đang trong campaign thì trang Nhân vật có mục Bây giờ, đúng danh sách của bảng F4 trong game.', 'During the campaign the Character page has a Now tab: the same list as the F4 board in game.'), T('Xem', 'Show me'), 'me']
];
export const askNews = v => { S.news = v; save(); };
export function newsCard(v, { go, redraw }) {
  const shut = () => { delete S.news; save(); }; return h('section', { className: 'news1', 'aria-label': T('Có gì mới', 'What is new') }, h('header', null, h('h2', null, T(`Mới ở bản ${bare(v)}`, `New in ${bare(v)}`)), h('button', { className: 'x', 'aria-label': T('Đóng', 'Close'), onclick: () => { shut(); redraw(); } }, art('close'))),
    h('ul', null, ITEMS().map(([t, p, b, to]) => h('li', null, h('div', null, h('b', null, t), h('p', null, p)), h('button', { className: 'main', onclick: () => { shut(); go(to); } }, b)))));
}
