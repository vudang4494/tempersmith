// Chạy Lua (biên dịch sang WebAssembly) với một gói file nằm trong bộ nhớ. Dùng cho cả app, trình duyệt và Node.
import { fail } from './words.js';
const enc = new TextEncoder(), dec = new TextDecoder();
/** Đọc gói do pack.mjs tạo ra (đã giải nén). */
export function unpack(bytes) { const n = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true), idx = JSON.parse(dec.decode(bytes.subarray(4, 4 + n))), at = 4 + n; return p => { const e = idx[p]; return e ? bytes.subarray(at + e[0], at + e[0] + e[1]) : null; }; }
const tidy = p => { const out = []; for (const s of `src/${p}`.split('/')) if (s === '..') out.pop(); else if (s && s !== '.') out.push(s); return out.join('/'); };
/** asked: trả lời câu hỏi của giao diện Path of Building (host_ask trong draw.c), nhận Uint8Array, trả chuỗi, Uint8Array hoặc null. image: ảnh bộ nhớ của một bộ máy khác (hàm image bên dưới), nguyên khối { mem, sp } hoặc đọc dần { stream, size, sp }. Có ảnh thì bộ máy mới y hệt bộ máy đó, khỏi khởi động lại từ đầu. */
export async function lua(wasm, file, log = () => {}, image = null, asked = () => null) {
  let X, held = null; const u8 = () => new Uint8Array(X.memory.buffer), dv = () => new DataView(X.memory.buffer), THROW = { lua: true }, zero = () => 0, bad = () => 8;
  const host = {
    read(p, n) { held = file(tidy(dec.decode(u8().subarray(p, p + n)))); return held ? held.length : -1; }, take(p) { u8().set(held, p); held = null; }, ask(p, n) { const a = asked(u8().slice(p, p + n)); held = a == null ? null : typeof a === 'string' ? enc.encode(a) : a; return held ? held.length : -1; }, log(p, n) { log(dec.decode(u8().subarray(p, p + n))); },
    throw() { throw THROW; }, try(f, L, ud) { const sp = X.__stack_pointer.value; try { X.invoke(f, L, ud); } catch (e) { if (e !== THROW) throw e; X.__stack_pointer.value = sp; } } };
  const wasi = { fd_close: zero, fd_fdstat_get: bad, fd_fdstat_set_flags: bad, fd_prestat_get: bad, fd_prestat_dir_name: bad, fd_read: bad, fd_renumber: bad, fd_seek: bad, path_open: () => 44, environ_get: zero, environ_sizes_get(a, b) { dv().setUint32(a, 0, true); dv().setUint32(b, 0, true); return 0; }, proc_exit(c) { throw new Error(`Lua thoát với mã ${c}`); },
    clock_time_get(id, _p, out) { dv().setBigUint64(out, BigInt(Math.round((id ? performance.now() : Date.now()) * 1e6)), true); return 0; }, fd_write(_fd, iov, n, out) { let t = 0; for (let i = 0; i < n; i++) t += dv().getUint32(iov + i * 8 + 4, true); dv().setUint32(out, t, true); return 0; } };
  const r = await WebAssembly.instantiate(wasm, { host, wasi_snapshot_preview1: wasi }); X = (r.instance || r).exports;
  if (image) { const more = Math.ceil(((image.size ?? image.mem.byteLength) - X.memory.buffer.byteLength) / 65536); if (more > 0) X.memory.grow(more); if (image.stream) { let n = 0; for (const rd = image.stream.getReader(); ;) { const { done, value } = await rd.read(); if (done) break; if (n + value.length > image.size) throw new Error('ảnh bộ máy bị hỏng'); u8().set(value, n); n += value.length; } if (n !== image.size) throw new Error('ảnh bộ máy bị hỏng'); } else u8().set(new Uint8Array(image.mem)); X.__stack_pointer.value = image.sp; } else { X._initialize?.(); if (X.open()) throw new Error('không mở được Lua'); }
 
  const put = s => { const b = typeof s === 'string' ? enc.encode(s) : s, p = X.alloc(b.length) >>> 0; if (!p) throw fail('hết bộ nhớ', 'out of memory'); u8().set(b, p); u8()[p + b.length] = 0; return [p, b.length]; };
  const end = (code, ps) => { ps.forEach(X.release); const s = dec.decode(u8().slice(X.result() >>> 0, (X.result() >>> 0) + X.resultLen())); if (code) throw new Error(s); return s; };
  return { x: X, run(src, name = '=js') { const [p, n] = put(src), [q] = put(name); return end(X.run(p, n, q), [p, q]); }, call(fn, arg = '') { const [f] = put(fn), [p, n] = put(arg); return end(X.call(f, p, n), [f, p]); }, memory: () => X.memory.buffer.byteLength,
    /** Toàn bộ trạng thái Lua nằm trong bộ nhớ tuyến tính, nên chép nó là chép được cả bộ máy cùng nhân vật đang mở. */
    image: () => ({ mem: X.memory.buffer.slice(0), sp: X.__stack_pointer.value }) };
}
