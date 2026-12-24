// Bộ máy phụ: bản sao của bộ máy Path of Building đang giữ nhân vật, chia nhau thử các món cho nhanh. engine-worker.js tạo ra lúc quét và tắt ngay khi quét xong.
import { lua } from './lua.js';
let L = null; const early = [], run = ({ id, op, a }) => { try { postMessage({ id, ok: L.call('advise', JSON.stringify({ op, ...a })) }); } catch (e) { postMessage({ id, err: String(e?.message || e) }); } };
onmessage = async ({ data }) => { if (data.wasm) { try { L = await lua(data.wasm, () => null, () => {}, data.image); postMessage({ ready: true }); early.splice(0).forEach(run); } catch (e) { postMessage({ dead: String(e?.message || e) }); } } else if (L) run(data); else early.push(data); };
