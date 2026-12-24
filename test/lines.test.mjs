// Dịch dòng đồ Unique bằng cách ghép câu (web/lines-gram.js): đúng nghĩa, và gặp chữ lạ thì để nguyên tiếng Anh chứ không đoán.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { glue, gram } from '../web/lines-gram.js'; import { say, vi } from '../web/lines-vi.js'; import { banned, priceOf } from '../web/unique.js';
test('ghép câu chính, cụm danh từ và điều kiện', () => {
  for (const [a, b] of [
    ['180% increased Armour and Evasion', 'Tăng 180% Armour và Evasion'], ['-8% to all Elemental Resistances', '-8% mọi kháng nguyên tố'], ['60% less Critical Strike Chance', 'Giảm 60% (less) tỉ lệ chí mạng'], ['40% increased Attack Damage against Bleeding Enemies', 'Tăng 40% damage đòn đánh lên quái đang chảy máu'],
    ['6% increased Spell Damage per Power Charge', 'Tăng 6% damage của spell cho mỗi Power Charge'], ['Recover 5% of Missing Life before being Hit by an Enemy', 'Hồi 5% Life đang thiếu, ngay trước khi bị đánh trúng'], ['+100 to Accuracy Rating per 10 Intelligence on Unallocated Passives in Radius', '+100 Accuracy cho mỗi 10 Intelligence ở các điểm passive chưa lấy trong vùng jewel'],
    ['Adds 280 to 843 Lightning Damage to Unarmed Melee Hits', 'Thêm 280 đến 843 damage Sét cho đòn tay không'], ['25% chance to Trigger Level 20 Animate Weapon on Kill', '25% tự dùng Animate Weapon level 20, khi giết quái'], ['Socketed Gems are Supported by Level 10 Blind Support', 'Gem cắm trong món này được gắn thêm Blind level 10'],
    ['Eldritch Battery', 'Có keystone Eldritch Battery'], ['Gain 24 Life per Cursed Enemy Hit with Attacks', 'Nhận 24 Life cho mỗi quái đang dính Curse đánh trúng bằng đòn đánh']]) assert.equal(gram(a), b);
});
test('chữ lạ thì trả null, không trộn nửa Anh nửa Việt', () => { for (const l of ['Commissioned 81000 coins to commemorate Chitus', 'Final Repeat of Attack Skills deals 60% more Damage', '20% increased Frobnication', 'Hex Reflection', 'With at least 40 Strength in Radius, Ground Slam']) { assert.equal(gram(l), null); assert.equal(say(l, 'vi'), l); } });
test('dòng cấm nào của Unique cũng có tiếng Việt', () => {
  const B = ['Cannot have Minions other than Animated Weapons', 'You cannot have Non-Spectre Minions', "Can't use other Rings", 'Cannot Evade Enemy Attacks', 'Deal no Non-Physical Damage', 'You have no Life Regeneration', 'Cannot use Life Flasks', 'You cannot Regenerate or Recoup Life', 'Cannot Leech or Regenerate Mana', 'You can only deal Damage with this Weapon or Ignite'];
  assert.deepEqual(banned(B), B); for (const l of B) assert.ok(vi(l), l); assert.deepEqual(banned(['Cannot be Frozen', 'Minions cannot Die while affected by a Life Flask', 'Cannot roll Caster Modifiers', 'You can only Socket Ruby Jewels in this item', '+50 to maximum Life']), []);
  assert.equal(vi('Cannot have Minions other than Animated Weapons'), 'Không có được minion nào khác ngoài Animated Weapons');
});
test('Unique nhiều bản mà bảng giá chỉ có một giá: nói rõ là giá bản rẻ nhất', () => {
  const t = { "The Dark Monarch, Lich's Circlet": [22, 137] }; assert.deepEqual(priceOf(t, 'The Dark Monarch', "Lich's Circlet", 'Animated Weapons'), { cost: 22, n: 137, guess: true }); assert.deepEqual(priceOf(t, 'The Dark Monarch', "Lich's Circlet"), { cost: 22, n: 137 });
});

test('dòng cây passive và dòng đặc biệt của Unique', () => {
  const T = { 'When you kill a Rare monster, you gain its Modifiers for 60 seconds': 'Khi giết quái Rare: nhận các mod của nó trong 60 giây', 'Remove Ignite on you when you use a Mana Flask': 'Xoá Ignite trên bạn, khi uống Mana Flask', 'Projectiles deal 15% increased Damage with Hits against Enemies further than 6m': 'Đạn: tăng 15% damage đòn trúng lên quái cách xa hơn 6 m', 'Enemies Frozen by you take 20% increased Cold Damage': 'Quái bị bạn gây Freeze: tăng 20% damage Băng nhận vào', '5% increased Life and Mana Regeneration Rate for each Minion in your Presence, up to a maximum of 40%': 'Tăng 5% tốc độ hồi Life và Mana cho mỗi minion ở gần, tối đa 40%' };
  for (const [a, b] of Object.entries(T)) assert.equal(vi(a), b); assert.equal(vi('10% increased Fire and Lightning Damage'), null);
  assert.deepEqual(glue(['6% of Damage is taken from Mana before Life if you have', 'used a Mana Flask in the past 4 seconds', '+5 to Strength']), ['6% of Damage is taken from Mana before Life if you have used a Mana Flask in the past 4 seconds', '+5 to Strength']);
});
