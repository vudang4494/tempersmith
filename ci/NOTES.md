**Gear you can really find, +Level of Skills, and which Rares to back off from**

**Please update.** *Build from scratch* was dressing characters in items the game never makes, so their damage was too high.

**Fixed**
- **Impossible items.** Two modifiers of the same group never share an item, such as +2 Spell and +2 Projectile Skills on one amulet, or Spell and Fire Damage on one PoE1 wand. The app used a hand-copied group table that missed pairs, and the builder did not use it at all. Groups now come straight from the game files, everywhere in the app. The library has been corrected.
- **Items nobody has.** PoE2 Hardcore builds had five top-tier lines on almost every rare. Players wear about two. A rare in a build may now be no harder to find than what Hardcore players wear: the reference is 254 rares on 30 Hardcore ladder characters. Older builds are replaced over the next days.
- **Boots without movement speed.** The builder now values it.
- **Hidden buttons.** *Open this character* and *Copy Path of Building code* were cut off at common window sizes.

**New**
- **+Level of Skills** on the character page: what one more level is worth to you, which slots can still give more, what crafting that line costs, and a trade link. Slots that can never roll it are named.
- **Which Rares to back off from (PoE2).** Count the "Extra … Damage" lines above a Rare. The app says how many you can take at your map tier, now and after the plan.
- **Every rare says how hard it is to find** in *Build from scratch*, and which line makes it so.

**Tiếng Việt**
- **Nên cập nhật.** Phần *Dựng từ số 0* cho nhân vật mặc những món game không bao giờ làm ra, nên damage bị thổi lên.
- **Món không thể có.** Hai dòng cùng nhóm không bao giờ nằm chung một món, ví dụ +2 Spell và +2 Projectile Skills trên một amulet. Nay nhóm mod lấy thẳng từ file game, dùng cho cả app. Kho build đã sửa lại.
- **Món gần như không ai có.** Build Hardcore PoE2 từng có năm dòng bậc cao nhất trên hầu hết món Rare, trong khi người chơi thật mặc khoảng hai. Nay món Rare trong build không được khó kiếm hơn đồ người chơi Hardcore đang mặc, so với 254 món trên 30 nhân vật. Build cũ được thay dần trong vài ngày tới.
- **Nút bị che.** *Mở nhân vật này trong app* và *Chép mã Path of Building* từng bị cắt mất ở cỡ cửa sổ thường gặp.
- **+Level skill** ở trang Nhân vật: thêm một level đáng bao nhiêu với bạn, ô nào còn lên được, craft dòng đó hết bao nhiêu, kèm nút tìm mua.
- **Con Rare nào thì đừng lao vào (PoE2).** Đếm dòng "Extra … Damage" trên đầu con Rare, app nói bạn chịu được tối đa mấy dòng ở bậc map đang nhắm.
- **Món Rare nào trong build cũng ghi khó kiếm tới đâu**, và dòng nào làm nó khó.

**Limits.** The 30 reference characters all play Earthshatter, so weapons and shields are compared less exactly than the other slots. PoE2 modifier odds are community estimates, because GGG does not publish them. Asking for 3 hits against a Rare is the app's own safety margin, in a white map. For Magic and Rare items the number is the cost of crafting the same modifiers again, not what a buyer will pay. The weighted trade search has the same form Path of Building uses, but has not been tried on the live site yet. The Hardcore market is thin, so check the live listings before selling something expensive.

The app sends no input to the game and does not read its memory. It reads the clipboard once per Ctrl+C and the screen once per press of the loot key, each only after you turn it on, and writes the clipboard only when you press a Copy button. Prices are Hardcore only. The file is not code-signed, so Windows SmartScreen may warn. Compare it with `SHA256SUMS.txt`.

Item, currency, rune, gem, map, skill and ascendancy pictures belong to Grinding Gear Games. They come from the [RePoE](https://github.com/repoe-fork/repoe-fork.github.io) exports of the game files and from the Path of Building repositories; see `web/art/README.txt`. Includes Path of Building Community (MIT) and Lua (MIT); see `web/engine/LICENSE.txt`. Letter shapes: Fontin SmallCaps by Jos Buivenga (exljbris). This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
