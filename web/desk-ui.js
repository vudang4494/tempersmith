// Trang Path of Building: khung hình của chương trình gốc, thanh nối với app ở trên, và bảng kiểm build ở bên phải.
import { G, HOST, S, T, api, calmly, char, fmt, h, importBuild, modsOf, openLink, priceSnap, save, told } from './common.js';
import { judge, tally } from './check.js';
import { packed, pobVersion, ready, xmlOf } from './engine.js';
import { share } from './families.js';
import { itemText } from './pob.js';

const NARROW = 1160; // giao diện gốc xếp chỗ cho cửa sổ rộng cỡ này trở lên; hẹp hơn thì thu nhỏ cả khung
let D = null, tools = {}, note = '', noteAt = 0;
const PAGES = { TREE: ['cây passive', 'the tree'], SKILLS: ['tab Skills', 'the Skills tab'], ITEMS: ['tab Items', 'the Items tab'], CONFIG: ['tab Configuration', 'the Configuration tab'], CALCS: ['tab Calcs', 'the Calcs tab'] };
const ident = ch => `${ch.id}|${ch.rev || 0}|${ch.code?.length || 0}|${ch.done?.length || 0}`, owner = () => S.chars.find(c => c.id === D?.id);
const tell = m => { note = m; const at = noteAt = Date.now(); if (m) setTimeout(() => { if (noteAt === at) { note = ''; bar(); } }, 14000); bar(); };

/* ---- File của Path of Building: trên Windows là thư mục thật, trên bản web là kho của trình duyệt ---- */
const shelf = async (mode, f) => { const d = await new Promise((ok, no) => { const r = indexedDB.open('tempersmith-desk', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); try { return await new Promise((ok, no) => { const t = d.transaction('files', mode), q = f(t.objectStore('files')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
async function files(game) {
  if (HOST) return (await api(`desk/${game}`)).json(); const pre = `${game}:`;
  try { const keys = (await shelf('readonly', s => s.getAllKeys())).filter(k => k.startsWith(pre)), F = await Promise.all(keys.map(async k => ({ path: k.slice(pre.length), ...await shelf('readonly', s => s.get(k)) }))); return { files: F }; } catch { return { files: [] }; }
}
let chain = Promise.resolve();
function keepFile(game, { op, path, to, data }) {
  if (path === '/pob' || op === 'mkdir' && !path.startsWith('/pob/Builds/')) return;
  if (!HOST && path.startsWith('/pob/BuildPlanner/')) { if (op === 'write') { const a = h('a', { href: URL.createObjectURL(new Blob([data])), download: path.split('/').pop() }); document.body.append(a); a.click(); a.remove(); } return; }
  chain = chain.then(async () => {
    if (HOST) { await api(`desk/${game}?${new URLSearchParams({ op, path, to: to || '' })}`, { method: 'POST', body: data || '' }); return; } const k = `${game}:${path}`;
    if (op === 'write') await shelf('readwrite', s => s.put({ data, at: Date.now() }, k)); else if (op === 'remove') await shelf('readwrite', s => s.delete(k)); else if (op === 'rmdir' || op === 'rename') for (const q of await shelf('readonly', s => s.getAllKeys())) if (q === k || q.startsWith(`${k}/`)) { const v = op === 'rename' && await shelf('readonly', s => s.get(q)); if (v) await shelf('readwrite', s => s.put(v, `${game}:${to}${q.slice(k.length)}`)); await shelf('readwrite', s => s.delete(q)); }
  }).catch(e => tell(T(`Không ghi được file ${path.split('/').pop()}: ${told(e)}`, `Could not write ${path.split('/').pop()}: ${told(e)}`)));
}

/* ---- Phiên đang mở ---- */
const post = (m, move) => D?.W?.postMessage(m, move || []), input = s => post({ op: 'input', text: s });
const call = (m, move) => { const d = D; return new Promise((ok, no) => { const id = ++d.n; d.wait.set(id, { ok, no }); d.W.postMessage({ ...m, id }, move || []); }); }, lua = (fn, arg) => call({ op: 'call', fn, arg });
function close() { if (!D) return; clearTimeout(D.rest); D.W?.terminate(); D.seen?.disconnect(); for (const p of D.wait.values()) p.no(new Error(T('đã đóng', 'closed'))); D = null; }
function size() { const b = D.screen.getBoundingClientRect(), r = devicePixelRatio || 1; if (b.width < 50 || b.height < 50) return null; const scale = r * Math.min(1, b.width / NARROW); D.k = r / scale; return { w: Math.round(b.width * r), h: Math.round(b.height * r), scale }; }
const paid = g => { const u = priceSnap(g).u || {}, L = []; for (const [n, [each, count]] of Object.entries(u).sort((a, b) => a[1][0] - b[1][0])) { const line = `Hardcore price: ${fmt(each, g)}${count ? ` (${count} listed)` : ''}`; L.push(`${n}\t${line}`, `${n.split(', ')[0]}\t${line}`); } return L.join('\n'); };

async function start(ch) {
  close(); const canvas = h('canvas', { 'aria-label': 'Path of Building' }), screen = h('div', { className: 'dscreen', tabIndex: 0 }, canvas), top = h('header', { className: 'dbar' }), check = h('aside', { className: 'dcheck' }), root = h('div', { className: 'pobdesk' }, top, h('div', { className: 'dstage' }, screen, check));
  const d = D = { game: ch.game, id: ch.id, who: ident(ch), root, top, check, screen, canvas, wait: new Map(), n: 0, st: { view: '', name: '' }, at: 'load', keys: new Set() }; wire(d); bar(); await ready(); if (D !== d) return;
  if (!packed(ch.game)) { d.at = 'none'; bar(); return; }
  d.W = new Worker(new URL('desk-worker.js', import.meta.url), { type: 'module' }); d.W.onmessage = e => { if (D === d) heard(e.data); }; d.W.onerror = e => { e.preventDefault?.(); d.at = 'dead'; d.error = e.message || T('trình duyệt không chạy được', 'the browser cannot run it'); bar(); };
  try {
    const [F, xml] = await Promise.all([files(ch.game).catch(() => ({ files: [] })), ch.code ? xmlOf(ch) : null]); if (D !== d) return; d.shared = F.shared; await new Promise(r => requestAnimationFrame(r)); const z = size() || { w: 1280, h: 720, scale: 1 }; d.z = z; canvas.width = z.w; canvas.height = z.h;
    const off = canvas.transferControlToOffscreen(); await call({ op: 'start', game: ch.game, canvas: off, size: z, files: F.files, open: xml && { name: ch.name, xml } }, [off]); if (D !== d) return;
    d.at = 'ready'; await lua('desk_prices', paid(ch.game)); d.seen = new ResizeObserver(() => { const n = D === d && size(); if (n && (n.w !== d.z.w || n.h !== d.z.h || n.scale !== d.z.scale)) { d.z = n; post({ op: 'size', size: n }); } }); d.seen.observe(screen); bar(); if (screen.isConnected && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) screen.focus({ preventScroll: true });
  } catch (e) { if (D === d) { d.at = 'dead'; d.error = told(e); bar(); } }
}
/** Mở nhân vật khác trong phiên đang chạy. */
async function load(ch) { const d = D; d.id = ch.id; d.who = ident(ch); d.list = d.facts = null; delete d.ask; try { await lua('desk_prices', paid(ch.game)); if (ch.code) await lua('desk_open', `${ch.name}\n${await xmlOf(ch)}`); } catch (e) { tell(told(e)); } bar(); }

function heard(m) {
  if (m.id) { const p = D.wait.get(m.id); D.wait.delete(m.id); if (p) m.err ? p.no(new Error(m.err)) : p.ok(m.ok); return; }
  if (m.ev === 'load') { D.load = m; bar(); }
  else if (m.ev === 'state') { const [rev, unsaved, home, view, name, item, rarity] = m.text.split('\t'); D.st = m.text === 'LIST' ? { list: true, name: '' } : { rev, unsaved: unsaved === '1', home: home === '1', view, name, item, rarity }; if (m.text === 'LIST') D.list = null; bar(); }
  else if (m.ev === 'audit') { D.list = judge(m.facts, D.game, clashes(m.facts, D.game)); D.busy = !m.facts.done; bar(); }
  else if (m.ev === 'file') keepFile(D.game, m);
  else if (m.ev === 'copy') navigator.clipboard?.writeText(m.text).catch(() => { const t = h('textarea', { value: m.text }); document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); D?.screen.focus({ preventScroll: true }); });
  else if (m.ev === 'url') visit(m.url);
  else if (m.ev === 'fetch') bring(m);
  else if (m.ev === 'app') asked(m.what, m.data);
  else if (m.ev === 'dead') { D.at = 'dead'; D.error = m.error; bar(); }
}
async function visit(url) {
  if (url.startsWith('/pob')) return tell(T('Thư mục Build Planner của game: Documents\\My Games\\Path of Exile 2\\BuildPlanner', 'Build Planner folder of the game: Documents\\My Games\\Path of Exile 2\\BuildPlanner'));
  if (!HOST) return openLink(url); try { await api('open', { method: 'POST', body: url }); } catch { navigator.clipboard?.writeText(url).catch(() => {}); tell(T(`App chỉ tự mở các trang quen thuộc. Link đã nằm trong clipboard: ${url}`, `The app only opens well-known sites. The link is in your clipboard: ${url}`)); }
}
/** Path of Building xin tải một trang: chỉ mã build từ các trang chia sẻ, chương trình Windows tải hộ. */
async function bring({ id, url }) { const d = D, end = (body, error) => { if (D === d) post({ op: 'fetched', key: id, body, error }); }; if (!HOST) return end('', 'Not available in the browser version. Copy the build code and paste it instead.'); try { end(await (await api('build', { method: 'POST', body: /^https?:/.test(url) ? url : `https://${url}` })).text()); } catch { end('', 'This address is not available in Tempersmith. Copy the build code and paste it instead.'); } }
const SAY = {
  login: () => T('App không đăng nhập GGG thay bạn, vì quyền đăng nhập đó GGG cấp riêng cho Path of Building. Xuất mã từ Path of Building hoặc lấy link pobb.in của bạn rồi dán ở tab Import.', 'The app does not sign in to GGG for you; that permission belongs to Path of Building only. Export a code there, or paste your pobb.in link in the Import tab.'),
  share: () => { visit('https://pobb.in/'); return T('Mã build đã nằm trong clipboard và trang pobb.in đang mở: dán vào đó để lấy link chia sẻ.', 'The build code is in your clipboard and pobb.in is opening: paste it there to get a link.'); },
  timeless: () => T('App không mang bảng tra Timeless Jewel (170 MB). Muốn dò loại jewel này thì dùng Path of Building gốc.', 'The Timeless Jewel tables (170 MB) are not part of the app. To search for one, use the original Path of Building.'),
  alone: () => T('Nút này gọi một chương trình phụ chỉ có trong Path of Building gốc.', 'This button needs a helper that only the original program has.'),
};
async function asked(what, data) {
  if (what === 'say') return tell(SAY[data]?.() || '');
  if (what === 'save') { try { await keep(data, owner()); tell(T(`Đã lưu vào ${owner()?.name || char().name}. Các trang khác tính lại theo build này.`, `Saved to ${owner()?.name || char().name}. The other pages now use this build.`)); } catch (e) { tell(told(e)); } }
  if (what === 'trade') { try { await keep(await lua('desk_xml'), D.st.home || D.linked === D.st.name ? owner() : null); tools.go('me', 'gear'); } catch (e) { tell(told(e)); } }
}
/** Ghi build đang mở vào một nhân vật của app. Không chỉ định thì app tự nhận ra nhân vật cũ hoặc thêm mới. */
async function keep(xml, into) { const d = D; await importBuild(xml, into); const ch = char(); d.id = ch.id; d.who = ident(ch); d.linked = d.st.name; save(); tools.persist(); }

/** Hai dòng cùng nhóm mod trên một món: game không bao giờ cho ra món đó. */
export function clashes(F, game) {
  const out = []; for (const g of F.gear) if (g.raw) try { const t = itemText(g.raw, game, n => G[game].byName.get(n)?.c), M = t ? modsOf(t, game).filter(m => !/^[?#]/.test(m.g)) : [], p = M.flatMap((a, i) => M.slice(i + 1).filter(b => share(a, b)).map(b => [a, b]))[0]; if (p) out.push({ slot: g.slot, a: p[0].txt.join(', '), b: p[1].txt.join(', ') }); } catch { /* món lạ thì bỏ qua */ } return out;
}

/* ---- Chuột và phím ---- */
const KEY = { Enter: 'RETURN', Escape: 'ESCAPE', Tab: 'TAB', Backspace: 'BACK', Delete: 'DELETE', Insert: 'INSERT', Home: 'HOME', End: 'END', PageUp: 'PAGEUP', PageDown: 'PAGEDOWN', ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', ' ': 'SPACE' }, BUTTON = ['LEFTBUTTON', 'MIDDLEBUTTON', 'RIGHTBUTTON', 'MOUSE4', 'MOUSE5'], bytes = new TextEncoder();
const keyOf = e => KEY[e.key] || (/^F\d+$/.test(e.key) ? e.key : /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : /^Digit\d$/.test(e.code) ? e.code[5] : [...e.key].length === 1 ? e.key.toLowerCase() : null);
function wire(d) {
  const s = d.screen, on = (n, f, o) => s.addEventListener(n, e => { if (D === d && d.at === 'ready') f(e); }, o); let spun = 0;
  const mods = e => { for (const [k, v] of [['CTRL', e.ctrlKey || e.metaKey], ['SHIFT', e.shiftKey], ['ALT', e.altKey]]) if (v !== d.keys.has(k)) { v ? d.keys.add(k) : d.keys.delete(k); input(`${v ? 'hold' : 'free'} ${k}`); } }, move = e => { const b = d.canvas.getBoundingClientRect(); mods(e); input(`move ${Math.round((e.clientX - b.left) * d.k)} ${Math.round((e.clientY - b.top) * d.k)}`); };
  on('pointermove', move); on('pointerdown', e => { e.preventDefault(); s.focus({ preventScroll: true }); try { s.setPointerCapture(e.pointerId); } catch { /* con trỏ giả lập */ } move(e); const now = performance.now(), two = e.button === 0 && now - (d.hit || 0) < 400 && Math.hypot(e.clientX - d.hx, e.clientY - d.hy) < 5; d.hit = two ? 0 : now; d.hx = e.clientX; d.hy = e.clientY; if (BUTTON[e.button]) input(`down ${BUTTON[e.button]} ${two ? 2 : 1}`); });
  on('pointerup', e => { move(e); if (BUTTON[e.button]) input(`up ${BUTTON[e.button]}`); }); on('contextmenu', e => e.preventDefault()); on('auxclick', e => e.preventDefault());
  on('wheel', e => { e.preventDefault(); move(e); spun += e.deltaMode ? e.deltaY * 33 : e.deltaY; while (Math.abs(spun) >= 50) { const k = spun < 0 ? 'WHEELUP' : 'WHEELDOWN'; input(`down ${k} 1`); input(`up ${k}`); spun = Math.abs(spun) <= 100 ? 0 : spun - Math.sign(spun) * 100; } }, { passive: false });
  on('keydown', e => { mods(e); const c = e.ctrlKey || e.metaKey; if (c && e.code === 'KeyV') return; const k = keyOf(e); if (!k || /^(Control|Shift|Alt|Meta)$/.test(e.key)) return; if (k === 'F12' || k === 'F11') return; e.preventDefault(); input(`down ${k} 1`); if ([...e.key].length === 1 && (!c || e.getModifierState('AltGraph'))) input(`char ${[...bytes.encode(e.key)].map(x => x.toString(16).padStart(2, '0')).join('')}`); });
  on('keyup', e => { mods(e); const k = keyOf(e); if (k && !((e.ctrlKey || e.metaKey) && e.code === 'KeyV')) input(`up ${k}`); });
  on('paste', e => { const t = e.clipboardData?.getData('text'); e.preventDefault(); e.stopPropagation(); if (!t) return; post({ op: 'clip', text: t }); input('hold CTRL'); input('down v 1'); input('up v'); if (!d.keys.has('CTRL')) input('free CTRL'); });
  on('blur', () => { d.keys.clear(); input('blur'); });
}

/* ---- Thanh trên và bảng kiểm ---- */
const btn = (t, f, o = {}) => h('button', { className: `small ${o.main ? 'main' : ''}${o.bad ? 'alarm' : ''}`, disabled: !!o.off, title: o.title || null, 'aria-pressed': o.on == null ? null : String(o.on), onclick: async () => { try { await f(); } catch (e) { tell(told(e)); } } }, t);
const count = L => { const n = tally(L); return n.bad || n.warn ? [n.bad && T(`${n.bad} lỗi`, `${n.bad} error${n.bad > 1 ? 's' : ''}`), n.warn && T(`${n.warn} chỗ nên sửa`, `${n.warn} to improve`)].filter(Boolean).join(', ') : T('không có lỗi', 'no errors'); };
export { count as countText };
/** Danh sách điều tìm được. open: mở đúng tab trong Path of Building. */
export function findings(L, open) {
  const NAME = { bad: T('Sai, sửa trước', 'Wrong, fix first'), warn: T('Nên sửa', 'Worth fixing'), note: T('Nên biết', 'Good to know') };
  return ['bad', 'warn', 'note'].map(k => [k, L.filter(x => x.lv === k)]).filter(([, q]) => q.length).map(([k, q]) => h('section', { className: `find f-${k}` }, h('h3', null, NAME[k]), h('ul', null, q.map(x => h('li', null, h('p', null, T(x.vi, x.en)), x.how ? h('p', { className: 'dim' }, T(...x.how)) : '', open && PAGES[x.go] ? h('button', { className: 'link', onclick: () => open(x.go) }, T(`Mở ${PAGES[x.go][0]}`, `Open ${PAGES[x.go][1]}`)) : '')))));
}
/* Kiểm build gửi kết quả dồn dập: chỉ vẽ lại phần thật sự đổi, và không bao giờ vẽ giữa lúc người dùng đang bấm */
let drawnTop = '', drawnCheck = '';
const bar = () => calmly('desk', draw);
function draw() {
  if (!D) return; const { st, at } = D, ch = owner(), L = D.list, shown = (S.deskCheck ?? innerWidth >= 1100) && !st.list && (at === 'ready' || at === 'load' && !!ch?.code), show = v => { S.deskCheck = v; save(); bar(); };
  const doing = at === 'load' ? D.load?.at === 'pull' ? T(`Đang nạp Path of Building ${Math.round(100 * D.load.done / (D.load.total || D.load.done))}%`, `Loading Path of Building ${Math.round(100 * D.load.done / (D.load.total || D.load.done))}%`) : T('Đang mở Path of Building', 'Opening Path of Building') : at === 'dead' ? T(`Path of Building dừng: ${D.error}`, `Path of Building stopped: ${D.error}`) : at === 'none' ? T('Game này chưa có gói Path of Building.', 'There is no Path of Building package for this game.') : st.list ? D.shared ? T('Kho build dùng chung với Path of Building trên máy bạn', 'Build folder shared with Path of Building on your computer') : T('Kho build của app', 'Builds kept by the app') : '';
  const kids = [h('div', { className: 'dname' }, h('b', null, at === 'ready' && !st.list ? st.name || ch?.name : `Path of Building ${pobVersion(D.game)}`), h('span', { className: at === 'dead' ? 'warn' : 'dim' }, doing || (st.unsaved ? T('có thay đổi chưa lưu', 'unsaved changes') : `Path of Building ${pobVersion(D.game)}`)))];
  if (D.ask) kids.push(h('div', { className: 'dtools' }, h('span', null, T(`${ch?.name || st.name} có thay đổi chưa lưu.`, `${ch?.name || st.name} has unsaved changes.`)), btn(T('Lưu rồi chuyển', 'Save, then switch'), async () => { const next = D.ask; await keep(await lua('desk_xml'), owner()); S.cur = next.id; save(); delete D.ask; turn(next); tools.persist(); }, { main: true }), btn(T('Bỏ thay đổi', 'Discard'), () => { const next = D.ask; delete D.ask; turn(next); })));
  else if (at === 'dead') kids.push(h('div', { className: 'dtools' }, btn(T('Mở lại', 'Reopen'), () => { start(char()); tools.persist(); }, { main: true })));
  else if (at === 'ready') kids.push(h('div', { className: 'dtools' },
    st.list && ch?.code ? btn(T(`Mở ${ch.name}`, `Open ${ch.name}`), () => load(ch), { main: true }) : '',
    st.item ? btn(T(`Giá và cách craft: ${st.item}`, `Price and craft: ${st.item}`), async () => { const raw = await lua('desk_shown'), t = raw && itemText(raw, D.game, n => G[D.game].byName.get(n)?.c); if (t) tools.open(t); }) : '',
    st.list ? '' : D.game === 'poe2' ? btn(T('Đưa vào game', 'Send to the game'), async () => { const [n, ...f] = (await lua('desk_plan')).split('\n'); if (!+n) throw new Error(f[0] || T('chưa có build để đưa vào', 'nothing to send')); await chain; tell(HOST ? T(`Đã ghi ${f.map(x => x.replace(/\.build$/, '')).join(', ')}. Trong game mở Build Planner là thấy.`, `Wrote ${f.map(x => x.replace(/\.build$/, '')).join(', ')}. Open the Build Planner in game to see it.`) : T('Đã tải file .build. Chép vào Documents\\My Games\\Path of Exile 2\\BuildPlanner.', 'Downloaded the .build file. Put it in Documents\\My Games\\Path of Exile 2\\BuildPlanner.')); }, { title: T('Ghi file cho Build Planner của Path of Exile 2', 'Writes a file for the Build Planner of Path of Exile 2') }) : '',
    st.list ? '' : st.home ? btn(T(`Lưu vào ${ch?.name || ''}`, `Save to ${ch?.name || ''}`), async () => asked('save', await lua('desk_xml').then(async x => { await call({ op: 'run', src: "main.modes.BUILD:ResetModFlags() return ''" }); return x; })), { main: st.unsaved, off: !st.unsaved }) : btn(T('Dùng build này trong app', 'Use this build in the app'), async () => { await keep(await lua('desk_xml'), D.linked === st.name ? owner() : null); tell(T(`Đã thêm thành ${char().name}. Nút này vẫn cập nhật khi bạn sửa tiếp.`, `Added as ${char().name}. Press again to update it after more changes.`)); }, { main: true }),
    !st.list ? btn(L ? `${T('Kiểm build', 'Build check')}: ${count(L)}` : T('Kiểm build', 'Build check'), () => show(!shown), { on: !!shown, bad: !shown && !!L?.some(x => x.lv === 'bad') }) : ''));
  const L0 = JSON.stringify([D.game, D.id, ch?.name, ch?.code?.length, st, at, doing, note, D.ask?.id, D.linked, L && count(L), !!shown, S.lang]); if (drawnTop !== L0 || !D.top.firstChild) { drawnTop = L0; D.top.replaceChildren(...kids, ...(note ? [h('p', { className: 'dnote', role: 'status' }, note)] : [])); } D.root.classList.toggle('checking', !!shown); D.root.dataset.at = at;
  const C0 = shown ? JSON.stringify([D.id, D.game, L, !!D.busy, S.lang]) : ''; if (shown && (drawnCheck !== C0 || !D.check.firstChild)) { drawnCheck = C0; const y = D.check.scrollTop; D.check.replaceChildren(h('h2', null, T('Kiểm build', 'Build check')), h('p', { className: 'dim' }, !L ? T('Đang đọc build...', 'Reading the build...') : D.busy ? T('Đang thử từng support và từng giả định...', 'Testing each support and assumption...') : L.length ? T('Đo lại mỗi khi bạn đổi build.', 'Measured again whenever you change the build.') : T('Không thấy chỗ nào sai.', 'Nothing looks wrong.')), ...findings(L || [], v => { lua('desk_view', v); D.screen.focus({ preventScroll: true }); })); D.check.scrollTop = y; }
}
const turn = ch => { if (ch.game !== D.game || D.at === 'dead') { start(ch); tools.redraw(); } else load(ch); };

/** Trang chính của file này. Khung hình là một phần tử giữ nguyên qua các lần vẽ lại trang. */
export function deskPage(o) {
  tools = o; const ch = char(); if (!D) { start(ch); return D.root; } clearTimeout(D.rest); D.rest = null; post({ op: 'rest', on: false });
  if (D.who !== ident(ch) && !D.ask) { if (D.st.unsaved && D.at === 'ready') D.ask = ch; else if (ch.game !== D.game || D.at !== 'ready') start(ch); else load(ch); } else if (D.ask && D.who === ident(ch)) delete D.ask; else if (D.ask) D.ask = ch;
  bar(); return D.root;
}
/** Rời trang: giữ thêm 3 phút cho lần quay lại, hết giờ thì trả RAM. Còn thay đổi chưa lưu thì không đóng. */
addEventListener('blur', () => post({ op: 'rest', on: true })); addEventListener('focus', () => post({ op: 'rest', on: !D?.screen.isConnected }));
export function deskAway() { if (!D || D.rest) return; const d = D; post({ op: 'rest', on: true }); if (d.at === 'ready') lua('desk_settings').catch(() => {}); d.rest = setTimeout(function end() { if (D !== d) return; if (d.st.unsaved) { d.rest = setTimeout(end, 18e4); return; } close(); }, 18e4); }
/** Món vừa copy trong game: hiện ngay trong tab Items. Trả false nếu không phải món đồ mặc được. */
export async function deskItem(text) { if (D?.at !== 'ready' || D.st.list || !/^Rarity: (Magic|Rare|Unique|Normal)/m.test(text)) return false; try { return !!await lua('desk_item', text.replace(/\r/g, '')); } catch { return false; } }
/** Cho bài test và cho việc soi lỗi: chạy một đoạn Lua trong phiên đang mở. */
export const deskRun = src => call({ op: 'run', src });
