// Chia một lượt hỏi Path of Building cho nhiều bộ máy giống hệt nhau. Chỉ dùng cho câu hỏi không làm nhân vật thay đổi.
const KEY = { try: 'list', passives: 'list', reads: 'list', uniques: 'names' };
/** Số bộ máy cùng chạy: chừa phần lớn máy cho game. Mỗi bộ máy phụ cần thêm khoảng 300 MB trong lúc quét. */
export const crew = (cores = 4, ram = 8) => ram < 8 ? Math.min(2, cores) : cores < 2 ? 1 : cores < 4 ? 2 : cores < 8 ? 3 : 4;
/** Cắt đều thành n phần liền nhau, giữ thứ tự. */
export const share = (L, n) => { const k = Math.min(n, L.length), out = []; for (let i = 0, at = 0; i < k; i++) { const m = Math.ceil((L.length - at) / (k - i)); out.push(L.slice(at, at + m)); at += m; } return out; };
/** ask: hỏi bộ máy chính. more(): danh sách bộ máy phụ đang sẵn sàng. Trả về hàm hỏi, kèm n là số bộ máy để nơi gọi gom lô lớn hơn. */
export function spread(ask, more) {
  const wide = async (op, a = {}) => {
    const W = more(), key = KEY[op], L = key && a[key]; if (!W.length || !L || L.length < 2) return ask(op, a);
    const P = share(L, W.length + 1), rest = P.slice(1).map((p, i) => W[i].ask(op, { ...a, [key]: p }).catch(() => null)), mine = await ask(op, { ...a, [key]: P[0] }), R = await Promise.all(rest);
    for (let i = 0; i < R.length; i++) R[i] ??= await ask(op, { ...a, [key]: P[i + 1] }); return [mine, ...R].flat(); // bộ máy phụ nào hỏng thì bộ máy chính làm thay phần đó
  };
  Object.defineProperty(wide, 'n', { get: () => more().length + 1 }); return wide;
}
