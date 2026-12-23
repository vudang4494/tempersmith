**New: Force the modifiers you want**
- Pick an item and 1 to 3 modifiers. The app solves for the cheapest route from a white base, for both games, and shows each step, how often it is used and what it costs.
- PoE1 now covers the Harvest "add a new X modifier and remove another" crafts and the bench metamods, with the real limit of three crafted modifiers. PoE2 combines all orb grades, side omens, Essences, Abyss bones and Forgemarks.
- Compare the route with doing without one of its tools, or with another weapon type.
- Track while crafting: copy the item you are working on and the panel gives the exact next step, the expected cost left and what the item is worth so far.
- Checked against a separate simulation that rolls real modifiers: within 4% on 13 fixed cases, and no difference beyond sampling noise on 105 random ones.

**Fixed: modifier families**
- The app treated each kind of modifier as its own group. The game merges many of them, so some advice could name two modifiers that never share an item, such as two gem level modifiers on one PoE2 weapon. Families now come from poedb and poe2db for both games, which corrects many odds.
- Six Desecrated modifiers on armour and jewellery (two resistances, two attributes) were missing.
- PoE1: protecting one or two modifiers costs 1 or 2 Divine since 3.30, not the full side lock.

**New trick, checked**
- "Force +1 all spells and +1 of a type with Harvest": half true. The prefix lock is not worth its price, and the elemental version is only certain on a Rune Dagger.

**Tiếng Việt**
- Trang Ép dòng: chọn 1 đến 3 dòng, app tự tìm cách rẻ nhất cho cả hai game, kèm từng bước, tỉ lệ, chi phí và so với cách khác.
- Bật "Theo dõi khi craft" thì mỗi lần copy món đang làm, bảng cạnh chuột nói đúng bước kế tiếp và món đó đang đáng giá bao nhiêu.
- Sửa nhóm mod của cả hai game: trước đây app có thể khuyên hai dòng không bao giờ đi chung được. Thêm 6 dòng Desecrated bị thiếu.

PoE2 odds are community estimates, because the game does not publish modifier weights. For the new "1 or 2 modifiers cannot be changed" bench crafts nobody has measured which modifier is protected when there are more, so the worst case is used. An Orb of Alteration is assumed to give one or two modifiers equally often. Imprints, influence crafts and Recombinators are not part of the solver.

Boss hits are average values estimated by Path of Building; critical hits, map and monster modifiers are not included. The × figures for gems are estimates for comparing supports, not real DPS.

The file is not code-signed, so Windows SmartScreen may warn. Compare it with `SHA256SUMS.txt`.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
