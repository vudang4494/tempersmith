// Giá loot ngay trên màn hình: người chơi bấm một phím, phần Windows chụp cửa sổ game đúng một lần, ở đây đọc tên từng món, tra giá rồi vẽ thẻ giá trong suốt để phần Windows đặt đè lên game.
// Ảnh chụp chỉ nằm trong bộ nhớ máy này: không ghi ra đĩa, không gửi đi đâu.
import { G, S, T, api, h, marketOf, priceSnap } from './common.js';
import { coinCell } from './art.js';
import { NEAR, appraise, grade, merge, names, spot } from './loot.js';

export const lootOf = () => ({ on: false, key: 'F3', ...S.loot });
const pool = { g: null, L: [], up: null, n: 0, wait: new Map() }, ask = (w, q, move = []) => new Promise((ok, no) => { const id = ++pool.n; pool.wait.set(id, [ok, no]); w.postMessage({ ...q, id }, move); });
/** Dựng sẵn mắt đọc cho một game: vẽ mẫu mọi cái tên mất chừng một giây, làm một lần. */
export function wakeEyes(g) {
  const key = `${g}|${priceSnap(g).league}`; if (pool.g === key) return pool.up; pool.g = key; const n = Math.max(1, Math.min(3, Math.floor((navigator.hardwareConcurrency || 4) / 3)));
  while (pool.L.length < n) { const w = new Worker(new URL('sight-worker.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data: d }) => { const q = pool.wait.get(d.id); pool.wait.delete(d.id); if (q) d.err ? q[1](new Error(d.err)) : q[0](d.ok); }; w.onerror = e => { for (const q of pool.wait.values()) q[1](new Error(e.message || 'worker')); pool.wait.clear(); }; pool.L.push(w); }
  const list = names(priceSnap(g), G[g].data.bases.map(b => b.n), marketOf(g)?.ids); return pool.up = Promise.all(pool.L.map(w => ask(w, { names: list })));
}
/** Đọc một ảnh RGBA (bgr: Windows xếp màu ngược) thành các nhãn có giá. */
export async function look(g, buf, W, H, bgr = false) {
  await wakeEyes(g); const n = pool.L.length, lap = Math.round(H * 0.07), cut = Array.from({ length: n }, (_, i) => [Math.max(0, Math.floor(H * i / n) - (i ? lap : 0)), Math.min(H, Math.floor(H * (i + 1) / n) + (i < n - 1 ? lap : 0))]);
  const all = merge(await Promise.all(pool.L.map((w, i) => { const [a, b] = cut[i], part = buf.slice(a * W * 4, b * W * 4); return ask(w, { buf: part, W, top: a, tall: H, bgr }, [part]); }))); return { all, loot: appraise(all, priceSnap(g)) };
}

// ---------- Vẽ thẻ giá ----------
const imgs = new Map(), load = src => imgs.get(src) || imgs.set(src, new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; })).get(src);
const num = v => { const f = x => S.lang === 'vi' ? String(x).replace('.', ',') : String(x); return v < 0.01 ? `< ${f(0.01)}` : f(v >= 10 ? Math.round(v) : +v.toFixed(v >= 1 ? 1 : 2)); };
/** Số tiền gọn cho thẻ: [chữ, tên orb]. */
export const short = (v, snap, g) => v >= snap.divine * NEAR ? [num(v / snap.divine), 'Divine Orb'] : [num(v), g === 'poe2' ? 'Exalted Orb' : 'Chaos Orb'];
const TONE = [{ bg: 'rgba(4,18,22,.72)', line: 'rgba(120,150,150,.35)', fg: '#b9c9c6' }, { bg: 'rgba(4,20,25,.9)', line: '#3f6a70', fg: '#f4ead6' }, { bg: 'rgba(20,22,14,.94)', line: '#c79a45', fg: '#ffe2a3' }, { bg: 'rgba(48,26,6,.97)', line: '#ffcf6b', fg: '#fff3d2' }];
const plate = (c, x, y, w, h2, t, k) => { c.beginPath(); c.roundRect(x + 0.5, y + 0.5, w - 1, h2 - 1, 4 * k); c.fillStyle = t.bg; c.fill(); c.strokeStyle = t.line; c.lineWidth = Math.max(1, 1.4 * k); c.stroke(); };
const font = (px, bold = true) => `${bold ? 600 : 400} ${px}px ${bold ? 'Grenze' : 'BVN'}, sans-serif`;
/** Mọi thứ cần vẽ cho màn hình rộng W cao H. Trả về { box, draw(c) }: box là vùng nhỏ nhất chứa đủ, draw vẽ vào một canvas có gốc ở góc của vùng đó. */
export async function tags(g, { all, loot }, W, H) {
  const snap = priceSnap(g), k = H / 1080, probe = document.createElement('canvas').getContext('2d'), put = [], coin = {}; await document.fonts.load(font(20)); await document.fonts.load(font(14, false));
  for (const n of ['Divine Orb', g === 'poe2' ? 'Exalted Orb' : 'Chaos Orb']) { const q = coinCell(g, n); coin[n] = q && { ...q, img: await load(q.src) }; }
  const wide = (t, f) => { probe.font = f; return probe.measureText(t).width; }, L = [...loot].sort((a, b) => grade(b, snap.divine) - grade(a, snap.divine) || b.total - a.total);
  for (const x of L) {
    const lv = grade(x, snap.divine), hh = Math.round(Math.max(22 * k, Math.min(34 * k, x.h * 0.78)) * (lv ? 1 : 0.84)), big = font(hh * 0.7), small = font(hh * 0.4, false), ic = Math.round(hh * 0.86); let t, sub = '';
    if (x.kind === 'maybe') { const [a, ua] = short(x.low, snap, g), [b, ub] = short(x.each, snap, g); t = ua === ub ? [`${a}${T(' đến ', ' to ')}${b}`, ub] : [a, ua, `${T('đến', 'to')} ${b}`, ub]; sub = T(`1 trong ${x.of} Unique`, `1 of ${x.of} Uniques`); } else { t = x.n === 'Divine Orb' ? [num(x.total), g === 'poe2' ? 'Exalted Orb' : 'Chaos Orb'] : short(x.total, snap, g); if (x.q > 1) { const e = short(x.each, snap, g); sub = `${x.q} × ${e[0]}`; } if (snap.guess?.includes(x.n) || x.few) t[0] = `~${t[0]}`; }
    const w = Math.round(hh * 0.34 + wide(t[0], big) + hh * 0.12 + ic + (t[2] ? hh * 0.32 + wide(t[2], big) + ic : 0) + (sub ? hh * 0.24 + wide(sub, small) : 0) + hh * 0.28), at = spot(x, w, hh, W, H, all, put); put.push({ ...at, x0: x, lv, t, sub, big, small, ic, hh });
  }
  const sum = loot.reduce((a, x) => a + x.total, 0), top = L[0], hd = Math.round(34 * k), hf = font(hd * 0.52), line = !loot.length ? [T('Không thấy món nào có giá. Bật hiện loot rồi bấm lại.', 'No priced loot found. Show item labels and press again.'), null] : [T(`${loot.length} món có giá, tổng khoảng ${short(sum, snap, g)[0]}`, `${loot.length} priced items, about ${short(sum, snap, g)[0]} in total`), short(sum, snap, g)[1]];
  const hw = Math.round(wide(line[0], hf) + (line[1] ? hd * 0.95 : 0) + hd * 0.9), head = { x: Math.round((W - hw) / 2), y: Math.round(H * 0.1), w: hw, h: hd }, ring = put.filter(p => p.lv === 3).map(p => p.x0), rects = [head, ...put, ...ring.map(r => ({ x: r.x - 8 * k, y: r.y - 8 * k, w: r.w + 16 * k, h: r.h + 16 * k }))];
  const x0 = Math.max(0, Math.floor(Math.min(...rects.map(r => r.x)) - 6 * k)), y0 = Math.max(0, Math.floor(Math.min(...rects.map(r => r.y)) - 6 * k)), x1 = Math.min(W, Math.ceil(Math.max(...rects.map(r => r.x + r.w)) + 6 * k)), y1 = Math.min(H, Math.ceil(Math.max(...rects.map(r => r.y + r.h)) + 6 * k));
  const orb = (c, n, x, y, s) => { const q = coin[n]; if (q?.img) c.drawImage(q.img, q.x, q.y, q.w, q.h, x, y, s, s); };
  const draw = c => { c.save(); c.translate(-x0, -y0); c.textBaseline = 'middle';
    for (const r of ring) { c.save(); c.shadowColor = '#ffb84d'; c.shadowBlur = 14 * k; c.strokeStyle = '#ffcf6b'; c.lineWidth = 2.4 * k; c.beginPath(); c.roundRect(r.x - 3 * k, r.y - 3 * k, r.w + 6 * k, r.h + 6 * k, 4 * k); c.stroke(); c.restore(); }
    for (const p of put) { const t = TONE[p.lv], my = p.y + p.hh / 2 + p.hh * 0.04; plate(c, p.x, p.y, p.w, p.hh, t, k); let x = p.x + p.hh * 0.34; c.fillStyle = t.fg; c.font = p.big; c.fillText(p.t[0], x, my); x += wide(p.t[0], p.big) + p.hh * 0.12; orb(c, p.t[1], x, p.y + (p.hh - p.ic) / 2, p.ic); x += p.ic; if (p.t[2]) { x += p.hh * 0.2; c.fillText(p.t[2], x, my); x += wide(p.t[2], p.big) + p.hh * 0.12; orb(c, p.t[3], x, p.y + (p.hh - p.ic) / 2, p.ic); x += p.ic; } if (p.sub) { c.font = p.small; c.globalAlpha = 0.8; c.fillText(p.sub, x + p.hh * 0.2, my); c.globalAlpha = 1; } }
    plate(c, head.x, head.y, head.w, head.h, TONE[top && grade(top, snap.divine) > 1 ? 2 : 1], k); c.font = hf; c.fillStyle = '#f4ead6'; c.fillText(line[0], head.x + hd * 0.4, head.y + hd * 0.54); if (line[1]) orb(c, line[1], head.x + head.w - hd * 1.1, head.y + hd * 0.1, hd * 0.8); c.restore(); };
  return { box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, draw, put, head };
}
/** Một dòng nhỏ ở giữa phía trên màn hình game, trong lúc chờ đọc hoặc khi không chụp được. */
async function word(text, W, H) { const k = H / 1080, hd = Math.round(32 * k), f = font(hd * 0.52); await document.fonts.load(f); const c = document.createElement('canvas').getContext('2d'); c.font = f; const w = Math.round(c.measureText(text).width + hd), box = { x: Math.round((W - w) / 2), y: Math.round(H * 0.1), w, h: hd }; return { box, draw: c2 => { plate(c2, 0, 0, w, hd, TONE[1], k); c2.font = f; c2.fillStyle = '#f4ead6'; c2.textBaseline = 'middle'; c2.fillText(text, hd * 0.5, hd * 0.54); } }; }
/** Gửi hình trong suốt sang phần Windows. free: không gắn với nhãn nào nên di chuyển cũng không ẩn. Trả false nếu người chơi đã di chuyển, thẻ sẽ lệch chỗ. */
async function lay({ box, draw }, ms, free, id) { const cv = document.createElement('canvas'); cv.width = box.w; cv.height = box.h; const c = cv.getContext('2d', { willReadFrequently: true }); draw(c); const r = await api(`tags?id=${id}&x=${box.x}&y=${box.y}&w=${box.w}&h=${box.h}&ms=${ms}&free=${free ? 1 : 0}`, { method: 'POST', body: c.getImageData(0, 0, box.w, box.h).data }); return r.status !== 202; }

let busy = false, next = null, last = null;
export const lastLoot = () => last;
/** Phần Windows vừa chụp xong theo phím bấm của người chơi. done: báo cho bảng cạnh game vẽ lại. */
export async function onShot(d, done = () => {}) {
  const { id, w: W, h: H, game: g, blank } = d; if (!lootOf().on || !G[g]) return; if (busy) { next = d; return; } busy = true; const t0 = performance.now();
  try {
    if (blank) { await lay(await word(T('Không chụp được cửa sổ game. Đặt hiển thị là Windowed Fullscreen.', 'Could not capture the game window. Set the display to Windowed Fullscreen.'), W, H), 5000, true, id); return; }
    const buf = await (await api(`shot?id=${id}`)).arrayBuffer(), hold = word(T('Đang đọc loot…', 'Reading loot…'), W, H).then(x => lay(x, 6000, true, id)); const r = await look(g, buf, W, H, true); await hold;
    last = { at: Date.now(), g, ms: Math.round(performance.now() - t0), items: [...r.loot].sort((a, b) => b.total - a.total), seen: r.all.length }; const t = await tags(g, r, W, H); if (!await lay(t, 7000, !r.loot.length, id)) await lay(await word(r.loot.length ? T(`Bạn đã di chuyển. Bấm ${lootOf().key} lại để xem giá.`, `You moved. Press ${lootOf().key} again for prices.`) : T('Không thấy món nào có giá.', 'No priced loot found.'), W, H), 2500, true, id); done();
  } catch (e) { console.warn('loot', e); try { await lay(await word(T('Không đọc được lần này. Bấm lại thử.', 'Could not read it this time. Press again.'), W, H), 3000, true, id); } catch { /* cửa sổ game đã đóng */ } } finally { busy = false; if (next) { const d2 = next; next = null; onShot(d2, done); } }
}

// ---------- Thử bằng ảnh chụp ----------
let shown = null;
/** Ô dán ảnh chụp màn hình để xem app đọc được gì, dùng được cả ở bản web. */
export function tryLens(g) {
  const out = h('div', { className: 'lensout', role: 'status' }), say = t => out.replaceChildren(h('p', { className: 'dim small' }, t));
  const paint = async ({ bmp, r, g: g1 }) => { const W = bmp.width, H = bmp.height, cv = h('canvas', { width: W, height: H, role: 'img', 'aria-label': T('Ảnh chụp kèm giá', 'Screenshot with prices'), onclick: e => e.target.classList.toggle('big') }), c = cv.getContext('2d'); c.drawImage(bmp, 0, 0); const t = await tags(g1, r, W, H); c.save(); c.translate(t.box.x, t.box.y); t.draw(c); c.restore(); out.replaceChildren(cv, h('p', { className: 'dim small' }, T(`Nhận ra ${r.all.length} nhãn, ${r.loot.length} món có giá.`, `Recognised ${r.all.length} labels, ${r.loot.length} of them priced.`))); };
  const take = async file => { if (!file?.type?.startsWith('image/')) return say(T('Đây không phải ảnh.', 'That is not an image.')); say(T('Đang đọc ảnh…', 'Reading the image…')); try { const bmp = await createImageBitmap(file), W = bmp.width, H = bmp.height; if (W * H > 5e7) throw new Error('big'); const c = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true }); c.drawImage(bmp, 0, 0); const r = await look(g, c.getImageData(0, 0, W, H).data.buffer, W, H); await paint(shown = { bmp, r, g }); } catch { say(T('Không đọc được ảnh này.', 'Could not read this image.')); } };
  const pick = h('input', { type: 'file', accept: 'image/*', className: 'sr', onchange: e => take(e.target.files[0]) }), box = h('div', { className: 'lens', tabIndex: 0, onpaste: e => { const f = [...e.clipboardData.files][0]; if (f) { e.preventDefault(); take(f); } }, ondragover: e => { e.preventDefault(); box.classList.add('over'); }, ondragleave: () => box.classList.remove('over'), ondrop: e => { e.preventDefault(); box.classList.remove('over'); take(e.dataTransfer.files[0]); } },
    h('p', null, h('b', null, T('Thử ngay bằng một ảnh chụp', 'Try it on a screenshot')), h('small', null, T('Trong game bấm Print Screen lúc loot đang hiện, rồi bấm vào ô này và Ctrl+V. Ảnh không rời khỏi máy bạn.', 'Press Print Screen in game with loot labels showing, click this box and press Ctrl+V. The image never leaves your computer.'))), h('label', { className: 'btn small' }, T('Chọn ảnh', 'Choose image'), pick)); if (shown?.g === g) paint(shown).catch(() => {}); return h('div', { className: 'lensbox' }, box, out);
}
