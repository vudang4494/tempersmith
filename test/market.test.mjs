// Sàn giá: đọc file một giờ của GGG, giải ra giá, chọn orb nên đổi. Dữ liệu dựng tay để biết trước đáp án, cộng bản thật kèm app.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { COINS, HOUR, board, deal, emptyMarket, feedUrl, lastHour, missing, moved, overlay, past, route, routes, solve, take } from '../web/market.js';
import { check } from '../ci/market.mjs'; import { steady } from '../web/gems.js';
const J = f => JSON.parse(readFileSync(new URL(`../web/${f}`, import.meta.url))), real = J('market.json'), snap = J('prices.json');
const NAME = { ex: 'Exalted Orb', dv: 'Divine Orb', ch: 'Chaos Orb', om: 'Omen of Whittling', ru: 'Iron Rune' }, T0 = Math.floor(1798200000 / HOUR) * HOUR, near = (a, b, t = 0.02) => assert.ok(Math.abs(a / b - 1) <= t, `${a} khác ${b}`);
const m = (a, b, va, vb, sa = 0, sb = 0, league = 'HC X') => ({ league, market_id: `${a}|${b}`, market_pair: [a, b], volume_traded: { [a]: va, [b]: vb }, highest_stock: { [a]: sa, [b]: sb } });
const make = (n, f) => { const M = emptyMarket('HC X'); for (let i = 0; i < n; i++) take(M, T0 + i * HOUR, { markets: f(i) }, x => NAME[x]); return M; };

test('đọc một giờ: chỉ giữ league đang chơi, mã lạ thì báo lại chứ không đoán tên', () => {
  const M = emptyMarket('HC X'), lost = take(M, T0, { markets: [m('om', 'ex', 2, 500), m('om', 'ex', 9, 9, 0, 0, 'Standard'), m('zz', 'ex', 1, 1), m('ru', 'ex', 0, 0, 40, 0)] }, x => NAME[x]);
  assert.deepEqual([...lost], ['zz']); assert.equal(M.h[T0].length, 12); assert.ok(!M.names.includes('zz')); assert.equal(lastHour(M), T0);
});
test('giữ đúng 48 giờ, biết giờ nào còn thiếu, không đòi giờ chưa công bố', () => {
  const M = make(60, () => [m('om', 'ex', 1, 100)]); assert.equal(Object.keys(M.h).length, 48); const now = T0 + 60 * HOUR + 900; assert.deepEqual(missing(M, now), []); assert.deepEqual(missing(M, now + 2 * HOUR), [T0 + 61 * HOUR, T0 + 60 * HOUR]); delete M.h[T0 + 50 * HOUR]; assert.deepEqual(missing(M, now, 24), [T0 + 50 * HOUR]);
  assert.match(feedUrl('poe2', 7200), /^https:\/\/web\.poecdn\.com\/api\/currency-exchange\/poe2\/7200$/); assert.match(feedUrl('poe1', 7200), /exchange\/7200$/);
});
test('giá đi qua orb khác vẫn đúng, một người đổi hớ không kéo lệch', () => {
  const M = make(12, i => [m('dv', 'ex', 10, 1200), m('om', 'dv', 4, 10), ...(i === 11 ? [m('om', 'ex', 1, 1)] : [])]), P = solve(M, Object.keys(M.h).map(Number), 'Exalted Orb'); near(P.get('Divine Orb'), 120); near(P.get('Omen of Whittling'), 300); assert.equal(P.get('Exalted Orb'), 1);
});
const gap = (n, extra = () => []) => make(n, i => [m('dv', 'ex', 10, 1200), m('ru', 'ex', 50, 200, 60, 0), m('ru', 'dv', 20, 1, 10, 0), ...extra(i)]);
test('đổi lấy orb khác được giá hơn thì nói, kèm bằng chứng và cách đặt lệnh', () => {
  const B = board(gap(24), 'poe2'), r = route(B.items['Iron Rune']); near(r.main.p, 4); near(r.best.p, 6); assert.equal(r.best.cur, 'Divine Orb'); assert.ok(r.sure); assert.equal(r.won, r.both); assert.deepEqual(deal(r.best.each), [20, 1]); assert.equal(routes(B, 'sell')[0].n, 'Iron Rune');
  const buy = route(B.items['Iron Rune'], 'buy'); assert.equal(buy, null); // mua thì cách đa số đang dùng đã rẻ nhất
});
test('chỉ lệch một hai giờ, chênh ít, hay hàng xếp quá dài thì không khuyên', () => {
  assert.equal(route(board(make(24, i => [m('dv', 'ex', 10, 1200), m('ru', 'ex', 50, 200), ...(i < 2 ? [m('ru', 'dv', 2, 1)] : [])]), 'poe2').items['Iron Rune']), null);
  assert.equal(route(board(make(24, () => [m('dv', 'ex', 10, 1200), m('ru', 'ex', 50, 200), m('ru', 'dv', 29, 1)]), 'poe2').items['Iron Rune']), null);
  const slow = board(make(24, () => [m('dv', 'ex', 10, 1200), m('ru', 'ex', 50, 200), m('ru', 'dv', 20, 1, 90000, 0)]), 'poe2'); assert.ok(route(slow.items['Iron Rune']).days > 1.5); assert.equal(routes(slow, 'sell').length, 0);
});
test('cách đặt lệnh dễ gõ, không lệch quá 10% so với giá thật', () => { for (const p of [0.01, 0.031, 0.2, 0.37, 0.5, 0.77, 1, 1.25, 1.5, 2.4, 3.1, 7.7, 122.5]) { const [a, b] = deal(p); assert.ok(Number.isInteger(a) && Number.isInteger(b) && a > 0 && b > 0); near(b / a, p, 0.1); } });
test('giá chính thức đè lên bảng cũ, khác mùa hoặc cũ hơn thì không đụng tới', () => {
  const M = gap(24), old = { league: 'HC X', date: '2020-01-01 00:00 UTC', divine: 9, unit: 'Exalted Orb', p: { 'Iron Rune': 99, 'Exalted Orb': 1, Bench: 1, Ghost: 5 }, guess: ['Iron Rune', 'Ghost'], u: { a: 1 } }; for (let i = 0; i < 12; i++) take(M, lastHour(M), { markets: [m('dv', 'ex', 10, 1200), m('ru', 'ex', 50, 200), ...Array.from({ length: 12 }, (_, k) => m(`q${k}`, 'ex', 1, 5))] }, x => NAME[x] || x);
  const s = overlay(old, M, 'poe2'); near(s.p['Iron Rune'], 4, 0.6); near(s.divine, 120); assert.deepEqual(s.guess, ['Ghost']); assert.equal(s.p.Bench, 1); assert.deepEqual(s.u, old.u); assert.ok(s.official); assert.equal(old.p['Iron Rune'], 99);
  assert.equal(overlay({ ...old, league: 'HC Y' }, M, 'poe2').official, undefined); assert.equal(overlay({ ...old, date: '2099-01-01 00:00 UTC' }, M, 'poe2').official, undefined); assert.equal(overlay(old, null, 'poe2'), old);
});
test('đang lên hay xuống: tính bằng Divine, vọt lên rồi rớt lại thì không tính', () => {
  const M = make(48, () => [m('dv', 'ex', 10, 1200), m('ru', 'ex', 50, 200)]), i = n => M.names.indexOf(n), B = board(M, 'poe2'), day = k => new Date((B.at - k * 86400) * 1000).toISOString().slice(0, 10); for (const k of [3, 4]) M.d[day(k)] = { [i('Divine Orb')]: 60, [i('Iron Rune')]: 1 };
  near(moved(M, 'poe2', 'Iron Rune', 3), 2); assert.equal(past(M, 'poe2', 'Iron Rune').length, 3); assert.equal(moved(M, 'poe2', 'Omen of Whittling', 3), null);
});
test('bản kèm app: đúng mùa với bảng giá, đủ món, Divine hợp lý, luật chọn orb đúng trên dữ liệu thật', () => {
  for (const g of ['poe1', 'poe2']) { const M = real[g], B = board(M, g), s = overlay({ ...snap[g], date: '2020-01-01 00:00 UTC' }, M, g); assert.equal(M.league, snap[g].league); assert.ok(Object.keys(B.items).length > (g === 'poe2' ? 400 : 100)); near(B.divine, snap[g].divine, 0.25); assert.ok(s.official && Object.keys(s.p).length > Object.keys(snap[g].p).length); for (const p of Object.values(s.p)) assert.ok(p > 0 && Number.isFinite(p)); assert.equal(B.unit, COINS[g][0]); }
  const c = check(real.poe2, 'poe2')['sell sure']; assert.ok(c.n >= 30 && c.right / c.n >= 0.75, `chỉ đúng ${c.right} trên ${c.n}`);
});
test('support Lineage chỉ được khuyên khi lợi ích lúc nào cũng có', () => {
  const by = new Map(J('gems/poe2.json').supports.map(s => [s.n, s])); for (const n of ["Zerphi's Infamy", "Medved's Felling", "Garukhan's Resolve", "Atalui's Bloodletting", "Vorana's Siege", "Uhtred's Rite"]) assert.ok(!steady(by.get(n)), n); for (const n of ["Xoph's Pyre", "Uul-Netol's Embrace"]) assert.ok(steady(by.get(n)), n); assert.ok(!steady({ n: 'x', l: ['x'], e: [{}] }));
});
