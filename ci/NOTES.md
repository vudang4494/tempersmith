**Build from scratch: pick a skill, get a complete character for Path of Exile 1 or 2**

**New**
- **A whole character from nothing.** Choose a game, a goal and a skill. You see the ascendancy, the passive tree, every gem, every Unique with its Hardcore price, every line on every rare, jewels, flasks, resistances and the biggest hit it survives. One button opens it as your character, so the upgrade plan, the tree and the forge work on it right away.
- **A library that is always there.** GitHub machines build characters for every damaging skill of both games, in turns every four hours, with new prices and new Path of Building releases. The app only downloads the result.
- **The library teaches itself.** Each round, a skill also tries on the best characters of similar skills, keeps the one that fits and improves it. Results never get worse.
- **Three goals.** Early maps (level 85, cheap Uniques, four good low-tier lines on rares), Hardcore (level 94, tough enough first, no top-tier lines, nothing that hurts you) and All damage (level 98, perfect rolls, no budget).
- **Your own version.** Pick another ascendancy and the app rebuilds the character on your computer in about 5 to 10 minutes. 0.12.1: it starts from the strongest builds in the library, so a first complete version shows after about half a minute.
- **Uniques worth keeping.** The page lists the Uniques most builds want.

**Fixed: places where Path of Building is too generous**
- PoE1: Barrage Support with Locus Mine counted projectiles the mine does not throw. Original Sin's 3.30 wording was ignored, so Despair showed damage that is not there. Rage from axes, swords or melee hits was counted for bows.
- The builder refuses more: Charges and Rage without a steady source, "maximum" damage modes, supports with a condition you cannot keep up against a boss, skills that cost more Life or Mana than the character recovers, and shields that only stop the first hit.
- Chaos Inoculation shows "immune" instead of a number with fifteen digits.

**Tiếng Việt**
- **Dựng từ số 0**: chọn game, mục tiêu, skill là có ngay cả nhân vật: ascendancy, cây passive, gem, Unique kèm giá Hardcore, từng dòng trên đồ Rare. Bấm một nút là mở thành nhân vật của bạn để app tính tiếp.
- **Kho build tự làm 24/24** trên máy chủ GitHub cho mọi skill gây damage của cả hai game, theo giá mới. Mỗi lượt, skill này học từ build mạnh nhất của skill khác nên kho mạnh dần.
- Muốn ascendancy khác thì app dựng lại ngay trên máy bạn, khoảng 5 đến 10 phút. Từ 0.12.1 app học từ kho nên có bản đầu tiên sau khoảng nửa phút.
- Vá các chỗ Path of Building tính quá tay, nên con số thấp hơn nhưng thật hơn.

**Limits.** These are calculations, not played characters. Rares are shown as targets and have no price. Raise Spectre, Animate Guardian and a few other skills are left out because their damage depends on what you raise or equip. Weapon-set passives and cluster jewels are not chosen yet. Unique flasks, Watcher's Eye and Timeless Jewels are only partly covered. Prices are Hardcore only, and that market is thin, so check a listing before trading for it.

The engine uses about 350 to 550 MB of memory and is released after 12 minutes without use. The file is not code-signed, so Windows SmartScreen may warn. Compare it with `SHA256SUMS.txt`.

Includes Path of Building Community (MIT) and Lua (MIT); see `web/engine/LICENSE.txt`. The tree, class and header images belong to Grinding Gear Games and come from the Path of Building repositories. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
