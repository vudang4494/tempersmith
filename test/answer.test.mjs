// Thẻ Mặc, Bán, Craft: mỗi món chỉ có một việc nên làm, và việc đó phải hợp lý.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer, outOf } from '../web/answer.js';

const rare = { rarity: 'Rare' }, up = { good: true }, down = { bad: true }, sell = (value, gain) => ({ value, now: `${value}`, craft: gain ? { p: 0.4 } : null }), junk = { none: true }, pick = d => answer({ it: rare, r: {}, ...d }).pick;
test('mặc được thì mặc, kể cả khi bán cũng có giá', () => { assert.equal(pick({ wear: up, sell: sell(400, 90) }), 'wear'); assert.equal(pick({ wear: up, sell: junk }), 'wear'); });
test('tốt hơn nhưng chưa đủ level thì cất lại', () => assert.equal(pick({ wear: up, sell: junk, high: true }), 'later'));
test('không mặc: có cách đáng thử thì craft, không thì bán, không ai mua thì bỏ', () => {
  assert.equal(pick({ wear: down, sell: sell(50, 20) }), 'craft'); assert.equal(pick({ wear: down, sell: sell(50) }), 'sell'); assert.equal(pick({ wear: down, sell: junk }), 'drop'); assert.equal(pick({ wear: down, sell: sell(0.4) }), 'drop'); assert.equal(pick({ r: { note: 'foreign' }, sell: sell(50) }), 'sell');
});
test('ngang món đang mặc và không ai mua thì khỏi đổi', () => { assert.equal(pick({ wear: {}, sell: junk }), 'spare'); assert.equal(pick({ wear: { trap: true, good: false }, sell: junk }), 'spare'); });
test('đang tính thì chưa kết luận, trừ khi đã chắc', () => { assert.equal(pick({ wear: 'wait', sell: sell(50) }), 'wait'); assert.equal(pick({ wear: down, sell: 'wait' }), 'wait'); assert.equal(pick({ wear: up, sell: 'wait' }), 'wear'); });
test('đồ trắng: có bước craft thì craft, không thì bỏ', () => { const it = { rarity: 'Normal' }, go = { status: 'go', steps: [{ a: { priced: true } }] }; assert.equal(answer({ it, r: go, sell: junk }).pick, 'craft'); assert.equal(answer({ it, r: { status: 'drop' }, sell: junk }).pick, 'drop'); });
test('món đang mặc: nên craft tiếp hay giữ nguyên, không bao giờ khuyên bán', () => { assert.equal(pick({ mine: true, r: { status: 'stop' }, sell: sell(900, 100) }), 'keep'); assert.equal(pick({ mine: true, r: { status: 'go', steps: [{ a: {} }] }, sell: sell(900, 100) }), 'craft'); });
test('Unique: theo giá chợ; chưa giám định thì chưa nói mặc hay không', () => { const it = { rarity: 'Unique' }; assert.equal(answer({ it, wear: down, cost: { each: 90, stack: 1 } }).pick, 'sell'); assert.equal(answer({ it, wear: up, cost: { each: 90, stack: 1 } }).pick, 'wear'); assert.equal(answer({ it, wear: down, cost: { each: 0.3, stack: 1 } }).pick, 'drop'); const q = answer({ it, wear: down, cost: { unknown: true, all: [{ each: 500 }] } }); assert.equal(q.pick, 'sell'); assert.equal(q.wear.why, 'unid'); });
test('chưa có nhân vật để so thì vẫn trả lời được phần bán', () => { const q = answer({ it: rare, sell: sell(30), hero: false }); assert.equal(q.wear.at, 'who'); assert.equal(q.pick, 'sell'); });
test('tỉ lệ nói thành số lần đếm được', () => { assert.deepEqual([0.38, 0.95, 0.999, 1, 0.12, 0.04, 0.003, 0].map(outOf), [[4, 10], [9, 10], [10, 10], [10, 10], [1, 8], [1, 25], [1, 335], [0, 10]]); });
test('Unique chưa có giá thì bảo xem giá, không bảo bỏ', () => { const it = { rarity: 'Unique' }; assert.equal(answer({ it, wear: down }).pick, 'check'); assert.equal(answer({ it, wear: up }).pick, 'wear'); assert.equal(answer({ it, mine: true }).pick, 'keep'); });
test('chưa biết giá thì không bao giờ bảo bỏ: chưa giám định, influence, cluster, tính lỗi', () => {
  const unid = { rarity: 'Rare', flags: ['unidentified'] }; let q = answer({ it: unid, wear: down, versus: { diff: -9 } }); assert.deepEqual([q.pick, q.wear.why, q.sell.why], ['check', 'unid', 'unid']);
  for (const no of ['influence', 'cluster', 'special', 'ilvl', 'err']) for (const wear of [down, {}, undefined]) { q = answer({ it: rare, wear, sell: { no } }); assert.equal(q.pick, 'check', no); assert.equal(q.sell.why, no); }
  assert.equal(answer({ it: rare, wear: down, sell: null }).pick, 'check'); assert.equal(answer({ it: rare, wear: up, sell: { no: 'cluster' } }).pick, 'wear');
});
