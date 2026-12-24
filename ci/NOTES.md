**Path of Exile 2 1.0.1, right numbers for about 200 skills, scans roughly twice as fast**

**Path of Exile 2 1.0.1**
- Skills, supports, the passive tree, Uniques, bases and the higher ring and amulet modifiers come from Path of Building 0.28.0, released today. The new supports Toxic Residue and Scattered Fragments are not in its data yet.
- New wording in a game patch no longer stops the automatic update: a line without a Vietnamese translation shows in English until it is added.

**Fixed: wrong advice**
- **Damage was measured per hit, not per second, for 105 PoE1 and 108 PoE2 skill gems** (Sunder and other slams, traps, mines, storms, Comet, Flameblast). Path of Building shows only an average hit for them and the app took that number, so attack speed, a second weapon, extra casts and ignite were worth nothing. On a real level 98 Titan the app advised a shield for "+28% damage" that really loses 36%. These skills are now measured like Path of Building's own Full DPS.
- **The right skill is measured.** The app could pick a basic attack over the skill you really use. It now trusts the skill chosen in your code, and only looks for another if that one does almost nothing. A skill you pick yourself stays picked.
- **Supports.** Rageforged and Hit and Run are no longer recommended, since you cannot keep their condition up against a boss. When Path of Building does not count what your current support gives, the app says so instead of showing a big percentage.
- The damage bars on the **Survival** page were drawn wrongly since the item frames arrived.
- Pasting the same code again really starts over.

**Faster**
- The scan uses several processor cores, up to what your memory allows. On two cores: a PoE2 Titan went from 150 to 77 seconds, a PoE1 Elementalist from 64 to 36.
- Opening a character takes about one to one and a half seconds after the first time (was three to six). The app keeps one ready engine per game on disk, about 50 MB each.
- The engine is released after 4 minutes without use instead of 12.

**Easier to read**
- The to-do list starts on the first screen, with your numbers beside it.
- **Build from scratch** opens with a few recommended builds and the reason for each, plus one search box. The full list is one click away.
- The passive tree opens on your own part of the tree.

**Tiếng Việt**
- **Đã có dữ liệu PoE2 1.0.1**: skill, support, cây passive, Unique, dòng ring và amulet mới.
- **Sửa lỗi tính sai cho khoảng 200 skill** (Sunder và nhiều slam, bẫy, mìn, Comet, Flameblast): trước đây app lấy damage một đòn thay cho damage mỗi giây, nên khuyên sai về tốc độ đánh và vũ khí thứ hai.
- App đo đúng skill bạn đang chơi, không lấy nhầm đòn đánh thường. Không còn khuyên các support có điều kiện khó giữ. Trang Sống sót vẽ lại đúng.
- **Quét nhanh khoảng gấp đôi, mở nhân vật khoảng 1 giây.**
- Danh sách việc cần làm hiện ngay màn hình đầu. Trang Dựng mới chỉ đưa vài build đáng chơi kèm lý do.

**Limits.** These are calculations, not played characters. Charge-up skills such as Flameblast are measured at the shortest charge. Library builds for the 200 skills above are recalculated over the next two days; until then the list may show the old number. Prices are Hardcore only, and that market is thin, so check a listing before trading for it.

While scanning, each extra core uses about 350 to 550 MB of memory; the helpers close a few seconds after the scan. The file is not code-signed, so Windows SmartScreen may warn. Compare it with `SHA256SUMS.txt`.

Includes Path of Building Community (MIT) and Lua (MIT); see `web/engine/LICENSE.txt`. The tree, class and header images belong to Grinding Gear Games and come from the Path of Building repositories. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
