// Luồng riêng chạy Path of Building thật (Lua trên WebAssembly). Vừa quét kế hoạch vừa trả lời câu hỏi lẻ của người chơi.
import { Game } from './core.js';
import { ask as job, close } from './jobs.js';
import { gather } from './check.js';
import { crew, spread } from './lanes.js';
import { lua, unpack } from './lua.js';
import { album, inBrowser, Memo, onHost, recall } from './memo.js';
import { broken, chores, gain, inside, manaCurve, measure, renew, sides, supports, vector } from './plan.js';
import { chores1, filled } from './plan-poe1.js';
import { decode, encode, swapSets } from './pob.js';
import { poe1 } from './rules-poe1.js';
import { poe2 } from './rules-poe2.js';
import { ahead, best, brief, idle, survey, whole } from './tree.js';
import { Guess, cell, keyOf } from './prior.js';
import { levels } from './levels.js';
import { cheapest } from './solve.js';
import { fitOne, wearsOf, heldBack, keepsake, priceOf, swapsOf, uniques } from './unique.js';
import { fail, wrap } from './words.js';

const at = p => new URL(p, import.meta.url), say = m => postMessage(m), R = { poe1, poe2 }; let trees = null, L = null, which = null, info = null, base = null, turn = 0;
/* Nhường chỗ sau mỗi lô, để câu hỏi lẻ chen vào được giữa lúc quét */
const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
const ask = async (op, a = {}) => { await breathe(); if (!L) throw fail('nhân vật đã đổi', 'the character was switched'); return JSON.parse(L.call('advise', JSON.stringify({ op, ...a }))); };
/* Bộ máy phụ: chép nguyên bộ nhớ của bộ máy chính sang vài worker để chia nhau thử. Nhân vật đổi thì bỏ hết, lần quét sau chép lại. */
let lanes = [], wasm = null, resting = 0;
const drop = () => { clearTimeout(resting); lanes.splice(0).forEach(l => l.end()); }, rest = () => { memo?.save(); clearTimeout(resting); resting = setTimeout(drop, 4000); };
function lane(image) {
  const w = new Worker(at('engine-lane.js'), { type: 'module' }), wait = new Map(); let n = 0; const me = { ready: false, ask: (op, a) => new Promise((ok, no) => { const id = ++n; wait.set(id, { ok, no }); w.postMessage({ id, op, a }); }), end() { w.terminate(); lanes = lanes.filter(l => l !== me); for (const p of wait.values()) p.no(fail('đã dừng', 'stopped')); wait.clear(); } };
  w.onmessage = ({ data: d }) => { if (d.ready) { me.ready = true; return; } if (d.dead) return me.end(); const p = wait.get(d.id); wait.delete(d.id); if (p) d.err ? p.no(new Error(d.err)) : p.ok(JSON.parse(d.ok)); }; w.onerror = e => { e.preventDefault?.(); me.end(); }; w.postMessage({ wasm, image }, [image.mem]); return me;
}
/** Gọi trước mỗi việc dài. Không tạo được bộ máy phụ (thiếu RAM, trình duyệt chặn) thì bộ máy chính vẫn làm một mình. */
async function hire() { clearTimeout(resting); if (lanes.length || !wasm) return; try { const extra = crew(navigator.hardwareConcurrency, navigator.deviceMemory) - 1; for (let i = 0; i < extra; i++) lanes.push(lane(L.image())); } catch (e) { say({ ev: 'note', text: `không chia được việc: ${e.message || e}` }); } }
/* Giá craft tính bằng JavaScript, không đụng tới Path of Building: đưa cho luồng khác làm song song */
let turnOf = 0; const COST = ['cost1', 'cost2', 'cost3'].slice(0, Math.max(1, crew(navigator.hardwareConcurrency, navigator.deviceMemory) - 1)), pricing = (game, P) => (b, want, max) => job('cheapest', game, { base: b.n, want, P, max, ms: 300 }, COST[turnOf++ % COST.length]);
const wide = recall(spread((op, a) => ask(op, a), () => lanes.filter(l => l.ready)), () => memo);
/* Bảng nhớ của trạng thái đang mở. Đổi mã, đổi việc đã làm, đổi skill đang đo hay đổi bộ máy thì sang bảng khác. */
let memo = null, state = null, stamp = '', shelf = null; const sha = async x => hex(await crypto.subtle.digest('SHA-256', typeof x === 'string' ? new TextEncoder().encode(x) : x));
/** Nhân vật sắp đổi: cất bảng nhớ ngay. Lượt quét cũ còn dở sẽ hỏi trúng nhân vật mới, kết quả đó không được ghi vào bảng của nhân vật cũ. */
const forget = () => { const old = memo; memo = null; old?.save(); };
async function recollect() {
  const old = memo, my = state; memo = null; old?.save(); if (!my || !stamp) return; const id = await sha(JSON.stringify([stamp, my.xml, my.done, my.main, ...(my.penalty == null ? [] : [my.penalty])])).catch(() => null); if (!id || state !== my) return; let M = new Memo(id, shelf);
  try { const text = await shelf?.get(id); if (text) M = Memo.unpack(text, id, shelf); } catch { /* chưa có hoặc hỏng thì tính lại */ } if (state === my) memo = M;
}
async function pull(url, size) { const r = await fetch(at(url)); if (!r.ok) throw fail(`thiếu file ${url}`, `file ${url} is missing`); const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; say({ ev: 'load', at: 'pull', done: n, total: size }); } const all = new Uint8Array(n); let i = 0; for (const p of parts) { all.set(p, i); i += p.length; } return all[0] === 0x48 && all[1] === 0x34 && all[2] === 0x73 ? Uint8Array.from(atob(new TextDecoder().decode(all)), c => c.charCodeAt(0)) : all; }
/** Gói có thể là gzip, hoặc gzip viết dạng base64 (nơi đăng trang không nhận file nhị phân). */
const inflate = async all => all[0] === 0x1f && all[1] === 0x8b ? new Uint8Array(await new Response(new Blob([all]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : all;
const text = async p => (await fetch(at(p))).text();
/* Đổi nhân vật giữa lúc đang khởi động: các lượt xếp hàng, lượt nào không còn ai chờ thì bỏ, để hai game không giẫm lên nhau */
let queue = Promise.resolve();
const boot = (game, live, host) => queue = queue.catch(() => {}).then(async () => { if (which === game && L || !live()) return; L = which = null; drop(); try { L = await start(game, host); which = game; } catch (e) { throw new Error(wrap('Path of Building không khởi động được', 'Path of Building could not start', e)); } });
/* Ảnh bộ máy ngay sau khi khởi động, giữ trên máy người chơi: lần sau mở app nạp thẳng ảnh này, bỏ được phần khởi động dài nhất. Tên ảnh là mã băm của mọi thứ tạo ra nó, nên bản mới tự có ảnh mới. */
const HEAD = 16, hex = b => [...new Uint8Array(b)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
async function thaw(name) { const r = await fetch(at(`api/snap/${name}`)).catch(() => null); if (!r?.ok) return null; const b = await r.blob(), h = new DataView(await b.slice(0, HEAD).arrayBuffer()); if (b.size < 1e6 || h.getUint32(0) !== 0x54534e50) return null; return { sp: h.getUint32(4), size: h.getUint32(8), stream: b.slice(HEAD).stream().pipeThrough(new DecompressionStream('gzip')) }; }
async function freeze(name, { mem, sp }) { const h = new DataView(new ArrayBuffer(HEAD)); h.setUint32(0, 0x54534e50); h.setUint32(4, sp); h.setUint32(8, mem.byteLength); await fetch(at(`api/snap/${name}`), { method: 'POST', body: new Blob([h.buffer, mem]) }); } // phần nén do chương trình làm, nhanh hơn trình duyệt
async function start(game, host) {
  const meta = await fetch(at('engine/info.json')).then(r => r.json()), ext = meta.lua || '.lua'; if (!meta[game]) throw fail('game này chưa có bộ máy', 'there is no Path of Building package for this game');
  const [raw, code, init, api] = await Promise.all([pull(`engine/${meta[game].file || game + '.pack'}`, meta[game].size), fetch(at('engine/lua.wasm')).then(r => r.arrayBuffer()), text(`engine/boot${ext}`), text(`engine/advise${ext}`)]), pack = await inflate(raw); say({ ev: 'load', at: 'boot' });
  wasm ??= await WebAssembly.compile(code); let name = null; shelf ??= host ? onHost(id => at(`api/memo/${id}`)) : globalThis.indexedDB ? inBrowser() : null; stamp = `${game}-${await sha(await new Blob([raw, code, init, api]).arrayBuffer()).catch(() => '')}`;
  const keeps = host ? { get: thaw, put: freeze } : globalThis.indexedDB && globalThis.CompressionStream && !(navigator.deviceMemory < 4) && !/Mobi|Android|iPhone|iPad/.test(navigator.userAgent) && !stamp.endsWith('-') ? album : null;
  if (keeps) try { name = stamp; const im = await keeps.get(name); if (im) return await lua(wasm, unpack(pack), () => {}, im); } catch (e) { say({ ev: 'note', text: `không dùng được ảnh bộ máy: ${e.message || e}` }); }
  await breathe(); const l = await lua(wasm, unpack(pack)); l.run(init, '=boot'); l.run(api, '=advise'); if (name) { l.run('collectgarbage()'); keeps.put(name, l.image()).catch(() => {}); } return l;
}
/** Nhân vật vừa đổi hẳn: nhận đồ, chỉ số và danh sách skill mới. */
const takeOn = (r, list) => { drop(); for (const c of list) if (c.rise) info.level = c.rise; info.spare = r.spare; info.gear = r.gear; info.jewels = r.jewels; if (r.skills) { info.skills = r.skills; info.main = r.main; } for (const k of ['gear', 'jewels', 'skills', 'main', 'spare']) delete r[k]; base = info.stats = r; };
const slim = ({ r, twins, bad, ...c }) => c, keyOf2 = c => c.kind === 'anoint' || c.kind === 'rune' ? keyOf(c) : '*';
/* Lượt nhanh: vài chục món dò đường, rồi các món hứa hẹn nhất theo bảng học trước. Xong trong vài giây là đã có gần hết những việc đáng làm nhất. */
const PRIOR = {}, QUICK = 170, STEP = 28; let hunch = null;
async function quick({ game, table, max, taste }, list, P, b, live) {
  const T = PRIOR[game] ??= await fetch(at(`prior/${game}.json`)).then(r => r.ok ? r.json() : null).catch(() => null); if (!T || !table) return null;
  const chore = new Map(), other = []; for (const c of list) { if (c.kind !== 'anoint' && c.kind !== 'rune') { other.push(c); continue; } const k = keyOf(c); if (!chore.has(k)) chore.set(k, []); chore.get(k).push(c); }
  const worn = new Set(Object.values(info.gear).filter(g => /^(UNIQUE|RELIC)$/.test(g.rarity)).map(g => g.name.split(',')[0])), sold = new Map(); for (const [k, e] of Object.entries(table)) { const n = k.slice(0, k.lastIndexOf(', ')); if (e[0] <= max && !worn.has(n)) sold.set(n, Math.min(sold.get(n) ?? Infinity, e[0])); }
  const nameOf = k => k.split('|')[1], keys = [...chore.keys(), ...Object.keys(T.k).filter(k => k[0] === 'u' && sold.has(nameOf(k)))], G = new Guess(T, keys), U = new Map(), tried = new Set(), pay = k => k[0] === 'u' ? sold.get(nameOf(k)) : chore.get(k)[0].cost, weigh = (k, d, t) => { const v = taste * d + (1 - taste) * t; return v > 0 ? v * (1 - 0.35 * Math.min(1, pay(k) / max)) : v; };
  const jobOf = k => { if (k[0] !== 'u') return chore.get(k)[0]; const [, n, v, at] = k.split('|'), slot = at === 'Ring' ? 'Ring 1' : at; for (const u of U.get(n) || []) { const w = (u.variants || [{ i: null, name: null }]).find(x => (x.i || 0) === +v), p = w && u.slots.includes(slot) && priceOf(table, u.name, u.base, w.name); if (p && p.cost <= max) return { try: { slot, unique: u.key, ...(w.i && { variant: w.i }) } }; } return null; };
  const go = async L => {
    const need = [...new Set(L.filter(k => k[0] === 'u').map(nameOf))].filter(n => !U.has(n)); if (need.length) { for (const n of need) U.set(n, []); for (const u of await wide('uniques', { names: need })) (U.get(u.name) || U.set(u.name, []).get(u.name)).push(u); }
    for (const fast of [false, true]) { const J = L.map(k => [k, jobOf(k)]).filter(([k, j]) => { if (!j) { G.drop(k); return false; } return !!j.fast === fast; }); if (!J.length) continue; const R = await wide('try', { list: J.map(x => x[1].try), fast }); J.forEach(([k], i) => { if (R[i].error) G.drop(k); else { tried.add(k); G.tell(k, fast ? [cell({ ...b, dps: R[i].dps }, b)[0], 0] : cell(R[i], b)); } }); }
    say({ ev: 'plan', at: 'quick', done: Math.min(QUICK, tried.size), total: QUICK }); return live();
  };
  if (!await go(G.probes(STEP))) return null; while (tried.size < QUICK) { const L = G.next(STEP, weigh); if (!L.length) break; if (!await go(L)) return null; } G.next(0, weigh); hunch = { on: base, G };
  const good = await measure(wide, [...[...chore].filter(([k]) => tried.has(k)).flatMap(x => x[1]), ...other], b, { taste, tick: live }); if (!live()) return null;
  const first = await uniques(wide, info, b, table, P, { max, only: new Set([...tried].filter(k => k[0] === 'u')), tick: live }); if (!first || !live()) return null; const held = heldBack(wearsOf(info), table); for (const x of first.list) { const k = keepsake(held, x); if (k) x.keep = k; }
  return { good, first, tried };
}
const rankIn = (Q, c) => { const k = keyOf2(c); return k === '*' || Q.tried.has(k) ? 1 : 0; };
/** Quét hết một lượt: lượt nhanh, support, mọi việc trên đồ đang mặc, rồi từng ô. b: chỉ số gốc kèm đường cong Mana. */
async function scanAll({ game, P: P0, lin = [], taste, max, table }, b, live) {
  let P = P0;
  say({ ev: 'plan', manaF: b.manaF }); const data = new Game(await fetch(at(`data/${game}.json`)).then(r => r.json()), R[game]); if (game === 'poe1') P = filled(P);
  let list = game === 'poe1' ? await chores1(ask, info, P, data, await fetch(at('bench-cost.json')).then(r => r.json()), { max }) : await chores(ask, info, P, { max }), Q = null, swaps = [];
  try { Q = await quick({ game, table, max, taste }, list, P0, b, live); } catch (e) { say({ ev: 'note', text: String(e.message || e) }); } if (!live()) return null; if (Q) { swaps = swapsOf(Q.first, null, heldBack(wearsOf(info), table)); say({ ev: 'plan', at: 'quick', first: Q.first, good: [...Q.good.map(slim), ...swaps] }); list = [...list].sort((x, y) => rankIn(Q, y) - rankIn(Q, x)); }
  let sup = []; try { sup = await supports(wide, info, b, taste, (lab, d, n) => { say({ ev: 'plan', at: 'support', done: d, total: n }); return live(); }, P, new Set(lin.filter(n => P[n] > 0 && P[n] <= max))); } catch (e) { say({ ev: 'note', text: String(e.message || e) }); } if (!live()) return null; say({ ev: 'plan', at: 'support', sup });
  const good = await measure(wide, list, b, { taste, tick: (d, n, g) => { say({ ev: 'plan', at: 'chores', done: d, total: n, ...(!(Q && d < Q.good.length) && { good: [...g.map(slim), ...swaps] }) }); return live(); } }); if (!live()) return null;
  const got = [], names = Object.keys(info.gear).filter(k => data.byName.get(info.gear[k].base)?.c), slots = () => names.map((_, i) => got[i]).filter(Boolean), tell = slot => say({ ev: 'plan', at: 'slots', done: slots().length, total: names.length, slot, slots: slots() }), tail = [], solve = pricing(game, P);
  try {
    for (const [i, k] of names.entries()) { tell(k); const put = r => { got[i] = r; if (live()) tell(k); }, fail = e => put({ slot: k, none: true, err: String(e.message || e) }); try { const r = await renew(wide, info, data, P, k, data.byName.get(info.gear[k].base).c, b, { taste, solve, later: true }); if (!live()) return null; if (r.later) tail.push(r.later.then(put, fail)); else put(r); } catch (e) { fail(e); } }
    await Promise.all(tail); if (!live()) return null;
  } finally { COST.forEach(close); }
  return { good: [...good.map(slim), ...sup.filter(c => c.li)], first: Q?.first || null, sup, slots: slots(), tried: list.length, manaF: b.manaF };
}
const AHEAD = 8;
async function grow({ taste, manaF, groups }) {
  const my = turn, bb = base, live = () => my === turn && base === bb, b = { ...base, manaF }; if (trees?.on !== base) { await hire(); const V = await survey(wide, b, { tick: (d, n) => { say({ ev: 'tree', at: 'survey', done: d, total: n }); return live(); } }); if (!V || !live()) return null; trees = { on: base, V }; } const { V } = trees;
  await hire(); const swap = await best(wide, V, b, taste, (d, n) => { say({ ev: 'tree', at: 'search', done: d, total: n }); return live(); }); if (!swap || !live()) return null; const lv = V.T.level, free = V.T.spare, next = free || lv < 100 ? await ahead(wide, V, b, taste, free ? Math.min(free, 24) : Math.min(100 - lv, lv >= 90 ? 3 : 8)) : { steps: [], dmg: 0, tough: 0 }; if (!live()) return null;
  const both = free ? await whole(wide, V, b, taste, next, free, () => live()) : null; if (!live()) return null; delete next.path;
  /* Đang lên level mà chỉ trống vài điểm: vài điểm đó phải là đoạn đầu của con đường dài tới một điểm lớn, không phải chọn riêng từng điểm lẻ */
  const road = free && free < AHEAD ? await ahead(wide, V, b, taste, AHEAD) : null; if (!live()) return null; delete road?.path;
  const all = swap.steps.length && groups.length ? await ask('others', { groups, add: swap.steps.flatMap(s => s.add.map(a => ({ id: a.i, attr: a.attr, effect: a.effect, skip: a.skip }))), drop: swap.steps.flatMap(s => s.drop) }) : []; const I = idle(V), by = new Map(V.T.nodes.map(q => [q.i, q]));
  /* Cả gói điểm là một việc trên đường lên bậc map: điểm đang trống thì không tốn gì, đổi điểm thì tốn Orb of Regret hay vàng */
  const ways = []; for (const [way, q] of [['next', next], ['swap', swap], ['both', both]]) { if (!q?.steps.length || way === 'next' && !free) continue; const c = { add: q.steps.flatMap(s => s.add.map(a => ({ id: a.i, attr: a.attr, effect: a.effect, skip: a.skip }))), drop: q.steps.flatMap(s => s.drop) }, [r] = await wide('passives', { list: [c] }); if (!r.error && !broken(r, b)) ways.push({ way, n: c.add.length, back: c.drop.length, ...gain(r, b, taste), ...vector(r, b), ...sides(r, b) }); } if (!live()) return null;
  return { free, ways, swap: brief(V, swap), next: brief(V, next), ...(road?.steps.length && { road: brief(V, road) }), ...(both && { both: brief(V, both) }), others: all.filter(x => x.was > 0).map(x => ({ i: x.i, v: Math.log(Math.max(1e-9, x.now) / x.was) })), keep: I.keep.map(([i, why]) => ({ name: by.get(i).name, sd: by.get(i).sd, why })), sockets: I.sockets.length, tried: V.on.size + V.off.size };
}
/** Việc dài chia nhiều nhịp: giữa chừng mà nhân vật đã đổi (mở người khác, đổi hẳn một món) thì bỏ, không trộn số của hai nhân vật. */
const steady = () => { const b = base, t = L; return () => { if (base !== b || L !== t) throw fail('nhân vật đã đổi', 'the character was switched'); }; };
const audited = new WeakSet(), OPS = {
  async open({ game, code, done, main, penalty, level, host }) { const my = turn, off = () => my !== turn; if (off()) return null; await boot(game, () => !off(), host); if (off()) return null; say({ ev: 'load', at: 'read' }); drop(); forget(); const xml = /<PathOfBuilding/.test(code) ? code : await decode(code); if (off()) return null; info = await ask('load', { xml, main, penalty }); /* Skill chính đánh bằng Weapon Set II hay III: đưa set đó lên trước rồi đọc lại */ const flip = game === 'poe2' && info.wset > 1 ? info.wset : 0; if (flip) { const was = info.skills.find(s => s.i === info.main)?.name; info = await ask('load', { xml: swapSets(xml, flip), main: main || was, penalty }); info.flip = flip; } if (off()) return null; drop(); base = info.stats; if (level > info.level) done = [...(done || []), { rise: level }]; /* đã lên level trong game từ lúc nhập mã */ if (done?.length) { takeOn(await ask('all', { list: done, keep: true }), done); } state = { xml, done: done || [], main: info.squire && !main ? 'squire' : info.main, ...(penalty != null && { penalty }) }; await recollect(); return info; },
  async main({ i }) { turn++; drop(); forget(); const none = i == null; if (none) i = info.main; base = info.stats = await ask('main', { i, none }); drop(); info.main = i; state = { ...state, main: none ? 'squire' : i }; await recollect(); return base; },
  async try({ list }) { return (await ask('try', { list })).map(r => r.error ? r : { ...r, ...gain(r, base), bad: broken(r, base) }); },
  /** Chạy từng nhóm nhỏ để việc quét kế hoạch đang dở không bị chặn lâu. */
  async maps({ list, wear }) { const out = [], n = wear ? 18 : 6, same = steady(); for (let i = 0; i < list.length; i += n) { out.push(...await ask('maps', { list: list.slice(i, i + n), ...(wear && { with: wear }) })); same(); } return out; },
  /** Thử các món trong kế hoạch ngay trong tình huống của một map. */
  async fix({ scene, list, all }) { if (all) return (await ask('mapfix', { scene, all }))[0]; const out = [], same = steady(); for (let i = 0; i < list.length; i += 6) { out.push(...await ask('mapfix', { scene, list: list.slice(i, i + 6) })); same(); } return out; },
  async all({ list, keep }) { if (keep) { trees = null; forget(); } const r = await ask('all', { list, keep }), out = { ...r, ...gain(r, base), bad: broken(r, base) }; if (keep) { takeOn(r, list); state = { ...state, done: [...state.done, ...list], main: state.main === 'squire' ? 'squire' : info.main }; await recollect(); out.skills = info.skills; out.main = info.main; } return out; },
  /** Kế hoạch đang xem: số thật khi làm hết. Lệch với lời hứa thì kèm đóng góp thật của từng việc để xếp lại. */
  async check({ steps, list, taste, said }) { const r = await ask('all', { list }), g = gain(r, base, taste), off = Math.max(Math.abs(said.tough - g.tough), Math.abs(said.dmg - g.dmg)) > 0.015; return { ...r, ...g, bad: broken(r, base), real: !off ? null : steps.length > 1 ? await inside(ask, steps, info.gear, r, base, taste) : steps.map(q => ({ place: q.place, name: q.name, dmg: g.dmg, tough: g.tough })) /* còn đúng một việc cũng phải sửa: số của nó có khi đo từ trước lúc đổi món khác */ }; },
  /** Quét hết: support, việc trên đồ đang mặc, rồi từng ô có đáng thay không. Kết quả gửi về dần. */
  async plan({ game, P, taste, max, table }) {
    const my = ++turn, live = () => my === turn, b = { ...base, manaF: await manaCurve(ask, info, base) }; if (!live()) return null; await hire(); try { return await scanAll({ game, P, taste, max, table }, b, live); } finally { if (live()) rest(); }
  },
  /** Cây passive: đo một lần cho mỗi trạng thái nhân vật, rồi tìm cách đổi theo từng mức ưu tiên. */
  async tree({ taste, manaF, groups = [] }) {
    try { manaF ??= await manaCurve(ask, info, base); return await grow({ taste, manaF, groups }); } finally { rest(); }
  },
  /** Mặc thử mọi món Unique đang có người bán. */
  async unique({ table, P, max, manaF, part = 1 }) { if (part < 1 && hunch?.on !== base) return null; const my = turn, bb = base, live = () => my === turn && base === bb; await ask('uniques', { names: ['Tabula Rasa'] }); if (!live()) return null; drop(); await hire(); const r = await uniques(wide, info, { ...base, manaF }, table, P, { max, only: part < 1 ? hunch.G.head('u', part) : null, rank: hunch?.on === base ? k => hunch.G.rank(k) : null, tick: (d, n) => { say({ ev: 'unique', done: d, total: n }); return live(); } }); rest(); return r && live() ? r : null; },
  /** Mặc thử đúng một món trong sổ tra, kể cả món không ai bán hay làm nhân vật yếu đi: từng bản, từng ô, kết quả tốt nhất trước. */
  async fit({ name, key, foul }) { return fitOne(ask, info, base, { name, key, foul }); },
  /** Lệnh vẽ của Path of Building cho cây này, kèm điểm nên lấy và nên bỏ. */
  async draw({ add = [], drop = [] }) { return ask('draw', { add, drop }); },
  /** Mã đầy đủ của nhân vật đang mở, đã gồm những việc người chơi bấm "đã làm". */
  async xml() { await breathe(); if (!L) throw fail('nhân vật đã đổi', 'the character was switched'); return swapSets(L.run("return build:SaveDB('code')"), info.flip); },
  /** Kiểm cả build: nhường chỗ sau mỗi phép tính nhỏ. */
  async audit() { const same = steady(), l = L; let F = null; if (!audited.has(l)) { const meta = await fetch(at('engine/info.json')).then(r => r.json()), src = await text(`engine/audit${meta.lua || '.lua'}`); same(); l.run(src, '=audit'); audited.add(l); } for await (F of gather(async (f, a) => { await breathe(); same(); return l.call(f, a); })); F.flip = info.flip || 0; if (info.nset > 1) { same(); F.needs = await ask('needs'); } return F; },
  /** Tên, dòng của mọi điểm; điểm đã đo thì kèm lợi ích khi lấy (off) hoặc phần mất khi bỏ (on). */
  async names() {
    const N = await ask('names'), V = trees?.on === base ? trees.V : null; if (!V) return { N }; const by = new Map(V.T.nodes.map(q => [q.i, q])), two = c => c && !c.bad ? [c.dmg, c.tough] : null;
    for (const n of N) { const q = by.get(n.i); if (!q?.name) continue; const L = q.on ? [q.set ? null : V.on.get(q.sd?.join('|'))] : q.attr ? (q.opt || []).map(o => V.off.get(o.sd.join('|'))) : q.k === 'M' ? (q.fx || []).map(f => V.off.get(f.sd.join('|'))) : [V.off.get(q.sd?.join('|'))]; const c = L.filter(Boolean).sort((a, b) => b.dmg + b.tough - a.dmg - a.tough)[0], v = two(c); if (v) n.v = v; } return { N, measured: true };
  },
  /** Chỉ số để mặc đồ ở từng Weapon Set. */
  async needs() { return ask('needs'); },
  /** Hình cả cây để vẽ. */
  async ids() { return ask('ids'); },
  async map() { const T = await ask('tree', { far: 0 }); return { start: T.start, nodes: T.nodes.map(q => [q.i, q.x, q.y, q.k, q.on ? q.set ? 2 : 1 : 0, q.to]) }; },
  /** Dựng một nhân vật từ số 0 bằng forge.lua. Chạy trong worker riêng, báo dần từng bản tốt hơn. */
  async forge({ game, host, ...a }) {
    const my = ++turn, step = async x => { await breathe(); return JSON.parse(L.call('forge', JSON.stringify(x))); }; await boot(game, () => my === turn, host); a.law = (await fetch(at('engine/rules.json')).then(r => r.json()))[game]; L.run(await text(`engine/forge${(await fetch(at('engine/info.json')).then(r => r.json())).lua || '.lua'}`), '=forge');
    let best = null; for (let r = await step({ op: 'start', every: 60, ...a }); ; r = await step({ op: 'step' })) { if (r.best) { best = r.best; best.code = await encode(best.xml); delete best.xml; } say({ ev: 'forge', at: r.at, i: r.i, n: r.n, what: r.what, evals: r.evals, ...(r.best && { best }) }); if (r.error) throw new Error(r.error); if (r.done) return best; }
  },
  /** Mỗi +1 level skill đáng bao nhiêu, ô nào còn lên được. */
  async levels({ game, P }) { const same = steady(), data = new Game(await fetch(at(`data/${game}.json`)).then(r => r.json()), R[game]), Q = game === 'poe1' ? filled(P) : P, top = Math.min(game === 'poe2' ? 82 : 86, info.level + 3), r = await levels(ask, info, data, base, (b, want) => { try { return cheapest(data, b, want, Q, { ms: 200, max: top }).sol?.cost ?? null; } catch { return null; } }); same(); return r; },
  async renew({ game, P, taste, slot, keepBase }) { const data = new Game(await fetch(at(`data/${game}.json`)).then(r => r.json()), R[game]); await hire(); try { return await renew(wide, info, data, game === 'poe1' ? filled(P) : P, slot, data.byName.get(info.gear[slot].base)?.c, base, { taste, keepBase }); } finally { rest(); } },
};
/* Mở nhân vật, đổi skill đo, đổi hẳn đồ: từng việc một, xong việc trước mới tới việc sau. Câu hỏi khác phải chờ các việc đó xong và chỉ được trả lời khi bộ máy đang giữ đúng nhân vật người hỏi nói tới (who).
   Không có hai luật này thì đổi nhân vật nhanh tay là số của người này bị so với chỉ số của người kia. */
let gate = Promise.resolve(), owner = null, asked = null;
async function serve(op, who, a) {
  if (op === 'forge') return OPS.forge(a);
  if (op === 'open' || op === 'main' || op === 'all' && a.keep) {
    if (op === 'open') { asked = who; turn++; } const run = gate.catch(() => {}).then(async () => { if (op !== 'open') { if (owner !== who) throw fail('nhân vật đã đổi', 'the character was switched'); return OPS[op](a); } if (asked !== who) return null; owner = null; const r = await OPS.open(a); if (r) owner = who; return r; });
    gate = run; return run;
  }
  for (let g = null; g !== gate;) { g = gate; await g.catch(() => {}); } if (owner !== who) throw fail('nhân vật đã đổi', 'the character was switched'); return OPS[op](a);
}
onmessage = async ({ data: { id, op, who, ...a } }) => { try { say({ id, ok: await serve(op, who, a) }); } catch (e) { say({ id, err: String(e?.message || e).split('\nstack traceback')[0].slice(0, 400) }); } };
