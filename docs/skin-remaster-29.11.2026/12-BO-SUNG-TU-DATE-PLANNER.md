# 12 · Bổ sung từ dự án "Đi Đâu Nè" (date-planner) — bài học đã kiểm chứng

> Nguồn đọc 29/11/2026: `D:\Booking\date-planner\docs\game\01-LUAT-CUNG.md`, `04-ASSET.md`, `05-UI-UX-ANIMATION.md`, `06-HIEU-NANG.md`, `reports\Nghiên cứu game cozy cho web.md`, công cụ `docs\game\tools\*.mjs`. Chỉ mang sang thứ **áp được** cho Lexicon; mỗi mục ghi nơi áp.

## 1. Công cụ đo — mang sang nguyên ý (port, không copy mù)
| Công cụ date-planner | Làm gì | Port sang Lexicon | Cổng |
|---|---|---|---|
| `perf-fps.mjs` (Chrome headless, `--cpu 4` ≈ iPhone tầm trung, `--cpu 2` ≈ iPad, kịch bản `steps-*.json`) | FPS trung bình, p95 khung, long task | `scripts/qa/perf-fps.mjs` + `scripts/qa/steps/<skin>-{hub,play,result}.json` | **FPS ≥ 55, p95 ≤ 24 ms, 0 long task > 50 ms** trong đoạn slam dấu / mở khoá đồ / chuyển cảnh pixel (chặt hơn `skin-perf` hiện tại: bổ sung, không thay) |
| `anim-audit.mjs` | tìm animation bắt trình duyệt vẽ lại liên tục (không chạy GPU) | `scripts/qa/anim-audit.mjs` → `npm run qa:anim-audit` | exit 0; ≤ 12 animation vô hạn mỗi màn |
| `profile-idle.mjs` | hàm JS tốn CPU nhất khi đứng yên | `scripts/qa/profile-idle.mjs` | dùng để điều tra khi `skin-perf` Hub rảnh đỏ |
| Kiểm dọn dẹp bằng console | `document.getAnimations().filter(a=>a.playState==='running').length` | thêm vào `e2e/skin-perf.spec.ts`: rời `/play/*` về Hub → chỉ còn animation của Hub | — |
- **Bài học 25/11 của date-planner:** nền chấm bi animate `background-position` gây long task 50–170 ms dù JS ≈ 0 → **luôn chạy `anim-audit`** (khớp AP-10 của Lexicon).
- Đo trên máy thật: HUD dev bật bằng cờ (`?perfhud=1`) lấy mẫu thời gian giữa khung rAF, báo p50/p95 và số khung > 20 ms — vì **Safari không có Long Tasks / Long Animation Frames**; dùng ở GS7 iPhone.

## 2. Âm thanh — thư viện theo chất liệu (bài học Unpacking)
- Unpacking có > 14.000 file foley, giảm bằng 3 mẹo: **nhóm chất liệu chung**, luật **"chất liệu mềm hơn thắng"**, lớp **"gia vị"** cho món đặc biệt; tiếng nhấc phải **ngắn và gọn** (chậm hơn 1 khung là thấy trễ).
- Áp vào Lexicon:
  - **Paper**: bộ cue theo **mặt bàn** (gỗ sồi / laminate / óc chó) cho `paperDown`, `stampThunk` (`04-PAPER` §6.2) — luật "mềm hơn thắng": đặt giấy lên xấp giấy dày → dùng tiếng "giấy trên giấy" dù bàn là gỗ.
  - **Lofi**: đồ mở khoá phát âm theo chất liệu khi pop vào phòng (gốm: chậu cây; thuỷ tinh: bể cá; gỗ: kệ; vải: gối mèo; nhựa: radio) — 5 nhóm × 3 biến thể.
  - **Pixel**: không áp (âm 8-bit theo hành động).
- **Thang Peggle**: cùng 1 tiếng, cao dần theo chuỗi (mỗi bán cung ×1.059) trên **ngũ cung 0, 2, 4, 7, 9, 12** → combo nghe hưng phấn mà không thêm file (khớp `sfxBank` sẵn có). iOS: nướng sẵn 6 cao độ thành cue riêng thay vì đổi `playbackRate` lúc chạy nếu nghe méo.
- Sai chỉ là 1 tiếng "bụp" trầm mềm — **không còi báo lỗi** (khớp AP-06).
- **iOS công tắc im lặng**: Lexicon **đã xử lý** (`src/core/audio/duckingCoordinator.ts:235-250`: SFX-only → `ambient` chủ ý tôn trọng nút im lặng theo D-AT-05; có nhạc → `playback`). Không đổi mặc định; chỉ thêm tuỳ chọn "Phát âm cả khi gạt im lặng" (T0.6). Định dạng: **m4a AAC** cho mọi âm (Lexicon đã đúng — date-planner từng im lặng vì chỉ có `.ogg`).

## 3. Hình & chuyển động — mẫu đã chạy tốt
- **"Rửa ảnh" polaroid** (Lofi Kết quả): chồng 2 lớp ảnh (bản phai + bản màu) rồi animate `opacity` 1–2 s — **không** dùng `filter` (luật cấm animate filter).
- **"Phòng sáng dần"** (Lofi): 1 lớp gradient ấm vẽ sẵn, `opacity` tăng theo % tiến độ phiên (0 → .35), không đổi `brightness` — dùng cho quầng đèn bàn theo combo/tiến độ.
- **Polaroid**: lề dưới ≈ 18–20% chiều cao ảnh, nghiêng ngẫu nhiên ±2–4° (seed), hạt phim tĩnh 3–6%, washi ở góc, font viết tay chỉ cho chú thích.
- **Bảng màu ~10 màu** cho mỗi skin (bài học A Little to the Left) → Lofi key art khoá ≤ 10 màu chủ đạo (siết hơn ≤ 8 + 2 nhấn).
- Thông số "đã tay" (điểm khởi đầu, chỉnh tay — **chỉ áp cho thẻ Hub, màn thưởng, rương, toy; KHÔNG áp lên `[data-ui="choice"]` khi đang đọc/làm câu IELTS 45 phút**, nơi scale nhấn ≤ `1.02`, tilt ≤ `±2°`, idle = `0`): nhấc scale 1.08–1.12, nghiêng ≤ 8°; thả đúng 60–100 ms nén 1.08/0.92 rồi bật easeOutBack 150–200 ms, 4–8 hạt; hoàn thành nhóm khựng 40–60 ms + 12–20 hạt nảy so le 30–50 ms; **rung màn tắt mặc định** ở skin êm (Lofi), tối đa 2–4 px/100–150 ms cho khoảnh khắc lớn (Paper: chỉ con dấu cuối). <!-- peer-R1 -->
- Gợi ý không chữ trước, chữ chỉ khi đứng yên 4–5 s (áp cho onboarding lần đầu của mỗi skin: "Chạm ô để tô chì" chỉ hiện nếu chưa chạm sau 5 s; **tắt hoàn toàn phần nhún 0–2 s khi `prefers-reduced-motion`, `examLock`, `calm`, hoặc `navigator.webdriver`** để không làm lệch `e2e/motion.spec.ts`, `qa:fold`, `qa:skin-parity`). <!-- peer-R1 -->

## 4. Luật nền tảng iOS (bổ sung bẫy)
| Mã | Bẫy | Cách tránh |
|---|---|---|
| BA-SK-38 | Safari khoá rAF ~60 Hz (kể cả ProMotion), PWA màn hình chính luôn 60 Hz, Low Power Mode thấp hơn | thiết kế cho 60 fps, bước thời gian biến thiên `dt` kẹp 50 ms |
| BA-SK-39 | iOS **không có `navigator.vibrate`**; mẹo checkbox switch đã bị vá ở iOS 26.5 | cảm giác tay trên iPhone chỉ từ âm + hình; haptic chỉ Android |
| BA-SK-40 | Thiếu bộ nhớ iOS **Jetsam giết tiến trình `WebContent` và tải lại trang không báo lỗi JS** (trần backing store `<canvas>` ~224–256 MB, tổng tiến trình ~300–450 MB trên iPhone thường) | giữ tổng ảnh + `<canvas>` giải mã ≤ 48 MB (`08` §6); gán `img.src = ''` khi dỡ ảnh giờ/đồ không dùng; gán `canvas.width = 0; canvas.height = 0` trước khi tháo `<canvas>` khỏi DOM; tiến trình phiên đã lưu qua `attemptRepo.saveProgress` (`db.ts:69`) <!-- peer-R1 --> |
| BA-SK-41 | Ảnh > 2× kích thước hiển thị phí bộ nhớ | `srcset` đúng khổ; script kiểm ảnh lớn hơn 2× chỗ hiển thị trong `shots` |

## 5. Khổ màn bắt buộc chụp (mở rộng từ date-planner)
Lexicon hiện chụp 390, 375, 820, 1280. Thêm: **430×932** (iPhone Pro Max), **1180×820** (iPad ngang), **1366×768** (laptop) — vào `npm run shots` của GS5/GS6/GS7.

## 6. Quy trình
- **Contact sheet** cho mọi bộ asset rồi **tự mở ảnh xem** (date-planner `04-ASSET` §4) — đã có ở GS1, giữ.
- **Người kiểm ≠ người viết, ưu tiên khác hãng** (Gemini viết → Claude kiểm và ngược lại) — khớp luật reviewer mù khác model.
- Hai agent **không bao giờ** sửa chung 1 file; ghi file đang giữ vào bảng trạng thái trước khi làm → Lexicon dùng `docs/skin-studio/bao-cao/TRANG-THAI-v3.md` (mới) cho Đợt 3–4.
