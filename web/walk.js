// Lên level thì bấm điểm nào: đường tới điểm lớn kế tiếp, từng điểm một theo thứ tự bấm, kèm ảnh chụp đúng chỗ đó trên cây.
// Hai nguồn: build người chơi đang theo, hoặc điểm app đo thấy lợi nhất trên chính nhân vật này. Bảng cạnh game và cửa sổ chính cùng đọc ở đây.
import { E, chart, drawTree, holds, replant } from './engine.js';
import { S, char, save } from './common.js';
import { treeOf } from './tree-ui.js';
import { graft } from './tree.js';
import { book, mesh, painter } from './tree-gl.js';
import { guidesFor, isGuide } from './read-ui.js';
import { leap, pointsOf, stageAt, stagesOf, xmlFrom } from './stages.js';

// ---------- Đường theo build ----------
/** Build đang theo: người chơi đã chọn, chính nó là build mẫu, hoặc có build cùng skill chính. Khác skill thì không tự ý dẫn theo. */
export function leader(ch) {
  if (isGuide(ch)) return ch; if (ch.follow === '') return null; const L = guidesFor(ch); return L.find(c => c.id === ch.follow) || L.find(c => c.gems?.[0] && c.gems[0].main === ch.gems?.[0]?.main) || null;
}
let read = { k: '' };
/** Điểm passive ở từng mốc của build đó. Đọc một lần cho mỗi mã. */
function stagesIn(m, again) {
  const k = `${m.id}|${m.rev || 0}|${m.code?.length}`; if (read.k === k) return read.v; const mine = read = { k, v: null };
  xmlFrom(m.code).then(xml => { const L = stagesOf(xml).list; mine.v = L.length ? L.map(s => ({ name: s.name, level: s.level, pts: pointsOf(xml, s.spec) })) : [{ name: '', level: null, pts: pointsOf(xml) }]; again(); }, () => { mine.v = []; }); return null;
}
/** Các bước từ cây đang có tới mốc hợp level; mốc đó đủ rồi thì đi tiếp tới mốc sau. */
function byBuild(ch, m, again) {
  const L = stagesIn(m, again); if (!L?.length || !E.map || !E.names) return null; const k = stageAt(L, ch.level), none = { all: [], set: new Map(), att: new Map() };
  const own = m === ch ? ch.stage ?? 0 : -1, base = own < 0 ? { ...none, all: E.map.nodes.filter(q => q[4]).map(q => q[0]) } : (L[own].level || 0) > ch.level ? L[own - 1]?.pts || none : L[own].pts, have = { ...base, all: [...new Set([...base.all, ...(ch.ticks || [])])] };
  for (const i of [k, k + 1]) { if (!L[i]) continue; const steps = leap(have, L[i].pts, E.map, E.names).filter(s => s.add.length); if (steps.length) return { steps, at: i, stage: L[i].name, asc: L[i].pts.all.map(n => E.names.get(n)).filter(n => n?.asc && n.k !== 's' && !n.on).map(n => n.n) }; } return { steps: [], at: Math.min(k + 1, L.length - 1), stage: L[Math.min(k, L.length - 1)].name, asc: [] };
}
const byApp = t => { const r = t?.road || t?.next; return r?.steps.length ? { steps: r.steps } : t ? { steps: [] } : null; };

// ---------- Đang đi tới đâu ----------
/* Giữ nguyên đường đang đi cho tới khi xong một bước, để số đo mới về giữa chừng không đổi điểm đích ngay dưới tay người chơi */
let now = { id: null, src: '', steps: [], gone: new Set() }, queue = [], owner = null, timer = 0;
const left = s => ({ ...s, add: s.add.filter(q => !now.gone.has(q.i)) });
/** { src, sources, steps, stage, guide, free, wait }: steps[0] là bước đang làm, add là các điểm còn phải bấm theo đúng thứ tự. null: chưa có mã. */
export function pathOf(ch, taste, again = () => {}) {
  if (!ch.code) return null; const live = holds(ch) && E.at === 'ready'; if (live && !E.map) chart(ch).then(again, () => {}); const m = leader(ch), t = treeOf(ch, taste), G = live && m ? byBuild(ch, m, again) : null, A = byApp(t), sources = [m && 'build', m !== ch && 'app'].filter(Boolean);
  const src = sources.includes(ch.lead) ? ch.lead : sources[0], got = src === 'build' ? G : A, same = now.id === ch.id && now.src === src && now.rev === ch.rev; if (!same) now = { id: ch.id, src, rev: ch.rev, steps: [], gone: new Set() };
  const cur = now.steps.find(s => left(s).add.length), half = cur && left(cur).add.length < cur.add.length; /* đang bấm dở một bước */
  if (got && !half && !queue.length) now = { ...now, ...got, gone: new Set() }; const steps = now.steps.map(left).filter(s => s.add.length);
  const queued = queue.reduce((a, x) => a + x.add.length, 0), spare = Math.max(0, (live ? E.info.spare + Math.max(0, ch.level - E.info.level) : t?.free ?? 0) - queued - (m === ch ? ch.ticks?.length || 0 : 0) + (ch.bonus || 0)); return { src, sources, steps, stage: now.stage || '', asc: now.asc || [], guide: m, free: spare, wait: !steps.length && (!got || queue.length > 0), all: now.steps };
}
export const lead = (ch, src) => { ch.lead = src; now = { id: null, src: '', steps: [], gone: new Set() }; save(); };
/** Cả đường còn lại, từng điểm theo thứ tự bấm và level sẽ có điểm đó. Theo build thì đi hết các mốc sau; app tự đo thì đi hết các bước đã đo. */
export function trail(ch, taste, again = () => {}) {
  const w = pathOf(ch, taste, again); if (!w || !E.map || !E.names) return null; const L = w.steps.map(s => ({ s, stage: w.stage })), B0 = w.src === 'build' ? read.v : null; for (let i = (now.at ?? 0) + 1; B0 && i < B0.length; i++) for (const s of leap(B0[i - 1].pts, B0[i].pts, E.map, E.names)) if (s.add.length) L.push({ s, stage: B0[i].name });
  const out = [], seen = new Set(); for (const { s, stage } of L) { const big = s.goal.k === 's' && s.add.find(q => q.k !== 's') || s.goal; for (const q of s.add) { if (seen.has(q.i)) continue; seen.add(q.i); const n = out.length; out.push({ i: q.i, n: n + 1, name: q.name, k: q.k, set: q.set || null, attr: q.attr || null, goal: big.name, main: big.i === q.i, level: Math.min(100, ch.level + Math.max(0, n + 1 - w.free)), drop: q === s.add[0] ? (s.drop || []).map(x => x.name) : [], dmg: s.dmg || 0, tough: s.tough || 0, stage }); } }
  const up = new Map(); for (let i = now.at ?? 0; B0 && i < B0.length; i++) for (const n of B0[i].pts.all) { const q = E.names.get(n); if (q?.asc && !q.on && !up.has(n)) up.set(n, { i: n, level: B0[i].level || 1 }); }
  return { list: out, up: [...up.values()], free: w.free, src: w.src, wait: w.wait };
}
// ---------- Chơi build từ level 1 ----------
const BOOKS = [10, 12, 21, 28, 34, 44, 47, 47, 56, 59, 63, 64]; // level khu có sách điểm passive trong campaign PoE2, mỗi cuốn 2 điểm (boons.js)
/** Tới level này thì có bao nhiêu điểm passive, nếu lấy đủ sách trên đường. */
export const pointsAt = lv => lv - 1 + 2 * BOOKS.filter(b => b <= lv).length;
const levelFor = n => { let l = 2; while (l < 100 && pointsAt(l) < n) l++; return l; };
/** Cả đường từ chỗ xuất phát của class tới cây của build, đi lần lượt qua từng mốc: điểm nào ở level nào, và điểm mốc sau bỏ đi thì bỏ ở level nào. stages: [{ level, pts }]. */
export function fromZero(stages, map, names) {
  const out = [], up = new Map(), used = [0, 0, 0, 0], cost = () => used[0] + Math.max(used[1], used[2], used[3]); let have = { all: [], set: new Map(), att: new Map() }, low = 1;
  for (const st of stages) {
    const steps = leap(have, st.pts, map, names); for (const q of steps.flatMap(s => s.drop)) { const x = out.find(o => o.i === q.i && !o.until); if (x) { x.until = Math.max(x.level, low); used[x.set || 0]--; } }
    for (const s of steps) { const big = s.goal.k === 's' && s.add.find(q => q.k !== 's') || s.goal; for (const q of s.add) { used[q.set || 0]++; const level = Math.min(st.level || 100, Math.max(low, levelFor(cost()))); out.push({ i: q.i, n: out.length + 1, name: q.name, k: q.k, set: q.set || null, attr: q.attr || null, goal: big.name, main: big.i === q.i, level, until: null, drop: [], dmg: 0, tough: 0 }); } }
    for (const n of st.pts.all) { const q = names.get(n); if (q?.asc && !up.has(n)) up.set(n, { i: n, level: st.level && stages.length > 1 ? Math.max(low, 1) : 1 }); } have = st.pts; low = st.level || low;
  }
  return { list: out, up: [...up.values()], free: 0, src: 'zero', wait: false };
}
let zero = { k: '' };
/** Đường của một build mẫu đang mở, đọc một lần cho mỗi mã. null: chưa đọc xong. */
export function zeroOf(ch, again = () => {}) {
  if (!holds(ch) || E.at !== 'ready') return null; if (!E.map || !E.names) { chart(ch).then(again, () => {}); return null; } const k = `${ch.id}|${ch.rev || 0}|${ch.code?.length}`; if (zero.k === k) return zero.v; const mine = zero = { k, v: null }, map = E.map, names = E.names;
  xmlFrom(ch.code).then(xml => { const L = stagesOf(xml).list; mine.v = fromZero(L.length ? L.map(s => ({ level: s.level, pts: pointsOf(xml, s.spec) })) : [{ level: null, pts: pointsOf(xml) }], map, names); again(); }, () => {}); return null;
}
/** Người chơi đã bấm các điểm này trong game. Bảng đổi ngay; Path of Building nhận gộp sau một nhịp. */
export function took(ch, ids, taste, done = () => {}) {
  const P = pathOf(ch, taste); if (!P) return; const L = P.steps.flatMap(s => s.add.map(q => ({ q, s }))).filter(x => ids.includes(x.q.i)); if (!L.length) return; for (const { q } of L) now.gone.add(q.i);
  const drop = [...new Set(L.map(x => x.s))].filter(s => s.drop?.length && s.add.every(q => ids.includes(q.i))).flatMap(s => s.drop);
  if (P.guide === ch) { ch.ticks = [...new Set([...(ch.ticks || []), ...L.map(x => x.q.i)])]; save(); done(); return; } // build mẫu: chỉ đánh dấu, không đổi mốc của build
  queue.push({ add: L.map(x => x.q), drop }); if (owner !== ch.id) { owner = ch.id; queue = queue.slice(-1); } let tries = 0;
  /* Đang quét đồ, đang mở lại vì sang act mới, hay vừa lên level thì chờ; hỏng giữa chừng thì thử lại chứ không làm rơi điểm */
  const flush = async () => { if (owner !== ch.id || !queue.length) return; if (E.scan || E.at !== 'ready' || !holds(ch)) { if (E.key && !holds(ch) && ch !== char()) { queue = []; return; } timer = setTimeout(flush, 1000); return; } const Q = queue; try { await replant(ch, graft(Q)); queue = queue.filter(x => !Q.includes(x)); } catch (e) { console.warn(e.message); if (++tries < 5) { timer = setTimeout(flush, 1500); return; } queue = queue.filter(x => !Q.includes(x)); now.id = null; } done(); }; clearTimeout(timer); timer = setTimeout(flush, 1300);
}

// ---------- Ảnh chụp cây ----------
const RATIO = 2; let B = null, P = null, cv = null, off = 0, drawn = '', busy = null;
const shut = () => { P?.free(); P = B = cv = null; drawn = ''; };
/** Vẽ một phần cây ra ảnh. Chạy cả khi cửa sổ chính đang thu nhỏ, vì không chờ nhịp vẽ của màn hình. */
async function paint(ch, { cx, cy, u, w, h }) {
  clearTimeout(off); off = setTimeout(shut, 45_000); /* không dùng nữa thì trả bộ nhớ card đồ hoạ lại cho game */
  if (!P || B?.game !== ch.game) { shut(); const b = { ...await book(ch.game), game: ch.game }, c = document.createElement('canvas'), p = painter(c, b); for (const x of b.img) x.close(); if (!p) return null; B = b; P = p; cv = c; }
  const k = `${E.key}|${ch.done?.length || 0}`; if (drawn !== k) { const m = mesh(await drawTree([], []), B); if (!P) return null; P.load(m); drawn = k; }
  cv.width = w * RATIO; cv.height = h * RATIO; P.draw(cx, cy, u / RATIO); const out = document.createElement('canvas'); out.width = cv.width; out.height = cv.height; out.getContext('2d').drawImage(cv, 0, 0); return new Promise(ok => out.toBlob(ok, 'image/webp', 0.86));
}
const box = L => { const X = L.map(q => q.x), Y = L.map(q => q.y), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), d = Math.max(...Y); return { cx: (a + b) / 2, cy: (c + d) / 2, w: b - a, h: d - c }; };
export const VIEW = { w: 404, h: 270 }, MINI = { w: 104, h: 104 };
/** Khung nhìn cho một bước: đủ rộng để thấy các điểm phải bấm và chỗ nối vào phần cây đã có. */
export function frame(step, map, whole = false) {
  const N = map.nodes, all = box(N.map(q => ({ x: q[1], y: q[2] }))); if (whole) return { cx: all.cx, cy: all.cy, u: Math.max(all.w / MINI.w, all.h / MINI.h) * 1.04, ...MINI };
  const by = new Map(N.map(q => [q[0], q])), L = [...step.add, ...(step.drop || [])], near = L.length ? (by.get(L[0].i)?.[5] || []).map(i => by.get(i)).filter(q => q?.[4]).map(q => ({ x: q[1], y: q[2] })) : [], b = box([...L, ...near]);
  const least = all.w * 0.085, u = Math.max((b.w + least * 0.55) / VIEW.w, (b.h + least * 0.45) / VIEW.h, least / VIEW.w); return { cx: b.cx, cy: b.cy, u, ...VIEW };
}
let shot = { k: '', v: null };
/** Ảnh cho bước đang làm: { key, near, mini, at } hoặc null khi chưa vẽ xong. at: hai khung nhìn, để bảng tự đặt số lên đúng điểm. */
export function picture(ch, step, again) {
  if (!step || !E.map || !holds(ch) || E.at !== 'ready') return shot.id === ch.id ? shot.v : null; const k = `${ch.id}|${E.key}|${ch.done?.length || 0}|${step.goal.i}`; if (shot.k === k) return shot.v; if (busy === k) return shot.id === ch.id ? shot.v : null; busy = k; const map = E.map, A = frame(step, map), M = frame(step, map, true);
  (async () => { try { const near = await paint(ch, A), mini = near && await paint(ch, M); shot = { id: ch.id, k, v: near ? { key: k, goal: step.goal.i, near, mini, at: { near: A, mini: M } } : { key: k, plain: true } }; } catch (e) { console.warn(e.message); shot = { id: ch.id, k, v: { key: k, plain: true } }; } finally { if (busy === k) busy = null; } again(); })(); return shot.id === ch.id ? shot.v : null;
}
/** Chỗ của một điểm trên ảnh, tính theo phần của bề ngang và bề dọc. */
export const spotOn = (q, f) => [(q.x - f.cx) / (f.u * f.w) + 0.5, (q.y - f.cy) / (f.u * f.h) + 0.5];
