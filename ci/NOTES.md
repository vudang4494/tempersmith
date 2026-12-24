**Passive tree, every Unique on sale, and an engine that follows Path of Building by itself**

**New**
- **Passive tree.** Every point you have and every point within six steps is measured on your exact character. The app shows which points to move, in which order, and what to take on the next levels, on a real map of the tree. Each step is recalculated as a whole and must gain at least twice what it costs, the set at least three times. Life and Energy Shield recovery may not drop more than 10%, free Mana not more than 25%, and points that protect you from ailments are never given up.
- **Unique items.** Path of Building tries on every Unique currently sold in the Hardcore league (up to 25 Divine) and ranks them with price. Items that leave you short of resistances, attributes or Spirit are listed separately with the exact amount missing. Items with lines that hurt you, such as "You take 450 Chaos Damage per second on Kill" or "Lose 5% of maximum Life per second", are never ranked as upgrades, because Path of Building does not subtract them from toughness.
- **The app follows Path of Building.** When Path of Building releases a version, a job rebuilds engine, passive tree, modifiers, gems and monsters from its source, recalculates the reference numbers with the original program and publishes only if every test passes. The app fetches the package (checked by SHA-256) without reinstalling. A package that fails to start is dropped and the previous one is used.

**Fixed**
- Switching characters while the engine was starting could leave the page stuck at loading.
- Crafting advice dropped a better essence when a weaker, cheaper one existed. At level 80 it could suggest a Lesser Essence for +30 to 39 Life. The tier of the result now counts.
- The three Orbs of Sacrifice are matched to the right item types.
- Memory: several characters in one session could pass 2 GB and stop the engine. It now stays around 550 MB.
- The Vietnamese text of passive lines covers three quarters of the tree; the rest stays in English rather than being guessed.

**Checked**
- 466,000 numbers recalculated by the original programs on ten Hardcore characters. Passive points: identical in both games. Uniques: identical except sceptres next to an off-hand in PoE2, a known fault of the original's comparison, and one recovery figure in PoE1 that differs by 0.02%.
- The advice was also written into the character files and opened in the original Path of Building: same points used, same gains as promised, or higher where a conditional line was deliberately not counted.

**Tiếng Việt**
- **Cây passive:** bỏ điểm nào, lấy điểm nào, lên level thì lấy gì tiếp, có bản đồ cây.
- **Đồ Unique:** mặc thử mọi món đang có người bán ở Hardcore lên đúng nhân vật của bạn, xếp theo lợi ích, có giá. Món còn thiếu kháng thì ghi rõ thiếu bao nhiêu. Món có dòng tự hại được để riêng, chữ đỏ.
- **Tự cập nhật:** Path of Building ra bản mới thì app tự nhận, không phải cài lại.
- Sửa lỗi đổi nhân vật lúc đang tải thì kẹt, và lỗi tốn bộ nhớ khi xem nhiều nhân vật.

**Limits.** The weights of the secondary stats and the recovery and Mana limits are the app's own choices. Keystones, jewel sockets, ascendancy and weapon-set points are never moved. Unique flasks and jewels are not tried yet. Uniques are counted at mid roll and 20% quality. Timeless Jewels are not included. Path of Building cannot value some things, for example the damage of Demon Magus and Spectres. PoE2 modifier odds are community estimates. The Hardcore market is thin, so check a listing before trading for it.

The engine uses about 350 to 550 MB of memory and is released after 12 minutes without use. The file is not code-signed, so Windows SmartScreen may warn. Compare it with `SHA256SUMS.txt`.

Includes Path of Building Community (MIT) and Lua (MIT); see `web/engine/LICENSE.txt`. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
