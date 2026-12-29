// Nhóm mod thật của game. Một món không bao giờ có hai dòng cùng nhóm.
// Dữ liệu của Path of Building ghi mỗi loại dòng một nhóm riêng, nên nếu dùng nguyên thì app sẽ cho rằng Wand có được cả "% Fire Damage" lẫn "% Spell Damage".
// Bảng do ci/make-groups.mjs lấy thẳng từ file game (bản xuất của RePoE).
import TABLE from './families-table.js';
const OF = Object.fromEntries(Object.entries(TABLE).map(([game, t]) => [game, Object.fromEntries(Object.entries(t).map(([g, list]) => [g, list.split(' ')]))]));

/** Các nhóm mà một mod chiếm. Phần lớn chiếm một, vài dòng ghép chiếm hai hay ba. */
export const familiesOf = (game, group) => OF[game]?.[group] || [group];
/** Nhóm của một dòng trong pool hay trên món đồ. Dòng giữ chỗ (tên bắt đầu bằng #) không chiếm nhóm nào. */
export const fam = x => x.g[0] === '#' ? NONE : x.m?.b || (x.fams ??= [x.g]);
const NONE = [];
/** Tập nhóm đã có trên món đồ. */
export const blocked = mods => { const s = new Set(); for (const m of mods) for (const f of fam(m)) s.add(f); return s; };
export const clash = (set, e) => { for (const f of fam(e)) if (set.has(f)) return true; return false; };
export const share = (a, b) => fam(a).some(f => fam(b).includes(f));
