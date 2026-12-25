// Gọi worker.js. Mỗi hàng đợi là một luồng: việc người chơi đang chờ không phải xếp sau việc quét ngầm.
import { fail } from './words.js';
const lanes = {};
function lane(name) {
  if (lanes[name]) return lanes[name]; const w = new Worker(new URL('worker.js', import.meta.url), { type: 'module' }), wait = new Map(); let n = 0;
  w.onmessage = ({ data }) => { const p = wait.get(data.id); wait.delete(data.id); if (p) data.err ? p.no(new Error(data.err)) : p.ok(data.ok); }; w.onerror = e => { for (const p of wait.values()) p.no(new Error(e.message || 'worker')); wait.clear(); };
  return lanes[name] = { end() { w.terminate(); for (const p of wait.values()) p.no(fail('đã dừng', 'stopped')); wait.clear(); }, ask: m => new Promise((ok, no) => { const id = ++n; wait.set(id, { ok, no }); w.postMessage({ id, ...m }); }) };
}
export const ask = (job, game, args, name = 'now') => lane(name).ask({ job, game, args });
/** Tắt một hàng đợi khi không dùng nữa, để trả bộ nhớ. */
export function close(name) { lanes[name]?.end(); delete lanes[name]; }
