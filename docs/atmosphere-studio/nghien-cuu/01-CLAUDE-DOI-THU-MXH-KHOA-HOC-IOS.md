# 01 — Nghiên cứu: Đối thủ, Mạng xã hội, Khoa học, iOS, Nguồn asset

> Ngày tra cứu: 2026-11-27. Người làm: Claude (kênh web search + fetch).
> Phạm vi: Atmosphere Studio của IceElse (Bản 0 + 4 không gian: Phonk, Chill Lofi, Brainwave & noise, Ocean & wind).
> Quy ước: mọi nhận định đều kèm URL nguồn. Mục nào không kiểm chứng được ghi rõ **"chưa xác nhận"**.
> Ghi chú về trích dẫn: ý kiến người dùng được **diễn giải lại** kèm link gốc (chỉ giữ 1 câu nguyên văn ngắn) để tránh chép lại nội dung có bản quyền.

## Giới hạn của đợt tra cứu này (đọc trước)

1. **Reddit không truy cập được.** `reddit.com` chặn crawler của công cụ search, `old.reddit.com` không fetch được, trình duyệt nội bộ cũng từ chối. Vì vậy **không có trích dẫn Reddit trực tiếp nào** trong tài liệu này; toàn bộ phần "Reddit nói gì" là **chưa xác nhận**. Thay thế bằng Hacker News (lấy qua Algolia API), Trustpilot, App Store / Chrome Web Store review, Product Hunt, WebKit Bugzilla.
2. Một số trang trả lỗi khi fetch (Chosic 403, Uppbeat license 429, dbushell.com 403, Last.fm 402, docs Monkeytype 410, repo `Vexcited/lofi.co` 404) — các ý lấy từ đó chỉ dựa trên snippet kết quả tìm kiếm và được đánh dấu.
3. Không tìm thấy bằng chứng trực tiếp về lag/nóng máy của LifeAt, Flocus, StudyTogether — đánh dấu chưa xác nhận, không suy diễn.

---

## A. Teardown đối thủ + kênh xã hội

### A1. Bảng tóm tắt

| Sản phẩm | Nền (background) | Trộn âm thanh | Paywall / giá | Ghi chú perf / phàn nàn | Nguồn |
|---|---|---|---|---|---|
| **lofi.co** | Scene tương tác (chi tiết kỹ thuật video/gif: chưa xác nhận) | Lofi + ambient + Pomodoro | Đã **đóng cửa 22/05/2024**, xoá dữ liệu người dùng; hiện trang chủ chỉ còn banner dẫn sang bản chạy trong Discord | Bên thứ ba (Lofizen) kể: app không được cập nhật >1 năm rồi đóng đột ngột; Discord mua lại và biến thành mini-app, mất trải nghiệm tối giản | https://lofi.co/updates/ · https://lofi.co · https://www.lofizen.co/blog/why-did-lofi-co-close-down · https://x.com/chimmysoos/status/1782526032605569242 |
| **LifeAt** | "1.000+ dynamic spaces" (chủ yếu cảnh động/video; cơ chế nhúng cụ thể: chưa xác nhận) | Ambient sound tuỳ chỉnh + Pomodoro + task/calendar | Free giới hạn; Pro khoảng 4–8 USD/tháng theo AlternativeTo (giá 2026: chưa xác nhận) | Review: chỉ có web, chiếm màn hình, muốn duyệt space dễ hơn. Lag/pin: **chưa xác nhận** (không tìm thấy nguồn) | https://lifeat.io/blog/the-10-best-lofi-co-alternatives · https://www.producthunt.com/products/lifeat/reviews · https://alternativeto.net/software/lifeat/about |
| **Flocus** | Theme "aesthetic" tĩnh/động; cho dán ảnh riêng hoặc **video YouTube** làm nền | Soundscape nhiều lớp, mỗi lớp một mức âm lượng; có white/pink/brown noise + binaural beats; chồng lên nhạc Spotify/YouTube | Free: timer, thống kê ngày, một phần theme/sound, tối đa 3 task. Plus: toàn bộ theme/sound, upload theme, thống kê tuần/tháng; có gói lifetime 99 USD | Không có review độc lập (AlternativeTo trống) | https://flocus.com/features/soundscapes · https://flocus.com/pricing · https://help.flocus.com/en/articles/10247161-what-s-the-difference-between-flocus-free-and-flocus-plus |
| **Moodist** (mã nguồn mở, MIT) | Không có nền — UI phẳng | 84 âm thanh, mỗi âm một slider; preset lưu/đổi tên/chia sẻ qua URL; **fade mượt khi play/stop**; sleep timer tắt dần; có **máy phát binaural + isochronic**; Pomodoro, bài thở | Miễn phí, PWA offline, self-host Docker, không thu dữ liệu | Âm thanh lấy từ Pixabay Content License + CC0 → mô hình sourcing đáng học | https://raw.githubusercontent.com/remvze/moodist/main/README.md · https://github.com/remvze/moodist |
| **Noisli** | Nền màu đổi chậm (không ảnh/video) | 16 âm (free), mỗi âm một slider; lưu "Combo"; timer có fade-out | Free: **1,5 giờ stream/ngày**; Pro ~10 USD/tháng | Chrome Web Store 4,1/5; có người không biết có giới hạn giờ cho tới khi bị ngắt | https://nubiapage.com/noisli-review-2026-app-free-plan-extension-alternatives/ · https://chromewebstore.google.com/detail/noisli/klejemegaoblahjdpcajmpcnjjmkmkkf/reviews · https://apps.apple.com/app/id862773459 |
| **A Soft Murmur** | Không nền | 10 âm (mobile), slider từng âm, timer bật/tắt; âm lưu trên máy | Free + IAP mua một lần | Web có nhiều âm hơn mobile | https://apps.apple.com/us/app/a-soft-murmur/id1175522255 · https://alternativeto.net/software/a-soft-murmur/about |
| **Brain.fm** | Hình trừu tượng tối giản | Không mixer; chọn mode (Focus/Relax/Sleep) + cường độ "neural effect"; nhạc có **amplitude modulation** | Thuê bao (nguồn lệch nhau: 69,99–99,99 USD/năm, ~9,99 USD/tháng) | Phàn nàn chính trên Trustpilot là **billing** (huỷ trial vẫn bị trừ năm). HN 2016: track đổi mỗi ~30 phút, đôi khi vào giữa bài làm đứt tập trung | https://www.trustpilot.com/review/brain.fm?page=2 · https://neurolaunch.com/brain-fm-review/ · https://news.ycombinator.com/item?id=12845511 |
| **Endel** | Visual generative trừu tượng | Soundscape sinh trên máy theo thời gian/nhịp tim | Thuê bao (~50–60 USD/năm), free chỉ 10 phút | **Ngốn pin**: review Mac App Store gọi là nặng xử lý, hao pin nhanh vì sinh nhạc trên thiết bị; tải 1,7 GB; phàn nàn auto-renew | https://apps.apple.com/app/1346247457 · https://se.trustpilot.com/review/endel.io · https://www.producthunt.com/products/endel/reviews?page=1 |
| **Lofi Girl** (extension/trang) | Ảnh/loop hoạt hình thương hiệu | Radio stream + Pomodoro (extension Chrome, cập nhật 08/2025) | Miễn phí | App chính thức iOS/Android: **chưa xác nhận** (không thấy trong kết quả) | https://chromewebstore.google.com/detail/lofi-girl/gmkiokemhjjdjmpnnjmnpkpfoenpnpne · https://lofigirl.com/?p=3130 |
| **Monkeytype** | Nền phẳng theo theme màu; cho đặt **ảnh nền tuỳ ý qua URL** + theme màu custom | Chỉ SFX gõ phím | Miễn phí, mã nguồn mở | Mô hình "theme = bảng màu" cực nhẹ, là chuẩn tham chiếu cho Bản 0. Chi tiết filter nền: chưa xác nhận (docs 410) | https://www.mintlify.com/monkeytypegame/monkeytype/guides/themes · https://github.com/refact0r/monkeytype-themes |
| **StudyTogether** | "Atmospheric backgrounds" trong phòng solo | Timer cá nhân, mục tiêu, leaderboard; trọng tâm là học chung qua Discord | Miễn phí cơ bản | Perf: chưa xác nhận | https://studytogether.com · https://www.studytogether.com/app/solo |
| **Forest** | Cây lớn dần (không wallpaper) | Thư viện âm thanh mưa/cafe/rừng mua bằng xu trong app | Free có quảng cáo (không hiện trong phiên focus) | Cơ chế "rời app thì cây héo" — gamification, không phải atmosphere | https://forestapp.cc/ · https://forestapp.cc/llms-full.txt |
| **Rainy Mood** | Ảnh tĩnh | 4 cảnh mưa tuỳ chỉnh (Classic, Ocean, Countryside, Café) | Trả một lần, giá rẻ | TechRadar khen; thiếu báo thức | https://www.techradar.com/reviews/rainy-mood · https://apps.apple.com/au/app/id566752651 |
| **Tide** | Ảnh thiên nhiên toàn màn hình | Focus timer + white noise + sleep | Tide Plus 11,99 USD/tháng hoặc ~59,99 USD/năm | Review: quá đắt so với giá trị; có báo crash | https://apps.apple.com/app/tide-focus-timer-white-noise/id1077776989 |

### A2. Người mới 2025–2026

- **Lofizen** — kế thừa tinh thần lofi.co (lofi + Pomodoro, giao diện tối giản); bài blog 08/2025 kể lại vụ lofi.co. Giá: chưa xác nhận. https://www.lofizen.co/blog/why-did-lofi-co-close-down
- **Chill with You: Lo-Fi Story** (Nestopi) — focus timer lồng visual novel, Steam 11/2025, iOS/Android 08/04/2026; điểm nhấn là tương tác với nhân vật. https://www.gematsu.com/2026/04/chill-with-you-lo-fi-story-coming-to-ios-android-on-april-8 · https://www.pocketgamer.com/chill-with-you-lo-fi-story/official-launch/
- **LofiSpace (focusworkspace.app)** — phòng học miễn phí không cần tài khoản: lofi + mixer 10+ ambient + Pomodoro + XP. https://www.focusworkspace.app/
- **Lofily** (iOS) — timer tối giản, **lofi radio offline**, ambient mixer. https://apps.apple.com/mx/app/lofily/id6755065590
- **Lo-Fi Study Space** (repo sinh viên 2026) — ambient **sinh trong trình duyệt**, không dùng file ghi âm. https://github.com/divyammit/lofi-study-space-app

### A3. Mẫu hình rút ra (≥3 phát hiện cho loại nguồn "sản phẩm")

1. **Mixer chuẩn ngành = mỗi lớp một slider + preset lưu được + timer có fade.** Moodist, Noisli, A Soft Murmur, Flocus đều làm vậy (nguồn ở bảng trên). Với IceElse điều này đụng thẳng giới hạn iOS ở mục C1.
2. **Sản phẩm nặng (video / generative) bị chê pin; sản phẩm nền phẳng không bị.** Bằng chứng trực tiếp chỉ có ở Endel (https://apps.apple.com/app/1346247457). Với LifeAt/Flocus: chưa xác nhận.
3. **Paywall thường đặt ở số lượng scene/sound và giới hạn giờ nghe** (Noisli 1,5 giờ/ngày; Endel 10 phút; Flocus khoá phần lớn theme). Phàn nàn gay gắt nhất không phải về tính năng mà về **auto-renew** (Brain.fm, Endel trên Trustpilot). Không áp dụng cho app riêng tư, nhưng cho thấy người dùng coi "âm thanh nền" là thứ nên miễn phí.
4. **Sản phẩm phụ thuộc bên thứ ba dễ chết**: lofi.co đóng 22/05/2024 (https://lofi.co/updates/). Asset tự host trên R2 là hướng đúng.
5. **Đổi track giữa chừng gây đứt mạch**: người dùng Brain.fm trên HN phàn nàn track đổi mỗi ~30 phút và đôi khi bắt đầu ở giữa (https://news.ycombinator.com/item?id=12845511). Chuyển bài cần crossfade/khoảng lặng mềm, không cắt cứng.

### A4. Kênh xã hội

**Reddit (r/productivity, r/GetStudying, r/lofi, r/ADHD, r/webdev): chưa xác nhận — không truy cập được, xem "Giới hạn". Không có phát hiện nào được ghi cho Reddit.**

**Hacker News (≥3 phát hiện, diễn giải + link):**

1. **Lời nhạc gây nhiễu là quan điểm gần như đồng thuận.** Trong thread về nghiên cứu 2023, nhiều người nói lời nhạc kéo họ ra khỏi việc đang làm; một người viết: "Music with lyrics directly interferes with any task that has a verbal component" (xianshou). Có người mách mẹo nghe nhạc bằng ngôn ngữ mình không hiểu. https://news.ycombinator.com/item?id=47972158 — Với người học IELTS, "ngôn ngữ không hiểu" **không** bao gồm tiếng Anh.
2. **Sở thích âm thanh nền phân hoá mạnh.** Thread "Do you listen to anything while working?": người thì chỉ nghe nhạc không lời, người thì không chịu nổi cả white noise, người dùng video ASMR dài có âm lặp không gây chú ý. https://news.ycombinator.com/item?id=29233025 → cần nút tắt nhanh và Bản 0 im lặng làm mặc định.
3. **Noise màu: nhiều lời khen cá nhân, ít bằng chứng.** Thread về brown noise: nhiều người nói brown noise giúp họ giữ tập trung và che tiếng ồn tốt hơn white noise (https://news.ycombinator.com/item?id=33723927 · https://news.ycombinator.com/item?id=33718910 · https://news.ycombinator.com/item?id=33702558); có người khẳng định white noise giúp mọi người chứ không riêng ADHD (https://news.ycombinator.com/item?id=33687941) — khẳng định này **trái** với meta-analysis ở mục B3.
4. **Binaural beats: hoài nghi là chủ đạo.** Người dùng gọi nó là gần với "snake oil"/placebo (https://news.ycombinator.com/item?id=46415710), hoặc "chưa bị thuyết phục" (https://news.ycombinator.com/item?id=44256619); một người thừa nhận chắc là placebo nhưng đỡ chán (https://news.ycombinator.com/item?id=825057). Cũng có người kể tăng tập trung rõ rệt với Brain.fm (https://news.ycombinator.com/item?id=18499760).
5. **Lặp lại (looping):** có người kể nghe đi nghe lại vài bài hàng trăm lần/năm khi làm việc (https://news.ycombinator.com/item?id=47972158). Không tìm thấy thread nào phàn nàn riêng về "loop bị lộ" — **chưa xác nhận**.

**Phonk để học:** không tìm thấy thảo luận đáng tin. Dấu vết duy nhất là shoutbox Last.fm tag phonk (qua snippet tìm kiếm, trang gốc trả 402): có người nói nó giúp khi học, người khác coi là nhạc phòng gym. https://last.fm/tag/phonk/shoutbox — mức tin cậy thấp, **chưa xác nhận**.

**Trustpilot / App Store (≥3 phát hiện):** (1) Brain.fm — huỷ trial vẫn bị trừ tiền năm (https://www.trustpilot.com/review/brain.fm?page=2). (2) Endel — hao pin, trial 7 ngày tự chuyển thành gói năm (https://se.trustpilot.com/review/endel.io · https://apps.apple.com/app/1346247457). (3) Noisli — giới hạn giờ nghe không được báo trước (https://chromewebstore.google.com/detail/noisli/klejemegaoblahjdpcajmpcnjjmkmkkf/reviews). (4) Tide — giá bị chê quá cao (https://apps.apple.com/app/tide-focus-timer-white-noise/id1077776989).

---

## B. Khoa học — phán quyết từng nhận định

| # | Nhận định | Phán quyết | Bằng chứng chính |
|---|---|---|---|
| B1 | "Nhạc có lời làm giảm đọc hiểu / trí nhớ lời" | **ĐÚNG, hiệu ứng nhỏ nhưng ổn định** | Souza & Barbosa 2023 (N=100): nhạc có lời làm giảm trí nhớ lời, trí nhớ hình và đọc hiểu, d ≈ −0,3; điều kiện không lời dùng chính lo-fi hip-hop. https://pmc.ncbi.nlm.nih.gov/articles/PMC10162369/ · Vasilev 2018 (meta Bayes, 65 nghiên cứu): nhạc nền làm giảm hiệu quả đọc g ≈ −0,19, nhạc có lời và lời nói hiểu được gây nhiễu mạnh nhất. https://pmc.ncbi.nlm.nih.gov/articles/PMC6139986 |
| B2 | "Nhạc không lời thì vô hại khi đọc/viết" | **MỘT PHẦN — phụ thuộc tempo và âm lượng** | Thompson, Schellenberg & Letnic 2012: nhạc không lời **nhanh và to** mới phá đọc hiểu; chậm/nhỏ thì không rõ tác hại. https://sites.utm.utoronto.ca/sites/sites.utm.utoronto.ca.glenn_website/files/download/ThompsonEtAl2012.pdf · Kämpfe 2011: tổng thể gần bằng 0 do hiệu ứng dương và âm triệt tiêu; riêng đọc r = −0,11. https://Www.Gwern.net/doc/music/music-distraction/2011-kampfe.pdf · Cheah 2022 (systematic review): phần lớn trường hợp không có hiệu ứng. https://livrepository.liverpool.ac.uk/3166444/ |
| B3 | "Irrelevant Sound Effect" áp dụng cho đọc hiểu | **ĐÚNG cho serial recall; yếu và kém nhất quán hơn cho đọc hiểu** | Tổng quan trong Vasilev 2018 (link trên): ISE mạnh với nhớ chuỗi, còn với đọc hiểu thì nhiễu chủ yếu đến từ ngữ nghĩa (lời nói/lời hát). |
| B4 | "Arousal–mood: nhạc thích nghe làm tỉnh táo, vui → làm bài tốt hơn" | **CÓ CƠ SỞ nhưng tác dụng chủ yếu khi nghe TRƯỚC, không phải TRONG lúc làm** | Thompson, Schellenberg & Husain 2001 là nguồn gốc giả thuyết (tổng quan: https://pmc.ncbi.nlm.nih.gov/articles/PMC5694457). Meta 2023 (de la Mora Velasco): hiệu ứng dương nhỏ d = 0,314 cho việc học, **mạnh hơn khi nhạc phát trước bài kiểm tra**. https://journals.sagepub.com/doi/full/10.1177/03057356231153070 · Ý "có lợi trừ khi tài liệu rất phức tạp" chỉ thấy ở nguồn thứ cấp (https://link.springer.com/article/10.1007/s41809-024-00144-8) — chưa xác nhận trên bản gốc. |
| B5 | "Yerkes–Dodson: việc khó cần ít kích thích hơn" | **HỢP LÝ về lý thuyết, bằng chứng trực tiếp với nhạc còn gián tiếp** | Dùng làm cơ chế giải thích trong tổng quan Eysenck/nhạc nền: kích thích vượt ngưỡng tối ưu thì hiệu suất giảm. https://www.frontiersin.org/articles/10.3389/fpsyg.2017.01991/full · Phù hợp với kết quả "nhanh + to thì hại" ở B2. |
| B6 | "Người hướng ngoại hợp nghe nhạc khi học, hướng nội thì không" | **KHÔNG CHẮC — tái lập thất bại** | Furnham & Bradley 1997 chỉ có 10 + 10 người. https://www.Gwern.net/doc/music/music-distraction/1997-furnham.pdf · Mini-review 2017: bằng chứng ủng hộ và phản bác ngang nhau (link Frontiers trên). · Lim, Furnham & McClelland (mẫu Anh + Singapore): không thấy khác biệt giữa các điều kiện âm thanh, cũng không thấy khác biệt hướng nội/hướng ngoại. https://discovery-pp.ucl.ac.uk/10132491/1/McClelland_Lim%2C%20Furnham%20%26%20McClelland%2020201.pdf · Replication thất bại trên mẫu Trung Quốc: https://forrt.org/flora-replication-atlas/doi/10.1002/acp.1692/ |
| B7 | "White/pink noise giúp tập trung" | **ĐÚNG NHẸ với người ADHD; ÂM NHẸ với người không ADHD** | Nigg et al. 2024 (JAACAP, 13 nghiên cứu, N=335): ADHD g = +0,249; nhóm không ADHD g = **−0,212**; thiếu điều kiện đối chứng tốt nên chưa loại được placebo. https://pmc.ncbi.nlm.nih.gov/articles/PMC11283987/ · Nghiên cứu lẻ ở người lớn bình thường (n=40): white noise **45 dB** cải thiện chú ý duy trì và giảm stress, 65 dB tăng stress. https://www.nature.com/articles/s41598-022-18862-w |
| B8 | "Stochastic resonance / Moderate Brain Arousal giải thích lợi ích của noise ở ADHD" | **CƠ CHẾ ĐANG BỊ TRANH CÃI** | Söderlund 2007 đề xuất. https://pubmed.ncbi.nlm.nih.gov/17683456/ · 2024 có bài đặt câu hỏi liệu stochastic resonance có cần thiết không (Rijmen & Wiersema) và một nghiên cứu không thấy hiệu ứng của white noise lên điều khiển mắt ở trẻ ADHD — cả hai chỉ thấy qua danh mục trích dẫn, chưa đọc toàn văn (**chưa xác nhận chi tiết**). https://www.adxs.org/en/page/517/white-pink-brown-noise |
| B9 | "Brown noise tốt hơn white/pink cho tập trung" | **CHƯA CÓ BẰNG CHỨNG** | Meta-analysis Nigg 2024 **không tìm được nghiên cứu nào về brown noise** (link trên). Healthline: gần như chưa có nghiên cứu so sánh. https://www.healthline.com/health/adhd/brown-noise-adhd — Lợi ích thực tế chủ yếu là che tiếng ồn (masking) và sở thích cá nhân. |
| B10 | "Binaural beats cải thiện nhận thức" | **KHÔNG ĐÁNG TIN CẬY — trung bình có hiệu ứng trong phòng thí nghiệm, nhưng cơ chế không được chứng minh và thử nghiệm tại nhà cho kết quả ngược** | Garcia-Argibay 2019 (22 nghiên cứu): g = 0,45; hiệu quả hơn khi nghe **trước** hoặc trước + trong lúc làm, kém hơn khi chỉ nghe trong lúc làm. https://pubmed.ncbi.nlm.nih.gov/30073406/ · Meta 2023 về trí nhớ/chú ý: g = 0,40 nhưng kết quả mâu thuẫn. https://pubmed.ncbi.nlm.nih.gov/35842538/ · Ingendoh 2023 (PLoS One, 14 nghiên cứu EEG): entrainment "bất định là cùng". https://pmc.ncbi.nlm.nih.gov/articles/PMC10088425 · Orozco Perez 2020 (eNeuro): binaural entrain vỏ não **yếu hơn** monaural, không đổi tâm trạng. https://pmc.ncbi.nlm.nih.gov/articles/PMC7082494 · Klichowski 2023 (Sci Rep, ~1.000 người, làm tại nhà): binaural **làm giảm** điểm so với baseline, các âm thanh khác hầu như không ảnh hưởng. https://www.news-medical.net/news/20230713/Binaural-beats-can-worsen-cognitive-performance-study-finds.aspx |
| B11 | "Kích thích gamma 40 Hz tăng nhận thức ở người khoẻ mạnh" | **CHƯA RÕ / CHƯA ĐỦ BẰNG CHỨNG** | Tổng quan 2024: ở người khoẻ, chỉ vài nghiên cứu binaural 40 Hz có hiệu ứng, nhiều nghiên cứu không; kết luận "chưa rõ". https://pmc.ncbi.nlm.nih.gov/articles/PMC10901250 · Bằng chứng mạnh chủ yếu từ mô hình Alzheimer (động vật, bệnh nhân); kích thích cảm giác có thể gây ù tai, đau đầu, mỏi. https://www.alzdiscovery.org/uploads/cognitive_vitality_media/Gamma_%2840_Hz%29_Stimulation_%28non-pharmcological%29_.pdf · Systematic review 2026 (Longo) bàn về tham số chứ không khẳng định lợi ích nhận thức. https://www.boa.unimib.it/retrieve/ab9c7fa2-76a1-4406-b3a2-37a4870de023/Longo-2026-Biological%20Psychol-VoR.pdf |
| B12 | "Nhạc điều biên kiểu Brain.fm giúp tập trung" | **CÓ 1 NGHIÊN CỨU BÌNH DUYỆT, nhưng tác giả chính là nhân sự công ty** | Woods et al. 2024, Communications Biology (tài trợ NSF; tác giả chính là Director of Science của Brain.fm). https://pmc.ncbi.nlm.nih.gov/articles/PMC11499863 · https://prnewswire.com/news-releases/brainfms-adhd-music-breakthrough-peer-reviewed-study-validates-worlds-first-science-backed-purpose-built-focus-music-302343487.html |
| B13 | "10 Hz alpha giúp thư giãn tỉnh táo" | **CHƯA XÁC NHẬN** — không tra được nguồn riêng cho 10 Hz; áp dụng chung phán quyết B10. | — |

**Hệ quả cho IELTS:** Reading và Writing là tác vụ ngôn ngữ nặng → nhạy nhất với lời nhạc và với nhạc nhanh/to (B1, B2). Listening và Speaking thì mọi âm thanh nền đều cạnh tranh trực tiếp với tín hiệu cần nghe (suy luận từ B1/B3, không có nghiên cứu riêng — chưa xác nhận).

---

## C. Sự thật nền tảng iOS Safari 17–26 / iPadOS

| # | Vấn đề | Sự thật | Nguồn |
|---|---|---|---|
| C1 | `HTMLAudioElement.volume` | Trên iOS, âm lượng do người dùng điều khiển bằng nút vật lý: gán `volume` **không có tác dụng**, đọc luôn ra 1; `muted` vẫn hoạt động. MDN xếp thuộc tính này là "Limited availability". WebKit có code chặn set volume trên họ iOS. | https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/volume · https://bugs.webkit.org/show_bug.cgi?id=241657 · https://bugs.webkit.org/show_bug.cgi?id=176045 · https://forums.tumult.com/t/lower-sound-does-not-work-on-ipad/22310 |
| C2 | `createMediaElementSource` + CORS | Nếu file audio là cross-origin không qua CORS, node **phải xuất ra im lặng** theo spec. Cần `crossorigin="anonymous"` trên thẻ audio **và** header `Access-Control-Allow-Origin` từ R2. | https://developer.mozilla.org/docs/Web/API/HTMLMediaElement/crossOrigin · https://bugzilla.mozilla.org/show_bug.cgi?id=937718 |
| C3 | `createMediaElementSource` và phát nền/khoá màn hình | Khi nối thẻ audio vào `AudioContext`, âm thanh phụ thuộc vòng đời của `AudioContext`. Lịch sử lỗi dày: iOS 13 im lặng hoàn toàn (đã sửa); iOS 17.0 context bị suspend khi ra nền dù đã đặt `audioSession.type="playback"`, sửa ở 17.1, **hỏng lại 17.2–17.3.1**, sửa hẳn ở **17.5**; mẹo thêm thẻ audio im lặng không cứu được. iOS 17.4–17.5.1 còn báo cáo Web Audio dừng khi Safari mất focus. | https://bugs.webkit.org/show_bug.cgi?id=203435 · https://bugs.webkit.org/show_bug.cgi?id=261554 · https://bugs.webkit.org/show_bug.cgi?id=276016 |
| C4 | Thẻ `<audio>` thuần trong PWA khi khoá màn hình | Phát nền cho web app standalone được sửa từ **iOS 15.4**; điều khiển pause/resume trên màn hình khoá hoạt động. Kỹ sư WebKit nói rõ: trên iOS, Web Audio được xếp loại **"Ambient"**, và ambient bị hệ thống chặn khi app không còn ở foreground. Vẫn có báo cáo thất thường khi kéo Notification Center hoặc có âm thông báo. | https://bugs.webkit.org/show_bug.cgi?id=198277 |
| C5 | `AudioContext` bị ngắt | iOS Safari đổi state sang `"interrupted"` khi rời trang / tắt màn hình, phải gọi `resume()`. Lỗi còn mở: (a) app khác phát âm (ví dụ đồng hồ đếm ngược) làm context im nhưng state vẫn `"running"`, cách chữa là `suspend()` rồi `resume()`; (b) **PWA trở lại từ nền bị câm, `resume()` treo không trả về** — báo cáo trên iOS 18 và iOS 26.0, trạng thái NEW, không có phản hồi kỹ sư; một người dùng báo 26.2 beta 3 có vẻ hết (**chưa xác nhận**); có người nói trên iOS 26 cả thẻ `<audio>` trong PWA cũng lỗi (**chưa xác nhận**). | https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/state · https://bugs.webkit.org/show_bug.cgi?id=283419 · https://bugs.webkit.org/show_bug.cgi?id=291892 · https://bugs.webkit.org/show_bug.cgi?id=263627 |
| C6 | `navigator.audioSession` | Có từ Safari/iOS **16.4**. Mặc định `"auto"`: `AudioContext` → `ambient` (bị công tắc im lặng tắt tiếng, trộn với app khác), `HTMLMediaElement` → `playback` (không trộn — tức sẽ **ngắt Spotify/Apple Music** của người dùng). Đặt `type="playback"` thì Web Audio không bị công tắc im lặng tắt. **Tránh `"transient"`**: iOS 17–18 có lỗi thẻ audio vẫn chạy nhưng không ra tiếng. API còn gắn nhãn Experimental. | https://developer.mozilla.org/en-US/docs/Web/API/Audio_Session_API · https://caniuse.com/mdn-api_audiosession_type · https://bugs.webkit.org/show_bug.cgi?id=237322 · https://bugs.webkit.org/show_bug.cgi?id=264473 |
| C7 | Lặp không khe hở (gapless) với AAC | Bộ mã hoá AAC chèn "priming frames" im lặng ở đầu (quy ước 2112 mẫu, nhưng tuỳ encoder — Nero dùng 2624) và phần dư ở cuối. Lặp liền mạch cần biết priming + remainder. Trong Safari, **`<audio loop>` có khe hở nhỏ ở điểm lặp** — 2 bug còn mở (một bug tái hiện cả với WAV, kỹ sư xác nhận việc lặp nằm ở tầng media chứ không ở Web Audio). FFmpeg từng ghi sai/không đọc `iTunSMPB`. Việc `decodeAudioData` của Safari có cắt đúng priming hay không: bug Mozilla cũ nói Safari làm đúng, nhưng **chưa xác nhận trên iOS 17–26** → phải đo trên máy thật. | https://developer.apple.com/library/archive/technotes/tn2258/_index.html · https://developer.apple.com/library/archive/qa/qa1636/_index.html · https://bugs.webkit.org/show_bug.cgi?id=257524 · https://bugs.webkit.org/show_bug.cgi?id=230553 · https://trac.ffmpeg.org/ticket/7828 · https://bugzilla.mozilla.org/show_bug.cgi?id=1703812 · https://github.com/uupaa/AAC.js/wiki/EncoderDelay |
| C8 | Chi phí bộ nhớ của `AudioBufferSourceNode.loop` | `AudioBuffer` là PCM **float 32-bit không nén**; MDN khuyên chỉ dùng cho đoạn ngắn **< 45 giây**, dài hơn nên dùng media element. Tính toán: 44,1 kHz × 4 byte = ~10,6 MB/phút mono, ~21 MB/phút stereo (tự tính từ định dạng, không phải số đo). Một bài 3 phút stereo ≈ 63 MB RAM → không dùng cho BGM. | https://developer.mozilla.org/en-US/docs/Web/API/AudioBuffer |
| C9 | Media Session API | `setActionHandler` hỗ trợ từ iOS Safari **15**. Artwork trên màn hình khoá iPhone từng lỗi, được báo sửa ở 16.4 rồi lại trục trặc ở 17 (nguồn cá nhân, trang gốc 403 — **chưa xác nhận hiện trạng iOS 26**). Nên bọc từng `setActionHandler` trong try/catch. | https://caniuse.com/mdn-api_mediasession_setactionhandler · https://web.dev/articles/media-session · https://dbushell.com/2023/03/20/ios-pwa-media-session-api/ |
| C10 | Autoplay / unlock | `play()` phải được gọi trực tiếp trong handler của cử chỉ người dùng (click/tap); gọi trong `canplaythrough` không tính. Video/âm thanh muted thì được tự phát. Quy tắc "một cử chỉ mở khoá nhiều media" ở iOS 17: **chưa xác nhận** (không có trong release notes). | https://webkit.org/blog/6784/new-video-policies-for-ios/ |
| C11 | Pin: canvas rAF so với CSS animation | WebKit khuyên: ưu tiên animation khai báo (CSS), trình duyệt tự tối ưu khi nội dung không hiển thị; animate thuộc tính ngoài `transform`/`opacity`/`filter` gây layout + paint; **đừng gọi API canvas khi nội dung không đổi**; giảm timer; hạn chế ảnh động và video tự phát. Khi trang không active, rAF dừng, CSS animation tạm ngưng. Không có con số so sánh trực tiếp canvas 20 hạt và CSS — **chưa xác nhận**. | https://webkit.org/blog/8970/how-web-content-can-affect-power-usage/ |
| C12 | Giới hạn khung hình | Từ iOS 14, **Low Power Mode khoá rAF (và cập nhật render) ở 30 fps — có chủ đích**, không có cách ép 60. | https://bugs.webkit.org/show_bug.cgi?id=215745 · https://motion.dev/magazine/when-browsers-throttle-requestanimationframe |
| C13 | `backdrop-filter` | Đắt nhất khi nằm **trên nội dung đang thay đổi** (cuộn, animation phía dưới), vùng lớn, hoặc nhiều lớp chồng. Số đo có sẵn là của Firefox/Android (GPU ~24 ms/khung khi bật so với ~2 ms khi tắt); với Safari chỉ có bug report rời rạc, không có benchmark chính thức — **chưa xác nhận con số cho iOS**. | https://bugzilla.mozilla.org/show_bug.cgi?id=1732817 · https://bugs.webkit.org/show_bug.cgi?id=252948 · https://bugs.webkit.org/show_bug.cgi?id=228312 |

**Ma trận kiến trúc âm thanh rút ra từ C1–C8:**

| Cách làm | Slider âm lượng trên iPhone | Sống khi khoá màn hình | Lặp liền mạch | RAM |
|---|---|---|---|---|
| `<audio>` thuần | Không (C1) | Có, từ 15.4 (C4) | Có khe hở (C7) | Thấp |
| `<audio>` → `createMediaElementSource` → Gain | Có | Rủi ro theo phiên bản (C3, C5) | Có khe hở (C7) | Thấp |
| `AudioBufferSourceNode` loop | Có | Rủi ro (ambient mặc định; cần `audioSession.type="playback"`, C6) | Liền mạch nếu buffer đã cắt đúng | Cao (C8) |
| Tổng hợp trực tiếp (noise, oscillator) | Có | Như trên | Không có điểm lặp | Gần bằng 0 |

---

## D. Nguồn asset — danh sách rút gọn

### D1. Âm nhạc

| Nguồn | Hợp với | Giấy phép | Độ dài điển hình | Đánh giá |
|---|---|---|---|---|
| **Pixabay Music** | Lofi không lời, **phonk không lời** (trang tìm "phonk" có 114 trang × 20 bài), ambient | Pixabay Content License: dùng thương mại/phi thương mại, **không cần ghi công**, FAQ nêu rõ được đưa vào **app/game**; cấm bán lại file nhạc đứng riêng; sample bên thứ ba trong bài vẫn có thể có quyền riêng | Phonk: 0:33–2:40, đa số 1:00–2:15 | **Nguồn chính đề xuất.** https://pixabay.com/service/license/ · https://pixabay.com/service/faq/ · https://pixabay.com/music/search/phonk/ |
| **StreamBeats (Harris Heller)** | Lofi (555 bài), Ambient (30), Synthwave, Chiptune; **không có phonk** | "Sync License": đồng bộ với video/stream/podcast, vĩnh viễn, không cần ghi công. **Game/phim/TV cần giấy phép thương mại riêng** (email licensing@streambeats.com); cấm phân phối nhạc đứng riêng, cấm "radio chỉ có nhạc", **cấm remix/derivative — phải dùng nguyên bản**. App không được nhắc tới | 2–3 phút (chưa xác nhận) | **Không sạch cho trình phát nhạc nền trong app**: rất gần với "phát nhạc đứng riêng", và việc cắt/loop lại vi phạm điều "as-is". https://www.streambeats.com/ · https://www.streambeats.com/licensing |
| **Free Music Archive** | Lofi, ambient, chillhop | CC theo từng bài: CC0 / BY / BY-SA dùng được (BY cần ghi công); **BY-ND không cho chỉnh sửa** (kể cả cắt loop); NC chỉ phi thương mại (app riêng tư thì thoả) | 2–5 phút (chưa xác nhận) | Tốt, nhưng phải lưu giấy phép từng bài. https://freemusicarchive.org/License_Guide |
| **Uppbeat** | Lofi, beats | Gói Basic liệt kê "online games or applications" là phương tiện được phép; tài khoản free phải ghi công. Toàn văn chưa đọc được (429) — **chưa xác nhận** giới hạn tải/tháng và điều khoản về trình phát nhạc | — | Dự phòng. https://uppbeat.io/uppbeat-basic-license · https://uppbeat.io/blog/royalty-free-and-copyright-free-music/uppbeats-music-licenses |
| **Chosic** | Lofi, phonk | Tổng hợp nhạc CC theo từng bài — **chưa xác nhận** (trang điều khoản 403) | — | Chỉ dùng khi kiểm được giấy phép từng bài. https://www.chosic.com/terms-of-use/ |
| **YouTube Audio Library** | Đủ thể loại | Trang hỗ trợ chỉ nói dùng "trong video của bạn", truy cập qua YouTube Studio; nguồn thứ cấp nói giấy phép giới hạn trong YouTube | — | **Không sạch cho app.** https://support.google.com/youtube/answer/3376882 · https://www.soundstripe.com/blogs/best-copyright-free-bgm-for-youtube-videos-0 |
| Epidemic Sound / PremiumBeat / TunePocket | Phonk chất lượng cao | Trả phí (PremiumBeat ~49 USD/bài) | — | Không cần cho app riêng tư. https://www.epidemicsound.com/music/genres/phonk/ · https://Premiumbeat.com/royalty-free-tracks/drift-phonk |

Lưu ý riêng về phonk: phonk "viral" thường sample bản ghi cũ và vẫn có bản quyền như mọi nhạc khác (https://www.epidemicsound.com/music/genres/phonk/). Chọn bài phonk **không vocal chop** vì vocal chop tiếng Anh rơi vào vùng gây nhiễu của B1.

### D2. Ambience (mưa, biển, gió) và SFX

| Nguồn | Giấy phép | Ghi chú |
|---|---|---|
| **Freesound** | Theo từng clip: **CC0** (không cần ghi công), CC BY (ghi công), CC BY-NC | Lọc CC0. Ví dụ loop biển Point Reyes đã cắt sẵn điểm lặp, dài 1:48, CC0. https://freesound.org/s/147622 · https://freesound.org/help/faq · https://audiocommons.github.io/2019/01/04/cc-licenses.html |
| **Pixabay Sound Effects** | Pixabay Content License | Cùng giấy phép với nhạc; Moodist dùng đúng tổ hợp Pixabay + CC0. https://pixabay.com/service/license/ · https://raw.githubusercontent.com/remvze/moodist/main/README.md |
| **OpenGameArt** | CC0 theo từng mục | Có loop mưa sẵn (ví dụ loop mưa trên cửa sổ ~11 giây, CC0 — quá ngắn, dễ lộ). https://opengameart.org/content/rain-on-window-loop |
| **Mixkit / Zapsplat** | Giấy phép riêng — **chưa xác nhận** | https://mixkit.co/free-sound-effects/nature/ · https://www.zapsplat.com/sound-effect-category/nature/ |
| **Tự tổng hợp** | Không cần giấy phép | White/pink/brown noise, tone binaural/isochronic sinh bằng Web Audio; Moodist và repo Lo-Fi Study Space làm vậy. https://github.com/divyammit/lofi-study-space-app |

### D3. Wallpaper phong cách nhất quán

| Nguồn | Giấy phép | Đánh giá |
|---|---|---|
| **Sinh bằng mô hình ảnh** (một prompt khung + cùng style reference cho cả 4 không gian) | Tuỳ điều khoản công cụ — **chưa xác nhận** từng công cụ | **Đề xuất chính**: cách duy nhất bảo đảm 4 ảnh cùng một nét vẽ, cùng bảng màu, chừa sẵn vùng tối/phẳng cho chữ. Kỹ thuật giữ phong cách (style reference, seed) không tra được nguồn — **chưa xác nhận**. |
| **Unsplash** | Unsplash License: gần như CC0, không thu hồi, không cần ghi công; cấm gom ảnh để dựng dịch vụ cạnh tranh, cấm bán bản không chỉnh sửa | Sạch, nhưng là **ảnh chụp**, khó có bộ minh hoạ đồng phong cách. https://unsplash.com/terms · https://medium.com/unsplash/the-unsplash-license-f6fb7de5c95a |
| **Pixabay Illustrations** | Pixabay Content License | Sạch; đồng nhất phong cách tuỳ tác giả. https://pixabay.com/service/license/ |
| **Wallhaven** | Ảnh do người dùng tải lên; chân trang ghi mọi ảnh thuộc chủ sở hữu gốc; điều khoản không cấp quyền tái sử dụng rõ ràng | **Không sạch giấy phép** — chỉ nên dùng làm moodboard. https://wallhaven.cc/terms |

### D4. Đề xuất kích thước playlist mỗi không gian

Cơ sở: AAC 64 kbps = 8 KB/giây ≈ **0,48 MB/phút** (tính từ bitrate). Không có nghiên cứu nào cho con số "bao lâu thì nhận ra lặp" — đây là **khuyến nghị thiết kế, không phải kết quả đo**; dữ kiện gần nhất là phàn nàn trên HN về việc đổi track gây đứt mạch (https://news.ycombinator.com/item?id=12845511) và độ dài bài Pixabay ở D1.

| Không gian | Nội dung | Dung lượng ước tính |
|---|---|---|
| Chill Lofi | 6–8 bài × 2–3 phút ≈ 15–20 phút, phát xáo trộn không lặp liền kề, nối bằng khoảng lặng/fade đã nướng sẵn trong file + 1 lớp mưa | 7–10 MB nhạc |
| Phonk | 8–10 bài × 1,5–2 phút ≈ 15–18 phút (bài phonk ngắn nên cần nhiều bài hơn), cùng cách xáo trộn | 7–9 MB |
| Ocean & wind | 2 lớp ambience dài 90–120 giây, đầu-đuôi đã crossfade sẵn trong file; hai lớp có độ dài lệch nhau (ví dụ 97 s và 113 s) để chu kỳ trùng lặp kéo dài hàng giờ | 1–2 MB |
| Brainwave & noise | Tổng hợp trực tiếp, không cần file | 0 MB |

Chỉ tải bài đang phát và bài kế tiếp; không precache cả playlist.

---

## Tổng hợp: những điểm buộc phải đổi thiết kế

1. **Slider âm lượng từng lớp không làm được bằng thẻ `<audio>` trên iPhone** (C1). Muốn có thì phải qua Web Audio, mà Web Audio trên iOS PWA đang có lỗi câm sau khi trở lại từ nền chưa được sửa dứt điểm (C5). → BGM đi qua thẻ `<audio>` thuần; cân bằng âm lượng nướng sẵn lúc encode; trên iPhone dùng nút âm lượng máy.
2. **"BGM lặp một file .m4a" sẽ lộ khe hở trên Safari** (C7). → nhạc dùng playlist nhiều bài; ambience dùng file dài đã crossfade sẵn hoặc tổng hợp.
3. **Đừng decode BGM vào `AudioBuffer`** (C8: ~21 MB RAM mỗi phút stereo).
4. **`audioSession.type` phải đổi theo ngữ cảnh** (C6): chỉ SFX → `ambient` (không ngắt Spotify của người dùng, tôn trọng công tắc im lặng); có BGM → `playback`.
5. **R2 phải bật CORS** nếu sau này có bất kỳ file nào đi qua Web Audio (C2).
6. **Phonk không hợp với Reading/Writing** (B2: nhanh + to phá đọc hiểu) → gắn với drill/từ vựng/nghỉ giải lao, hoặc tự hạ âm lượng khi vào bài đọc/viết.
7. **Không gian Brainwave không được quảng bá là "tăng tập trung"** (B9–B11); nên định vị là "che tiếng ồn", mặc định noise nhỏ (~45 dB theo B7), binaural/40 Hz ghi nhãn thử nghiệm.
8. **Bản 0 im lặng làm mặc định là đúng** (B1–B3, B7); mock test nên tự tắt mọi âm thanh nền.
9. **VFX: ưu tiên CSS `transform`/`opacity`, không vẽ canvas khi không đổi, không đặt `backdrop-filter` phía trên lớp hạt** (C11, C13); mục tiêu 24–30 fps trùng với trần 30 fps của Low Power Mode (C12).
10. **StreamBeats, YouTube Audio Library, Wallhaven không sạch giấy phép cho mục đích này** (D1, D3) → Pixabay + Freesound CC0 + ảnh tự sinh.
