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
test('craft thêm: nói rõ dùng gì, tốn bao nhiêu và hoà vốn ở đâu, không bao giờ hứa tiền lời', () => {
  const w = of('poe2', sceptre()); assert.equal(w.say, 'craft'); const o = w.next[0]; assert.ok(o.use.length && o.use.every(([n]) => prices.poe2.p[n] > 0), 'mọi nguyên liệu phải có giá'); assert.ok(o.p > 0 && o.p <= 1);
  for (const q of [...w.next, w.easy].filter(Boolean)) { assert.ok(Math.abs(q.need - (q.cost + q.loss) / q.p) < 1e-9, 'hoà vốn = tiền một lần chia cho tỉ lệ trúng'); assert.ok(!('ev' in q) && q.hits.every(h => !('after' in h)), 'không đoán giá món trúng'); }
  assert.ok(o.need < w.now * 0.15 / 0.14, 'chỉ mời craft khi hoà vốn thấp so với giá món'); if (w.easy) assert.ok(w.easy.p >= o.p * 1.4);
});
test('đầy 6 dòng thì không bảo thêm dòng; cách nào phải bỏ dòng tốt thì tính cả phần mất', () => {
  const w = of('poe2', sceptre('45% increased Spirit', 'Allies in your Presence deal 70% increased Damage', '+20% to Fire Resistance', '+22% to Cold Resistance', '+12 to Intelligence')); assert.deepEqual(w.open, { P: 0, S: 0 });
  assert.ok(!w.next.some(o => o.use.length === 1 && o.use[0][0] === 'Exalted Orb'));
});
test('jewel tính theo cách rẻ nhất, kể cả Liquid Emotion chắc chắn ra dòng', () => {
  const w = of('poe2', item('Jewels', 'Rare', ['Dread Spark', 'Emerald'], 80, '4% increased Attack Speed', '12% increased Projectile Damage', '14% increased Critical Damage Bonus')); assert.ok(w.now < 8 * prices.poe2.p['Divine Orb'], `${w.now}`);
});
test('món rác thì nói không đáng bán, món đã Corrupted thì không bảo craft', () => {
  assert.equal(of('poe2', item('Rings', 'Rare', ['Doom Loop', 'Ruby Ring'], 80, '+5 to Dexterity', '+8% to Fire Resistance')).none, true); const dead = of('poe2', `${sceptre()}\n--------\nCorrupted`); assert.ok(dead.now > 20, 'Corrupted vẫn bán được'); assert.ok(!dead.say && !dead.next.length, 'Corrupted thì không mời craft');
});
test('PoE1: không mời craft ở bench, vì người mua tự craft được', () => {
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
test('món chưa tính được giá thì nói lý do, không bao giờ thành "không ai mua"', () => {
  const cluster = `Item Class: Jewels\nRarity: Rare\nLoath Bliss\nLarge Cluster Jewel\n--------\nItem Level: 84\n--------\nAdds 8 Passive Skills (enchant)\n--------\n1 Added Passive Skill is Prismatic Heart`; assert.equal(of('poe1', cluster).no, 'cluster');
  assert.equal(of('poe1', `${item('Body Armours', 'Rare', ['Horror Shell', 'Astral Plate'], 86, '+125 to maximum Life')}\n--------\nCrusader Item`).no, 'influence');
  const quiver = of('poe2', item('Quivers', 'Rare', ['Dread Flight', 'Visceral Quiver'], 81, '+2 to Level of all Projectile Skills')); assert.equal(quiver.no, 'special'); assert.ok(!quiver.none);
});
