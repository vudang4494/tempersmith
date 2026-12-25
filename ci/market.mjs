// Gom dữ liệu Currency Exchange công khai của GGG thành một file nhỏ cho app: 48 giờ gần nhất của league Hardcore, cộng giá mỗi ngày trong 14 ngày.
// node ci/market.mjs           lấy những giờ còn thiếu rồi ghi out/market.json (cần out/prices.json để biết tên league)
// node ci/market.mjs check     thử lại luật "đổi lấy orb nào" trên chính những giờ đã qua, in ra tỉ lệ đúng
// Tài liệu: https://www.pathofexile.com/developer/docs/reference#currencyexchange. File của giờ đã qua không đổi nữa, nên mỗi giờ chỉ tải một lần.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { COINS, HOUR, MARKET_FILE, board, emptyMarket, feedUrl, lastHour, missing, route, solve, take } from '../web/market.js';

const UA = { 'User-Agent': 'Tempersmith market job (contact: https://github.com/vudang4494/tempersmith/issues)', Accept: 'application/json' }, GAMES = ['poe1', 'poe2'], DAYS = 14;
const get = async (url, tries = 3) => { for (let n = 1; ; n++) try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) }); if (r.status === 404) return null; if (!r.ok) throw new Error(`${r.status}`); const j = await r.json(); await new Promise(f => setTimeout(f, 250)); return j; } catch (e) { if (n >= tries) throw new Error(`${url}: ${e.message}`); await new Promise(f => setTimeout(f, 2000 * n)); } };
const BASES = { poe1: 'https://repoe-fork.github.io/base_items.min.json', poe2: 'https://repoe-fork.github.io/poe2/base_items.min.json' }, bases = {};
const load = async g => bases[g] ??= await get(BASES[g]);

/** Thêm một giờ. Gặp mã lạ thì mới tải bảng tên của RePoE. */
async function add(M, g, t) { const j = await get(feedUrl(g, t)); if (!j?.markets?.length) return false; let lost = take(M, t, j); if (lost.size && !bases[g]) { const B = await load(g); lost = take(M, t, j, x => B[x]?.name); } if (lost.size) console.log(g, 'chưa biết tên:', [...lost].slice(0, 8).join(', ')); return true; }
const midnight = t => Math.floor(t / 86400) * 86400, iso = t => new Date(t * 1000).toISOString().slice(0, 10);
/** Giá của từng ngày UTC đã trọn. Mỗi lượt lấp thêm tối đa 2 ngày cũ để không tải dồn. */
async function daily(M, g) {
  const today = midnight(Date.now() / 1000); let filled = 0; for (let k = 1; k <= DAYS && filled < 2; k++) {
    const d = today - k * 86400, id = iso(d); if (M.d[id]) continue; const hours = [...Array(24)].map((_, i) => d + i * HOUR); let X = M;
    if (!hours.every(t => M.h[t])) { filled++; X = { ...emptyMarket(M.league), names: M.names, ids: M.ids }; for (const t of hours) await add(X, g, t); if (Object.values(X.h).every(L => !L.length)) { M.d[id] = {}; continue; } }
    const P = solve(X, hours, COINS[g][0], { half: 48 }), at = new Map(M.names.map((n, i) => [n, i])); M.d[id] = Object.fromEntries([...P].map(([n, p]) => [at.get(n), +p.toPrecision(3)]));
  }
  for (const id of Object.keys(M.d)) if (id < iso(today - DAYS * 86400)) delete M.d[id];
}
/** Đứng ở từng giờ đã qua, chỉ nhìn dữ liệu trước đó, rồi xem 6 giờ sau lời khuyên có đúng không. */
export function check(M, g, { after = 6 } = {}) {
  const T = Object.keys(M.h).map(Number).sort((a, b) => a - b), out = {}; for (const side of ['sell', 'buy']) for (const kind of ['sure', 'thin']) out[`${side} ${kind}`] = { n: 0, right: 0, gone: 0, gain: [] };
  for (let i = 24; i <= T.length - after; i++) { const past = { ...M, h: Object.fromEntries(T.slice(i - 24, i).map(t => [t, M.h[t]])) }, next = { ...M, h: Object.fromEntries(T.slice(i, i + after).map(t => [t, M.h[t]])) }, A = board(past, g), B = board(next, g);
    for (const [n, x] of Object.entries(A.items)) for (const side of ['sell', 'buy']) { const r = route(x, side); if (!r || r.main.p < 1) continue; const o = out[`${side} ${r.sure ? 'sure' : 'thin'}`], V = B.items[n]?.via || [], a = V.find(v => v.cur === r.best.cur), b = V.find(v => v.cur === r.main.cur); if (!a || !b) { o.gone++; continue; } const q = side === 'sell' ? a.p / b.p : b.p / a.p; o.n++; if (q > 1) o.right++; o.gain.push(q); } }
  for (const o of Object.values(out)) { o.gain.sort((a, b) => a - b); o.mid = o.gain[o.gain.length >> 1]; o.low = o.gain[o.gain.length >> 2]; delete o.gain; } return out;
}

if (process.argv[1]?.endsWith('market.mjs')) {
  const file = 'out/market.json';
  if (process.argv[2] === 'check') { const all = JSON.parse(readFileSync(process.argv[3] || file)); for (const g of GAMES) for (const [k, o] of Object.entries(check(all[g], g))) console.log(g, k.padEnd(10), `${o.n} lần, đúng ${o.n ? Math.round(o.right / o.n * 100) : 0}%, hơn giữa ${o.mid ? Math.round(o.mid * 100 - 100) : 0}%, một phần tư kém nhất ${o.low ? Math.round(o.low * 100 - 100) : 0}%, không còn ai đổi ${o.gone}`); }
  else {
    const prices = JSON.parse(readFileSync('out/prices.json')), kit = JSON.parse(readFileSync(new URL('../web/market.json', import.meta.url))), was = existsSync(file) ? JSON.parse(readFileSync(file)) : await get(MARKET_FILE).catch(() => null), out = {}; mkdirSync('out', { recursive: true });
    for (const g of GAMES) { const league = prices[g].league, M = [was?.[g], kit[g]].filter(x => x?.league === league).sort((a, b) => lastHour(b) - lastHour(a))[0] || emptyMarket(league); let n = 0; for (const t of missing(M).reverse()) if (await add(M, g, t)) n++; await daily(M, g); out[g] = M; const B = board(M, g); if (!B || !(B.divine > 0)) throw new Error(`${g}: chợ ${league} không có dữ liệu`); console.log(g, league, `thêm ${n} giờ, ${Object.keys(B.items).length} món, 1 Divine = ${B.divine.toFixed(1)}, tới ${new Date(B.at * 1000).toISOString()}`); }
    writeFileSync(file, JSON.stringify(out));
  }
}
