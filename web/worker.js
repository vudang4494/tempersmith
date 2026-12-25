// Chạy các phép tính nặng ở luồng riêng để cửa sổ không bị khựng.
import { Game } from './core.js';
import { sureHarvest, sureLords, upgrade } from './hunt.js';
import { poe1 } from './rules-poe1.js';
import { poe2 } from './rules-poe2.js';
import { cheapest } from './solve.js';
import { parseItem } from './parse.js';
import { worth } from './worth.js';

const R = { poe1, poe2 }, G = {}, load = g => G[g] ??= fetch(new URL(`data/${g}.json`, import.meta.url)).then(r => r.json()).then(d => new Game(d, R[g]));
const JOBS = {
  /** Cách rẻ nhất trên mọi item level. skip: chuỗi regex của các thao tác không được dùng. */
  cheapest(game, { base, want, P, skip, max, ms }) { const re = skip && new RegExp(skip), c = cheapest(game, game.byName.get(base), want, P, { ...(re && { skip: id => re.test(id) }), max, ms }); return { cost: c.sol?.cost ?? null, ilvl: c.F.ilvl, tried: c.tried }; },
  upgrade: (game, { ch, slot, P, ...o }) => upgrade(game, ch, slot, P, o),
  sure: (game, { bases, P }) => bases.map(n => { const b = game.byName.get(n); return { base: n, cls: b.c, list: game.id === 'poe1' ? sureHarvest(game, b, P) : sureLords(game, b, P) }; }),
  /** Món vừa copy đáng bao nhiêu, làm thêm gì để bán được giá hơn. */
  worth: (game, { text, P }) => { const it = parseItem(text, { [game.id]: game }, game.id); return !it || it.error ? { no: 'read' } : worth(game, it, P); },
};
onmessage = async ({ data: { id, job, game, args } }) => { try { postMessage({ id, ok: JOBS[job](await load(game), args) }); } catch (e) { postMessage({ id, err: String(e?.message || e) }); } };
