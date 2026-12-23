# Tempersmith

Trợ lý craft, gem và sống sót cho **Path of Exile 1 và 2** Hardcore trên Windows. Đặt chuột lên món đồ, bấm Ctrl+C, bảng gợi ý hiện ngay cạnh chuột: dùng gì tiếp, tỉ lệ bao nhiêu, tốn bao nhiêu, và lúc nào nên dừng. [English](README.md)

![Món đồ được vẽ như lưỡi kiếm: đốt vàng là dòng tốt, đốt nung đỏ là việc cần làm ngay](docs/item.png)

<img src="docs/panel.png" width="460" align="right" alt="Bảng gợi ý cạnh chuột">

- **Từng dòng một.** Dòng 3 dùng Greater Essence of Grounding vì nhân vật này đang yếu Sét, dòng 4 dùng Exalted Orb hoặc Preserved Rib, kèm tỉ lệ ra từng dòng hữu ích.
- **"Tôi muốn dòng này."** Chọn Life, kháng hay +level skill, app liệt kê mọi cách đáng làm, cách tốt nhất đứng đầu.
- **Nói rõ vì sao.** Mỗi bước có lý do, nơi lấy nguyên liệu, chi phí cả lộ trình và phải làm gì nếu trượt.
- **Biết lúc nào nên dừng.** So giữa làm tiếp, dừng lại và làm món mới theo ngân sách, có mô phỏng để kiểm lại.
- **Theo đúng nhân vật.** Class, level, kiểu damage, món đang mặc và loại sát thương dễ giết bạn nhất.
- **Kế hoạch từ base trắng** cho mọi ô đồ.
- **Giá Hardcore trade** của cả hai game, làm mới mỗi giờ từ poe.ninja, sửa tay được.
- Tiếng Việt và tiếng Anh.

<br clear="right">

![Kho craft: nguyên liệu theo trạng thái món đồ, kèm tác dụng trên đúng loại đồ của bạn](docs/materials.png)

## Ép đúng dòng mình muốn

![Trang Ép dòng: các bước theo thứ tự, vì sao đi đường đó, và chi phí của các cách khác](docs/force.png)

- **Chọn loại đồ và 1 đến 3 dòng.** App ghép mọi thao tác craft của game đó lại rồi giải ra cách rẻ nhất từ base trắng. Không chép công thức của ai.
- **PoE1:** Alteration, Regal, Exalted, Annulment, fossil, Essence, Harvest (kể cả "add a new X modifier"), và các metamod ở bench với đúng giới hạn ba dòng craft.
- **PoE2:** Transmutation tới Exalted ba bậc, Omen chọn bên, Essence, xương Abyss, Annulment, Chaos và Forgemark.
- **So sánh thẳng.** Bỏ một cách làm thì đắt thêm bao nhiêu, làm trên loại vũ khí khác thì sao.
- **Theo dõi khi craft.** Bật lên rồi copy món đang làm: bảng cạnh chuột nói đúng bước kế tiếp, còn tốn khoảng bao nhiêu, và món dở dang đó đang đáng giá bao nhiêu.
- **Cặp không thể có thì báo ngay.** Hai dòng cùng nhóm mod không bao giờ nằm chung một món, ví dụ hai dòng cộng level gem trên cùng một vũ khí PoE2.

Con số được đối chứng bằng cách craft thử từng dòng mod thật, viết độc lập với bộ giải (`test/craft-sim.mjs`): 13 phép thử đặt trước lệch tối đa 4%, 105 bộ dòng ngẫu nhiên không bộ nào lệch quá sai số thống kê.

## Forgemark

![Từng dòng của món đồ và dấu đặt lên nó: nâng bậc, đổi, hay giữ](docs/forgemark.png)

- **Chọn dấu cho từng dòng**: giữ, nâng bậc (Sanguar), đổi (ba bậc vật liệu) hoặc Bloodvial. App đề xuất sẵn một bộ, kèm tỉ lệ, chi phí và điểm trước sau. Bạn đổi gì cũng được, app tính lại ngay.
- **Đúng thứ tự.** Mỗi món chỉ rèn được một lần nên phải lấp chỗ trống trước. Đồ Magic và dòng Desecrated cũng đánh dấu được.
- **"Tôi có".** Mua dấu ở chợ thường tốn hơn phần được, còn nhặt được sẵn thì rất đáng dùng. Bấm một cái để app biết bạn có gì, cả lộ trình được tính lại.
- **Nâng bậc vượt giới hạn item level.** +2 Minion Skills trên sceptre item level 30 thành +3, mặc được từ level 21 thay vì 44. Quy luật level (dòng được nâng chỉ tính nửa level) rút ra từ 4 món thật, GGG chưa ghi ở đâu.
- **So với mọi cách khác.** Mỗi món đều có bảng tất cả cách craft: ra gì, giá bao nhiêu, vì sao không chọn.

## Mẹo, đã kiểm

![Mẹo của streamer kèm kết luận, bằng chứng và số liệu](docs/tricks.png)

Lời trong clip chỉ là giả thuyết. Mỗi mẹo được tính lại bằng dữ liệu game và giá Hardcore hiện tại, rồi mới kết luận: đúng, nói quá, tuỳ lúc, hoặc hết tác dụng.

## Nhân vật này dễ chết vì gì?

![Trang Sống sót: đòn to nhất chịu được của từng loại sát thương, so với boss và quái ở đúng khu đang đứng](docs/survival.png)

- **Đòn to nhất bạn chịu được** của từng loại sát thương, đặt cạnh đòn của boss và quái Rare **ở đúng khu bạn đang đứng**. Dữ liệu của hơn 300 khu PoE2 và 700 khu PoE1.
- **Nâng món nào trước.** App craft thử từng ô 40 lần, chỉ tính món thật sự hơn món đang mặc và không làm thiếu kháng hơn, rồi xếp theo phần chịu đòn thêm được cho mỗi đồng.
- **Mọi lời khuyên craft đều theo chỗ yếu nhất.** Copy một món đồ là thấy "Chịu đòn: Sét +55%, Lửa −15%" so với món đang mặc.
- **Tự nhận khu và level** từ file log của game, nếu bạn bật. Vào khu nguy hiểm thì cảnh báo hiện vài giây ở mép màn hình.
- **Nhập cả nhân vật bằng một lần dán** mã Path of Building: level, chỉ số, đồ đang mặc, bộ gem.

Đòn boss là mức trung bình do Path of Building ước tính. Chưa tính chí mạng, modifier của bản đồ và của quái, nên đừng coi con số nào ở đây là lời hứa an toàn.

## Gem nào hợp, gem nào vô ích?

![Bộ Demon Magus: Remnant Resonance gắn được nhưng gần như vô ích, kèm lý do](docs/gems.png)

- **Mọi support gắn được** cho một skill, giải thích bằng tiếng Việt, xếp theo mức tăng damage. Không còn sợ quên gem nào.
- **Chỉ ra gem gắn vào cũng như không**, kèm lý do: sai loại damage, tắt mất Infusion, cần Charge mà không ai tạo.
- **Bộ gem của bạn.** Gồm cả Meta gem như Demon Magus: support nào chạm tới skill nào, ai tạo và ai dùng Infusion, ô trống nên gắn gì.
- **Trong game:** đặt chuột lên gem rồi bấm Ctrl+C. Với Uncut Support Gem, app nói nên cắt ra support nào.

Con số × là ước tính, tính khi bạn đã có đồ và passive bình thường. Nó dùng để so các support với nhau, không phải DPS thật.

## Cài đặt

Tải `Tempersmith.exe` ở mục [Releases](../../releases) rồi chạy, không cần cài. Cần Windows 10 hoặc 11 có WebView2 (Windows 11 có sẵn; nếu thiếu, app mở bằng trình duyệt).

File chưa có chữ ký số nên SmartScreen có thể cảnh báo. Bạn có thể đối chiếu với `SHA256SUMS.txt` hoặc tự build. Mọi bản phát hành đều do GitHub Actions build từ chính repo này.

Đặt game ở chế độ *Windowed Fullscreen* để bảng nổi lên trên được. Bấm **Ctrl+Alt+C** thì game ghi thêm bậc và loại dòng, app đọc chính xác nhất.

## Chơi đúng luật

- Chỉ đọc clipboard **một lần cho mỗi lần bạn bấm Ctrl+C**, chỉ sau khi bạn bật, và chỉ dùng văn bản món đồ.
- Không gửi phím vào game, không đọc bộ nhớ hay màn hình của game.
- Nếu bạn bật "Tự nhận khu và level", app đọc file log `Client.txt` mà game tự ghi và chỉ lấy ba thứ: vào khu nào, lên level mấy, lúc chết. Các dòng khác, kể cả chat, bị bỏ qua. Mặc định là tắt.
- Mọi thứ chạy trên máy bạn. App chỉ tải từ GitHub: bảng giá khi bản đang có cũ hơn 3 giờ, và dữ liệu mod mới khi bạn bấm nút. poe.ninja yêu cầu app desktop không gọi API của họ từ máy người dùng, nên một tác vụ trong repo này lấy giá mỗi giờ một lần (`ci/prices.mjs`).

Grinding Gear Games không duyệt riêng công cụ nào và có thể đổi chính sách. Bạn tự chịu trách nhiệm khi dùng.

## Tỉ lệ chính xác tới đâu?

PoE1 dùng tỉ lệ thật trong game. Nhóm mod (dòng nào không đi chung được với dòng nào) lấy theo poedb và poe2db cho cả hai game. PoE2 không công bố tỉ lệ, nên app dùng ước tính của cộng đồng; tổng pool khớp số đã công bố với giày Evasion và lệch dưới 1% với One Hand Mace. Vũ khí khác và đồ caster kém chắc hơn. Hãy tin thứ tự các cách làm hơn là con số lẻ.

App chỉ gợi ý cách nào đang có giá Hardcore, hoặc giá bạn tự nhập. Những thứ quá may rủi hoặc hiếm (Fracturing Orb, Vaal Orb, fossil đặc biệt, Awakener's Orb, imprint của Bestiary) chỉ được giải thích hoặc chưa tính, trong Kho craft, không đưa vào lời khuyên. Chưa có Recombinator.

Cách tính, cách build và nguồn dữ liệu: xem [README tiếng Anh](README.md).

Mã nguồn: MIT. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
