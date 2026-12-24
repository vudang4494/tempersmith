**Minions and totems are counted, bad advice removed, most Unique lines in Vietnamese**

**Fixed: wrong advice**
- **Your Headhunter is safe.** Path of Building gives "you gain its Modifiers for 60 seconds" no value at all, so the app told people to trade a 150 Divine belt for a 16 Exalted one. When a Unique you wear has a line that cannot be calculated, its market price now stands in for it: nothing worth less than half replaces it, and the Unique page lists what was kept and why.
- **Damage that does not stack is not multiplied.** Ignite, Bleeding and Decay from 17 minions count once, as in the game; hits still add up, and so does PoE1 Poison. The Decay support is no longer offered as +23% for a minion army.
- **Every minion and totem counts.** Damage used to be that of one minion or one totem. It is now the whole group, shown as "Raging Spirits ×12", so items and passives that add minions or totems are finally worth something. On a level 95 Necromancer this turned up The Dark Monarch: +106% damage from about 21 Chaos.
- **An item that breaks your skill is a loss.** A bow character could be told to hold a mace for more toughness: damage fell to zero and the app showed "+0%". A total loss now counts as one.
- **Raging Spirits (PoE2) got their attack speed back.** Path of Building 0.28.0 lost the "40% more attack speed" of their data, which cost them 29% damage. The app restores it, and the same slip for three spectres.
- **Ravenous Swarm** counts its 3 to 7 swarms.
- **Raise Shield** is measured per block, not three times a second, and is no longer picked as your main skill.
- The skill chosen in your code is kept unless it does less than 8% of your best one.

**Clearer**
- A Unique with several versions names the one to buy, says that the price is for the cheapest version, and shows its restrictions in red ("cannot have Minions other than Animated Weapons").
- **Unique lines in Vietnamese: 79% in PoE1, 73% in PoE2** (was about half), including every line that forbids something. **Passive notables: 74% and 72%** (was 65% and 60%). Lines the app is not sure about stay in English.
- The short description of an item starts with the lines that count toward the number.
- Thorns and corpse explosions have a name in the skill list instead of a blank.
- Characters and library builds show the same damage number for totems and minions.

**Tiếng Việt**
- **Tính đủ số minion và totem**: "Raging Spirits ×12" thay vì damage của một con. Nhờ vậy món tăng số minion, số totem mới có giá trị đúng.
- **Sửa lời khuyên sai**: món làm mất hẳn damage không còn hiện "+0%". Raging Spirits của PoE2 lấy lại 40% tốc độ đánh mà Path of Building 0.28.0 làm mất.
- Unique nhiều bản thì ghi rõ mua bản nào, dòng cấm hiện màu đỏ.
- **Headhunter không còn bị xúi đổi lấy đai rẻ**: món Unique đang mặc có dòng Path of Building không tính được thì app lấy giá thị trường để cân, và nói rõ đã giữ món nào, vì sao.
- **Damage không cộng dồn thì không nhân lên**: Ignite, Bleed, Decay của 17 con minion chỉ tính một lần, đúng như trong game.
- **Khoảng ba phần tư dòng Unique và dòng cây passive đã có tiếng Việt** (trước chỉ hơn một nửa).

**Limits.** These are calculations, not played characters. Different minion types are still measured one at a time: pick the one you want in the "Damage measured on" list. Demon Magus, and spectres missing from the exported code, have no damage number. Unearth and similar skills assume the maximum number of minions is out. Library builds are recalculated over the next two days. Prices are Hardcore only, and that market is thin, so check a listing before trading for it.

While scanning, each extra core uses about 350 to 550 MB of memory; the helpers close a few seconds after the scan. The file is not code-signed, so Windows SmartScreen may warn. Compare it with `SHA256SUMS.txt`.

Includes Path of Building Community (MIT) and Lua (MIT); see `web/engine/LICENSE.txt`. The tree, class and header images belong to Grinding Gear Games and come from the Path of Building repositories. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
