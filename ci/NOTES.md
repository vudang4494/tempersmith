**Correction release: every plan step was checked against the original Path of Building, and five faults turned up around it**

**Fixed**
- **Quality costs.** Since PoE1 3.25 (and in PoE2), what one Whetstone, Scrap, Etcher or Catalyst adds depends on item level, not on rarity; Uniques always get 1%. The app charged a fixed amount: too much for low items, too little for high ones. An item level 58 weapon needs about 5 Whetstones, not 20. An item level 82 armour in PoE2 needs about 13 Scraps, not 10.
- **New items were judged at 0% quality.** Replacement weapons and armour now count at 20%, and that cost is included in their price.
- **Plans could get stuck.** On some characters more budget changed nothing, because a better set was refused when it lowered one side slightly. On ten Hardcore characters with three priorities each, plans at the default budget reached on average 90% of the best set found for that exact money, in one case nothing at all; now 99% on average and never below 85%. One side may only go down when the other gains three times as much, and no plan lowers damage by more than 2% or toughness by more than 1% against today.
- **A second character of the same class overwrote the first.** Pasting a code now recognises whose it is by worn items and level, and otherwise adds a new character.
- **Pasting the wrong thing gave no message.** A link, an item or a broken code now gets a clear answer. Codes with line breaks or quotes are accepted.
- Price time is shown in your local time. Prices are refreshed every one to several hours; GitHub does not run the schedule evenly, so the job now tries more often.

**Checked**
- 17,400 changes (quality, runes, sockets, anoints, catalysts, bench crafts, supports, new items, whole plans) recalculated by the original programs: 557,000 numbers. PoE1: identical. PoE2: identical except when swapping a sceptre next to a shield or focus, where the original's comparison drops the off-hand. With the item really equipped, the original agrees with the app.
- The browser version also runs in WebKit, the engine of Safari.

**Tiếng Việt**
- Tiền nâng Quality giờ tính theo item level: đồ level thấp tốn ít viên hơn hẳn, đồ item level 82 tốn nhiều hơn bản cũ báo.
- Món thay mới được chấm ở Quality 20 (trước là 0), giá đã gồm tiền đó.
- Kế hoạch không còn kẹt khi thêm tiền, và không bao giờ đổi nhiều damage lấy chút độ trâu hay ngược lại.
- Hai nhân vật cùng class không còn ghi đè nhau. Dán nhầm link, món đồ hay mã hỏng thì app nói rõ phải làm gì.
- Giờ lấy giá hiện theo giờ máy bạn.

**Limits.** The quality formula comes from the PoE1 wiki; the PoE2 wiki confirms the rule but gives no numbers, so the same formula is assumed. Timeless Jewels are not included (their tables are 170 MB); the app says so when you wear one. Path of Building cannot value some things, for example the damage of Demon Magus and Spectres, or extra projectiles. PoE2 modifier odds are community estimates. The Hardcore market is thin: prices move, and some PoE1 prices are marked as estimates.

The scan uses about 300 to 400 MB of memory and is released after 12 minutes without use. The file is not code-signed, so Windows SmartScreen may warn. Compare it with `SHA256SUMS.txt`.

Includes Path of Building Community (MIT) and Lua (MIT); see `web/engine/LICENSE.txt`. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
