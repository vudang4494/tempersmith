# Tempersmith

Trợ lý craft cho **Path of Exile 1 và 2** trên Windows. Đặt chuột lên món đồ, bấm Ctrl+C, bảng gợi ý hiện ngay cạnh chuột: nên thêm dòng nào tiếp, dùng orb, essence, omen hay xương Abyss, tỉ lệ ra bao nhiêu và tốn bao nhiêu. [English](README.md)

![Bảng gợi ý cạnh chuột](docs/overlay.png)

- **Tự điền cách lấp từng ô trống.** Mỗi prefix hoặc suffix còn trống ghi luôn bước nên làm ("Dòng 4: Preserved Jawbone", "Dòng 5: Exalted Orb") kèm tỉ lệ ra từng dòng hữu ích.
- **"Tôi muốn dòng này."** Chọn Máu, kháng, +level skill... rồi so mọi cách lấy: tỉ lệ mỗi lần, giá mỗi lần, trung bình tốn bao nhiêu, có thể mất dòng nào.
- **Biết lúc nào nên dừng.** So giữa làm tiếp, dừng lại và làm món mới, theo ngân sách của bạn.
- **Lập kế hoạch từ base trắng.** Chọn base, khi nào giữ hay bỏ món Magic, chi phí mô phỏng cho mọi class, kiểu damage, phòng thủ và vũ khí.
- **Giá hiện tại** của league Hardcore trade ở cả hai game, lấy từ poe.ninja, làm mới mỗi giờ và sửa tay được.
- Giao diện tiếng Việt và tiếng Anh.

![So mọi cách lấy một dòng](docs/item.png)

## Cài đặt

Tải `Tempersmith.exe` ở mục [Releases](../../releases) rồi chạy, không cần cài. Cần Windows 10 hoặc 11 có WebView2 (Windows 11 có sẵn; nếu thiếu, app mở bằng trình duyệt).

File chưa có chữ ký số nên SmartScreen có thể cảnh báo. Bạn có thể đối chiếu với `SHA256SUMS.txt` hoặc tự build. Mọi bản phát hành đều do GitHub Actions build từ chính repo này.

Đặt game ở chế độ *Windowed Fullscreen* để bảng nổi lên trên được. Bấm **Ctrl+Alt+C** thì game ghi thêm bậc và loại dòng, app đọc chính xác nhất.

## Chơi đúng luật

- Chỉ đọc clipboard **một lần cho mỗi lần bạn bấm Ctrl+C**, chỉ sau khi bạn bật, và chỉ dùng văn bản món đồ.
- Không gửi phím vào game, không đọc bộ nhớ, file hay màn hình của game.
- Mọi thứ chạy trên máy bạn. App chỉ tải từ GitHub: bảng giá khi bản đang có cũ hơn 3 giờ, và dữ liệu mod mới khi bạn bấm nút. poe.ninja yêu cầu app desktop không gọi API của họ từ máy người dùng, nên một tác vụ trong repo này lấy giá mỗi giờ một lần (`ci/prices.mjs`).

Grinding Gear Games không duyệt riêng công cụ nào và có thể đổi chính sách. Bạn tự chịu trách nhiệm khi dùng.

## Tỉ lệ chính xác tới đâu?

PoE1 dùng tỉ lệ thật trong game. PoE2 không công bố tỉ lệ, nên app dùng ước tính của cộng đồng; tổng pool khớp số đã công bố với giày Evasion và lệch dưới 1% với One Hand Mace. Vũ khí khác và đồ caster kém chắc hơn. Hãy tin thứ tự các cách làm hơn là con số lẻ.

Chưa tính: alloy, catalyst, recombinator, Fracturing Orb, Bloodvial (PoE2); fossil, Harvest, Eldritch, metamod, veiled, orb influence (PoE1).

Cách tính, cách build và nguồn dữ liệu: xem [README tiếng Anh](README.md).

Mã nguồn: MIT. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
