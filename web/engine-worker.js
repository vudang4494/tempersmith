// Luồng riêng chạy Path of Building thật (Lua trên WebAssembly). Vừa quét kế hoạch vừa trả lời câu hỏi lẻ của người chơi.
import { Game } from './core.js';
import { lua, unpack } from './lua.js';
import { broken, chores, gain, inside, manaCurve, measure, renew, supports } from './plan.js';
import { chores1, filled } from './plan-poe1.js';
import { decode, encode } from './pob.js';
import { poe1 } from './rules-poe1.js';
import { poe2 } from './rules-poe2.js';
import { ahead, best, brief, idle, survey } from './tree.js';
import { uniques } from './unique.js';

const at = p => new URL(p, import.meta.url), say = m => postMessage(m), R = { poe1, poe2 }; let trees = null, L = null, which = null, info = null, base = null, turn = 0;
/* Nhường chỗ sau mỗi lô, để câu hỏi lẻ chen vào được giữa lúc quét */
const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
const ask = async (op, a = {}) => { await breathe(); return JSON.parse(L.call('advise', JSON.stringify({ op, ...a }))); };
async function pull(url, size) { const r = await fetch(at(url)); if (!r.ok) throw new Error(`thiếu file ${url}`); const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; say({ ev: 'load', at: 'pull', done: n, total: size }); } const all = new Uint8Array(n); let i = 0; for (const p of parts) { all.set(p, i); i += p.length; } return inflate(all[0] === 0x48 && all[1] === 0x34 && all[2] === 0x73 ? Uint8Array.from(atob(new TextDecoder().decode(all)), c => c.charCodeAt(0)) : all); }
/** Gói có thể là gzip, hoặc gzip viết dạng base64 (nơi đăng trang không nhận file nhị phân). */
const inflate = async all => all[0] === 0x1f && all[1] === 0x8b ? new Uint8Array(await new Response(new Blob([all]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : all;
const text = async p => (await fetch(at(p))).text();
/* Đổi nhân vật giữa lúc đang khởi động: các lượt xếp hàng, lượt nào không còn ai chờ thì bỏ, để hai game không giẫm lên nhau */
let queue = Promise.resolve();
const boot = (game, live) => queue = queue.catch(() => {}).then(async () => { if (which === game && L || !live()) return; L = which = null; try { L = await start(game); which = game; } catch (e) { throw new Error(`Path of Building không khởi động được: ${e.message || e}`); } });
async function start(game) {
  const meta = await fetch(at('engine/info.json')).then(r => r.json()), ext = meta.lua || '.lua'; if (!meta[game]) throw new Error('game này chưa có bộ máy');
  const pack = await pull(`engine/${meta[game].file || game + '.pack'}`, meta[game].size); say({ ev: 'load', at: 'boot' }); await breathe();
  const l = await lua(await fetch(at('engine/lua.wasm')).then(r => r.arrayBuffer()), unpack(pack)); l.run(await text(`engine/boot${ext}`), '=boot'); l.run(await text(`engine/advise${ext}`), '=advise'); return l;
}
/** Nhân vật vừa đổi hẳn: nhận đồ, chỉ số và danh sách skill mới. */
const takeOn = r => { info.gear = r.gear; if (r.skills) { info.skills = r.skills; info.main = r.main; } for (const k of ['gear', 'skills', 'main']) delete r[k]; base = info.stats = r; };
const slim = ({ r, twins, bad, ...c }) => c;
const OPS = {
  async open({ game, code, done, main }) { const my = ++turn; await boot(game, () => my === turn); if (my !== turn) return null; say({ ev: 'load', at: 'read' }); const xml = /<PathOfBuilding/.test(code) ? code : await decode(code); info = await ask('load', { xml, main }); base = info.stats; if (done?.length) { takeOn(await ask('all', { list: done, keep: true })); } return info; },
  async main({ i }) { turn++; base = info.stats = await ask('main', { i }); info.main = i; return base; },
  async try({ list }) { return (await ask('try', { list })).map(r => r.error ? r : { ...r, ...gain(r, base), bad: broken(r, base) }); },
  async all({ list, keep }) { if (keep) trees = null; const r = await ask('all', { list, keep }), out = { ...r, ...gain(r, base), bad: broken(r, base) }; if (keep) { takeOn(r); out.skills = info.skills; out.main = info.main; } return out; },
  /** Kế hoạch đang xem: số thật khi làm hết. Lệch với lời hứa thì kèm đóng góp thật của từng việc để xếp lại. */
  async check({ steps, list, taste, said }) { const r = await ask('all', { list }), g = gain(r, base, taste), off = Math.max(Math.abs(said.tough - g.tough), Math.abs(said.dmg - g.dmg)) > 0.015; return { ...r, ...g, bad: broken(r, base), real: off && steps.length > 1 ? await inside(ask, steps, info.gear, r, base, taste) : null }; },
  /** Quét hết: support, việc trên đồ đang mặc, rồi từng ô có đáng thay không. Kết quả gửi về dần. */
  async plan({ game, P, taste, max }) {
    const my = ++turn, live = () => my === turn, b = { ...base, manaF: await manaCurve(ask, info, base) }; if (!live()) return null; say({ ev: 'plan', manaF: b.manaF }); const data = new Game(await fetch(at(`data/${game}.json`)).then(r => r.json()), R[game]); if (game === 'poe1') P = filled(P);
    let sup = []; try { sup = await supports(ask, info, b, taste, (lab, d, n) => { say({ ev: 'plan', at: 'support', done: d, total: n }); return live(); }); } catch (e) { say({ ev: 'note', text: String(e.message || e) }); } if (!live()) return null; say({ ev: 'plan', at: 'support', sup });
    const list = game === 'poe1' ? await chores1(ask, info, P, data, await fetch(at('bench-cost.json')).then(r => r.json()), { max }) : await chores(ask, info, P, { max }), good = await measure(ask, list, b, { taste, tick: (d, n, g) => { if (d % 30 < 10 || d === n) say({ ev: 'plan', at: 'chores', done: d, total: n, good: g.map(slim) }); return live(); } }); if (!live()) return null;
    const slots = [], names = Object.keys(info.gear); for (const [i, s] of names.entries()) { const cls = data.byName.get(info.gear[s].base)?.c; if (!cls) continue; say({ ev: 'plan', at: 'slots', done: i, total: names.length, slot: s }); try { const r = await renew(ask, info, data, P, s, cls, b, { taste }); if (!live()) return null; slots.push(r); } catch (e) { slots.push({ slot: s, none: true, err: String(e.message || e) }); } say({ ev: 'plan', at: 'slots', done: i + 1, total: names.length, slots: [...slots] }); }
    return { good: good.map(slim), sup, slots, tried: list.length, manaF: b.manaF };
  },
  /** Cây passive: đo một lần cho mỗi trạng thái nhân vật, rồi tìm cách đổi theo từng mức ưu tiên. */
  async tree({ taste, manaF, groups = [] }) {
    const my = turn, bb = base, live = () => my === turn && base === bb, b = { ...base, manaF }; if (trees?.on !== base) { const V = await survey(ask, b, { tick: (d, n) => { if (d % 12 < 6 || d === n) say({ ev: 'tree', at: 'survey', done: d, total: n }); return live(); } }); if (!V || !live()) return null; trees = { on: base, V }; } const { V } = trees;
    const swap = await best(ask, V, b, taste, (d, n) => { say({ ev: 'tree', at: 'search', done: d, total: n }); return live(); }); if (!swap || !live()) return null; const lv = V.T.level, free = V.T.spare, next = free || lv < 100 ? await ahead(ask, V, b, taste, free ? Math.min(free, 24) : Math.min(100 - lv, lv >= 90 ? 3 : 8)) : { steps: [], dmg: 0, tough: 0 }; if (!live()) return null;
    const all = swap.steps.length && groups.length ? await ask('others', { groups, add: swap.steps.flatMap(s => s.add.map(a => ({ id: a.i, attr: a.attr, effect: a.effect, skip: a.skip }))), drop: swap.steps.flatMap(s => s.drop) }) : []; const I = idle(V), by = new Map(V.T.nodes.map(q => [q.i, q]));
    return { free, swap: brief(V, swap), next: brief(V, next), others: all.filter(x => x.was > 0).map(x => ({ i: x.i, v: Math.log(Math.max(1e-9, x.now) / x.was) })), keep: I.keep.map(([i, why]) => ({ name: by.get(i).name, sd: by.get(i).sd, why })), sockets: I.sockets.length, tried: V.on.size + V.off.size };
  },
  /** Mặc thử mọi món Unique đang có người bán. */
  async unique({ table, P, max, manaF }) { const my = turn, bb = base, live = () => my === turn && base === bb; const r = await uniques(ask, info, { ...base, manaF }, table, P, { max, tick: (d, n) => { say({ ev: 'unique', done: d, total: n }); return live(); } }); return r && live() ? r : null; },
  /** Lệnh vẽ của Path of Building cho cây này, kèm điểm nên lấy và nên bỏ. */
  async draw({ add = [], drop = [] }) { return ask('draw', { add, drop }); },
  /** Tên, dòng của mọi điểm; điểm đã đo thì kèm lợi ích khi lấy (off) hoặc phần mất khi bỏ (on). */
  async names() {
    const N = await ask('names'), V = trees?.on === base ? trees.V : null; if (!V) return { N }; const by = new Map(V.T.nodes.map(q => [q.i, q])), two = c => c && !c.bad ? [c.dmg, c.tough] : null;
    for (const n of N) { const q = by.get(n.i); if (!q?.name) continue; const L = q.on ? [q.set ? null : V.on.get(q.sd?.join('|'))] : q.attr ? (q.opt || []).map(o => V.off.get(o.sd.join('|'))) : q.k === 'M' ? (q.fx || []).map(f => V.off.get(f.sd.join('|'))) : [V.off.get(q.sd?.join('|'))]; const c = L.filter(Boolean).sort((a, b) => b.dmg + b.tough - a.dmg - a.tough)[0], v = two(c); if (v) n.v = v; } return { N, measured: true };
  },
  /** Hình cả cây để vẽ. */
  async map() { const T = await ask('tree', { far: 0 }); return { start: T.start, nodes: T.nodes.map(q => [q.i, q.x, q.y, q.k, q.on ? q.set ? 2 : 1 : 0, q.to]) }; },
  /** Dựng một nhân vật từ số 0 bằng forge.lua. Chạy trong worker riêng, báo dần từng bản tốt hơn. */
  async forge({ game, ...a }) {
    const my = ++turn, step = async x => { await breathe(); return JSON.parse(L.call('forge', JSON.stringify(x))); }; await boot(game, () => my === turn); L.run(await text(`engine/forge${(await fetch(at('engine/info.json')).then(r => r.json())).lua || '.lua'}`), '=forge');
    let best = null; for (let r = await step({ op: 'start', every: 60, ...a }); ; r = await step({ op: 'step' })) { if (r.best) { best = r.best; best.code = await encode(best.xml); delete best.xml; } say({ ev: 'forge', at: r.at, i: r.i, n: r.n, what: r.what, evals: r.evals, ...(r.best && { best }) }); if (r.error) throw new Error(r.error); if (r.done) return best; }
  },
  async renew({ game, P, taste, slot, keepBase }) { const data = new Game(await fetch(at(`data/${game}.json`)).then(r => r.json()), R[game]); return renew(ask, info, data, game === 'poe1' ? filled(P) : P, slot, data.byName.get(info.gear[slot].base)?.c, base, { taste, keepBase }); },
};
onmessage = async ({ data: { id, op, ...a } }) => { try { say({ id, ok: await OPS[op](a) }); } catch (e) { say({ id, err: String(e?.message || e).split('\nstack traceback')[0].slice(0, 400) }); } };
