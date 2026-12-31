# Tempersmith

Lập kế hoạch nâng nhân vật và trợ lý craft cho **Path of Exile 1 và 2** Hardcore trên Windows. Dán nhân vật vào, app trả lời ba câu: cái gì sẽ giết bạn, chạy được map bậc nào, nên mua gì trước. Lúc chơi có một bảng nhỏ nổi trên game: việc nên làm, khu đang đứng nguy hiểm vì gì, điểm passive kế tiếp. Đặt chuột lên món đồ, bấm Ctrl+C, cạnh chuột hiện nên mặc hay bán, đáng bao nhiêu và craft thêm gì thì lời. [English](README.md)

![Nhân vật như trong game: đồ đang mặc, bình máu đầy tới đâu là an toàn tới đó, bên phải là việc nên làm](docs/character-vi.webp)

![Bảng nổi trên cửa sổ game, chụp trên Windows](docs/board-vi.webp)

![Rê chuột vào một việc: nhân vật đội thử mũ mới, bình máu dâng lên, damage đổi theo](docs/hover-vi.webp)

![Nhân vật đang lên level: boss act kế tiếp, chỗ sai của build, và cách vá rẻ nhất](docs/campaign.webp)

![Lần đầu mở: gõ tên account, dán mã hoặc xem thử nhân vật mẫu](docs/start.webp)

## Một nhân vật, một bảng

App có năm mục: Nhân vật, Craft, Giá, Chọn build, Path of Building. Mỗi trang chỉ có một chỗ.

- **Nhân vật đứng giữa**, đồ xếp như bảng đồ trong game. Bình máu đầy là đủ trâu cho bậc map hay boss act bạn đang nhắm. Số trong bình là chịu được mấy đòn.
- **Bấm vào gì thì chỉ hiện chuyện của thứ đó.** Bấm một món: nó có gì, nâng bằng cách nào, nên tìm món ra sao. Bấm một skill: đang gắn support nào, đổi cái nào mạnh hơn. Bấm bình máu: từng loại sát thương. Bấm bình mana: skill tốn bao nhiêu, bao lâu thì cạn. Không bấm gì thì bảng là việc nên làm.
- **Rê vào một việc là nhân vật mặc thử.** Món mới hiện ngay ở ô của nó, bình máu dâng lên, damage đổi theo. Bấm *Đã làm xong* thì mới tính là làm.
- **Số trên món đồ trùng với số trong danh sách**, nhìn là biết ô nào đáng lo.
- **Không có trang trống.** Đồ hiện ra ngay, kết quả hiện dần trong lúc app còn đang thử.

## Theo một build

![Build mẫu: chọn mốc level, bên phải là cách chơi, skill, đồ](docs/guide-vi.webp)

- **Một mã, đủ các mốc level.** Mã Path of Building có nhiều loadout thì app hiện dải level. Chọn mốc nào là ra đồ, gem, cây và lời hướng dẫn của mốc đó. App có sẵn build *Earthshatter Master at Arms* cho Hardcore.
- **Theo build.** Mở nhân vật của mình, app chỉ ra điểm passive, gem và món đồ còn thiếu so với build ở đúng level đó.
- **Cây đi từng bước.** Cây chiếm cả trang, mũi tên đưa tới điểm kế tiếp.
- **Đủ chỉ số mới tính.** Trang Đồ ghi cần bao nhiêu Strength, Dexterity, Intelligence, vì món nào, và món nào bỏ ra là thiếu. Weapon Set I, II, III xem riêng.
- **Tự viết lời hướng dẫn được.** Thêm thẻ `<Guide lang="vi" stage="Level 60">` vào file .xml của Path of Building. Path of Building bỏ qua thẻ này, app thì đọc.

## Tính thật trên nhân vật của bạn

![Mọi nhân vật của một account theo từng league, bấm một nút là lấy về](docs/account-vi.webp)

App chạy thẳng phần tính toán của Path of Building ([PoE1](https://github.com/PathOfBuildingCommunity/PathOfBuilding), [PoE2](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2)) trên đúng nhân vật đó, không qua bảng điểm tự chế.

- **Hiện mọi nhân vật theo tên account** (bản Windows). Gõ `Ten#1234` một lần: app mở trang hồ sơ công khai của bạn trên poe.ninja trong cửa sổ riêng rồi liệt kê từng nhân vật kèm league, có Hardcore hay không. Chọn một người, bấm *Copy PoB code* trên trang đó là xong. poe.ninja chưa biết account của bạn thì nối một lần ở đó.
- **Hoặc đưa build nào vào cũng được.** Dán mã Path of Building, kéo file .xml vào, hoặc (bản Windows) dán thẳng link pobb.in, maxroll, pob.codes, poedb, pastebin, rentry. Thêm bao nhiêu người cũng được, đổi tên, lưu cả danh sách ra file rồi nạp ở máy khác. Có hai nhân vật mẫu và một build mẫu để xem thử. Nhân vật chỉ nằm trên máy bạn.
- **Dán mã** từ Path of Building hoặc poe.ninja. App thử từ vài trăm tới hơn một nghìn thay đổi. PoE2: Quality, lỗ khảm, rune, soul core, idol, dòng khắc. PoE1: Quality, dòng bench cho mọi chỗ trống prefix và suffix, oil. Cả hai: catalyst, support gem, món mới.
- **Đường lên bậc 16.** Đầu trang nói thẳng loại damage nào giết bạn trước. Chọn mục tiêu thì danh sách thành danh sách mua cho mục tiêu ấy: bậc map nào cũng có giá, việc miễn phí như điểm passive còn trống đứng trước, vạch xanh cho biết tới đâu là sống được ở bậc nào. "Sống được" nghĩa là dưới 2% map Rare ngẫu nhiên của bậc đó có đòn boss giết bạn trong một phát, và app kiểm lại bằng cách cho nhân vật mặc cả bộ đi thử map ngẫu nhiên.
- **Dùng được từ act 1, không chỉ khi vào map.** Nhân vật còn đang lên level thì đường đi là các act phía trước: từng boss act kèm level khu, đã đủ trâu chưa, thiếu thì vá bằng cách nào rẻ nhất. Đòn lấy từ quái của đúng các khu đó, nên con Rare nào đánh đau hơn boss thì được gọi tên. Path of Building dùng đúng mức trừ kháng của act bạn đang ở, và mỗi chặng sau tính luôn phần kháng sẽ bị trừ thêm khi tới đó.
- **Học từ những gì xảy ra thật.** Bật đọc log thì app đếm bạn đã chạy bao nhiêu map ở từng bậc, và nhắc khi bạn cứ chạy cao hơn sức nhân vật. Chết thì app cho biết lúc đó thiếu gì ở khu ấy. Nếu app từng xếp khu đó là đủ trâu, từ đó nó đòi cao hơn 15%.
- **Vài giây là có câu trả lời đầu tiên.** Một bảng học từ 28 build khác hẳn nhau của mỗi game (`ci/make-prior.mjs`) quyết định thử món nào trước. Khoảng 170 lượt thử đầu đã có phần lớn việc đáng làm nhất; phần còn lại vẫn được thử sau. Đã tính một lần thì app nhớ, nên lần sau mở lại hay có giá mới chỉ phải tính lại tiền.
- **Kéo ngân sách.** Muốn bắt đầu từ số tiền thì app đưa ra bộ việc đáng nhất với số tiền đó theo giá Hardcore hiện tại, xếp thứ tự, ghi rõ mỗi việc thêm được gì. Kháng chỉ tính tới trần, Mana chỉ tính tới mức nó đỡ được damage. Kế hoạch không bao giờ làm thủng kháng, thiếu chỉ số, mất Spirit, tắt aura hay chạy chậm đi.
- **Không tính lời ảo.** Mã từ poe.ninja luôn giả định địch đang chảy máu, cháy, bị chill. Dòng nào chỉ có tác dụng lúc đó, hoặc "recently", thì không được cộng vào và được ghi rõ.
- **Giữ hay thay.** Từng ô đồ: ba dòng nào thật sự hơn món đang mặc, tự craft trung bình hết bao nhiêu. Nút *Tìm món hơn món đang mặc* mở trang trade với tới 24 dòng, mỗi dòng có điểm riêng theo mức nó giúp nhân vật này, trong tầm tiền của bạn, món giúp nhiều nhất đứng đầu. Món kém hơn món đang mặc thì không hiện.
- **+Level skill.** Thêm một level skill đáng bao nhiêu với đúng nhân vật này, ô nào còn lên được, craft dòng đó hết bao nhiêu, kèm nút tìm mua. Ô nào không bao giờ ra dòng này thì nói rõ.
- **Con Rare nào thì đừng lao vào (PoE2).** Đếm dòng "Extra … Damage" trên đầu con Rare: app nói nhân vật này chịu được tối đa mấy dòng ở bậc map đang nhắm, trước và sau khi mua đồ.
- **Cây passive.** Cây do chính hàm vẽ của Path of Building vẽ ra, bằng hình gốc của game. Rê chuột vào điểm nào là đọc được dòng của nó và biết nó đáng bao nhiêu trên nhân vật của bạn; tìm được theo tên hoặc chỉ số. App chỉ ra bỏ điểm nào lấy điểm nào theo từng bước, điểm còn trống nên dùng vào đâu, ghép cả hai việc trong một bộ, lên level thì lấy gì. Hồi máu, Mana còn trống và phần chống hiệu ứng xấu được giữ lại. Mã của mùa cũ được chuyển sang cây mới, app báo mất bao nhiêu điểm.
- **Đồ Unique.** Mọi món đang có người bán ở Hardcore được mặc hẳn vào nhân vật trong Path of Building, tính cả skill món đó cho, kèm giá. Món tốt được đưa vào kế hoạch ngân sách cùng với craft và gem. Thay món đang cắm bộ 6 link thì giá gồm luôn tiền lên link. Món làm thiếu kháng, có dòng tự hại, không có lỗ gem hay ép gem thành trap, totem thì để riêng và nói rõ lý do. Bản Foulborn của PoE1 được thử với đúng những dòng đang rao bán, jewel Unique được cắm thử vào ổ đang mở, món có hàng trăm bản (Replica Dragonfang's Flight, Prism of Belief) thì thử bản của đúng skill bạn dùng.
- **Chỉ những gì có trong phiên bản này.** App không bao giờ gợi ý một món với chỉ số cũ, hay món đã ngừng rớt. *Kho Unique của mùa* là kho hình: món nào mới, món nào vừa đổi chỉ số (số cũ gạch ngang cạnh số mới), món nào đang có người bán, món nào đã bỏ, bấm một cái là mặc thử lên nhân vật. Mã bạn dán có món của phiên bản cũ thì app gọi tên món đó và các dòng đã lỗi thời.
- **Nên mặc hay không.** Copy một món bất kỳ: damage và độ trâu đổi bao nhiêu, tụt kháng gì, giá rao có đáng hơn tiêu vào việc khác không.
- **Lời khuyên craft theo cùng số đó.** Dòng nào đáng là do Path of Building đo trên nhân vật của bạn. Trên 6 nhân vật Hardcore, bộ 4 dòng chọn theo cách này đạt 95% lợi ích có thể có, bảng điểm chung chỉ đạt 84%.

Đã kiểm: 1.440 con số trên 10 nhân vật Hardcore của cả hai game giống hệt bản gốc. Path of Building không tính được mọi thứ (ví dụ damage của Demon Magus và Spectre), chỗ nào như vậy app ghi rõ. Timeless Jewel chưa được đưa vào.

![Cây passive do Path of Building vẽ, điểm nên lấy được khoanh sáng](docs/tree.webp)

![Đồ Unique đang bán ở Hardcore, xếp theo lợi ích trên đúng nhân vật này](docs/uniques.webp)

![Mọi Unique của mùa: các món vừa đổi ở 3.30, chỉ số cũ và mới đứng cạnh nhau](docs/library.webp)

**Tự cập nhật.** Sáu giờ một lần, hệ thống xem hai kho Path of Building có bản phát hành mới không. Có thì dựng lại bộ máy, cây, mod, gem, quái từ mã gốc, tính số chuẩn bằng bản gốc, mọi test đạt mới đăng. App tự tải gói đó, kiểm SHA-256 rồi dùng luôn, không phải cài lại.

## Trọn bộ Path of Building trong app

![Giao diện gốc của Path of Building chạy trong app, bên phải là bảng kiểm build](docs/pob-vi.webp)

Bấm *Path of Building* ở thanh trên là ra đúng giao diện gốc: cây passive, Skills, Items, Calcs, Configuration, Party, Compare, Import/Export, đủ cả hai game. Đây là chương trình thật chạy trong app, nên số nào, nút nào cũng như bạn vẫn quen.

Nằm trong app thì có thêm:

- **Kiểm build.** Bạn sửa tới đâu, app đọc tới đó và chỉ ra chỗ sai, chỗ phí: thiếu chỉ số để mặc đồ, Mana cạn sau mấy giây, dùng quá Spirit, support không ăn hay làm giảm damage, điểm passive, weapon set và Ascendancy chưa cộng, ô rune và ô jewel trống, hai dòng không bao giờ ra cùng một món, và con số damage đang dựa bao nhiêu vào các ô tick ở Configuration. Trang nhân vật cũng có danh sách này.
- **Copy món đồ trong game** lúc đang mở trang này là món đó vào thẳng tab Items, so với món đang mặc. Một nút xem giá và cách craft.
- **Giá Hardcore** hiện ngay trong bảng thông tin của từng món Unique.
- **Bấm Save là lưu về nhân vật**: kế hoạch nâng đồ, trang Map và bảng cạnh game dùng luôn build mới.
- **Đưa vào game** ghi file cho Build Planner của Path of Exile 2, đủ mọi loadout, có ghi chú weapon set và lựa chọn Ascendancy.
- **Dùng chung thư mục build** với Path of Building trên máy nếu bạn đã cài. Cài đặt của nó thì không bị đụng tới.

App không đăng nhập GGG thay bạn và không gọi trang trade; nút trade mở sẵn tìm kiếm trong trình duyệt.

## Map này vào được không?

Bấm Ctrl+C trên map (PoE1) hay waystone (PoE2). Mọi mod của nó được đưa vào Path of Building trên đúng nhân vật của bạn, rồi bảng cạnh chuột trả lời "Vào được", "Vào được, nhưng cẩn thận" hay "Đừng vào", kèm lý do từng mod.

![Waystone vừa copy: kết luận, từng mod ảnh hưởng ra sao, và chuỗi tìm kiếm cho stash](docs/map.webp)

![Tỉ lệ map Rare vào được ở từng bậc, trên đúng nhân vật này](docs/tiers.webp)

- **Nên chạy bậc nào?** App rút vài trăm map Rare ngẫu nhiên đúng luật của game (trọng số mod, nhóm mod, mỗi loại orb ra mấy mod), cho nhân vật của bạn đi thử, rồi hiện cho cả 16 bậc: bao nhiêu phần vào được, phải cẩn thận, đừng vào, trước và sau khi lọc bằng chuỗi tìm kiếm.
- **Ngân sách tính bằng map.** Cạnh kế hoạch đồ có dòng kiểu "Đừng vào: đang 13%, tiêu 79 Chaos thì còn 8%".
- **Chấm theo nhân vật của bạn.** Mọi mod map ở bậc bạn chạy được thử từng cái rồi xếp hạng. "Không hút được máu" có thể vô hại với bạn mà chết người với người khác.
- **Chuỗi tìm kiếm cho stash.** Bấm một nút là có chuỗi tối đa 250 ký tự: dán vào ô tìm kiếm thì chỉ map chạy được sáng lên, hoặc chỉ map nguy hiểm. Chuỗi không bắt nhầm mod khác.
- **Nâng gì thì chạy được.** App thử từng món trong kế hoạch đồ ngay trong map đó, chọn bộ rẻ nhất đủ dùng, hoặc nói thẳng là đồ không cứu được.
- **Không đoán bừa.** Map chưa giám định, map Unique thì ghi "Chưa chấm được". Map có ảnh hưởng Shaper, Elder, boss Guardian, bậc 17, Blighted, waystone Delirious của PoE2 hay dòng app chưa biết thì không bao giờ báo "Vào được" trơn. Chịu dưới 1.2 đòn trung bình là "Đừng vào", vì damage quái dao động 20%.

Đòn của boss là số trung bình Path of Building ước lượng. Combo nhiều đòn, mod riêng của quái Rare và đòn báo trước của boss cuối không nằm trong đó. Thứ không tính được (quả cầu Volatile, tầm nhìn hẹp) được chấm tay và có ghi rõ.

## Cạnh game

**Với Path of Exile 2, phần dẫn đường nằm ngay trong game.** App ghi việc kế tiếp của bạn vào Build Planner có sẵn của game, đúng định dạng GGG [công bố](https://www.pathofexile.com/developer/docs/game). Bấm **P**, bấm *Build Planner* ở góc trái trên, chọn *Tempersmith*. Làm một lần, từ đó:

- **Điểm nên bấm sáng ngay trên cây passive thật.** Điểm lấy được lúc này hiện trước; điểm sau tự hiện khi bạn tới level đó, kể cả lúc app đang tắt. Rê chuột lên điểm để biết nó là điểm thứ mấy và dẫn tới đâu.
- **Cửa sổ Gemcutting đánh dấu gem và support nên cắt**, gồm cả support đổi vào thì mạnh hơn trên nhân vật của bạn.
- **Ô đồ có ghi chú** dòng nên tìm và ô nào nên đổi trước.

**Sắp chơi nhân vật mới?** Vào *Chọn build*, chọn một build rồi bấm **Chơi build này từ level 1**. App xếp cả cây từ chỗ xuất phát của class tới build hoàn chỉnh, mỗi level một bước, rồi đưa vào game: điểm nào ở level nào, điểm nào phải bỏ khi sang mốc sau, gem nào cắt được từ level nào, support bậc thấp dùng tạm, và skill để đánh khi chưa cắt được skill chính. F4 hiện đúng việc của level bạn đang đứng. Sau này nhập nhân vật vào thì nó vẫn theo build đó.

File nằm ở `Documents\My Games\Path of Exile 2\BuildPlanner\Tempersmith.build`. App không đụng file nào khác ở đó, tắt phần này thì app xoá file.

**Mọi thứ khác gom vào một danh sách ngắn.** Ở mép cửa sổ game có một thẻ nhỏ. Bấm vào thẻ hoặc bấm **F4**: tối đa sáu dòng, gấp nhất đứng đầu, mỗi dòng một nút. Bấm vào dòng thì xem chi tiết. Game vẫn giữ bàn phím và chuột. Kéo thẻ sang mép nào cũng được, thẻ chỉ hiện khi game đang ở trước mặt.

- **Lên level**: một dòng báo tên điểm nên lấy. Điểm của level trước được coi là đã bấm, không phải đánh dấu gì. Bấm khác đi thì chỉnh lại số điểm đang trống.
- **Vào khu mới**: báo nếu khu đó dễ giết bạn, hoặc nếu ở đó có phần thưởng vĩnh viễn của campaign (+30 Spirit, +10% kháng, điểm passive). Phần nào lần nhập gần nhất chưa có cũng được liệt kê.
- **Về town lúc đang lên level**: một nút chép chuỗi, dán vào ô tìm của vendor thì món tốt sáng lên.
- **Ctrl+C lên món đồ**: cạnh chuột hiện mặc, bán hay craft. Bấm *Tôi đã mặc món này* là nhân vật trong app đổi theo ngay.

![Bảng nổi: việc nên làm lúc này, rồi chi tiết điểm passive, đồ, gem, khu](docs/board-tabs-vi.webp)

Bảng tự theo game đang mở, PoE1 hay PoE2, và lấy đúng nhân vật bạn chơi ở game đó.

## Món vừa nhặt đáng bao nhiêu?

<img src="docs/panel-vi.webp" width="460" align="right" alt="Nhặt được một cây sceptre: bán tối đa bao nhiêu, nên thử một phát gì, mấy lần thì trúng và khi nào mới có lời">

Bấm **Ctrl+C** lên món đồ trong game. Thẻ trả lời bằng một câu, món nào cũng cùng một bố cục:

- **Câu trả lời** nằm trên cùng: *Mặc vào*, *Bán*, *Craft thử rồi bán*, *Giám định đã*, *Bỏ đi*. Con số bên cạnh là món đó bán được tối đa bao nhiêu.
- **Ba cửa** ở dưới: *Mặc*, *Bán*, *Craft*. Cửa nên chọn mở sẵn, bấm cửa khác để xem vì sao nó thua.
  - *Mặc* so với món đang mặc: damage, độ trâu, kháng nào tụt dưới mức tối đa.
  - *Bán* nói người mua trả tiền vì dòng nào, và mở được trang giá đang rao.
  - *Craft* chỉ đúng một cách: dùng gì, mấy lần thì trúng ("khoảng 4 trên 10 lần"), trượt mất gì, và món trúng phải bán đắt hơn bao nhiêu thì mới có lời. Bấm một cái là mở giá đang rao của món trúng để tự so.
- **Phần còn lại gấp gọn** trong *Xem từng dòng trên món*.

Unique, orb, rune, essence và support Lineage hiện ngay giá Hardcore, nhân theo số lượng đang cầm, kèm giá 14 ngày qua nếu GGG có công bố. Unique chưa giám định thì liệt kê các món có thể ra.

Với đồ Magic và Rare, con số là tiền trung bình phải bỏ ra để craft lại đúng các dòng tốt đó: đó là mức trần, không phải giá bán, vì ít ai trả đắt hơn tiền tự craft. App không hứa tiền lời khi craft, vì món trúng bán được bao nhiêu thì chỉ người mua biết. Món app chưa tính được (đồ influence, cluster jewel, dòng mà orb thường không ra) thì ghi rõ là chưa biết giá, không gọi là đồ bỏ. **Xem giá đang rao** mở trang trade thật trong một cửa sổ cạnh game; app không đọc trang này.

<br clear="right">

## Loot dưới đất: món nào đáng nhặt?

![Giá hiện cạnh từng nhãn loot, ngay trên màn hình game](docs/loot-vi.webp)

*Cảnh tự vẽ để minh hoạ, không phải ảnh chụp trong game.*

Đứng trước đống loot rồi bấm **F3**. App chụp cửa sổ game đúng một lần, đọc tên từng món và ghi giá ngay cạnh nhãn, đè lên game. Món từ 1 Divine trở lên được khoanh sáng. Bạn di chuyển là giá biến mất, không thì tự ẩn sau 7 giây.

- **Mọi món có giá**: orb, rune, essence, omen, splinter, uncut gem, Unique. Cả chồng thì nhân lên: "12x Exalted Orb" ghi giá của 12 viên.
- **Unique chưa giám định** chỉ cho biết base, nên app ghi khoảng giá của những món nó có thể là: Heavy Belt ghi "4 Exalted đến 106 Divine, 1 trong 3 Unique".
- **Dùng được với loot filter của bạn**, không có filter cũng được. Chuột và phím đi xuyên qua, xuống thẳng game.
- **Không đoán bừa.** Tên món là danh sách cố định và game luôn viết bằng một phông, nên app so hình cả cái tên thay vì nhận dạng chữ chung chung. Bảy ảnh chụp game thật dùng lúc làm có 69 nhãn đã biết tên: app đọc đúng 65, không sai cái nào. Bốn cái bỏ qua là ba biển Stash, Waypoint và một cây Staff thường. Chữ quá nhỏ hay quá mờ thì để trống.
- **Thử không cần mở game**: dán ảnh chụp màn hình ở trang *Cạnh game*, bản web cũng được.

Mặc định là tắt, bật ở trang *Cạnh game* hoặc ngay trên bảng nổi. Chỉ đọc được khi game để tiếng Anh. Đồ Rare và Magic không có giá ở đây: đặt chuột lên rồi bấm Ctrl+C. Giá lấy từ chợ Hardcore.

## Sàn giá: đổi lấy orb nào thì được giá hơn?

GGG công bố mỗi giờ một file ghi mọi lần đổi trên Currency Exchange, ai cũng đọc được. App đọc thẳng file đó, nên giá orb, omen, essence, rune, gem lúc nào cũng mới trong khoảng một giờ và là giá người ta đã đổi thật, không phải giá rao.

![Sàn giá: món nào bán lấy orb khác thì được nhiều hơn, cách đặt lệnh, và lịch sử giá](docs/market-vi.webp)

- **Bán lấy orb nào.** Cùng một món mà bán lấy Divine hay lấy Exalted có thể chênh nhau vài chục phần trăm, vì phần lớn mọi người chỉ bán theo một cách. App so từng cách theo giao dịch thật trong 24 giờ, ghi luôn cách đặt lệnh, mỗi ngày bán được mấy cái và đang có bao nhiêu cái xếp hàng.
- **Đã thử lại trên giao dịch thật.** Đứng ở từng giờ từ 18/12 tới 25/12/2026 ở Hardcore PoE2, chỉ nhìn dữ liệu trước đó: 6 giờ sau, lời khuyên bán vẫn đúng 86 tới 90%, lời khuyên mua đúng 76 tới 91%. Chạy lại được bằng `node ci/market.mjs check`. Kiểu đổi ít người dùng thì xếp riêng vào mục *Thả câu*.
- **Đang lên, đang xuống.** So với 3 ngày trước, tính bằng Divine để không lẫn phần Exalted mất giá. Món nào cũng có đường giá từng ngày.
- **Có mặt ở mọi chỗ cần.** Ctrl+C lên một chồng rune thì cạnh chuột ghi luôn nên bán lấy gì. Bảng cạnh game có mấy món đáng bán nhất lúc này. Trang Nguyên liệu ghi thứ nào mua bằng orb khác thì rẻ hơn.

Chợ Hardcore mỏng: món ít người đổi thì giá nhảy mạnh, và mỗi lần đổi còn tốn Gold mà app chưa trừ. PoE1 Hardcore hiện quá ít giao dịch nên hiếm khi có lời khuyên đổi orb.

## Trong game

![Món đồ được vẽ như lưỡi kiếm: đốt vàng là dòng tốt, đốt nung đỏ là việc cần làm ngay](docs/item.webp)

- **Từng dòng một.** Dòng 3 dùng Greater Essence of Grounding vì nhân vật này đang yếu Sét, dòng 4 dùng Exalted Orb hoặc Preserved Rib, kèm tỉ lệ ra từng dòng hữu ích.
- **"Tôi muốn dòng này."** Chọn Life, kháng hay +level skill, app liệt kê mọi cách đáng làm, cách tốt nhất đứng đầu.
- **Nói rõ vì sao.** Mỗi bước có lý do, nơi lấy nguyên liệu, chi phí cả lộ trình và phải làm gì nếu trượt.
- **Biết lúc nào nên dừng.** So giữa làm tiếp, dừng lại và làm món mới theo ngân sách, có mô phỏng để kiểm lại.
- **Theo đúng nhân vật.** Class, level, kiểu damage, món đang mặc và loại sát thương dễ giết bạn nhất.
- **Kế hoạch từ base trắng** cho mọi ô đồ.
- **Giá Hardcore trade** của cả hai game, orb và nguyên liệu lấy từ số liệu Currency Exchange GGG công bố mỗi giờ, Unique lấy từ poe.ninja, sửa tay được.
- Tiếng Việt và tiếng Anh.

![Nguyên liệu: nguyên liệu theo trạng thái món đồ, kèm tác dụng trên đúng loại đồ của bạn](docs/materials.webp)

## Lò rèn: craft thử trước, tốn tiền sau

![Cái đe: món đang rèn ở giữa, nguyên liệu bên trái kèm lời chấm, sổ chi phí và may rủi bên phải](docs/forge.webp)

- **Đánh từng nhát với tỉ lệ thật.** Chọn loại đồ và 1 đến 3 dòng, bấm phím cách để đập, hoặc cho app tự rèn tới xong.
- **Mỗi nguyên liệu đều được chấm.** Cái nào rẻ nhất lúc này, cái nào phí bao nhiêu nếu dùng.
- **Biết mình đang may hay xui.** Số tiền đã tiêu được đặt lên biểu đồ của 800 lần làm thử cùng món đó.
- **Rèn tiếp món thật.** Copy món trong game, bấm "Đánh thử nhát kế tiếp": đe bắt đầu từ đúng món đó.
- **Mua hay craft?** App nói giá trần nên trả, rồi mở trang trade của GGG với sẵn các dòng và mức tối thiểu.

## Công thức rẻ nhất, tự giải ra

![Công thức theo thứ tự, giá theo từng item level, và chi phí của các cách khác](docs/force.png)

- App ghép mọi thao tác craft của game đó lại rồi giải ra cách rẻ nhất từ base trắng, **thử trên mọi item level**. Chọn sai item level có thể đắt gấp đôi.
- **PoE1:** Alteration, Regal, Exalted, Annulment, fossil, Essence, Harvest (kể cả "add a new X modifier"), và các metamod ở bench với đúng giới hạn ba dòng craft.
- **PoE2:** Transmutation tới Exalted ba bậc, Omen chọn bên, Essence, xương Abyss, Annulment, Chaos và Forgemark.
- **Theo dõi khi craft.** Copy món đang làm: bảng cạnh chuột nói đúng bước kế tiếp, còn tốn khoảng bao nhiêu, và món dở dang đó đang đáng giá bao nhiêu.
- **Cặp không thể có thì báo ngay.** Hai dòng cùng nhóm mod không bao giờ nằm chung một món.

Con số được đối chứng bằng cách craft thử từng dòng mod thật (`web/craft.js`, viết tách khỏi bộ giải): các phép thử đặt trước lệch tối đa 6% hoặc trong sai số, 137 bộ dòng ngẫu nhiên không bộ nào lệch quá sai số thống kê.

## Kèo: máy tự săn

- **Nên craft gì trước.** Dành cho nhân vật không có mã Path of Building: máy thử mọi bộ 2 và 3 dòng hợp nhân vật trên từng ô đồ, giải ra giá, rồi xếp theo điểm được trên mỗi đồng. Có mã thì trang Nhân vật trả lời bằng số tính thật.
- **Harvest chắc 100% (PoE1).** Quét mọi loại đồ, mọi loại craft và mọi cách bịt chỗ trống để tìm lúc pool chỉ còn một dòng. Ví dụ +1 mọi Lightning Skill Gem trên Amulet.
- **Omen chắc ăn (PoE2).** Omen vị chúa cộng omen chọn bên: những tổ hợp chỉ còn một hoặc hai dòng.
- **Đổi 3 lấy 1 (PoE2).** So giá hai bên của Forgemaster's Bench theo giá Hardcore và số lượng giao dịch, để biết chỗ nào có lãi thật và chỗ nào nên mua thẳng.

![Harvest chắc 100%: tỉ lệ, điều kiện và giá](docs/harvest.webp)

## Forgemark

![Từng dòng của món đồ và dấu đặt lên nó: nâng bậc, đổi, hay giữ](docs/forgemark.png)

- **Chọn dấu cho từng dòng**: giữ, nâng bậc (Sanguar), đổi (ba bậc vật liệu) hoặc Bloodvial. App đề xuất sẵn một bộ, kèm tỉ lệ, chi phí và điểm trước sau. Bạn đổi gì cũng được, app tính lại ngay.
- **Đúng thứ tự.** Mỗi món chỉ rèn được một lần nên phải lấp chỗ trống trước. Đồ Magic và dòng Desecrated cũng đánh dấu được.
- **"Tôi có".** Mua dấu ở chợ thường tốn hơn phần được, còn nhặt được sẵn thì rất đáng dùng. Bấm một cái để app biết bạn có gì, cả lộ trình được tính lại.
- **Nâng bậc vượt giới hạn item level.** +2 Minion Skills trên sceptre item level 30 thành +3, mặc được từ level 21 thay vì 44. Quy luật level (dòng được nâng chỉ tính nửa level) rút ra từ 4 món thật, GGG chưa ghi ở đâu.
- **So với mọi cách khác.** Mỗi món đều có bảng tất cả cách craft: ra gì, giá bao nhiêu, vì sao không chọn.

## Mẹo, đã kiểm

![Mẹo của streamer kèm kết luận, bằng chứng và số liệu](docs/tricks.webp)

Lời trong clip chỉ là giả thuyết. Mỗi mẹo được tính lại bằng dữ liệu game và giá Hardcore hiện tại, rồi mới kết luận: đúng, nói quá, tuỳ lúc, hoặc hết tác dụng.

## Nhân vật này dễ chết vì gì?

![Trang Sống sót: đòn to nhất chịu được của từng loại sát thương, so với boss và quái ở đúng khu đang đứng](docs/survival.webp)

- **Đòn to nhất bạn chịu được** của từng loại sát thương, đặt cạnh đòn của boss và quái Rare **ở đúng khu bạn đang đứng**. Dữ liệu của hơn 300 khu PoE2 và 700 khu PoE1.
- **Mọi lời khuyên craft đều theo chỗ yếu nhất.** Copy một món đồ là thấy "Chịu đòn: Sét +55%, Lửa −15%" so với món đang mặc.
- **Tự nhận khu và level** từ file log của game, nếu bạn bật. Vào khu nguy hiểm thì cảnh báo hiện vài giây ở mép màn hình, cùng số với trang Nhân vật.
- **Mất máu từ từ.** Mỗi giây bạn tự hồi bao nhiêu, bị boss đánh chảy máu thì mất thêm bao nhiêu trong 5 giây, và mặt đất xấu cỡ nào thì còn đứng được.
- **Chết vì gì?** Chết xong app hỏi: một đòn, nhiều đòn liên tiếp, mất máu từ từ, hay bấm nhầm. Chỉ chết vì một đòn mới khiến app đòi trâu hơn, còn lại là cách chữa đúng kiểu chết đó.
- **Nhập cả nhân vật bằng một lần dán** mã Path of Building: level, chỉ số, đồ đang mặc, bộ gem.

Đòn boss là mức trung bình do Path of Building ước tính. Chưa tính chí mạng, modifier của bản đồ và của quái, nên đừng coi con số nào ở đây là lời hứa an toàn.

## Gem nào hợp, gem nào vô ích?

![Bộ Demon Magus: Remnant Resonance không tác dụng lên gem nào trong bộ, app nói rõ](docs/gems.webp)

- **Mọi support gắn được** cho một skill, giải thích bằng tiếng Việt, xếp theo mức tăng damage. Không còn sợ quên gem nào.
- **Chỉ ra gem gắn vào cũng như không**, kèm lý do: sai loại damage, tắt mất Infusion, cần Charge mà không ai tạo.
- **Bộ gem của bạn.** Gồm cả Meta gem như Demon Magus: support nào chạm tới skill nào, ai tạo và ai dùng Infusion, ô trống nên gắn gì.
- **Trong game:** đặt chuột lên gem rồi bấm Ctrl+C. Với Uncut Support Gem, app nói nên cắt ra support nào.

Con số × là ước tính, tính khi bạn đã có đồ và passive bình thường. Nó dùng để so các support với nhau, không phải DPS thật.

## Cài đặt

Tải `Tempersmith.exe` ở mục [Releases](../../releases) rồi chạy, không cần cài. Cần Windows 10 hoặc 11 có WebView2 (Windows 11 có sẵn; nếu thiếu, app mở bằng trình duyệt).

File chưa có chữ ký số nên SmartScreen có thể cảnh báo. Bạn có thể đối chiếu với `SHA256SUMS.txt` hoặc tự build. Mọi bản phát hành đều do GitHub Actions build từ chính repo này.

**Lên bản mới.** Từ 0.27.0 app tự lên bản: kiểm lúc mở app và mỗi nửa giờ, tải ngầm bản mới, kiểm SHA-256, chạy thử một lần cho chắc rồi thay file chương trình. Lần mở app tới là bản mới, hoặc bấm *Mở lại* ở thanh trên. App không tự đóng lúc bạn đang chơi, nhân vật vẫn còn nguyên. Tắt được ở trang *Cài đặt*. Bản 0.26.0 trở về trước cần tải tay một lần cuối.

Đặt game ở chế độ *Windowed Fullscreen* để bảng cạnh game và bảng cạnh chuột nổi lên trên được. Bấm **Ctrl+Alt+C** thì game ghi thêm bậc và loại dòng, app đọc chính xác nhất.

## Chơi đúng luật

- Chỉ đọc clipboard **một lần cho mỗi lần bạn bấm Ctrl+C**, chỉ sau khi bạn bật, và chỉ dùng văn bản món đồ.
- Không gửi phím vào game, không đọc bộ nhớ của game.
- Chụp cửa sổ game **một lần cho mỗi lần bạn bấm phím xem giá loot** (F3), chỉ sau khi bạn bật tính năng này, để đọc tên món. Ảnh nằm trong bộ nhớ máy bạn, đọc xong là xoá, không lưu và không gửi đi đâu. App không tự chụp theo giờ hay khi bạn không bấm, đúng như [quy định của GGG](https://www.pathofexile.com/developer/docs#policy).
- Lúc giá đang hiện, app xem nút chuột hoặc phím di chuyển (WASD, mũi tên) có đang được bấm không, để giá không nằm sai chỗ khi bạn đi.
- Để đặt bảng đúng chỗ, app hỏi Windows cửa sổ nào đang ở trước mặt và nằm ở đâu, nhận game theo tên cửa sổ. App xem phím mở bảng (F4) có đang được bấm không, chỉ khi game ở trước mặt. Bạn bấm vào bảng xong thì app trả bàn phím lại cho game.
- Chỉ ghi clipboard khi bạn bấm nút *Chép*.
- Nếu bạn bật "Tự nhận khu và level", app đọc file log `Client.txt` mà game tự ghi và chỉ lấy ba thứ: vào khu nào, lên level mấy, lúc chết. Từ đó app đếm số map theo bậc cho từng nhân vật. Các dòng khác, kể cả chat, bị bỏ qua. Mặc định là tắt.
- Danh sách theo account: app mở đúng trang của poe.ninja trong một cửa sổ bạn nhìn thấy và chỉ đọc bảng nhân vật đang hiện ở đó. App không gọi API của poe.ninja, không bấm gì trên trang, không thấy mật khẩu. Clipboard chỉ được đọc khi cửa sổ đó đang ở trước mặt và bạn vừa chép một mã Path of Building.
- Nút tìm trên trang trade chỉ mở trang trade thật với đường link đã điền sẵn, trong cửa sổ cạnh game hoặc bằng trình duyệt. App không gọi API của trang trade và không đọc trang đó. Điều khoản của GGG không cho dùng các cổng không có trong tài liệu, nên bảng không tự hiện giá người ta đang rao.
- Mọi thứ chạy trên máy bạn. App tải từ GitHub: bảng giá Unique, bản gom sẵn 48 giờ của Currency Exchange, kho build, dữ liệu mod mới. Những giờ còn thiếu của Currency Exchange thì đọc thẳng file công khai của GGG ([tài liệu](https://www.pathofexile.com/developer/docs/reference#currencyexchange)): mỗi giờ một file, tối đa 24 file một lần, có ghi rõ tên app. poe.ninja yêu cầu app desktop không gọi API của họ từ máy người dùng, nên một tác vụ trong repo này lấy giá mỗi giờ một lần (`ci/prices.mjs`).

Grinding Gear Games không duyệt riêng công cụ nào và có thể đổi chính sách. Bạn tự chịu trách nhiệm khi dùng.

## Tỉ lệ chính xác tới đâu?

PoE1 dùng tỉ lệ thật trong game, kể cả hệ số một nửa cho dòng Attack trên wand, sceptre, rune dagger và staff caster. Nhóm mod (dòng nào không đi chung được với dòng nào) lấy theo poedb và poe2db cho cả hai game. PoE2 không công bố tỉ lệ, nên app dùng ước tính của cộng đồng; tổng pool khớp số đã công bố với giày Evasion và lệch dưới 1% với One Hand Mace. Vũ khí khác và đồ caster kém chắc hơn. Hãy tin thứ tự các cách làm hơn là con số lẻ.

App chỉ gợi ý cách nào đang có giá Hardcore, hoặc giá bạn tự nhập. Những thứ quá may rủi hoặc hiếm (Fracturing Orb, Vaal Orb, fossil đặc biệt, Awakener's Orb, imprint của Bestiary) chỉ được giải thích hoặc chưa tính, trong Kho craft, không đưa vào lời khuyên. Chưa có Recombinator.

Cách tính, cách build và nguồn dữ liệu: xem [README tiếng Anh](README.md).

Hình đồ, orb, rune, gem, map và tranh skill thuộc Grinding Gear Games, lấy từ dữ liệu game do [RePoE](https://github.com/repoe-fork/repoe-fork.github.io) xuất ra; xem `web/art/README.txt`.

Mã nguồn: MIT. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
