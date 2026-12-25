**Market: which orb pays more, from the trades GGG publishes every hour**

**New**
- **Market page.** The app now reads the Currency Exchange figures GGG publishes every hour. The same item can sell for far more in Divine than in Exalted, or the other way round: the page lists where that is true right now, how to set the order, how many sell per day and how many are queued. Tested on real Hardcore PoE2 trades from 18 to 25 December: 6 hours later the selling advice still held 86 to 90% of the time.
- **Rising and falling** against 3 days ago, and a daily price chart for every item since the league started.
- **Ctrl+C on a stack** of orbs, runes, essences or omens: how many traded today, the change since yesterday and which orb to sell it for. The board beside the game lists the best ones. Materials show when another orb is cheaper to pay with.
- **Support gems have prices.** A better support shows what its Uncut Support Gem costs. Lineage supports are tried on your character too, but only those whose benefit does not depend on Glory, flasks or losing Life.

**Changed**
- Prices of orbs, omens, essences, runes and gems come straight from GGG and are about an hour old at most. They used to wait for a scheduled job that could be 2 to 5 hours late. About 180 more PoE2 items and almost 100 more PoE1 items have a price. Uniques still come from poe.ninja.
- The 3-for-1 page counts supply per day.

**Fixed**
- **0.22.1:** a click could be lost when the page or the board redrew itself while you held the mouse button, which happened often during a scan. Redraws now wait until you let go.
- **0.22.1:** the market list comes before the detail card in narrow windows.
- Alt+F4 in game no longer opens the board.
- Stopping a support gem scan halfway could end it with an error.

**Tiếng Việt**
- **Trang Sàn giá.** App đọc thẳng số liệu Currency Exchange mà GGG công bố mỗi giờ. Cùng một món mà bán lấy Divine hay lấy Exalted có thể chênh rất nhiều: trang này chỉ ra lúc này món nào như vậy, đặt lệnh thế nào, mỗi ngày bán được mấy cái, đang có bao nhiêu cái xếp hàng. Thử lại trên giao dịch thật ở Hardcore PoE2 từ 18 tới 25/12: 6 giờ sau lời khuyên bán vẫn đúng 86 tới 90%.
- **Đang lên, đang xuống** so với 3 ngày trước, và đường giá từng ngày của mọi món từ đầu mùa.
- **Ctrl+C lên một chồng** orb, rune, essence, omen: hôm nay đổi bao nhiêu cái, giá đổi so với hôm qua, nên bán lấy orb nào. Bảng cạnh game có sẵn mấy món đáng bán nhất.
- **Support gem có giá.** Support Lineage cũng được thử trên nhân vật của bạn, nhưng chỉ những viên có lợi ích không phụ thuộc Glory, flask hay mất Life.
- Giá orb, omen, essence, rune, gem mới trong khoảng một giờ, trước đây có lúc trễ 2 tới 5 giờ.
- **0.22.1:** sửa lỗi cú bấm bị mất khi app vẽ lại đúng lúc bạn nhấn chuột, hay gặp nhất lúc đang quét.

**Limits.** The Hardcore market is thin: prices of rarely traded items jump around, orders can take a while to fill, and Gold fees are not subtracted. Hardcore PoE1 trades so little that orb advice is rare there. The value of a Rare is still an average crafting cost, not an asking price. Damage of Demon Magus and Spectres is still not calculated.

The app sends no input to the game and reads neither its screen nor its memory. It reads the clipboard once per Ctrl+C that you press, and writes it only when you press a Copy button. Prices are Hardcore only, and that market is thin. The file is not code-signed, so Windows SmartScreen may warn. Compare it with `SHA256SUMS.txt`.

Item, currency, rune, gem, map, skill and ascendancy pictures belong to Grinding Gear Games. They come from the [RePoE](https://github.com/repoe-fork/repoe-fork.github.io) exports of the game files and from the Path of Building repositories; see `web/art/README.txt`. Includes Path of Building Community (MIT) and Lua (MIT); see `web/engine/LICENSE.txt`. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
