// Cửa sổ nổi trên game: chỉ vẽ những gì cửa sổ chính gửi sang và báo lại lệnh. Không gửi phím nào vào game.
import { S, api, listen, loadLite } from './common.js';
import { WIDE, makeBoard } from './dock-ui.js';

const wire = new BroadcastChannel('tempersmith-dock'), tell = o => api('dock', { method: 'POST', body: JSON.stringify(o) }).catch(() => {}), root = document.getElementById('dock');
let size = '', key = 'F4', tradeIn = 'game';
const say = c => { if (c.cmd === 'link') api(tradeIn === 'browser' ? 'open' : 'open?in=game', { method: 'POST', body: c.url }).catch(() => {}); else { wire.postMessage(c); if (c.cmd === 'open') api('window', { method: 'POST', body: 'main' }).catch(() => {}); } };
/** Chữ vào clipboard qua app, vì cửa sổ này cố ý không giành quyền điều khiển nên trình duyệt không cho tự chép. */
const copy = text => api('clip', { method: 'POST', body: text }).then(() => true, () => false);
/* Cửa sổ đúng bằng nội dung: đo sau khi vẽ rồi xin đổi cỡ */
const fit = (mode, w, tall) => { const cap = Math.round((screen.availHeight || 900) * 0.92), hgt = Math.max(60, Math.min(tall, cap)), k = `${mode} ${w} ${hgt}`; /* chiều cao tối đa tính theo màn hình, chia lại cho mức phóng chữ */ root.style.setProperty('--cap', `${cap}px`); if (k !== size) { size = k; tell({ cmd: 'mode', mode, w, h: hgt }); } };
await Promise.all(['400 15px "Alegreya Sans"', '700 15px "Alegreya Sans"', '700 22px "Alegreya SC"'].map(f => document.fonts.load(f, 'aệ'))).catch(() => {});
await loadLite();
const board = makeBoard(root, { send: say, copy, onMode: fit, grab: () => tell({ cmd: 'grab' }), key: () => key });
const place = d => { key = d?.key || 'F4'; root.dataset.side = d?.side === 'right' ? 'right' : 'left'; };
wire.onmessage = ({ data }) => { if (data.shot) board.shot(data.shot); if (!data.brief) return; S.lang = data.brief.lang; document.documentElement.lang = S.lang; S.dock = data.brief.dock; tradeIn = data.brief.trade; place(data.brief.dock); board.feed(data.brief); };
listen({ dock: d => { if (d.toggle) { const open = board.mode() === 'open'; board.toggle(); if (!open) wire.postMessage({ cmd: 'hello' }); } if (d.side) { root.dataset.side = d.side; } }, pob: () => location.reload() });
new ResizeObserver(() => { const el = root.firstElementChild; if (el) { const z = board.mode() === 'handle' ? 1 : S.dock?.zoom || 1; fit(board.mode(), Math.ceil(WIDE[board.mode()] * z), Math.ceil(el.getBoundingClientRect().height)); } }).observe(root);
place(S.dock); board.draw(); wire.postMessage({ cmd: 'hello' });
window.tempersmith = { board, S }; document.body.dataset.ready = '1';
