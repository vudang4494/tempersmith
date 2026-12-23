**Path of Exile 1 characters are now calculated for real, too**

Version 0.8.0 put the real Path of Building inside the app for PoE2. This release does the same for PoE1 (Path of Building 2.69.1) and fixes what testing on real characters turned up.

**New for PoE1**
- Paste a Path of Building or poe.ninja code and drag a budget. The app tries quality, **every bench craft that fits an open prefix or suffix**, every oil combination for the amulet, catalysts, support gems of the same colour, and new items for every slot.
- Bench crafts come with their real cost (Crafting Bench table of poedb.tw), and with what you lose when a crafted modifier has to go.
- Example from a real level 67 Juggernaut: 20 Blacksmith's Whetstones give 22% more damage; two open prefixes take Life for an Orb of Alteration each.
- "Wear it or not" on copy works for PoE1 items as well.

**Fixed, both games**
- **Imaginary gains.** Codes from poe.ninja always assume that enemies are bleeding, ignited and chilled and that you crit recently. An anoint with "against Bleeding Enemies" looked like +13% damage for a character that never causes bleeding. Such lines no longer count and are marked.
- **Mana as protection.** With Mind over Matter, one change that lowers Mana is harmless and three together are not. The app measures how much Mana your character can lose and plans with it.
- Pasting a new code for the same character now rescans it. Before, the old numbers stayed.
- When a plan and the recalculated whole differ, the values are corrected and the plan is rebuilt.

**Checked:** 576 numbers on four PoE1 Hardcore characters and 864 on six PoE2 ones are identical to the original program.

**Tiếng Việt**
- Nhân vật PoE1 giờ cũng được tính bằng Path of Building thật: dán mã, kéo ngân sách, app chỉ ra dòng bench nào vào chỗ trống nào, khắc oil gì, nâng Quality món nào, đổi support nào, thay ô nào.
- Giá bench lấy từ poedb.tw. Nếu phải bỏ dòng craft cũ thì con số đã trừ phần mất đi.
- Không còn lời ảo kiểu "against Bleeding Enemies": mã từ poe.ninja bật sẵn các điều kiện đó dù nhân vật không gây được.
- Mind over Matter: app đo xem nhân vật bớt được bao nhiêu Mana trước khi mỏng đi.
- Dán mã mới của cùng nhân vật thì app quét lại ngay.

**Limits.** Timeless Jewels are not included (their tables are 170 MB); the app says so when you wear one. Path of Building cannot value some things, for example the damage of Demon Magus and Spectres, or extra projectiles; the app marks supports it cannot judge. Missing oil prices are derived from the 3-to-1 vendor recipe, so they are never too low. PoE2 modifier odds are community estimates. The Hardcore market is thin: prices move.

The scan uses about 300 to 400 MB of memory and is released after 12 minutes without use. The file is not code-signed, so Windows SmartScreen may warn. Compare it with `SHA256SUMS.txt`.

Includes Path of Building Community (MIT) and Lua (MIT); see `web/engine/LICENSE.txt`. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
