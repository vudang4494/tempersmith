**The real passive tree, characters for everyone, and Unique prices that include the hidden costs**

**New**
- **The passive tree looks like the game.** The app now lets Path of Building's own drawing code draw the tree and shows it with the game's own art: icons, frames, class art, ascendancies. Points to take are green, points to refund red. Hover a passive to read it and see its measured value for your character. Search by name or stat. Item and Unique headers use the game's headers too.
- **Anyone can add characters.** A start screen with two samples, a page to add, rename, export and import characters, .xml files by drag and drop, and links from pobb.in, maxroll, pob.codes, poedb, pastebin and rentry (Windows app). English by default unless the system is Vietnamese.
- **Codes from earlier leagues open.** The tree is moved to the current one, the way Path of Building's Convert button does it, and the app says how many points no longer apply.
- **Unspent points.** The app counts them and says where to spend them, also from an empty tree.
- **Uniques are part of the budget plan**, next to crafts, runes, gems and replacements.

**Fixed: numbers that were too good**
- Items that grant skills (Curse on Hit, triggers) are really equipped. Path of Building's comparison mode ignores granted skills: Uul-Netol's Kiss on one character showed +291% damage, the real number is +254%.
- PoE1: a bow no longer keeps the shield's stats, and a plan never upgrades an off-hand it has just dropped.
- PoE1: replacing an item that holds a five- or six-link includes the cost of linking the new one (six links: 1,500 Orbs of Fusing and 350 Jeweller's Orbs at the bench), or the price of an already linked one when that is cheaper.
- Uniques without sockets, or that turn socketed gems into traps, totems, Blasphemy or Cast on Death, are kept apart from real upgrades.
- Characters with no damaging skill were ranked by their unarmed attack. Only toughness is compared now, and the app says so.
- A step that could not be applied left the character changed.
- 0.11.1: no more faint lines between background tiles when the tree is zoomed out.

**Checked**
- 630 Uniques put on ten Hardcore characters in the original Path of Building: every number identical.
- The drawn tree against the original on three PoE1 characters: all 8,957 to 8,965 drawing commands identical. PoE2: 13 of 16,155 connector arcs differ, because the original draws them in no fixed order.
- 15 unusual builds: five from 2021, no gear, no skills, no tree, level 1.

**Tiếng Việt**
- **Cây passive giống hệt trong game**: chính Path of Building vẽ, dùng hình gốc. Rê chuột là đọc được điểm và biết nó đáng bao nhiêu.
- **Ai cũng thêm được nhân vật**: mã, file, link; có nhân vật mẫu; lưu và nạp cả danh sách.
- Mã mùa cũ vẫn mở được. Biết còn bao nhiêu điểm passive chưa dùng và nên dùng vào đâu.
- Đồ Unique vào chung kế hoạch, giá gồm cả tiền lên 6 link, món làm mất chỗ gem được để riêng.

**Limits.** The weights of the secondary stats and the recovery and Mana limits are the app's own choices. Keystones, jewel sockets, ascendancy and weapon-set points are never moved. Unique flasks and jewels are not tried yet. Uniques are counted at mid roll and 20% quality. Timeless Jewels are not included. Path of Building cannot value some things, for example the damage of Demon Magus and Spectres. PoE2 modifier odds are community estimates. Prices are Hardcore only, and that market is thin, so check a listing before trading for it.

The engine uses about 350 to 550 MB of memory and is released after 12 minutes without use. The file is not code-signed, so Windows SmartScreen may warn. Compare it with `SHA256SUMS.txt`.

Includes Path of Building Community (MIT) and Lua (MIT); see `web/engine/LICENSE.txt`. The tree and header images belong to Grinding Gear Games and come from the Path of Building repositories. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
