**Honest prices, a trade search made for your character, and two more ways to die**

**Please update.** 0.24.0 told players to leave corrupted and unidentified Rares, influenced items and cluster jewels, because it could not price them. It also promised a profit from crafting that nothing supported. Both are gone.

**Fixed**
- **"Leave it" is never said about an item the app cannot price.** Unidentified items say *Identify it first*. Influenced items, cluster jewels and modifiers normal orbs cannot roll say *Check the price yourself* and open the listings.
- **Corrupted items are priced** like any other; the card only stops offering crafts.
- **Switching characters quickly could mix two characters' numbers.** One character's trials were compared with the other's base stats, and the wrong plan was saved. Character changes now queue, every question names its character, and saved plans are measured again once.
- **No more invented profit.** A craft now shows its cost, its odds, and how much more a hit has to sell for before it pays off. That number uses only odds and material prices.
- **The price is called what it is: a ceiling.** It is what crafting the item again costs, so few people pay more.
- **PoE2 jewels were priced up to 19 times too high.** The solver did not know that a Liquid Emotion guarantees its modifier. It does now, and so do Perfect Essences, on the recipe page too. Checked against simulated crafting.

**New**
- **Find something better.** Click a gear slot: the trade site opens with up to 24 modifiers, each weighted by what Path of Building says it does for this character, within your budget, best first.
- **Damage over time** on the character page: your regeneration, what a bleeding boss hit takes over 5 seconds, and which ground you can stand in. In PoE2 bleeding bypasses Energy Shield, and the number shows it.
- **What killed you?** After a death the app asks. Only "one big hit" raises the toughness it asks for; the other answers get the cure that fits.

**Tiếng Việt**
- **Nên cập nhật.** Bản 0.24.0 bảo bỏ đồ Corrupted, đồ Rare chưa giám định, đồ influence và cluster jewel chỉ vì không tính được giá, và hứa tiền lời khi craft mà không có căn cứ. Cả hai đã bỏ.
- **Món chưa tính được giá thì nói là chưa biết**, kèm lý do và nút mở giá đang rao. Đồ chưa giám định thì ghi *Giám định đã*. Đồ Corrupted nay có giá.
- **Đổi nhân vật nhanh tay từng làm trộn số của hai nhân vật** rồi lưu luôn kế hoạch sai. Nay các lượt đổi xếp hàng, câu hỏi nào cũng ghi rõ nhân vật, và kế hoạch cũ được đo lại một lần.
- **Không hứa tiền lời nữa.** Craft thì ghi tốn bao nhiêu, mấy lần trúng, và món trúng phải bán đắt hơn bao nhiêu mới có lời.
- **Giá đồ Rare ghi rõ là mức tối đa**, vì đó là tiền craft lại món như vậy.
- **Giá jewel PoE2 từng cao hơn thật tới 19 lần**, vì bộ giải không biết Liquid Emotion chắc chắn ra dòng. Nay đã biết, cả Perfect Essence cũng vậy, áp dụng luôn cho trang Ép dòng.
- **Tìm món hơn món đang mặc.** Bấm một ô đồ là mở trang trade với tới 24 dòng, mỗi dòng có điểm riêng cho nhân vật của bạn, trong tầm tiền, món giúp nhiều nhất đứng đầu.
- **Mất máu từ từ** ở trang Nhân vật: tự hồi bao nhiêu, bị boss đánh chảy máu thì mất thêm bao nhiêu, đứng được trên mặt đất xấu cỡ nào.
- **Chết vì gì?** App hỏi sau khi bạn chết. Chỉ chết vì một đòn mới đòi trâu hơn.

**Limits.** For Magic and Rare items the number is the cost of crafting the same modifiers again, not what a buyer will pay. The weighted trade search has the same form Path of Building uses, but has not been tried on the live site yet. The Hardcore market is thin, so check the live listings before selling something expensive.

The app sends no input to the game and does not read its memory. It reads the clipboard once per Ctrl+C and the screen once per press of the loot key, each only after you turn it on, and writes the clipboard only when you press a Copy button. Prices are Hardcore only. The file is not code-signed, so Windows SmartScreen may warn. Compare it with `SHA256SUMS.txt`.

Item, currency, rune, gem, map, skill and ascendancy pictures belong to Grinding Gear Games. They come from the [RePoE](https://github.com/repoe-fork/repoe-fork.github.io) exports of the game files and from the Path of Building repositories; see `web/art/README.txt`. Includes Path of Building Community (MIT) and Lua (MIT); see `web/engine/LICENSE.txt`. Letter shapes: Fontin SmallCaps by Jos Buivenga (exljbris). This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
