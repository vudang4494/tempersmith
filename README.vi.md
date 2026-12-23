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

PoE1 dùng tỉ lệ thật trong game. PoE2 không công bố tỉ lệ, nên app dùng ước tính của cộng đồng; tổng pool khớp số đã công bố với giày Evasion và lệch dưới 1% với One Hand Mace. Vũ khí khác và đồ caster kém chắc hơn. Hãy tin thứ tự các cách làm hơn là con số lẻ.

App chỉ gợi ý cách nào đang có giá Hardcore, hoặc giá bạn tự nhập. Những thứ quá may rủi hoặc hiếm (Bloodvial, Fracturing Orb, Vaal Orb, fossil đặc biệt, Awakener's Orb) chỉ được giải thích trong Kho craft, không đưa vào lời khuyên. Chưa có Recombinator.

Cách tính, cách build và nguồn dữ liệu: xem [README tiếng Anh](README.md).

Mã nguồn: MIT. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
