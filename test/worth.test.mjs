// "Để bán": món đáng bao nhiêu và làm thêm gì thì có lời. Không đoán giá rao, chỉ dùng tiền craft lại.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game } from '../web/core.js';
import { poe1 } from '../web/rules-poe1.js';
import { poe2 } from '../web/rules-poe2.js';
import { parseItem } from '../web/parse.js';
import { buyers, listed, worth } from '../web/worth.js';

const R = { poe1, poe2 }, read = f => JSON.parse(readFileSync(new URL(`../web/${f}`, import.meta.url))), G = Object.fromEntries(['poe1', 'poe2'].map(g => [g, new Game(read(`data/${g}.json`), R[g])])), prices = read('prices.json');
const item = (cls, rarity, names, ilvl, ...mods) => `Item Class: ${cls}\nRarity: ${rarity}\n${names.join('\n')}\n--------\nItem Level: ${ilvl}\n--------\n${mods.join('\n')}`, line = (g, q) => G[g].mods.get(q.id).x.join(' ');
const of = (g, text) => worth(G[g], parseItem(text, G, g), prices[g].p, { ms: 9000 });
const sceptre = (...more) => item('Sceptres', 'Rare', ['Doom Call', 'Rattling Sceptre'], 81, '+4 to Level of all Minion Skills', ...more);

test('nhặt được Sceptre +4 Level Minion: biết đó là dòng bán được, bán cho người chơi Minion', () => {
  const w = of('poe2', sceptre('+20% to Fire Resistance')); assert.equal(w.style, 'minion'); assert.deepEqual(w.keep.map(q => line('poe2', q)), ['+4 to Level of all Minion Skills']); assert.ok(w.now > 20, `đáng ${w.now}`);
});
test('làm thêm có lời thì nói rõ dùng gì, và lời phải khớp với tỉ lệ, giá trị và chi phí', () => {
  const w = of('poe2', sceptre()); assert.equal(w.say, 'craft'); const o = w.next[0]; assert.ok(o.use.length && o.use.every(([n]) => prices.poe2.p[n] > 0), 'mọi nguyên liệu phải có giá'); assert.ok(o.p > 0 && o.p <= 1);
  assert.ok(o.ev <= o.hits.reduce((a, q) => a + q.p * (q.after - w.now), 0) + 1e-6, 'lời trung bình không được lớn hơn phần giá trị tăng thêm'); assert.ok(w.next.every((q, i, L) => !i || L[i - 1].ev >= q.ev), 'cách lời nhất đứng đầu');
});
test('đầy 6 dòng thì không bảo thêm dòng; cách nào phải bỏ dòng tốt thì tính cả phần mất', () => {
  const w = of('poe2', sceptre('45% increased Spirit', 'Allies in your Presence deal 70% increased Damage', '+20% to Fire Resistance', '+22% to Cold Resistance', '+12 to Intelligence')); assert.deepEqual(w.open, { P: 0, S: 0 });
  for (const o of w.next) assert.ok(o.loss > 0 || o.ev < w.now * 3, JSON.stringify(o)); assert.ok(!w.next.some(o => o.use.length === 1 && o.use[0][0] === 'Exalted Orb'));
});
test('món rác thì nói không đáng bán, món đã Corrupted thì không bảo craft', () => {
  assert.equal(of('poe2', item('Rings', 'Rare', ['Doom Loop', 'Ruby Ring'], 80, '+5 to Dexterity', '+8% to Fire Resistance')).none, true); assert.equal(worth(G.poe2, parseItem(`${sceptre()}\n--------\nCorrupted`, G, 'poe2'), prices.poe2.p).no, 'corrupted');
});
test('PoE1: dòng craft ở bench không tính là lời, vì người mua tự craft được', () => {
  const w = of('poe1', item('Body Armours', 'Rare', ['Doom Veil', 'Vaal Regalia'], 85, '+110 to maximum Life', '95% increased Energy Shield')); assert.ok(w.now > 0); assert.ok(!w.next.some(o => o.use.every(([n]) => n === 'Bench')));
});
test('người mua của một base chỉ gồm các kiểu chơi cầm được base đó', () => {
  const s = b => buyers(G.poe2, G.poe2.byName.get(b)).map(c => c.style); assert.ok(s('Rattling Sceptre').includes('minion')); assert.ok(!s('Rattling Sceptre').includes('attack_phys')); assert.ok(s('Ruby Ring').length > 4);
});
test('giá có sẵn: orb tính theo số lượng, Unique theo đúng base, chưa giám định thì liệt kê', () => {
  const g = prices.poe2, omen = listed('Item Class: Stackable Currency\nRarity: Currency\nDivine Orb\n--------\nStack Size: 3/20\n--------\nx', g); assert.equal(omen.stack, 3); assert.equal(omen.each, g.p['Divine Orb']);
  const [k, v] = Object.entries(g.u)[0], [n, b] = k.split(/, (?=[^,]+$)/), u = listed(`Item Class: X\nRarity: Unique\n${n}\n${b}\n--------\nItem Level: 80`, g); assert.deepEqual([u.name, u.base, u.each, u.n], [n, b, ...v]);
  const un = listed(`Item Class: X\nRarity: Unique\n${b}\n--------\nUnidentified`, g); assert.ok(un.unknown && un.all.some(x => x.name === n)); assert.equal(listed(sceptre(), g), null);
});
