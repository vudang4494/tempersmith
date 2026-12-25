// Nhớ mọi phép thử Path of Building đã làm trên một trạng thái nhân vật. Giá đổi mỗi giờ nhưng damage và độ trâu thì không: mở lại app hay có giá mới chỉ phải tính lại tiền.
const ONE = { try: 'list', passives: 'list', reads: 'list' };
const cut = v => typeof v === 'number' && !Number.isInteger(v) ? +v.toPrecision(8) : v;
/** Bảng nhớ của một trạng thái. id: mã băm của nhân vật, việc đã làm, skill đang đo và phiên bản bộ máy. */
export class Memo {
  constructor(id, store = null) { this.id = id; this.store = store; this.at = new Map(); this.dirty = 0; }
  /** Lưu gọn: tên chỉ số ghi một lần, mỗi kết quả là một hàng số. */
  pack() { const cols = new Map(), rows = []; for (const [k, v] of this.at) { if (!v || typeof v !== 'object' || Array.isArray(v)) { rows.push([k, 0, v]); continue; } const r = []; for (const c in v) { if (!cols.has(c)) cols.set(c, cols.size); r.push(cols.get(c), cut(v[c])); } rows.push([k, 1, r]); } return JSON.stringify({ v: 1, id: this.id, cols: [...cols.keys()], rows }); }
  static unpack(text, id, store) { const M = new Memo(id, store), d = JSON.parse(text); if (d.v !== 1 || d.id !== id) return M; for (const [k, kind, v] of d.rows) { if (!kind) { M.at.set(k, v); continue; } const o = {}; for (let i = 0; i < v.length; i += 2) o[d.cols[v[i]]] = v[i + 1]; M.at.set(k, o); } return M; }
  async save() { if (!this.dirty || !this.store) return; this.dirty = 0; try { await this.store.put(this.id, this.pack()); } catch { /* không lưu được thì lần sau tính lại */ } }
}
const copy = v => typeof v === 'object' && v ? structuredClone(v) : v;
/** Bọc một hàm hỏi: câu nào đã có trong bảng nhớ thì trả lời ngay, chỉ hỏi phần còn thiếu. */
export function recall(ask, now) {
  const f = async (op, a = {}) => {
    const M = now(), key = ONE[op]; if (!M || !key && op !== 'uniques') return ask(op, a);
    if (op === 'uniques') { const miss = a.names.filter(n => !M.at.has(`u ${n}`)); if (miss.length) { const R = await ask(op, { names: miss }); if (now() === M) { const by = new Map(miss.map(n => [n, []])); for (const r of R) (by.get(r.name) || by.get(r.key) || by.set(r.name, []).get(r.name)).push(r); for (const [n, L] of by) M.at.set(`u ${n}`, L); M.dirty++; } else return R; } return a.names.flatMap(n => copy(M.at.get(`u ${n}`)) || []); }
    const tail = JSON.stringify({ ...a, [key]: undefined, fast: a.fast || undefined }), K = a[key].map(x => `${op}${tail}${JSON.stringify(x)}`), miss = K.map((k, i) => M.at.has(k) ? -1 : i).filter(i => i >= 0); let R = [];
    if (miss.length) { R = await ask(op, { ...a, [key]: miss.map(i => a[key][i]) }); if (now() === M) { miss.forEach((i, n) => M.at.set(K[i], copy(R[n]))); M.dirty += miss.length; } } const got = new Map(miss.map((i, n) => [i, R[n]])); return K.map((k, i) => got.has(i) ? got.get(i) : copy(M.at.get(k)));
  }; Object.defineProperty(f, 'n', { get: () => ask.n || 1 }); return f;
}
/** Nơi cất: máy chủ nhỏ của app (Windows), hoặc IndexedDB của trình duyệt. Chỗ nào không cho cất thì chỉ nhớ trong lúc mở. */
export const onHost = url => ({ async get(id) { const r = await fetch(url(id)); return r.ok ? r.text() : null; }, async put(id, text) { await fetch(url(id), { method: 'POST', body: text }); } });
const run = async (box, mode, f) => {
  const d = await new Promise((ok, no) => { const r = indexedDB.open('tempersmith', 2); r.onupgradeneeded = () => { for (const n of ['memo', 'snap']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); }; r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error || new Error('kho đang bận')); }); d.onversionchange = () => d.close();
  try { return await new Promise((ok, no) => { const t = d.transaction(box, mode), q = f(t.objectStore(box)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); }
};
export const inBrowser = (keep = 10) => ({ async get(id) { return (await run('memo', 'readonly', s => s.get(id)))?.text ?? null; }, async put(id, text) { await run('memo', 'readwrite', s => s.put({ text, at: Date.now() }, id)); const all = await run('memo', 'readonly', s => s.getAllKeys()); if (all.length <= keep) return; const ages = await Promise.all(all.map(async k => [k, (await run('memo', 'readonly', s => s.get(k)))?.at || 0])); for (const [k] of ages.sort((a, b) => a[1] - b[1]).slice(0, all.length - keep)) await run('memo', 'readwrite', s => s.delete(k)); } });
/** Bản web: ảnh bộ máy ngay sau khi khởi động, nén lại rồi cất trong trình duyệt. Mỗi game chỉ giữ một ảnh, khoảng 50 MB. */
export const album = {
  async get(name) { const r = await run('snap', 'readonly', s => s.get(name.split('-')[0])); return r?.name === name && r.size > 0 ? { sp: r.sp, size: r.size, stream: r.blob.stream().pipeThrough(new DecompressionStream('gzip')) } : null; },
  async put(name, { mem, sp }) { const blob = await new Response(new Blob([mem]).stream().pipeThrough(new CompressionStream('gzip'))).blob(); await run('snap', 'readwrite', s => s.put({ name, sp, size: mem.byteLength, blob }, name.split('-')[0])); },
};
