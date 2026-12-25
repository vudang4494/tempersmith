// Lời báo hai thứ tiếng đi qua được worker, Error và máy chủ: một chuỗi chứa cả hai, nơi hiện ra mới chọn.
const CUT = '\u0001';
export const two = (vi, en) => `${vi}${CUT}${en}`;
export const fail = (vi, en) => new Error(two(vi, en));
/** Lấy đúng thứ tiếng. Chuỗi thường (lỗi của Path of Building, của trình duyệt) thì giữ nguyên. */
export const pickText = (e, lang) => { const [a, b] = String(e?.message ?? e).split(CUT); return lang === 'vi' ? a : b ?? a; };
/** Lỗi bọc một lỗi khác. */
export const wrap = (vi, en, e) => two(`${vi}: ${pickText(e, 'vi')}`, `${en}: ${pickText(e, 'en')}`);
