// Lấy nhân vật theo tên account: gõ tên một lần, hiện mọi nhân vật kèm league, bấm là lấy về.
// GGG đang ngừng nhận ứng dụng mới nên app không đăng nhập thẳng vào tài khoản GGG được. App mở trang hồ sơ công khai trên poe.ninja và đọc bảng đang hiện ở đó.
import { heroUrl } from './art.js';
import { HOST, S, T, api, h, importBuild, openLink, save, told } from './common.js';

const SITE = 'https://poe.ninja';
/** "Ten#1234", "Ten-1234" hay link trang hồ sơ đều ra Ten-1234. null: chưa đúng dạng. */
export function accountOf(t) {
  let s = (t || '').trim(); const m = /(?:\/profile\/|view-profile\/)([^/?#\s]+(?:#\d{4})?)/.exec(s); if (m) try { s = decodeURIComponent(m[1]); } catch { s = m[1]; }
  s = s.replace(/^@/, '').replace(/\s*#\s*/, '-'); return /^[^\s/?#\\]{2,40}-\d{3,5}$/.test(s) ? s : null;
}
const pathOf = (g, acc, c) => `/${g}/profile/${encodeURIComponent(acc)}${c ? `/${encodeURIComponent(c.league)}/character/${encodeURIComponent(c.name)}` : ''}`;
/** League Hardcore hay không: tên trên trang mở đầu bằng HC, hoặc mã league kết thúc bằng hc, hcssf. */
export const hardcore = c => /\bHC\b|hardcore/i.test(c.title || '') || /hc(?:ssf)?$/i.test(c.league || '');
/** Gom theo league. League đang chơi (có nhân vật mới cập nhật nhất) đứng trước, Hardcore đứng trước Softcore trong cùng một lúc. */
export function byLeague(list) { const m = new Map(); for (const c of list) { const k = c.league; if (!m.has(k)) m.set(k, { league: k, title: c.title || k, hc: hardcore(c), list: [] }); m.get(k).list.push(c); } return [...m.values()]; }

let at = { state: 'idle' }; // idle, open, list, empty, code; pick: nhân vật đang chờ mã
const kept = g => S.roster?.[g], put = (g, o) => { S.roster = { ...S.roster, [g]: o }; save(); };
const mine = (g, c) => S.chars.find(x => x.game === g && !(x.stages?.length > 1) && (x.from?.name === c.name || !x.from && x.ign === c.name));

const shut = () => { if (HOST) api('ninja', { method: 'POST', body: '{}' }).catch(() => {}); };
/** Cửa sổ poe.ninja báo về: danh sách, đang ở trang nào, hay vừa đóng. Trả true nếu trang phải vẽ lại. */
export function onNinja(e) {
  if (e.closed) { if (at.state !== 'open' && at.state !== 'code') return false; at = { state: kept(at.game)?.list.length ? 'list' : 'idle', game: at.game }; return true; }
  if (e.name) { const c = kept(e.game)?.list.find(x => x.name === e.name && x.league === e.league) || { name: e.name, league: e.league, title: '' }; at = { state: 'code', game: e.game, acc: e.account, pick: c, on: Date.now() }; return true; }
  if (e.list?.length) { put(e.game, { acc: e.account, list: e.list, at: Date.now() }); S.account = e.account; if (at.state !== 'code' || !at.pick) { if (at.state === 'open' && at.window) shut(); at = { state: 'list', game: e.game, acc: e.account }; } save(); return true; } /* đọc xong thì đóng cửa sổ đó, để không che danh sách */
  if (e.empty && at.state === 'open') { at = { ...at, state: 'empty' }; return true; } return false;
}
/** Mã vừa chép có phải của nhân vật đang chờ không: đúng thì ghi vào đúng nhân vật đó, giữ tên và league. */
export async function importFrom(text, page = null) {
  const p = page?.name ? { game: page.game, acc: page.account, pick: kept(page.game)?.list.find(x => x.name === page.name && x.league === page.league) || { name: page.name, league: page.league } } : at.state === 'code' && Date.now() - at.on < 9e5 ? at : null; if (!p) return importBuild(text);
  const c = p.pick, old = mine(p.game, c), msg = await importBuild(text, old, { fresh: !old }), ch = S.chars.find(x => x.id === S.cur); if (ch.game !== p.game || c.level && Math.abs(ch.level - c.level) > 12) { at = { state: 'list', game: p.game }; return msg; } /* dán mã của người khác trong lúc chờ: để nguyên như một lần nhập thường */
  ch.name = c.name; ch.ign = c.name; ch.from = { name: c.name, acc: p.acc, league: c.league, title: c.title || '', at: Date.now() }; if (S.ask?.name === c.name) delete S.ask; at = { state: 'list', game: p.game }; save();
  return T(`${old ? 'Đã cập nhật' : 'Đã lấy'} ${c.name}, level ${ch.level}, ${Object.keys(ch.worn || {}).length} món đang mặc.`, `${old ? 'Updated' : 'Imported'} ${c.name}, level ${ch.level}, ${Object.keys(ch.worn || {}).length} items.`);
}

const go = async (path, redraw) => {
  const hint = T('Bấm nút Copy PoB code trên trang này, app tự nhận', 'Click Copy PoB code on this page, the app does the rest'); if (!HOST) { openLink(SITE + path); return; }
  try { const r = await api('ninja', { method: 'POST', body: JSON.stringify({ path, hint }) }); at.window = r.status === 202; } catch (e) { at = { state: 'idle', bad: told(e) }; } redraw();
};
/** Lấy lại đúng nhân vật này từ account, dùng ở bảng Cập nhật nhân vật. Chưa từng lấy theo account thì dẫn sang trang Các nhân vật. */
export function againBox(ch, o) {
  if (!ch.from) return h('p', null, h('button', { className: 'main', onclick: () => o.go('chars') }, T('Lấy từ account', 'Get it from my account')));
  const wait = at.state === 'code' && at.pick?.name === ch.from.name, web = !HOST || at.window === false; return h('div', { className: 'again1' }, h('button', { className: 'main', disabled: wait, onclick: () => { at = { state: 'code', game: ch.game, acc: ch.from.acc, pick: { name: ch.from.name, league: ch.from.league, title: ch.from.title }, on: Date.now() }; go(pathOf(ch.game, ch.from.acc, ch.from), () => o.redraw()); o.redraw(); } }, wait ? T('Đang chờ mã', 'Waiting for the code') : T(`Lấy lại ${ch.from.name} từ account`, `Fetch ${ch.from.name} again`)), wait ? h('p', null, web ? T('Bấm Copy PoB code trên trang vừa mở, quay lại đây rồi bấm Ctrl+V.', 'Click Copy PoB code on the page that opened, come back and press Ctrl+V.') : T('Bấm Copy PoB code trên trang vừa mở. App nhận mã rồi tự đóng trang đó.', 'Click Copy PoB code on the page that opened. The app takes the code and closes that page.')) : '');
}
const face = (g, cls) => h('span', { className: `face pic-${g}`, style: `--face:url(${heroUrl(g, cls, cls)})`, 'aria-hidden': 'true' });
const SAW = [[/hour|minute|just now|second/i, 0], [/day/i, 1], [/month|year|week/i, 2]];

/** Khối "Lấy từ account": dùng ở trang Nhân vật và ở màn hình lần đầu mở app. o: { redraw, go }. */
export function accountBox(o) {
  const g = at.game || S.accountGame || (S.chars.find(c => c.id === S.cur)?.game ?? 'poe2'), K = kept(g), redraw = () => o.redraw(), input = h('input', { value: (S.account || '').replace(/-(\d+)$/, '#$1'), placeholder: T('Ten#1234', 'Name#1234'), maxlength: 120, spellcheck: false, autocomplete: 'off', 'aria-label': T('Tên account Path of Exile', 'Path of Exile account name') });
  const show = game => { const acc = accountOf(input.value); if (!acc) { at = { state: 'idle', game, bad: T('Tên account phải có cả dấu # và mấy số phía sau, ví dụ Ten#1234.', 'The account name needs its # and digits, for example Name#1234.') }; redraw(); return; } S.account = acc; S.accountGame = game; save(); at = { state: 'open', game, acc }; redraw(); go(pathOf(game, acc), redraw); };
  const fetchOne = c => { const acc = K.acc; at = { state: 'code', game: g, acc, pick: c, on: Date.now() }; redraw(); go(pathOf(g, acc, c), redraw); };
  const form = h('form', { className: 'acc', onsubmit: e => { e.preventDefault(); show(g); } }, input, h('div', { className: 'taste', role: 'group', 'aria-label': 'Game' }, ['poe2', 'poe1'].map(k => h('button', { type: 'button', 'aria-pressed': String(k === g), onclick: () => { S.accountGame = k; at = { state: kept(k)?.list.length ? 'list' : 'idle', game: k }; redraw(); } }, k === 'poe2' ? 'PoE2' : 'PoE1'))), h('button', { className: 'main' }, K?.list.length ? T('Tải lại danh sách', 'Reload the list') : T('Hiện nhân vật của tôi', 'Show my characters')));
  const step = at.state === 'open' ? h('p', { className: 'accsay' }, HOST ? T('Đang đọc trang hồ sơ trên poe.ninja. Danh sách tự hiện ở đây.', 'Reading your poe.ninja profile. The list appears here.') : T('Trang hồ sơ mở ở tab mới. Chọn nhân vật ở đó, bấm Copy PoB code, rồi quay lại đây bấm Ctrl+V.', 'Your profile opened in a new tab. Pick a character there, click Copy PoB code, come back and press Ctrl+V.'))
    : at.state === 'code' ? h('div', { className: 'accsay wait' }, h('p', null, h('b', null, T(`Đang chờ mã của ${at.pick.name}`, `Waiting for ${at.pick.name}`)), T(HOST && at.window !== false ? 'Bấm nút Copy PoB code trên trang vừa mở. App nhận mã rồi tự đóng trang đó.' : 'Bấm nút Copy PoB code trên trang vừa mở, quay lại đây rồi bấm Ctrl+V.', HOST && at.window !== false ? 'Click Copy PoB code on the page that opened. The app takes the code and closes that page.' : 'Click Copy PoB code on the page that opened, come back here and press Ctrl+V.')), h('button', { className: 'quiet', onclick: () => { const w = at.window; at = { state: K?.list.length ? 'list' : 'idle', game: g }; if (w) shut(); redraw(); } }, T('Thôi', 'Cancel')))
    : at.state === 'empty' ? h('div', { className: 'accsay none' }, h('b', null, T(`poe.ninja chưa có nhân vật nào của ${at.acc.replace(/-(\d+)$/, '#$1')}`, `poe.ninja has no characters for ${at.acc.replace(/-(\d+)$/, '#$1')}`)), h('ol', null, h('li', null, T('Xem lại tên và số phía sau dấu #.', 'Check the name and the digits after #.')), h('li', null, T('Nếu tên đúng: nối account với poe.ninja một lần, sau đó nhân vật level thấp cũng hiện.', 'If it is right, connect your account to poe.ninja once. After that low-level characters show up too.'), ' ', h('button', { className: 'small', onclick: () => openLink(`${SITE}/account`) }, T('Mở trang nối account', 'Open the connect page'))), h('li', null, T('Nối xong thì bấm lại Hiện nhân vật của tôi.', 'Then press Show my characters again.'))))
    : at.bad ? h('p', { className: 'accsay none' }, at.bad) : !K?.list.length ? h('p', { className: 'dim' }, !HOST ? T('Không cần mật khẩu. Trang hồ sơ công khai của bạn trên poe.ninja mở ở tab mới, bạn chọn nhân vật và chép mã ở đó. Bản Windows tự đọc danh sách và tự nhận mã.', 'No password needed. Your public poe.ninja profile opens in a new tab; pick a character and copy its code there. The Windows app reads the list and takes the code by itself.') : T('Không cần mật khẩu. App mở trang hồ sơ công khai của bạn trên poe.ninja và đọc danh sách ở đó.', 'No password needed. The app opens your public poe.ninja profile and reads the list there.')) : '';
  const row = c => { const x = mine(g, c), cls = c.cls || '', old = (SAW.find(q => q[0].test(c.seen)) || [0, 0])[1], on = at.state === 'code' && at.pick?.name === c.name && at.pick.league === c.league; return h('li', { className: x?.id === S.cur ? 'on' : '' }, face(g, cls), h('div', null, h('b', null, c.name), h('small', null, `${cls}${cls ? ', ' : ''}level ${c.level || '?'}`)), h('small', { className: old ? 'old' : 'dim', title: T('Lúc poe.ninja đọc nhân vật này lần cuối', 'When poe.ninja last read this character') }, agoOf(c.seen)), h('div', { className: 'acts' }, x ? h('button', { className: 'small', onclick: () => { S.cur = x.id; save(); o.go('me'); } }, T('Mở', 'Open')) : '', h('button', { className: `small${x ? '' : ' main'}`, disabled: on, onclick: () => fetchOne(c) }, on ? T('Đang chờ', 'Waiting') : x ? T('Cập nhật', 'Update') : T('Lấy', 'Import')))); };
  const L = K?.list.length && at.state !== 'empty' ? h('div', { className: 'acclist' }, byLeague(K.list).map((q, i) => h('details', { open: i < 2 || q.list.some(c => mine(g, c)) }, h('summary', null, h('b', null, q.title), h('i', { className: q.hc ? 'hc' : 'sc' }, q.hc ? 'Hardcore' : 'Softcore'), h('small', null, T(`${q.list.length} nhân vật`, `${q.list.length} character${q.list.length > 1 ? 's' : ''}`))), h('ul', null, q.list.map(row)))), K.list.some(c => /day|week|month|year/i.test(c.seen)) ? h('p', { className: 'dim' }, T('Nhân vật vừa đổi đồ mà poe.ninja chưa đọc lại thì mở trang nối account ở đó và bấm cập nhật trước.', 'If poe.ninja has not read a character since you changed gear, update it on its account page first.'), ' ', h('button', { className: 'link', onclick: () => openLink(`${SITE}/account`) }, T('Mở trang đó', 'Open that page'))) : '') : '';
  return h('section', { className: 'set accbox' }, h('h2', null, T('Lấy từ account Path of Exile', 'From your Path of Exile account')), form, step, L);
}
/** "34 hours ago" sang tiếng Việt. */
export function agoOf(t) { if (!t) return ''; if (S.lang !== 'vi') return t; const m = /^(\d+|an?)\s+(second|minute|hour|day|week|month|year)s?\s+ago$/i.exec(t.trim()), u = { second: 'giây', minute: 'phút', hour: 'giờ', day: 'ngày', week: 'tuần', month: 'tháng', year: 'năm' }; return m ? `${/^a/i.test(m[1]) ? 1 : m[1]} ${u[m[2].toLowerCase()]} trước` : /just now/i.test(t) ? 'vừa xong' : t; }

// ---------- Build đang có trên máy ----------
let files = { at: 0, L: null };
/** Các file trong thư mục Builds của Path of Building thật, mới nhất đứng đầu. */
export function buildsBox(o) {
  if (!HOST) return ''; if (Date.now() - files.at > 6e4) { files.at = Date.now(); Promise.all(['poe2', 'poe1'].map(async g => { try { const r = await (await api(`desk/${g}`)).json(); return r.files.filter(f => /^\/pob\/Builds\/.+\.xml$/i.test(f.path)).map(f => ({ g, name: f.path.replace(/^\/pob\/Builds\//, '').replace(/\.xml$/i, ''), at: f.at, data: f.data })); } catch { return []; } })).then(R => { files.L = R.flat().sort((a, b) => b.at - a.at); o.redraw(); }); }
  const L = files.L; if (!L?.length) return ''; const row = f => { const m = /<Build\b[^>]*>/.exec(f.data)?.[0] || '', a = k => new RegExp(`\\b${k}="([^"]*)"`).exec(m)?.[1] || '', cls = a('ascendClassName') && a('ascendClassName') !== 'None' ? a('ascendClassName') : a('className'); return h('li', null, face(f.g, cls), h('div', null, h('b', null, f.name), h('small', null, `${f.g === 'poe2' ? 'PoE2' : 'PoE1'}, ${cls}, level ${a('level') || '?'}`)), h('small', { className: 'dim' }, new Date(f.at).toLocaleDateString(S.lang === 'vi' ? 'vi-VN' : 'en-GB')), h('div', { className: 'acts' }, h('button', { className: 'small', onclick: async () => { try { o.go('me', await importBuild(f.data)); } catch (e) { o.redraw(told(e)); } } }, T('Mở', 'Open')))); };
  return h('section', { className: 'set accbox' }, h('h2', null, T('Từ Path of Building trên máy này', 'From Path of Building on this computer')), h('div', { className: 'acclist' }, h('ul', null, L.slice(0, 6).map(row)), L.length > 6 ? h('details', null, h('summary', null, T(`${L.length - 6} build nữa`, `${L.length - 6} more`)), h('ul', null, L.slice(6, 80).map(row))) : ''));
}
