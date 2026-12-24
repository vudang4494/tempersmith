**Which map tier is safe for you, and one set of numbers across the whole app**

**New**
- **Which tier should I run?** The Map page rolls a few hundred random rare maps by the rules of the game, sends your character through them and shows for all 16 tiers how many are safe, how many need care and how many you should not run. It also tells you how much the stash search string helps: on a level 95 Necromancer, 16% of tier 16 maps are "do not run"; filtered, none are, and half the maps remain.
- **Your budget in maps.** Beside the gear plan: "Rare tier 16 maps, do not run: 13% now, 8% after 79 Chaos". Drag the budget and it follows.

**Fixed**
- **Thin builds were called Hardcore.** The PoE1 library averaged all five damage types, so a build that was weak only to physical damage still scored well: half of them survive fewer than two average map-boss hits in tier 16. The builder now scores the weakest damage type, every build shows its boss hits, and suggestions skip thin ones. The library is rebuilt over the next days.
- **Finds page.** "What to craft first" used an old point table. It now shows what Path of Building measured on your character ("+7.5% toughness, 109 Exalted"), the same numbers as the Character page.
- **The build library now refreshes by itself.** GitHub skipped its four-hour schedule, and the last update would have made the builder fail. Another job now starts it when it is overdue, and every release checks that the builder runs.
- The Item page no longer asks for class and level when it already knows your character.

**Tiếng Việt**
- **Nên chạy bậc nào?** Trang Map rút vài trăm map Rare ngẫu nhiên đúng luật game, cho nhân vật của bạn đi thử rồi chỉ ra bậc nào cứ chạy, bậc nào phải lọc trước, bậc nào chưa nên.
- **Ngân sách tính bằng map**: tiêu chừng này tiền thì tỉ lệ map "Đừng vào" giảm từ bao nhiêu xuống bao nhiêu.
- **Kho build Hardcore của PoE1 bớt ảo**: bộ dựng cũ lấy trung bình độ trâu nên bỏ sót build mỏng vật lý. Giờ mỗi build ghi rõ chịu được mấy đòn boss, build mỏng không còn được gợi ý.
- **Trang Kèo** dùng số thật của Path of Building thay cho thang điểm cũ.
- Kho build tự làm mới đều, trước đây lịch của GitHub bị bỏ lượt.

**Limits.** These are calculations, not played maps. Boss hits are average estimates from Path of Building; combos, rare monster modifiers and telegraphed pinnacle attacks are not included. Tier shares come from 72 to 240 random maps, so read them as "about". Modifier weights for PoE2 waystones are equal in the game files. Prices are Hardcore only, and that market is thin.

While scanning, each extra core uses about 350 to 550 MB of memory; the helpers close a few seconds after the scan. The file is not code-signed, so Windows SmartScreen may warn. Compare it with `SHA256SUMS.txt`.

Includes Path of Building Community (MIT) and Lua (MIT); see `web/engine/LICENSE.txt`. The tree, class and header images belong to Grinding Gear Games and come from the Path of Building repositories. Map modifiers: [RePoE](https://github.com/repoe-fork/repoe-fork.github.io) exports. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
