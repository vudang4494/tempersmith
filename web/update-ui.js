// Bản mới của app: tự tải về, tự thay file chương trình (update.go), rồi mời người chơi mở lại. Không bao giờ tự đóng app lúc đang chơi.
import { HOST, ME, S, T, api, h, told } from './common.js';

/** have: bản đang chạy; newer: bản mới hơn trên GitHub; ready: bản đã thay xong, chờ mở lại; got/all: byte đã tải; error: lần thử gần nhất hỏng vì sao. */
export const U = { have: '', newer: '', ready: '', self: false, busy: false, got: 0, all: 0, error: '', at: 0 };
const bare = v => String(v || '').replace(/^v/, '');
export const auto = () => S.autoUpdate !== false;

/** Hỏi có bản mới không. Bật tự cập nhật thì tải luôn. force: người chơi vừa bấm, nên tải cả khi đang tắt tự cập nhật. */
export async function look(redraw, force = false) {
  if (!HOST || U.busy) return; U.busy = true; U.at = Date.now();
  try {
    const r = await (await api('version')).json(); U.have = r.version; U.newer = r.newer || ''; U.ready = r.ready || ''; U.self = !!r.self;
    if (!U.self || !U.newer || U.newer === U.ready || !(force || auto())) return;
    U.got = U.all = 0; U.error = ''; redraw(); U.ready = (await (await api('update', { method: 'POST', body: '' })).json()).ready || U.ready;
  } catch (e) { if (U.newer) U.error = told(e); if (force) throw e; } finally { U.busy = false; redraw(); }
}
/** Tiến độ do app báo về, vài lần mỗi giây: chỉ đổi con số, không vẽ lại trang. */
export function progress(d) { U.got = d.got; U.all = d.all; for (const n of document.querySelectorAll('.upct')) n.textContent = `${share()}%`; }
export const loading = () => U.busy && U.self && !!U.newer && U.newer !== U.ready;
const left = () => h('span', { className: 'upct' }, `${share()}%`);
const share = () => U.all > 0 ? Math.floor(U.got / U.all * 100) : 0;
/** Mở lại bằng bản mới. Cài đặt đã lưu vào máy trước khi đóng. */
async function restart(e, fail) {
  const b = e.currentTarget, lb = b.querySelector('.lb') || b, was = lb.textContent; b.disabled = true; lb.textContent = T('Đang mở lại', 'Restarting');
  try { await api('state', { method: 'POST', body: JSON.stringify(S), headers: { 'X-Client': ME } }); await api('restart', { method: 'POST', body: '' }); } catch (x) { b.disabled = false; lb.textContent = was; fail(x); }
}
/** Lần đầu mở sau khi lên bản: trả số bản để chào một câu, còn lại trả rỗng. */
export function risen() { const was = S.ran; if (!U.have || was === U.have) return ''; S.ran = U.have; return was ? U.have : ''; }

const page = () => api('open', { method: 'POST', body: 'release' }).catch(() => {});
/** Nút ở cuối menu. Không có gì mới thì không hiện. */
export function updateButton(redraw, fail) {
  if (U.ready) return h('button', { className: 'mi newer ready', title: T('Đóng rồi mở lại bằng bản mới. Mọi thứ của bạn giữ nguyên.', 'Close and reopen with the new version. Everything of yours is kept.'), onclick: e => restart(e, fail) }, h('span', { className: 'lb' }, T(`Mở lại để lên ${bare(U.ready)}`, `Restart for ${bare(U.ready)}`)), h('span', { className: 'sh' }, T('Lên bản', 'Restart')));
  if (loading()) return h('div', { className: 'mi newer', role: 'status' }, h('span', { className: 'lb' }, T(`Đang tải ${bare(U.newer)}: `, `Getting ${bare(U.newer)}: `), left()), h('span', { className: 'sh' }, left()));
  if (U.newer) return h('button', { className: 'mi newer', title: U.error, onclick: () => U.self && !U.error ? look(redraw, true).catch(fail) : page() }, h('span', { className: 'lb' }, T(`Có bản mới ${bare(U.newer)}`, `New version ${bare(U.newer)}`)), h('span', { className: 'sh' }, T('Bản mới', 'Update')));
  return '';
}
/** Phần phiên bản trong trang cài đặt. */
export function updateSettings({ redraw, persist, fail }) {
  if (!HOST) return '';
  const say = U.ready ? T(`Bản ${bare(U.ready)} đã sẵn sàng. Lần mở app tới là bản mới, hoặc bấm nút để đổi ngay.`, `Version ${bare(U.ready)} is ready. It starts the next time you open the app, or press the button now.`)
    : loading() ? [T(`Đang tải bản ${bare(U.newer)}, `, `Downloading version ${bare(U.newer)}, `), left(), T('. Bạn cứ dùng app bình thường.', '. Keep using the app.')]
    : U.newer && U.error ? T(`Có bản ${bare(U.newer)} nhưng app chưa tự lên được: ${U.error}. App sẽ thử lại, hoặc bạn tự tải.`, `Version ${bare(U.newer)} is out, but the app could not update itself: ${U.error}. It will try again, or you can download it.`)
    : U.newer ? T(`Có bản ${bare(U.newer)}.`, `Version ${bare(U.newer)} is out.`) : U.at ? T('Đây là bản mới nhất.', 'This is the newest version.') : '';
  return h('section', { className: 'set' }, h('h2', null, T('Phiên bản app', 'App version')), h('p', { className: 'dim' }, `Tempersmith ${bare(U.have) || '?'}. `, say),
    h('label', { className: 'inline' }, h('input', { type: 'checkbox', checked: auto(), onchange: e => { S.autoUpdate = e.target.checked; persist(); if (e.target.checked) look(redraw); } }), T('Tự tải và lên bản mới', 'Download and install new versions by itself')),
    h('p', { className: 'dim' }, T('App không tự đóng lúc bạn đang chơi. Nhân vật và cài đặt giữ nguyên.', 'The app never closes by itself while you play. Characters and settings are kept.')),
    h('div', { className: 'inline' }, U.ready ? h('button', { className: 'main', onclick: e => restart(e, fail) }, T('Mở lại ngay', 'Restart now')) : h('button', { disabled: U.busy, onclick: () => look(redraw, true).catch(fail) }, U.newer ? T('Lên bản mới', 'Update now') : T('Kiểm bản mới', 'Check for updates')), h('button', { onclick: page }, T('Có gì mới', "What's new"))));
}
