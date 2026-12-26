// "Món này đáng bao nhiêu, và làm thêm gì để bán được giá hơn?". Không đoán giá rao: mọi con số là tiền craft trung bình để ra lại đúng món như vậy,
// tính bằng bộ giải ở solve.js với giá nguyên liệu thật. Đó là mức trần: craft lại được với giá đó thì ít ai trả hơn. Giá đang rao thì xem trên trang trade.
import { prepare } from './advice.js';
import { DEFENCES, STYLES, newCharacter, setLevel, weaponsFor } from './profiles.js';
import { Force, conflict } from './solve.js';

const HAND = /^(?:Focus|Shield|Targe|Buckler|Quiver|TowerShield|CrestShield)$/, WORLD = { poe2: 82, poe1: 84 }, RICH = { poe2: 400, poe1: 600 }, LIFT = 0.15, LOCKED = ['corrupted', 'mirrored', 'sanctified', 'split']; // vẫn bán được, chỉ không craft thêm được
/** Những kiểu chơi dùng được base này: mỗi kiểu một người mua giả định, level cao, không thiếu gì đặc biệt. */
export function buyers(game, base) {
  const g = game.id, def = base.d ? ['ar', 'ev', 'es'].filter(x => base.d[x] > 0).join('_') : null, out = [];
  for (const [style, s] of Object.entries(STYLES)) { if (s.only && s.only !== g) continue; const W = weaponsFor(g, style); if (base.p || /Wand|Staff|Sceptre|TrapTool/.test(base.c)) { if (!W.includes(base.c)) continue; } else if (base.c === 'Quiver' && !W.includes('Bow')) continue; else if (base.c === 'Focus' && s.atk) continue;
    const ch = newCharacter(g, 'Witch'); Object.assign(ch, { style, def: DEFENCES[def] ? def : ch.def, weapon: base.p || W.includes(base.c) ? base.c : W[0], offhand: HAND.test(base.c) ? base.c : ch.offhand, safety: 'mid', stats: {}, want: {} }); setLevel(ch, 95); ch.budget = RICH[g]; out.push(ch); }
  return out;
}
const key = L => L.map(e => `${e.f}:${e.T}`).sort().join('|');

/** it: món đã đọc. P: giá mua trên chợ. ms: thời gian tối đa. Trả về dữ liệu thuần để gửi giữa các luồng. */
export function worth(game, it, P, { ms = 2600 } = {}) {
  if (!['Normal', 'Magic', 'Rare'].includes(it.rarity)) return { no: 'rarity' }; if (it.flags?.includes('unidentified')) return { no: 'unid' }; if (!it.ilvl) return { no: 'ilvl' }; if (/Cluster Jewel/.test(it.base?.n)) return { no: 'cluster' };
  const t0 = Date.now(), base = it.base; let best = null; for (const ch of buyers(game, base)) { const x = prepare(game, ch, it, P); if (!best || x.v > best.v) best = { ...x, ch }; } if (!best) return { no: 'base' };
  const { ctx, st } = best, sold = e => e.T <= Math.max(2, Math.ceil(e.nT * 0.4)); for (const e of ctx.all) e.ok = e.ok && sold(e); // người mua chỉ trả tiền cho bậc cao
  const lines = new Map(game.pool(base).filter(e => !e.d).map(e => [e.m, e])), mine = st.mods.filter(m => !m.cr).map(m => ({ m, e: lines.get(m.m) })), fixed = st.mods.some(m => m.fr) || !!it.flags?.some(f => LOCKED.includes(f));
  /* Dòng bán được: hợp người mua, và là hai bậc cao nhất ra được trên base này */
  const sells = mine.filter(q => q.e && q.m.sc >= ctx.goodSc && sold(q.e)).sort((a, b) => b.m.sc - a.m.sc), keep = sells.slice(0, 3).map(q => q.e), open = { P: ctx.open(st, 'P'), S: ctx.open(st, 'S') };
  const memo = new Map(), solved = want => { const k = key(want); if (!memo.has(k)) { let r = null; try { const F = new Force(game, base, want.map(e => ({ f: e.f, T: e.T })), P, { ilvl: it.ilvl }); if (!F.clash && F.need <= it.ilvl) { const sol = F.solve(); if (sol) r = { F, sol }; } } catch { r = null; } memo.set(k, r); } return memo.get(k); };
  const line = e => ({ id: e.m.i, f: e.f, T: e.T, nT: e.nT, s: e.s }), out = { style: ctx.ch.style, base: base.n, cls: base.c, ilvl: it.ilvl, top: it.ilvl >= WORLD[game.id], open, keep: keep.map(line), junk: mine.length - sells.length, fixed, now: null, next: [] };
  if (it.influences?.length) return { ...out, no: 'influence' }; // dòng influence không nằm trong bộ giải, nên không nói được là rẻ hay đắt
  out.odd = mine.filter(q => !q.e && q.m.sc >= ctx.goodSc).length; // dòng hợp người mua nhưng orb thường không ra được
  if (!keep.length) { if (out.odd) return { ...out, no: 'special' }; const L = ctx.ideal(it.ilvl).slice(0, 3).map(line); return { ...out, none: true, ideal: L }; } const V0 = solved(keep); out.now = V0?.sol.cost ?? null; if (out.now == null) return { ...out, no: 'special' };
  if (fixed) return out;
  /* Mỗi cách craft một phát: trúng dòng bán được với tỉ lệ bao nhiêu, mỗi lần tốn bao nhiêu. Không tính ra tiền lời: giá người mua trả cho món trúng thì app không biết.
     Thay vào đó là mức hoà vốn (need): món trúng phải bán đắt hơn món hiện tại từ chừng đó. Chỉ dựa trên tỉ lệ và giá nguyên liệu. */
  const hold = keep.slice(0, 2), acts = new Map();
  for (const { e } of ctx.wants(st, 12)) {
    if (Date.now() - t0 > ms || e.sc < ctx.goodSc) break; const tiers = ctx.all.filter(x => x.f === e.f && !x.d && x.ok && x.l <= it.ilvl).sort((a, b) => b.T - a.T), aim = tiers[0] || e; if (conflict([...hold, aim])) continue;
    for (const w of ctx.waysFor(st, e.f, 9)) {
      if (w.all || w.use.every(u => u[0] === 'Bench')) continue; // bench thì người mua tự craft được
      const k = w.use.map(u => u.join('x')).join('+'), o = acts.get(k) || acts.set(k, { use: w.use, vi: w.vi, en: w.en, cost: w.cost, sure: !!w.sure, hits: [], loss: (w.rm || []).reduce((x, q) => { const i = keep.findIndex(z => z.m === q.m.m); if (i < 0) return x; const rest = keep.filter((_, n) => n !== i); return x + q.p * Math.max(0, out.now - (rest.length ? solved(rest)?.sol.cost ?? 0 : 0)); }, 0) }).get(k); o.hits.push({ ...line(aim), p: w.chance, sc: e.sc });
    }
  }
  for (const o of acts.values()) { o.p = Math.min(1, o.hits.reduce((x, q) => x + q.p, 0)); o.need = (o.cost + o.loss) / o.p; o.hits.sort((x, y) => y.p * y.sc - x.p * x.sc); o.hits = o.hits.slice(0, 5); }
  /* Chọn cách nào: mỗi lần trượt là mất một chỗ trống, nên không cứ rẻ là hơn. Giả sử món trúng chỉ đắt thêm LIFT rồi lấy cách còn dư nhiều nhất. [giả định: LIFT tự chọn, thấp để tránh xúi craft bừa] */
  const L = [...acts.values()].filter(o => o.p >= 0.02), left = (o, x) => o.p * x * out.now - o.cost - o.loss, sortBy = x => L.sort((a, b) => left(b, x) - left(a, x)), top = sortBy(LIFT).find(o => o.p >= 0.14 && left(o, LIFT) > 0);
  out.next = top ? [top, ...L.filter(o => o !== top)].slice(0, 6) : L.slice(0, 6); out.say = top ? 'craft' : 'sell'; out.easy = top && sortBy(0.5).find(o => o !== top && o.p >= top.p * 1.4 && left(o, 0.5) > 0) || null; return out;
}
/** Giá có sẵn trong bảng: Unique, orb, rune, essence… text: chữ game copy ra. Không có giá thì trả null. */
export function listed(text, snap) {
  const L = text.replace(/\r/g, '').split(/\n-{4,}/)[0].split('\n').map(l => l.trim()).filter(Boolean), r = L.find(l => l.startsWith('Rarity:'))?.slice(8).trim(), N = L.slice(L.findIndex(l => l.startsWith('Rarity:')) + 1).map(n => n.replace(/^Superior /, '')); if (!r || !N.length || !snap) return null;
  if (r === 'Unique') {
    if (N[1]) { const x = snap.u?.[`${N[0]}, ${N[1]}`]; return x ? { unique: true, name: N[0], base: N[1], each: x[0], n: x[1], stack: 1 } : null; }
    const all = Object.entries(snap.u || {}).filter(([k]) => k.endsWith(`, ${N[0]}`)).map(([k, x]) => ({ name: k.slice(0, -N[0].length - 2), each: x[0], n: x[1] })).sort((a, b) => b.each - a.each); return all.length ? { unknown: true, base: N[0], all: all.slice(0, 5) } : null; // chưa giám định: chỉ biết base
  }
  if (['Magic', 'Rare'].includes(r)) return null; const each = snap.p?.[N[0]]; if (!(each > 0) || N[0] === 'Base' || N[0] === 'Bench') return null; const m = /^Stack Size: ([\d,.]+)/m.exec(text.replace(/\r/g, '')); return { name: N[0], each, stack: m ? +m[1].replace(/[,.]/g, '') || 1 : 1 };
}
