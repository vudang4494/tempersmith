// Luồng riêng chạy Path of Building thật (Lua trên WebAssembly). Vừa quét kế hoạch vừa trả lời câu hỏi lẻ của người chơi.
import { Game } from './core.js';
import { lua, unpack } from './lua.js';
import { broken, chores, gain, inside, manaCurve, measure, renew, supports } from './plan.js';
import { chores1, filled } from './plan-poe1.js';
import { decode } from './pob.js';
import { poe1 } from './rules-poe1.js';
import { poe2 } from './rules-poe2.js';

const at = p => new URL(p, import.meta.url), say = m => postMessage(m), R = { poe1, poe2 }; let L = null, which = null, info = null, base = null, turn = 0;
/* Nhường chỗ sau mỗi lô, để câu hỏi lẻ chen vào được giữa lúc quét */
const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
const ask = async (op, a = {}) => { await breathe(); return JSON.parse(L.call('advise', JSON.stringify({ op, ...a }))); };
async function pull(url, size) { const r = await fetch(at(url)); if (!r.ok) throw new Error(`thiếu file ${url}`); const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; say({ ev: 'load', at: 'pull', done: n, total: size }); } const all = new Uint8Array(n); let i = 0; for (const p of parts) { all.set(p, i); i += p.length; } return inflate(all[0] === 0x48 && all[1] === 0x34 && all[2] === 0x73 ? Uint8Array.from(atob(new TextDecoder().decode(all)), c => c.charCodeAt(0)) : all); }
/** Gói có thể là gzip, hoặc gzip viết dạng base64 (nơi đăng trang không nhận file nhị phân). */
const inflate = async all => all[0] === 0x1f && all[1] === 0x8b ? new Uint8Array(await new Response(new Blob([all]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : all;
const text = async p => (await fetch(at(p))).text();
async function boot(game) {
  if (which === game && L) return; const meta = await fetch(at('engine/info.json')).then(r => r.json()); if (!meta[game]) throw new Error('game này chưa có bộ máy');
  const pack = await pull(`engine/${meta[game].file || game + '.pack'}`, meta[game].size); say({ ev: 'load', at: 'boot' }); await breathe(); L = await lua(await fetch(at('engine/lua.wasm')).then(r => r.arrayBuffer()), unpack(pack)); L.run(await text(`engine/boot${meta.lua || '.lua'}`), '=boot'); L.run(await text(`engine/advise${meta.lua || '.lua'}`), '=advise'); which = game;
}
const slim = ({ r, twins, bad, ...c }) => c;
const OPS = {
  async open({ game, code, done, main }) { const my = ++turn; await boot(game); if (my !== turn) return null; say({ ev: 'load', at: 'read' }); const xml = /<PathOfBuilding/.test(code) ? code : await decode(code); info = await ask('load', { xml, main }); base = info.stats; if (done?.length) { const r = await ask('all', { list: done, keep: true }); info.gear = r.gear; delete r.gear; base = info.stats = r; } return info; },
  async main({ i }) { turn++; base = info.stats = await ask('main', { i }); info.main = i; return base; },
  async try({ list }) { return (await ask('try', { list })).map(r => r.error ? r : { ...r, ...gain(r, base), bad: broken(r, base) }); },
  async all({ list, keep }) { const r = await ask('all', { list, keep }), out = { ...r, ...gain(r, base), bad: broken(r, base) }; if (keep) { info.gear = r.gear; delete r.gear; base = info.stats = r; } return out; },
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
  async renew({ game, P, taste, slot, keepBase }) { const data = new Game(await fetch(at(`data/${game}.json`)).then(r => r.json()), R[game]); return renew(ask, info, data, game === 'poe1' ? filled(P) : P, slot, data.byName.get(info.gear[slot].base)?.c, base, { taste, keepBase }); },
};
onmessage = async ({ data: { id, op, ...a } }) => { try { say({ id, ok: await OPS[op](a) }); } catch (e) { say({ id, err: String(e?.message || e).split('\nstack traceback')[0].slice(0, 400) }); } };
