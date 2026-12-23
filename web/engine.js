// Phía cửa sổ của bộ máy Path of Building: mở đúng nhân vật, giữ kết quả quét, tự tắt khi lâu không dùng để nhả bộ nhớ cho game.
import { G, S, market, priceSnap, save } from './common.js';

export const E = { at: 'off', load: null, scan: null, error: null, info: null, key: null };
let W = null, n = 0, idle = 0, paint = () => {}; const wait = new Map(), REST = 12 * 60e3;
export const onEngine = f => { paint = f; };
export const GAMES = new Set(['poe2', 'poe1']); let known = null;
/** Game nào đã có bộ máy đóng gói sẵn. */
export const ready = async () => known ??= await fetch(new URL('engine/info.json', import.meta.url)).then(r => r.ok ? r.json() : {}).catch(() => ({}));
export const packed = g => !!known?.[g];
function worker() {
  if (W) return W; W = new Worker(new URL('engine-worker.js', import.meta.url), { type: 'module' });
  W.onmessage = ({ data }) => { if (data.ev) { if (data.ev === 'load') { E.load = data; paint('load'); } else if (data.ev === 'plan') { E.scan = { ...E.scan, ...data }; paint('scan'); } else console.warn(data.text); return; } const p = wait.get(data.id); wait.delete(data.id); if (p) data.err ? p.no(new Error(data.err)) : p.ok(data.ok); };
  W.onerror = e => { const err = new Error(e.message || 'Bộ máy Path of Building bị lỗi'); stop(); E.at = 'error'; E.error = err.message; paint('error'); };
  return W;
}
export function stop() { W?.terminate(); W = null; for (const p of wait.values()) p.no(new Error('đã dừng')); wait.clear(); Object.assign(E, { at: 'off', load: null, scan: null, info: null, key: null, opening: null }); }
const send = (op, a = {}) => new Promise((ok, no) => { const id = ++n; wait.set(id, { ok, no }); worker().postMessage({ id, op, ...a }); clearTimeout(idle); idle = setTimeout(() => { if (!wait.size) stop(); }, REST); });
const keyOf = ch => `${ch.id}|${ch.code?.length}|${ch.code?.slice(-40)}`;
/** Bộ máy đang giữ đúng bản mã này của nhân vật, không phải bản dán lần trước. */
export const holds = ch => E.key === keyOf(ch);
/** Mở bộ máy cho nhân vật này, nếu chưa mở. */
export function open(ch) {
  const key = keyOf(ch); if (E.key === key && E.opening) return E.opening; Object.assign(E, { at: 'loading', error: null, info: null, scan: null, key });
  return E.opening = send('open', { game: ch.game, code: ch.code, done: ch.done || [], main: ch.mainSkill }).then(info => { if (E.key !== key || !info) return null; E.at = 'ready'; E.load = null; E.info = info; if (!ch.mainSkill) ch.mainSkill = info.skills.find(s => s.i === info.main)?.name; paint('open'); return info; }, e => { if (E.key === key) { E.at = 'error'; E.error = e.message; E.opening = null; paint('error'); } throw e; });
}
export const tryItems = async (ch, list) => { await open(ch); return send('try', { list }); };
export const tryAll = async (ch, list, keep = false) => { await open(ch); const r = await send('all', { list, keep }); if (keep) { const { gear, dmg, tough, sum, bad, ...stats } = r; E.info.stats = stats; if (gear) E.info.gear = gear; } return r; };
export const checkPlan = async (ch, steps, list, taste, said) => { await open(ch); return send('check', { steps: steps.map(({ kind, slot, socket, name, place, dmg, tough, try: t }) => ({ kind, slot, socket, name, place, dmg, tough, try: t })), list, taste, said }); };
export async function setMain(ch, i) { await open(ch); E.info.stats = await send('main', { i }); E.info.main = i; ch.mainSkill = E.info.skills.find(s => s.i === i)?.name; delete S.plans?.[ch.id]; E.scan = null; save(); return E.info; }
/** Kết quả quét đã lưu còn dùng được không: cùng nhân vật, cùng skill, cùng lần cập nhật giá. */
/* Số cuối: đổi khi cách tính tiền hay cách xếp kế hoạch đổi, để kế hoạch cũ được quét lại */
export const planKey = ch => `${keyOf(ch)}|${ch.mainSkill}|${priceSnap(ch.game).date}|2`;
export const saved = ch => { const p = S.plans?.[ch.id]; return p && p.key === planKey(ch) ? p : null; };
export const stale = ch => { const p = S.plans?.[ch.id]; return p && p.key.split('|').slice(0, 4).join('|') === planKey(ch).split('|').slice(0, 4).join('|') ? p : null; };
let scanning = null;
/** Hai ô cùng loại đồ (hai nhẫn, hai kiếm): mỗi loại dòng lấy giá trị cao hơn. */
function byClass(ch, slots) { const out = {}; for (const { base, real } of slots) { const c = real && G[ch.game].byName.get(base)?.c; if (!c) continue; const o = out[c]; if (!o) { out[c] = real; continue; } for (const t in real.v) if (!o.v[t] || real.v[t][0] > o.v[t][0]) o.v[t] = real.v[t]; o.max = Math.max(o.max, real.max); } return out; }
export async function scan(ch, taste) {
  try { await open(ch); } catch { return; } // open() đã ghi lỗi vào E và vẽ lại
  const key = planKey(ch); if (scanning === key) return; scanning = key; E.scan = { at: 'support', done: 0, total: 1, good: [], sup: [], slots: [] }; paint('scan');
  try { const r = await send('plan', { game: ch.game, P: market(ch.game), taste, max: priceSnap(ch.game).divine * 25 }); if (!r || scanning !== key) return; const good = r.good.sort((a, b) => b.dmg + b.tough - a.dmg - a.tough).slice(0, 260); S.plans = { ...Object.fromEntries(Object.entries(S.plans || {}).filter(([id]) => S.chars.some(c => c.id === id)).slice(-3)), [ch.id]: { key, base: { ...E.info.stats, manaF: r.manaF }, good, sup: r.sup, slots: r.slots.map(({ real, ...q }) => q), real: byClass(ch, r.slots), tried: r.tried, on: Date.now() } }; E.scan = null; save(); paint('done'); }
  catch (e) { if (scanning === key) { E.error = e.message; E.scan = null; paint('error'); } } finally { if (scanning === key) scanning = null; }
}
