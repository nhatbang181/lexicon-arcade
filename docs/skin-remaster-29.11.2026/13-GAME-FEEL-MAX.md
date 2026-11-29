# 13 · GAME FEEL MAX — feel từ nhiều game + khớp cách học, cho 3 skin (Paper · Lofi · Pixel)

> **Cập nhật 29/11 (Bang: "Balatro chỉ là ví dụ, học cái hay của tất cả"):** nguồn ý tưởng mở rộng sang ~70 game/app (research cũ ~45 + `nghien-cuu/NGHIEN-CUU-3-HOC-TU-NHIEU-GAME-VA-KHOA-HOC-HOC.md` thêm 24). Balatro chỉ còn là nguồn cho phần **thẻ**. **§10 (luật khoa học học tập)** và **§11 (12 ý tưởng từ nhiều game)** đứng trên mọi bảng khác: khi feel mâu thuẫn với học, học thắng.

> Nền: `docs/skin-studio/nghien-cuu/05-CARD-FEEL-BALATRO.md` (Card Feel Kit 15 hành vi, token `feel`, tham số `mixandjam/Balatro-Feel`) và `01-GAME-FEEL-VA-GAME-UI.md` (20 nguyên tắc có số đo). File này **thay bảng §5.7** của research 05 (bỏ cột Phonk, sửa cột Pixel theo "HD-pixel") và thêm những gì làm feel lên mức tối đa. Mọi số là điểm khởi đầu để chỉnh tay ở Taste Gate.
> Không thêm thư viện: dùng Juice Bus + Governor + Card Feel Kit + `fxCanvas` sẵn có (AP-09).

## 0. Năm luật gốc của feel (đọc trước mọi bảng)
1. **Chạm là có phản hồi ở khung đầu** (≤ 16 ms hình, `0 ms` tiếng chạm) — mọi thứ khác đến sau.
2. **Nhiều kênh nhỏ, đồng bộ, có trần** (hình + tiếng + số + vật thể phản ứng) — Balatro không có hiệu ứng thần kỳ nào, chỉ chồng kênh (W3). Một sự kiện tối đa **3 kênh mạnh** (luật Tiết chế).
3. **Cường độ tỉ lệ độ lớn** (đúng thường < combo 5 < combo 10 < cuối phiên). Mỗi skin đúng **1 khoảnh khắc lớn nhất** (Paper: con dấu · Lofi: mưa tạnh + polaroid · Pixel: tổng kết Stardew + rương).
4. **Không bao giờ chặn input** — chạm giữa animation là tua/nhận ngay (Hearthstone "play ahead").
5. **Vùng học bất khả xâm phạm**: câu hỏi, đáp án đang đọc, đoạn đọc, ô viết không rung/nghiêng/hạt (Calm Zone + INV-SK-17).

## 1. Card Feel Kit — biến tấu 3 skin (thay `05-CARD-FEEL` §5.7)
| Token / hành vi | **Paper** (giấy thật) | **Lofi** (phòng mưa) | **Pixel** ("HD-pixel" kiểu Balatro) |
|---|---|---|---|
| Ẩn dụ thẻ | dòng phiếu trả lời / tờ đề | giấy note, polaroid, lá thư | **thẻ pixel**: khung 9-slice pixel + chữ HTML sắc |
| `tiltMax` | 0–1.5° | 5° (Hub) · ≤ 2° (thẻ câu hỏi) | **≤ 2° (thẻ câu hỏi/đáp án — khớp BA-SK-43)** · 6–10° (thẻ Hub/rương) — **mượt, không lượng tử** <!-- peer-R1 --> |
| Idle | không (giấy nằm yên); chỉ bóng thở opacity ±0.03 | ±1.5°, chu kỳ 9 s, lệch pha theo index (chỉ thẻ Hub) | ±1.5°, 6.28 s (1 rad/s như Balatro) — **tắt hoàn toàn trên thẻ câu hỏi/đáp án & khi `reduced-motion`** <!-- peer-R1 --> |
| Vị trí / follow | spring `snap` ζ≈0.9 (không nảy) | `soft` (180/22) | follow k=30, tilt k=20 (`1-exp(-k·dt)`) — mượt như Balatro |
| Xoay theo vận tốc | ±3° | ±8° | ±14° (Balatro) khi kéo/fly-out; 0 khi đứng đọc |
| Hover / touch-tilt | gạch chân chì dưới dòng | thẻ nhấc 4px + bóng loang | scale 1.05 + punch xoay 3° 150 ms (Balatro 5°) |
| Select | ô elip tô chì (vệt scan) | note dịch lên 8px, xoay về 0 | nhô 12px + punch 6px (Balatro 50/20 đơn vị quy đổi) + viền khung đổi màu 1 bước |
| Flip | lật trang quanh mép trái 520 ms + dải bóng | lật 550 ms ease mềm | `rotateY` mượt 300 ms + mặt sau sprite `card-back` |
| Deal-in | trượt từ chồng giấy, stagger 40 ms | rơi nhẹ xuống bàn, stagger 90 ms | bay từ "bộ bài" góc phải, xoay ±6° về 0, stagger 60 ms (Balatro) |
| Correct | tick bút đỏ (path tay thật) + bụi chì 2–3 hạt | 5–8 đốm sáng ấm bay lên + mèo vẫy đuôi + kalimba | punch 1.08 + wiggle ±3° + **hạt pixel vuông** 12–18 (canvas 30 fps) + coin |
| Wrong | gạch chéo + đáp án đúng viết tay bên lề; giấy giật 2px | thẻ "thở dài" scale .98; note vàng đáp án đúng | lắc ngang `[0,-6,5,-3,2,0]px` 260 ms (mượt) + tim nứt 3 khung |
| Score (màn kết quả) | bút đỏ chấm từng dòng → khoanh tổng → con dấu | đếm chậm, tiếng chuông gió | **chip × mult kiểu Balatro** (§2) trên thẻ pixel |
| Rare / boss | dấu "ĐỀ KHÓ" slam 1.3→1, không shake | ánh đèn bàn tăng | viền nhấp nháy `steps(2)` + holo dải màu cứng; boss Mock Test (`06` §5.1) |
| Âm thẻ | sột soạt giấy, bút chì | thock phím cơ, giấy mềm | chiptune square/triangle + "card-flip/lift/place" (date-planner D1) |

**Luật "HD-pixel" (thay luật v2 "lượng tử mọi chuyển động"):** sprite/khung/chữ pixel luôn sắc (nearest, bội nguyên `--px`), nhưng **transform của thẻ, panel, số bay là mượt** như Balatro. Chỉ những thứ "sống trong thế giới pixel" mới đi theo bậc: nhân vật/NPC đi trên map (`steps`, ô 16px), animation sprite theo khung, hạt pixel (toạ độ nguyên trên canvas ×1/3). Lý do: Balatro chứng minh mượt + pixel = cảm giác cao cấp; lượng tử hoá vị trí thẻ làm giật ở 60 Hz. Ràng buộc đọc được & kiểm tự động: **thẻ đang chứa câu hỏi/đáp án dài không xoay quá ±2°** và không idle (W2: xoay lẻ làm giảm độ đọc chữ pixel); `qa:pixel-grid` chỉ đo `offsetWidth/offsetHeight` của `[data-pixel]` và `borderWidth`/`borderRadius=0` của `[data-ui]`, không đo `getBoundingClientRect()` sau tilt/scale mượt (`BA-SK-46`); khi `prefers-reduced-motion` bật, reset sạch `transform/rotate/scale/translate/animation: none !important` để `e2e/motion.spec.ts` đạt `state.transformed === 0` & `state.infinite === 0` (`BA-SK-47`). <!-- peer-R1 -->

## 2. Chuỗi tính điểm kiểu Balatro (chỉ ở màn kết quả, chỉ trình diễn — INV-SK-05)
| Bước | Paper | Lofi | Pixel |
|---|---|---|---|
| 1. Từng câu "bước lên" | dòng phiếu được bút đỏ chấm, tick nốt leo (rate 1.0→1.15) | polaroid nhỏ từng câu rơi vào sổ, kalimba leo ngũ cung | thẻ câu đúng bay lên hàng, mỗi thẻ +chip, nốt chiptune leo C D E G A |
| 2. Chip (điểm câu) | số viết tay | số đếm chậm | số xanh lăn từng chữ số 0.4 s, lệch 50 ms/chữ số |
| 3. Mult (chuỗi/combo) | — (giấy thi không có mult) | — | số đỏ "kick in" sau chip, mỗi booster punch trái→phải 160→120→90 ms |
| 4. Tổng | khoanh tròn tổng + **con dấu** | mưa tạnh + polaroid "rửa ảnh" | tổng × lửa nhỏ (canvas flame CC0 port, 1 lần) nếu vượt mục tiêu + rương |
| Tua | chạm bất kỳ → hiện kết quả cuối ngay | như Paper | như Paper |
| Thời lượng | ≤ 3 s | ≤ 3.5 s | ≤ 3 s (≤ 0.9 s cho phần đếm mỗi dòng) |

## 3. Bậc thành thạo từ vựng (Marvel Snap, **chỉ đọc** dữ liệu SRS sẵn có)
- Ý tưởng: thẻ từ càng thuộc càng "đẹp" — động lực dài hạn rẻ (chỉ là lớp ảnh + transform).
- Dữ liệu (**đã xác minh có sẵn trong code thật**, worker không phải đoán): dùng trực tiếp hàm **`getStabilityVaultTier(card.stability)` trong `src/core/srs/fsrsAdapter.ts:39-62`** (5 cấp Sổ tay Độ bền `D-MAX-07`: `seed < 3d` → Bậc 1, `rooting 3–14d` → Bậc 2, `steady 15–45d` → Bậc 3, `fluent 46–120d` & `diamond > 120d` → Bậc 4). Màn game/vocab truyền prop trang trí tuỳ chọn `masteryTier?: 1 | 2 | 3 | 4` xuống `ChoiceCard`/`FlashCard` → `data-mastery="1..4"` (tuyệt đối **không** import `db.cards` vào `src/skins/**`, bảo toàn `INV-SK-01` & `INV-SK-05`). <!-- peer-R1 -->
| Bậc (`data-mastery`) | Paper | Lofi | Pixel |
|---|---|---|---|
| 1 mới (`seed`) | giấy trắng | note vàng | khung gỗ (CSS box-shadow bậc) |
| 2 quen (`rooting`) | dấu "Đã ôn" xanh nhỏ | note dán washi | khung bạc (CSS box-shadow bậc) |
| 3 thuộc (`steady`) | viền ngà + dấu nổi nhỏ | polaroid có khung | khung vàng (CSS box-shadow bậc + góc `data-pixel`) |
| 4 vững (`fluent`/`diamond`) | giấy chứng nhận mini | polaroid treo dây đèn | khung vàng + holo dải cứng <!-- peer-R1 --> |

## 4. Âm thanh feel (thang + luật chung)
- **Thang ngũ cung** 0, 2, 4, 7, 9, 12 bán cung cho chuỗi đúng; trần +1 quãng tám; gãy chuỗi = 2 nốt đi xuống rất nhẹ (không buzzer).
- **Round-robin** biến thể, không lặp liền kề; pitch ngẫu nhiên ±3%, gain ±1.5 dB (`sfxBank` sẵn có).
- **Chống chồng chói** (date-planner D5): cùng cue trong 40 ms → chỉ phát 1; tối đa 4 voice SFX.
- **Ducking**: BGM −40% khi có âm lớn (khoảnh khắc lớn), hồi 400 ms.
- **Khoá vào key bài** (Lofi, Pixel): nốt của sự kiện đúng lấy trong thang của `key` ở beat-grid → luôn hoà nhạc.
- **Theo chất liệu** (Paper, Lofi): `12` §2.

## 5. UI là đồ chơi ("toy") — chạm vào vật trang trí có phản hồi (ngoài vùng học, tắt khi Calm)
| Paper | Lofi | Pixel |
|---|---|---|
| desktop: chạm bút chì trên bàn → lăn 1 vòng + tiếng gỗ, chạm đồng hồ úp → lật lên xem giờ; **mobile**: chạm kẹp giấy góc trên tờ đề → nảy nhẹ + tiếng "tách" kim loại <!-- peer-R1 --> | chạm mèo → ngẩng đầu + gừ; chạm ly phin → giọt rơi + tiếng; chạm radio → đổi bài | chạm hero trên map → nhảy 1 ô + blip; chạm NPC → câu mẹo IELTS; chạm rương đã mở → coin xoay |
Mỗi đồ chơi: 1 tiếng + 1 chuyển động ≤ 600 ms, chống spam 1 lần/500 ms.

## 6. Hướng dẫn không chữ (date-planner)
Lần đầu vào mỗi skin: vật tương tác chính "khẽ nhún" 2 lần (giây 0–2, **tắt hoàn toàn khi `prefers-reduced-motion`, `examLock`, `calm`, hoặc `navigator.webdriver`** để không đụng `e2e/motion.spec.ts` đo ở 250/600 ms và không dịch `cardTop` của `qa:fold`/`qa:skin-parity`); chữ gợi ý 3–6 chữ chỉ hiện nếu đứng yên 5 s ("Chạm ô để tô chì" / "Chạm thẻ để chọn" / "Chạm vùng để vào bài"); không bao giờ "Sai rồi", "Thua". <!-- peer-R1 -->

## 7. Hitstop · shake · flash theo skin (Governor G1–G20 vẫn là trần)
| | Paper | Lofi | Pixel |
|---|---|---|---|
| Hitstop | 60 ms ở con dấu | 0 | 40–60 ms ở boss/rương |
| Shake | 3px 120 ms **chỉ** con dấu cuối phiên | 0 (thay bằng "thở") | 1 `--px` × 3 khi sai (thẻ, không màn); 2–4px 150 ms khi boss ngã |
| Flash | trắng 60 ms ở con dấu, 1 lần/phiên | sấm tuỳ chọn (`05` §5.1) | 1 khung trắng khi boss trúng đòn, ≤ 15% diện tích |

## 8. Lấy gì từ date-planner (code của chính Bang — được port, viết lại TS theo kiến trúc Lexicon)
| date-planner | Port thành | Ghi chú |
|---|---|---|
| `v4Stage` nền xoáy WebGL 6 bậc + sao + CRT (`v4-pixel.js:457+`) | `src/skins/pixel/scene/StageSwirl.tsx` (lazy) | chỉ ở Kết quả/Lên cấp/SkinPicker; 30 fps; ngủ sau 4 s rảnh; **0 mã `#hex`/`rgba()` cứng trong TS/GLSL** (`qa:colors = 0`, đọc biến CSS bằng `getComputedStyle`); gắn `webglcontextlost`/`restored`, `powerPreference: 'low-power'`, gọi `WEBGL_lose_context.loseContext()` + `canvas.width = 0` khi unmount; tự rơi về PNG tĩnh khi Calm/`fxTier !== 'full'`/Low Power Mode/reduced-motion (`BA-SK-45`) <!-- peer-R1 --> |
| burst canvas 30 fps dùng chung | cấu hình `fxCanvas` cho Pixel: `fps: 30`, toạ độ nguyên | |
| sfx chống chồng chói | luật trong `sfxBank` + `sfx.ts` (40 ms cùng cue, nối ở `r-v3-core` Đợt 2.5) | |
| `lite` tự bật (pointer coarse + màn < 720 px + `deviceMemory ≤ 4`) | đầu vào trong **`src/design/fx/fxTier.ts`** (`detectInitialHardwareTier` — **không** đặt vào `governor.ts` vì `INV-SK-02` cấm `window`/`document` trong `governor.ts`!) | không đổi lựa chọn tay của người dùng <!-- peer-R1 --> |
| khung thẻ `card-frame-*`, `card-back-*` | tham chiếu tỉ lệ cho CSS box-shadow bậc của `[data-ui="choice"]`; `card-back-*.png` `<img data-pixel>` chỉ cho mặt sau `FlashCard`/`HubCard` (bỏ hẳn bản `*-pink`) <!-- peer-R1 --> | |

## 9. Cổng đo feel (thêm vào TG-v3 & GS5/GS6)
- Tap → `data-pressed` ≤ 1 khung (≤ 20 ms) — giữ `e2e/juice-bus.spec.ts`.
- `qa:perf-fps` trong đoạn: chọn đáp án ×10, combo 5, combo 10, màn kết quả đầy đủ → FPS ≥ 55, p95 ≤ 24 ms, 0 long task > 50 ms (CPU ×4).
- Tổng juice 1 câu ≤ 600 ms; chạm giữa juice được nhận (giữ GS3).
- Reviewer: "Feel" trục Game feel 2.5 điểm (`10-TASTE-GATE` §3) + câu bắt buộc mới: *"Chọn đáp án có cảm giác 'đã tay' như chọn lá bài trong Balatro không?"* (Pixel) / *"như tô phiếu thật"* (Paper) / *"như đặt giấy note lên bàn"* (Lofi).

## 10. Luật khoa học học tập cho feel (ưu tiên cao nhất — `nghien-cuu/NGHIEN-CUU-3` mục B)
| Mã | Luật | Cơ sở | Cách kiểm |
|---|---|---|---|
| L-01 | **Khung câu hỏi chưa trả lời = 0 chuyển động trang trí** (mở rộng Calm Zone: idle thẻ, hạt, nhân vật trong khung đều dừng tới khi chọn/nộp) | seductive details tăng tải nhận thức, mạnh hơn khi tải cao (S1) | `qa:calm-zone` mở rộng: `getAnimations()` trong `[data-ui="card"]` chứa câu chưa trả lời = 0 (trừ con trỏ nhập) |
| L-02 | **Sai → đáp án đúng + lý do IELTS hiện ngay, tĩnh, ≥ 17px, ở chỗ dễ đọc**; không bay, không nhấp nháy, không bị hiệu ứng che | phản hồi ngay sau lỗi có lợi rõ nhất (S2) | e2e: sau `answer.miss` ≤ 400 ms phần tử `answer-reveal` hiển thị, không có animation đang chạy trên nó |
| L-03 | **Đúng → phản hồi ngắn ≤ 600 ms**, giải thích là tuỳ chọn (nút "Vì sao?") | phản hồi tốn thời gian có thể giảm hiệu quả tổng (S2) | giữ cổng "tổng juice 1 câu ≤ 600 ms" |
| L-04 | Mọi hoạt cảnh thưởng **tua được bằng 1 chạm**; thưởng lặp lại trong phiên **rút gọn** (lần 1 đầy đủ, sau đó ≤ 0.4 s) | không ăn thời gian học; Clash Royale | e2e chạm giữa thưởng → trạng thái cuối ≤ 1 khung |
| L-05 | **Cường độ juice theo nhịp chế độ**: nhanh (V1, V2, V3, N-series) đầy đủ; chậm (R1–R3, W1–W2, S1–S2, X1) chỉ phản hồi tối thiểu trong bài + 1 khoảnh khắc cuối | juice mọi thứ hợp vòng lặp nhanh (S5) | bảng `juiceProfile` theo game id trong skin, unit test |
| L-06 | **[Ngược]/tự nhớ lại** trình bày như thử thách "vàng" đẹp hơn (khuyến khích chọn), không phạt khi sai | retrieval practice (S3) | reviewer |
| L-07 | **Streak mềm**: có "ngày nghỉ" (1/tuần), không màn/âm "mất streak", streak chỉ tính ngày **có ≥ 1 phiên thật** | né mất mát, streak thay thế hành vi học (S4) | unit test logic hiển thị (đọc dữ liệu sẵn có, không đổi cách lưu) |
| L-08 | Không bảng xếp hạng, không may rủi/pity, hạng phản ánh kết quả thật | Finch; INV-SK-05 | grep |

## 11. 12 ý tưởng từ nhiều game (đưa vào Taste Gate từng skin — `10-PLAN` Đợt 3)
| # | Ý tưởng (nguồn) | Paper | Lofi | Pixel |
|---|---|---|---|---|
| I-01 | **Thưởng bay vật lý về HUD** (Royal Match) | tick đỏ bay thành số trên đầu tờ đề | đốm sáng bay vào ly phin/lịch | coin + EXP bay vào thanh HUD, tick leo nốt |
| I-02 | **Lộ hạng có báo màu trước 300 ms** (gacha, không may rủi) | mực dấu hiện màu trước khi đập | ánh cửa sổ ấm/lạnh trước polaroid | rương gỗ/bạc/vàng rung trước khi mở |
| I-03 | **Thưởng lặp lại rút gọn** (Clash Royale) | dấu nhỏ lần 2+ | đồ mở khoá thứ 2 trong phiên pop nhanh | rương thứ 2 mở 0.4 s |
| I-04 | **Sai = giải thích ngay/tĩnh; đúng = ngắn** (S2) | đáp án viết tay bên lề + lý do in | note vàng + lý do | hộp thoại NPC nói lý do (chữ hiện ngay, không typewriter khi là giải thích) |
| I-05 | **Calm mở rộng** (S1) | — | — | — (cả 3 như L-01) |
| I-06 | **Tiến bộ kể bằng thế giới** (Florence, Finch) | tập hồ sơ dày lên, giấy chứng nhận treo | cây ra hoa sau 7 ngày, mèo mang lá về | đường map mở, NPC đổi câu chào |
| I-07 | **Nhóm từ kiểu Connections** (NYT) | nhóm đúng được khoanh chung 1 vòng mực | 4 note gom thành 1 xấp kẹp | 4 thẻ gộp thành 1 "lá bài nhóm" |
| I-08 | **Máy trạng thái nhỏ cho nhân vật** (Duolingo) | cây bút: nghỉ / sẵn sàng / chấm / ăn mừng | mèo: ngủ / ngẩng / vẫy / đi qua / liếm chân | NPC: chờ / nói / vui / gợi ý |
| I-09 | **Tự khớp chỗ + âm vật liệu** (Tiny Glade) | kẹp giấy tự gài | đồ mới tự đặt đúng kệ | vật phẩm tự vào túi đồ |
| I-10 | **Streak mềm** (Mobbin, Finch) | ô ngày trên phiếu, ngày nghỉ = ô "Nghỉ" | lịch bloc, ngày nghỉ = tờ vẽ ly trà | ngọn lửa, ngày nghỉ = lửa trại |
| I-11 | **Thẻ tổng kết lưu ảnh** (neal.fun) | phiếu có dấu | polaroid | thẻ save slot |
| I-12 | **Mỗi khu một vật thể nhận diện** (Fields of Mistria) | 6 loại giấy/biểu mẫu khác nhau | 6 vật trên bàn | 6 vùng map khác hẳn |
