// Phía cửa sổ của bộ máy Path of Building: mở đúng nhân vật, giữ kết quả quét, tự tắt khi lâu không dùng để nhả bộ nhớ cho game.
import { G, GEMS, HOST, S, api, char, market, priceSnap, save } from './common.js'; import { steady } from './gems.js';
import { heldBack, keepsake, swapsOf, wearsOf } from './unique.js';
import { decode, sheetFrom } from './pob.js'; import { actOf, penaltyAt } from './road.js';
import { fail, two } from './words.js';

export const E = { at: 'off', load: null, scan: null, error: null, info: null, key: null };
let W = null, n = 0, idle = 0, paint = () => {}; const wait = new Map(), REST = HOST ? 4 * 60e3 : 12 * 60e3; // bản Windows mở lại bộ máy chỉ mất khoảng một giây nhờ ảnh đã lưu, nên trả RAM cho game sớm
export const onEngine = f => { paint = f; };
export const GAMES = new Set(['poe2', 'poe1']); let known = null;
/** Game nào đã có bộ máy đóng gói sẵn. */
export const ready = async () => known ??= await fetch(new URL('engine/info.json', import.meta.url)).then(r => r.ok ? r.json() : {}).catch(() => ({}));
export const packed = g => !!known?.[g];
/** Số phiên bản Path of Building đang dùng. */
export const pobVersion = g => known?.[g]?.version || '';
/** App vừa nhận gói mới: đọc lại phiên bản, lần mở nhân vật sau dùng gói mới. */
export async function renewed() { known = null; stop(); await ready(); }
function worker() {
  if (W) return W; W = new Worker(new URL('engine-worker.js', import.meta.url), { type: 'module' });
  W.onmessage = ({ data }) => { if (data.ev) { if (data.ev === 'load') { E.load = data; paint('load'); } else if (data.ev === 'plan') { E.scan = { ...E.scan, ...data }; paint('scan'); } else if (data.ev === 'tree') { E.tree = data; paint('tree'); } else if (data.ev === 'unique') { E.uniq = data; paint('tree'); } else console.warn(data.text); return; } const p = wait.get(data.id); wait.delete(data.id); if (p) data.err ? p.no(new Error(data.err.replace(/^\w+:\d+: /, ''))) : p.ok(data.ok); };
  W.onerror = e => { const err = new Error(e.message || two('Bộ máy Path of Building bị lỗi', 'Path of Building stopped working')); stop(); E.at = 'error'; E.error = err.message; paint('error'); };
  return W;
}
export function stop() { W?.terminate(); W = null; for (const p of wait.values()) p.no(fail('đã dừng', 'stopped')); wait.clear(); Object.assign(E, { at: 'off', load: null, scan: null, info: null, key: null, opening: null, tree: null, uniq: null, map: null, names: null, early: null }); }
const send = (op, a = {}) => new Promise((ok, no) => { const id = ++n; wait.set(id, { ok, no }); worker().postMessage({ id, op, who: E.key, ...a }); clearTimeout(idle); idle = setTimeout(() => { if (!wait.size) stop(); }, REST); });
/** Đang trong campaign thì kháng bị trừ ít hơn lúc vào map. undefined: đã xong campaign, cứ theo mặc định của Path of Building. */
const penOf = ch => { const a = actOf(ch.game, G[ch.game].foes, ch); return a ? penaltyAt(ch.game, a) : undefined; };
const keyOf = ch => `${ch.id}|${ch.code?.length}${ch.rev ? `.${ch.rev}` : ''}${penOf(ch) == null ? '' : `p${penOf(ch)}`}|${ch.code?.slice(-40)}`;
/** Bộ máy đang giữ đúng bản mã này của nhân vật, không phải bản dán lần trước. */
export const holds = ch => E.key === keyOf(ch);
/** Mở bộ máy cho nhân vật này, nếu chưa mở. `picked`: người chơi tự chọn skill đo damage; không thì bộ máy tự tìm lại mỗi lần mở. */
export function open(ch) {
  const key = keyOf(ch); if (E.key === key && E.opening) return E.opening; Object.assign(E, { at: 'loading', error: null, info: null, scan: null, tree: null, uniq: null, map: null, names: null, key });
  return E.opening = send('open', { game: ch.game, code: ch.code, done: ch.done || [], main: ch.picked ? ch.mainSkill : undefined, penalty: penOf(ch), level: ch.level, host: HOST }).then(info => { if (E.key !== key || !info) return null; E.at = 'ready'; E.load = null; E.info = info; ch.asc = info.asc && info.asc !== 'None' ? info.asc : ''; if (!ch.byHand) sheetFrom(info.stats, ch); ch.mainSkill = info.skills.find(s => s.i === info.main)?.name; if (HOST && ch.game === 'poe2' && S.native?.on !== false) { /* hỏi trước khi các lượt đo dài bắt đầu, để đường dẫn trong game có ngay */ gameIds(() => paint('map')); chart(ch).catch(() => {}); } paint('open'); return info; }, async e => { if (HOST && /không khởi động được/.test(e.message) && E.key === key) { const r = await api('pob', { method: 'POST', body: `drop ${ch.game}` }).catch(() => null); if (r?.ok) { await renewed(); return open(ch); } } if (E.key === key) { E.at = 'error'; E.error = e.message; E.opening = null; paint('error'); } throw e; });
}
/** Mở xong mà người chơi đã chuyển sang nhân vật khác thì thôi: lệnh gửi muộn sẽ đụng vào nhân vật mới. */
const gone = ch => !!E.key && !holds(ch) && ch !== char(); // việc nền của nhân vật vừa rời đi: không được mở lại nhân vật đó
const here = async ch => { if (gone(ch)) throw fail('đã chuyển sang nhân vật khác', 'another character was opened'); await open(ch); if (!holds(ch)) throw fail('đã chuyển sang nhân vật khác', 'another character was opened'); };
/** Đi thử map: mỗi phần tử là một tình huống (mod lên mình, mod lên quái). */
export const tryMaps = async (ch, list, wear = null) => { await here(ch); return send('maps', { list, wear }); };
export const fixMap = async (ch, scene, list, all) => { await here(ch); return send('fix', { scene, list, all }); };
export const tryItems = async (ch, list) => { await here(ch); return send('try', { list }); };
export const tryAll = async (ch, list, keep = false) => { await here(ch); const r = await send('all', { list, keep }); if (keep) { const { gear, jewels, skills, main, spare, dmg, tough, sum, bad, ...stats } = r; E.info.stats = stats; if (spare != null) E.info.spare = spare; if (!ch.byHand) sheetFrom(stats, ch); if (gear) { E.info.gear = gear; E.info.jewels = jewels; } if (skills) { E.info.skills = skills; E.info.main = main; } const s = E.info.skills.find(q => q.i === E.info.main); if (s) s.dps = stats.dps; } return r; };
/** +Level kỹ năng: hỏi một lần cho mỗi trạng thái nhân vật. */
let lv = { k: '' };
export function levelsOf(ch, done) { const k = `${E.key}|${ch.done?.length || 0}|${E.info?.main}|${priceSnap(ch.game).plan}`; if (lv.k === k) return lv.r; if (!holds(ch) || E.at !== 'ready') return null; lv = { k, r: null }; const mine = lv; send('levels', { game: ch.game, P: market(ch.game) }).then(r => { mine.r = r || { none: true }; done(); }, e => { mine.r = { none: true, err: e.message }; done(); }); return null; }
/** Kiểm cả build (check.js): hỏi một lần cho mỗi trạng thái nhân vật, sau khi các lượt quét nặng đã xong. */
let au = { k: '' };
export function auditOf(ch, done) { const k = `${E.key}|${ch.done?.length || 0}|${E.info?.main}`; if (au.k === k) return au.r; if (!holds(ch) || E.at !== 'ready' || E.scan || E.tree) return null; au = { k, r: null }; const mine = au; send('audit').then(r => { mine.r = r; done(); }, e => { mine.r = null; if (au === mine) au = { k: '' }; console.warn(e.message); }); return null; }
/** Đủ Strength, Dexterity, Intelligence chưa, ở từng Weapon Set, và món nào đang gánh bao nhiêu. */
let nd = { k: '' };
export function needsOf(ch, done) { const k = `${E.key}|${ch.done?.length || 0}`; if (nd.k === k) return nd.r; if (!holds(ch) || E.at !== 'ready') return null; nd = { k, r: null }; const mine = nd; send('needs').then(r => { mine.r = r; done(); }, e => { if (nd === mine) nd = { k: '' }; console.warn(e.message); }); return null; }
/** Mã XML đầy đủ của nhân vật, gồm cả những việc đã bấm "đã làm" trong app. */
export async function xmlOf(ch) { if (ch.done?.length) try { await here(ch); return await send('xml'); } catch (e) { console.warn(e.message); } return /<PathOfBuilding/.test(ch.code) ? ch.code : decode(ch.code); }
/** Mặc thử một món bất kỳ trong sổ tra Unique. */
export const fit = async (ch, x) => { await here(ch); return send('fit', x); };
export const checkPlan = async (ch, steps, list, taste, said) => { await here(ch); return send('check', { steps: steps.map(({ kind, slot, socket, name, place, dmg, tough, try: t }) => ({ kind, slot, socket, name, place, dmg, tough, try: t })), list, taste, said }); };
export async function setMain(ch, i) { await here(ch); const pick = E.info.skills.find(s => s.i === i); if (pick?.sets && !pick.sets.includes(1)) { /* skill này đánh bằng Weapon Set khác: mở lại để đưa set đó lên trước */ ch.picked = true; ch.mainSkill = pick.name; delete S.plans?.[ch.id]; E.key = null; E.opening = null; save(); await open(ch); return E.info; } E.info.stats = await send('main', { i }); if (i != null) E.info.main = i; ch.picked = i != null; ch.mainSkill = E.info.skills.find(s => s.i === i)?.name; delete S.plans?.[ch.id]; E.scan = null; save(); return E.info; }
/** Kết quả quét đã lưu còn dùng được không: cùng nhân vật, cùng skill, cùng lần cập nhật giá. */
/* Số cuối: đổi khi cách tính tiền hay cách xếp kế hoạch đổi, để kế hoạch cũ được quét lại */
export const planKey = ch => `${keyOf(ch)}|${ch.mainSkill}|${priceSnap(ch.game).plan}|7 ${pobVersion(ch.game)}`;
export const saved = ch => { const p = S.plans?.[ch.id]; return p && p.key === planKey(ch) ? p : null; };
export const stale = ch => { const p = S.plans?.[ch.id]; return p && p.key.split('|').slice(0, 4).join('|') === planKey(ch).split('|').slice(0, 4).join('|') ? p : null; };
let scanning = null;
const earlyKey = (ch, taste) => `${keyOf(ch)}|${taste}|${ch.done?.length || 0}|${E.info?.level}|${E.info?.main}`, groupsOf = I => I.skills.filter(s => s.i !== I.main && s.dps > 0.1 * I.stats.dps).slice(0, 6).map(s => s.i);
/** Điểm passive đo trước khi quét đồ xong; đổi đồ, đổi điểm hay lên level thì không còn đúng. */
export const early = (ch, taste) => E.early && holds(ch) && E.early.k === earlyKey(ch, taste) ? E.early.r : null;
/** Hai ô cùng loại đồ (hai nhẫn, hai kiếm): mỗi loại dòng lấy giá trị cao hơn. */
function byClass(ch, slots) { const out = {}; for (const { base, real } of slots) { const c = real && G[ch.game].byName.get(base)?.c; if (!c) continue; const o = out[c]; if (!o) { out[c] = real; continue; } for (const t in real.v) if (!o.v[t] || real.v[t][0] > o.v[t][0]) o.v[t] = real.v[t]; o.max = Math.max(o.max, real.max); } return out; }
export async function scan(ch, taste) {
  try { await here(ch); } catch { return; } // open() đã ghi lỗi vào E và vẽ lại
  const key = planKey(ch); if (scanning === key) return; scanning = key; const none = { done: 0, total: 1, good: [], sup: [], slots: [] };
  /* Đang lên level thì điểm passive là việc gấp nhất: đo trước đồ, để đường dẫn trong game có sớm */
  if (actOf(ch.game, G[ch.game].foes, ch) && !early(ch, taste)) { E.scan = { at: 'tree', ...none }; paint('scan'); try { const r = await send('tree', { taste, groups: groupsOf(E.info) }); if (scanning !== key || !holds(ch)) return; if (r) E.early = { k: earlyKey(ch, taste), r: { ...r, on: Date.now() } }; } catch (e) { console.warn(e.message); } if (scanning !== key || !holds(ch)) return; E.tree = null; }
  E.scan = { at: 'quick', ...none }; paint('scan'); const trees = early(ch, taste);
  try { const r = await send('plan', { game: ch.game, P: market(ch.game), lin: (GEMS[ch.game]?.supports || []).filter(steady).map(x => x.n), taste, max: priceSnap(ch.game).divine * 25, table: uniqTable(ch.game) }); if (!r || scanning !== key) return; const good = r.good.sort((a, b) => b.dmg + b.tough - a.dmg - a.tough).slice(0, 260); S.plans = { ...Object.fromEntries(Object.entries(S.plans || {}).filter(([id]) => S.chars.some(c => c.id === id)).slice(-7)), [ch.id]: { key, pen: E.info.penalty, base: { ...E.info.stats, manaF: r.manaF }, good: [...good, ...swapsOf(r.first, r.slots, heldBack(wearsOf(E.info), uniqTable(ch.game)))], first: r.first, sup: r.sup, slots: r.slots.map(({ real, ...q }) => q), real: byClass(ch, r.slots), tried: r.tried, on: Date.now(), ...(trees && trees === early(ch, taste) ? { trees: { [taste]: trees } } : {}) } }; E.scan = null; save(); paint('done'); after(ch, taste); }
  catch (e) { if (scanning === key && holds(ch)) { E.error = e.message; E.scan = null; paint('error'); } } finally { if (scanning === key) scanning = null; }
}
/** Cây passive: chạy sau khi quét đồ xong, kết quả lưu theo từng mức ưu tiên. */
let growing = '';
export async function grow(ch, taste) {
  const pl = S.plans?.[ch.id], key = `${keyOf(ch)}|${taste}|${ch.done?.length || 0}|${E.info?.level}`; if (gone(ch) || !pl || pl.trees?.[taste] || E.scan || growing === key) return; growing = key; E.treeError = null;
  try { await open(ch); if (S.plans?.[ch.id] !== pl || !holds(ch)) return; const r = await send('tree', { taste, manaF: pl.base.manaF, groups: groupsOf(E.info) }); if (r && S.plans?.[ch.id] === pl && growing === key) { pl.trees = { ...pl.trees, [taste]: { ...r, on: Date.now() } }; save(); } }
  catch (e) { if (growing === key && holds(ch)) E.treeError = e.message; } finally { if (growing === key) { growing = ''; E.tree = null; paint('grown'); } }
}
/** Đồ Unique: cần bảng giá có phần Unique; mỗi trạng thái nhân vật và mỗi bảng giá thử một lần, đổi mức ưu tiên không phải thử lại. */
let seeking = ''; export const uniqTable = g => priceSnap(g).u || null;
export async function seek(ch, part = 1) {
  const pl = S.plans?.[ch.id], table = uniqTable(ch.game), key = `${keyOf(ch)}|${ch.done?.length || 0}`; if (gone(ch) || !pl || pl.uniq || part < 1 && pl.half || !table || E.scan || seeking === key) return; seeking = key; E.uniqError = null;
  try {
    await open(ch); if (S.plans?.[ch.id] !== pl || !holds(ch)) return; const r = await send('unique', { table, P: market(ch.game), max: priceSnap(ch.game).divine * 25, manaF: pl.base.manaF, part }); if (!r || S.plans?.[ch.id] !== pl || seeking !== key) return;
    const held = heldBack(wearsOf(E.info), table); for (const x of r.list) { const k = keepsake(held, x); if (k) x.keep = k; } if (part < 1) { pl.first = r; pl.half = true; } else { pl.uniq = { ...r, on: Date.now() }; delete pl.first; delete pl.half; } pl.good = [...pl.good.filter(c => !c.uniq), ...swapsOf(r, null, held)]; save();
  } catch (e) { if (seeking === key && holds(ch)) E.uniqError = e.message; } finally { if (seeking === key) { seeking = ''; E.uniq = null; paint('grown'); } }
}
/** Việc dài sau khi quét đồ: phần Unique hứa hẹn, cây passive, phần Unique ít hy vọng, rồi cây passive ưu tiên sống sót cho đường lên bậc map. Mục người chơi đang xem làm trước. */
export async function after(ch, taste, first = 'unique') { if (first === 'tree' || actOf(ch.game, G[ch.game].foes, ch)) /* đang lên level: điểm passive cần trước đồ Unique */ await grow(ch, taste); await seek(ch, 0.4); await grow(ch, taste); await seek(ch); if (taste !== 0.15) await grow(ch, 0.15); }
let drawing = null;
/** Lệnh vẽ cây và tên các điểm, hỏi thẳng Path of Building đang chạy. */
export const drawTree = (add, drop) => send('draw', { add, drop }), nameTree = () => send('names');
export async function chart(ch) { if (drawing) return drawing; const key = E.key; drawing = send('map').then(m => { if (E.key === key) { E.map = m; paint('map'); } return send('names'); }).then(r => { if (E.key === key) { E.names = new Map(r.N.map(q => [q.i, q])); paint('map'); } }).finally(() => { drawing = null; }); return drawing; }
let IDS = null, asking = null;
/** Từ level mấy thì có gem này. Số âm: Tier của support, đổi ra level khu bắt đầu rơi viên Uncut của Tier đó. */
export const gemAt = v => v < 0 ? [1, 1, 16, 33, 45, 55][Math.min(5, -v)] : Math.max(1, v || 1);
/** Tên riêng của game cho từng điểm passive, gem, ascendancy. Chỉ PoE2 có, hỏi một lần. null: đang hỏi. */
export function gameIds(again) {
  if (IDS) return IDS; if (E.at !== 'ready' || asking) return null; asking = send('ids').then(r => { IDS = { nodes: new Map(r.nodes), gems: new Map(r.gems.map(q => [q[0], q[1]])), at: new Map(r.gems.map(q => [q[0], gemAt(q[2])])), asc: new Map(r.asc) }; again(); }, () => {}).finally(() => { asking = null; }); return null;
}
/** Đổi điểm hẳn trên cây của nhân vật này. */
export async function replant(ch, step) { await tryAll(ch, [step], true); ch.done = [...(ch.done || []), step]; moved(ch); E.map = E.names = null; save(); }
/** Cây hay level đã khác: các số đo trên cây cũ không dùng tiếp được. */
function moved(ch) { const pl = S.plans?.[ch.id]; if (pl) { pl.base = { ...E.info.stats, manaF: pl.base.manaF }; pl.trees = null; pl.uniq = null; delete pl.first; delete pl.half; pl.moved = true; } }
/** Vừa lên level trong game: báo cho Path of Building để máu, điểm passive trống và mức gem cắm được đúng theo level mới. Đang quét thì để quét xong. */
export async function raise(ch) { if (!ch.code || E.scan || !holds(ch) || !(E.info?.level < ch.level)) return false; const lv = ch.level; await tryAll(ch, [{ rise: lv }], true); if (!holds(ch)) return false; E.info.level = lv; moved(ch); save(); return true; }
/** Dựng nhân vật từ số 0 trong một worker riêng, không đụng tới nhân vật đang mở. on nhận từng bước, kèm bản tốt hơn mỗi khi có. Trả về { done, stop }. */
export function forge(a, on) {
  const w = new Worker(new URL('engine-worker.js', import.meta.url), { type: 'module' }); let end; const done = new Promise((ok, no) => { end = (e, v) => { w.terminate(); e ? no(e) : ok(v); };
    w.onmessage = ({ data }) => { if (data.id) end(data.err && new Error(data.err.replace(/^\w+:\d+: /, '')), data.ok); else if (data.ev === 'forge' || data.ev === 'load') on(data); }; w.onerror = e => end(new Error(e.message || two('Bộ máy Path of Building bị lỗi', 'Path of Building stopped working'))); w.postMessage({ id: 1, op: 'forge', host: HOST, ...a }); });
  return { done, stop: () => end(null, null) };
}
