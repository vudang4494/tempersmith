// Đọc nhãn loot ở luồng riêng. Ảnh chỉ nằm trong bộ nhớ của luồng này và mất ngay khi đọc xong.
import { Sight } from './sight.js';
let eye = null, glyphs = null;
onmessage = async ({ data: q }) => {
  try {
    if (q.names) { glyphs ??= await (await fetch(new URL('glyphs.json', import.meta.url))).json(); eye = new Sight(glyphs, q.names); postMessage({ id: q.id, ok: eye.all.length }); return; }
    const D = new Uint8ClampedArray(q.buf); if (q.bgr) for (let i = 0; i < D.length; i += 4) { const b = D[i]; D[i] = D[i + 2]; D[i + 2] = b; } // Windows xếp màu ngược
    postMessage({ id: q.id, ok: eye.read(D, q.W, D.length / 4 / q.W, { tall: q.tall }).map(r => ({ ...r, y: r.y + q.top })) });
  } catch (e) { postMessage({ id: q.id, err: String(e?.message || e) }); }
};
