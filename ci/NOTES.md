**From act 1 to tier 16: what to fix before the next act boss, a faster scan, and an app that learns from your deaths**

**New**
- **The road starts in the campaign.** A character that is still levelling now sees the acts ahead: each act boss with its area level, whether you are tough enough, and the cheapest fix, then the first map tiers. The hits come from the monsters of those areas, so a Rare that hits harder than the boss is named. Path of Building uses the resistance penalty of your act instead of the endgame one, and later stages count the penalty you will have by then. The app reads your act from the game log, or guesses it from your level; you can change it next to the character name.
- **Compared with what really happens.** With the game log on, the app counts your maps per tier and says so when you keep running above what the character can take. After a death it shows what was missing in that area at that moment. If it had called the area safe, it asks for 15% more toughness from then on, and you can undo that. In the browser copy you can record a death yourself.
- **Unspent and moved passive points in one plan.** They used to be two separate choices. Combined, they beat either one alone on all six test cases.

**Faster**
- Each Path of Building trial skips work the app never reads. On twelve characters 68,406 numbers were compared with the old version: none changed because of this, two did because of the gem level fix below. On a two-core test machine a complete first scan went from 122 to 88 seconds for a Titan, 83 to 71 for a Necromancer and 177 to 165 for a Lich, whose triggered skills cost the most.
- The browser copy keeps the started engine: opening it again took 2 to 3 seconds instead of 5 in our test. It uses about 45 MB of browser storage per game, and phones skip it.

**Fixed**
- "Where you are now" and the in-game warning use the same Path of Building numbers as the Character page. They could disagree after you marked steps as done.
- Hit counts round down and requirements round up, so the page no longer says "1.5 of 1.5" and "not enough" at once.
- A higher tier can no longer look cheaper than a lower one.
- PoE1 support gems are tried at the level your character can use, not always at level 20.

**Tiếng Việt**
- **Đường đi bắt đầu từ campaign.** Nhân vật đang lên level thấy các act phía trước: từng boss act, đã đủ trâu chưa, vá bằng cách nào rẻ nhất, rồi tới những bậc map đầu. Kháng bị trừ đúng theo act đang ở. Bản Windows bật đọc log thì tự biết act, không thì đoán theo level và sửa được ngay cạnh tên nhân vật.
- **Đối chiếu với thực tế.** App đếm map đã chạy theo bậc, nhắc khi bạn chạy cao hơn sức. Chết thì cho biết lúc đó thiếu gì; nếu app từng nói chỗ đó đủ trâu thì từ nay nó đòi cao hơn 15%, bỏ được nếu không muốn.
- **Điểm passive trống và đổi điểm nằm chung một bộ.**
- **Quét nhanh hơn**, số không đổi. Bản web mở lại lần sau mất 2 tới 3 giây thay vì 5.

**Limits.** These are calculations, not played maps. In the campaign the line is 1.5 average hits: a 20% damage roll plus a quarter for a Rare's own damage modifier, which is an assumption. Boss hits are Path of Building's average estimate for the area level, because the game data has no figures for each act boss. The app knows the area where you died, not the hit that killed you. Telegraphed skills must still be dodged. Prices are Hardcore only, and that market is thin.

While scanning, each extra core uses about 350 to 550 MB of memory; the helpers close a few seconds after the scan. The file is not code-signed, so Windows SmartScreen may warn. Compare it with `SHA256SUMS.txt`.

Includes Path of Building Community (MIT) and Lua (MIT); see `web/engine/LICENSE.txt`. The tree, class and header images belong to Grinding Gear Games and come from the Path of Building repositories. Map modifiers: [RePoE](https://github.com/repoe-fork/repoe-fork.github.io) exports. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
