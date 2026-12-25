**What kills you, which map tier you can run, what to buy first: one page, first answers in seconds**

**New**
- **The road to tier 16.** The Character page now opens with the damage type that kills you first and a bar of every map tier with its price. Click a tier and you get the cheapest shopping list that makes it safe, in order, with a line where each lower tier becomes safe. Unspent passive points come first because they are free. The app then sends the character through random rare maps with the whole set on, and aims higher if some of them still kill it in one hit.
- **Much shorter waits.** The app no longer tries everything before it shows something. It tries the most promising changes first, using a table learned from 28 very different builds per game. Leaving each of those builds out in turn, the first 40% of the uniques contain 97% of the 30 best ones. The rest is still tried in the background.
- **Nothing is calculated twice.** Results are kept per character. Reopening the app or receiving new hourly prices used to repeat the whole scan; now only the money is recounted. On a two-core test machine a level 95 Necromancer went from 59 seconds to 7 on the second run, with identical results.
- **English, exactly as in the game.** Every page, message and error is now in English when you choose English, with the game's own wording. A test stops the two languages from mixing. Vietnamese players can keep modifier lines in the original English.

**Changed**
- Four sections instead of seven: Character, Map, Craft, New build. Item check, forge, finds, materials and gems live under Craft.
- When you replace an item, crafts that fix your weakest damage type are now proposed too, not only the best average.
- Numbers use the same format as the game: 143,122 and 1.8.

**Fixed**
- "Your budget in maps" ignored passive points that were part of the plan.
- Prices and names in the old short form ("Cold res", "ES recharge") now use the full game wording.

**Tiếng Việt**
- **Màn chính mới** trả lời ba câu: cái gì sẽ giết bạn, chạy được map bậc nào, nên mua gì trước. Mỗi bậc map có giá riêng, bấm vào là ra danh sách mua rẻ nhất, điểm passive còn trống được dùng trước vì miễn phí.
- **Bớt chờ hẳn**: món hứa hẹn được thử trước nên vài giây đã có danh sách đầu tiên; đã tính rồi thì không tính lại, có giá mới chỉ tính lại tiền.
- **Gọn lại còn bốn mục**: Nhân vật, Map, Craft, Dựng mới.
- **Hai thứ tiếng đầy đủ**, kể cả lời báo lỗi. Có thêm lựa chọn tiếng Việt nhưng giữ nguyên dòng mod tiếng Anh như trong game.

**Limits.** These are calculations, not played maps. "Safe" covers ordinary boss hits and common rares at average estimates from Path of Building; combos, rare monster modifiers and telegraphed skills must still be dodged. The first full scan of a new character still takes a while in the background. Prices are Hardcore only, and that market is thin.

While scanning, each extra core uses about 350 to 550 MB of memory; the helpers close a few seconds after the scan. The file is not code-signed, so Windows SmartScreen may warn. Compare it with `SHA256SUMS.txt`.

Includes Path of Building Community (MIT) and Lua (MIT); see `web/engine/LICENSE.txt`. The tree, class and header images belong to Grinding Gear Games and come from the Path of Building repositories. Map modifiers: [RePoE](https://github.com/repoe-fork/repoe-fork.github.io) exports. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
