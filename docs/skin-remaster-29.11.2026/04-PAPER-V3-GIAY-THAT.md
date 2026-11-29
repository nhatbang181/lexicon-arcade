# 04 · PAPER v3 — "Giấy thật" (giữ bố cục, thay vật liệu + âm thanh)

> Id `standard`. Tên "Phòng thi giấy". File này **bổ sung** `docs/skin-studio/03-SKIN-PAPER.md`: giữ nguyên §1 định vị, §2 bảng màu, §5 bố cục, §6 ngữ pháp sự kiện, §10 giọng chữ, §11 Calm/examLock (đã qua Taste Gate 9.33). **Thay** §4 vật liệu, §7 âm thanh, §8 VFX, §9 asset.

## 1. Mục tiêu "giấy thật" đo được
Một người nhìn ảnh chụp màn hình 390px ở khung Kết quả phải nói "giấy in thật đặt trên bàn", không phải "trang web màu kem". Năm dấu hiệu vật lý bắt buộc (reviewer tick từng cái):

| # | Dấu hiệu giấy thật | Hiện tại (v2) | v3 làm bằng |
|---|---|---|---|
| P1 | **Thớ giấy** nhìn thấy khi để ý (sợi, đốm, độ không đều) | grain procedural đều tăm tắp | **scan giấy thật CC0** → tile 512px liền mạch, nướng sẵn màu giấy |
| P2 | **Ánh sáng** không phẳng: một góc sáng hơn, mép tối nhẹ | màu phẳng | `radial-gradient` tĩnh mô phỏng đèn bàn trên-trái + vignette mép tờ |
| P3 | **Bóng tiếp xúc** thật: sát mép tờ đậm, xa mép mờ, 2 góc dưới hơi cong lên nên bóng loe | 1 `box-shadow` CSS đều | **ảnh bóng 9-slice** nướng từ mô phỏng (bóng tiếp xúc + bóng xa + 2 góc loe), gắn bằng `border-image` trên lớp giả `::before` |
| P4 | **Mực có thớ**: chì graphite lấp lánh xám bạc, mực đỏ thấm vào thớ, dấu son không đều | nét SVG trơn, mask grunge sinh | **mask scan thật**: vệt tô chì, nét bút đỏ, mực dấu cao su |
| P5 | **Đồ vật thật** trên bàn: kẹp bướm/kẹp giấy kim loại, ghim, mặt bàn gỗ | SVG kẹp giấy phẳng | ảnh cắt nền (cutout) kim loại thật / sinh AI có kiểm slop, WebP alpha |

## 2. Lớp dựng một tờ giấy (thứ tự từ dưới lên, mọi lớp đều tĩnh)
```
[data-ui="stage"] mặt bàn  : màu --color-bg + desk-oak-512.webp (gỗ sồi sáng, độ tương phản thấp, tile) + vignette bàn
  └ tờ giấy (.sheet)       : ::before = sheet-shadow-9slice.webp (border-image, tràn 24px ra ngoài tờ)
                              nền = paper-exam-512.webp (thớ giấy ngà, đã nướng màu #F7F4EC) — tile
                              ::after = ánh sáng: radial-gradient(trên-trái, trắng .10 → trong suốt) + linear mép tối .04
     ├ nội dung in (chữ)   : Source Serif 4, mực --color-text
     ├ phiếu trả lời       : paper-answer-512.webp (giấy trắng hơn, mịn hơn, #FCFBF7) + khung OMR màu dropout
     ├ vết chì / mực       : mask-image scan thật (§4)
     └ đồ vật              : clip-binder.webp / staple.webp đặt tuyệt đối ở mép, xoay seed
```
- Tile thớ giấy **đã chứa màu giấy** (nướng offline: `màu giấy × độ sáng thớ`) → **không cần `mix-blend-mode`** (INV-SK-12).
- Tờ xoay seed −0.6°…+0.6° giữ nguyên v2; reduced-motion → `transform: none`.
- Mặt bàn: gỗ sồi sáng là mặc định; tuỳ chọn "Bàn thi" (laminate xám nhạt) và "Bàn tối" (gỗ óc chó, cho học đêm) trong SkinPicker › tuỳ chọn Paper. Cả 3 dùng chung một ảnh bóng.

## 3. Chuyển động "vật lý giấy" (giữ grammar v2, thêm độ thật)
- **Lật trang** (`route.*`, `card.flip`): `rotateY` quanh mép trái 520 ms (giữ v2) + **dải bóng uốn** = 1 ảnh gradient nướng sẵn chạy ngang bằng `transform: translateX` (không animate `background-position`) + mép trang sáng 1px. Không page-curl 3D thật.
- **Đặt tờ xuống bàn** (`session.start`): tờ rơi từ +12px, `scale 1.01→1`, bóng 9-slice từ opacity .4 → 1 (bóng "hạ cánh") 280 ms.
- **Con dấu THUNK** giữ v2, thêm: ảnh mực dấu scan + **vết mực lem** (1 ảnh) hiện sau 80 ms; giấy dưới dấu "lún" bằng lớp tối .06 hình dấu 120 ms.
- **Tô chì OMR**: vệt chì scan lộ ra bằng `clip-path: inset(0 100% 0 0) → inset(0 0 0 0)` `steps(4)` 140 ms (thay `scaleX` để thớ chì không bị giãn); **bắt buộc giữ `opacity: 0` khi rỗng, `0.92` khi đã tô, `0.15` khi tẩy** để khi `prefers-reduced-motion` tắt `transition` + reset `transform/rotate/scale/translate: none !important` (`e2e/motion.spec.ts`) trạng thái ô vẫn phân biệt rõ. <!-- peer-R1 -->
- **Tẩy**: vết chì giảm opacity về .12 + vụn tẩy 3 hạt (canvas) — "vết tẩy ma" giữ suốt phiên như v2.

## 4. Mask & ảnh scan cần có (nguồn ở `07-ASSET-V3` §2.1)
| Asset | Spec | Ghi chú |
|---|---|---|
| `paper-exam-512.webp` | tile liền mạch 512², ≤ 45 KB, màu nướng `#F7F4EC` | từ scan CC0; kiểm không lộ đường nối khi lặp 3×3 |
| `paper-answer-512.webp` | 512², ≤ 35 KB, `#FCFBF7`, thớ mịn hơn | |
| `desk-oak-512.webp` / `desk-laminate-512.webp` / `desk-walnut-512.webp` | 512², ≤ 40 KB mỗi cái, tương phản thấp (không tranh chữ) | ambientCG Wood CC0 |
| `sheet-shadow-9slice.webp` | 256², viền 9-slice 48px, alpha | nướng bằng `bake_paper.py` (bóng gần + xa + 2 góc loe) |
| `pencil-fill-mask.webp` | 128×40 alpha | scan vệt tô bút chì 2B (tự chụp — `07-ASSET-V3` §5) |
| `redpen-tick-{1..6}.svg` | path đã vẽ lại từ scan nét tick thật, 2 lớp | 6 biến thể để không lặp |
| `redpen-texture-mask.webp` | 128² alpha | mask thấm mực đỏ, áp lên nét SVG bằng `mask-image` |
| `stamp-ink-{s,a,b,c}.webp` | 512², ≤ 40 KB, alpha | mực dấu scan; chữ trong dấu là chữ sống đặt trong khung + mask mực |
| `ink-bleed.webp` | 256² alpha | vết lem sau dấu |
| `clip-binder.webp`, `paperclip.webp`, `staple.webp` | alpha, ≤ 20 KB mỗi cái | ảnh thật cutout hoặc sinh AI qua 5 kiểm slop |

Ngân sách ảnh first-load Paper v3: **≤ 200 KB** (giấy 2 + bàn 1 + bóng 1 + kẹp 1 + mask chì + ánh phòng thi) — số chốt ở `08-HIEU-NANG` §2; dấu/lem/mực đỏ/đồ trên bàn tải sau `requestIdleCallback`.

## 5. Âm thanh v3 — **foley thật** thay DSP
| Cue (giữ tên bank v2) | Biến thể | Nguồn ưu tiên |
|---|---|---|
| `pencil` (tô ô) | 8 | **tự thu** bút chì 2B trên giấy (điện thoại, phòng yên) → Freesound CC0 → Sonniss |
| `eraser` | 3 | tự thu tẩy cao su → Freesound CC0 |
| `pageTurn` | 5 | OpenGameArt "book page flips" CC0 / Sonniss |
| `riffle` | 2 | Sonniss / Freesound CC0 |
| `redTick` / `redCross` / `circle` | 4 / 2 / 2 | tự thu bút dạ đỏ quẹt giấy |
| `deskBell` | 1 | Freesound CC0 / Sonniss |
| `stampLight` / `stampThunk` (2 lớp) | 2 / 2 | tự thu dấu gỗ đập bàn (lớp 1 "cộp" gỗ + lớp 2 giấy nén) / Sonniss impact gỗ |
| `paperDown` / `clip` / `clockTick` | 2 / 2 / 1 | Freesound CC0 / Kenney |
| `penClick` (bút bi, tuỳ chọn) | 2 | tự thu |
- Xử lý: cắt sát, fade 5 ms, khử ồn nhẹ, **không reverb**, −22 LUFS sprite, peak ≤ −1 dBTP, mono 96 kbps (giấy cần độ chi tiết cao hơn 64 kbps). Tổng ≤ 600 KB gồm 3 bộ mặt bàn (số chốt `08` §2).
- "Tiếng phòng thi" tuỳ chọn: room tone thật 47 s + 61 s (Sonniss/Freesound CC0) + đồng hồ tích tắc.

## 6. NÂNG CẤP MAX (Bang 29/11: "level max về mọi thứ trong chất lượng")
Mọi mục dưới đây **thêm** vào §1–§5; vẫn giữ luật Calm Zone, Tiết chế, `examLock`.

### 6.1 Hình — "chụp thật"
| Hạng mục | Max làm gì | Chi phí lúc chạy |
|---|---|---|
| Ánh sáng theo giờ thật | Chọn 1 trong 3 "ánh phòng thi" **lúc mở phiên** (không đổi giữa phiên): *sáng* (nắng xiên từ cửa sổ trái, bóng cửa chớp mờ trên bàn — 1 ảnh `light-morning.webp` alpha), *chiều* (ánh vàng ấm thấp), *tối* (đèn bàn trên-phải, quầng ấm). Người dùng ép được trong tuỳ chọn | 0 (ảnh tĩnh) |
| Độ sâu bàn | Mặt bàn có **vật trang trí ngoài vùng học**: bút chì 2B gọt dở + vụn gỗ, cục tẩy đã mòn góc, thước kẻ, đồng hồ đeo tay úp, thẻ dự thi kẹp — 5 ảnh alpha, đặt ở lề desktop ≥ 1024px, **ẩn trên mobile**; riêng mobile `< 768px` giữ **1 kẹp giấy nhỏ ở góc trên tờ đề** (`[data-art="clip"]`, ngoài vùng chữ, ≥ 44×44px vùng chạm vô hình) làm toy chạm được (`13` §5) <!-- peer-R1 --> | 0 |
| Giấy có "lịch sử" | Tờ đề có nếp gấp đôi mờ (1 ảnh normal nướng thành sáng/tối), góc dưới phải hơi quăn (ảnh alpha), vết kim bấm ở góc trái trên | 0 |
| Chữ in thật | Tiêu đề in dùng **ink-trap nhẹ**: lớp ảnh `print-grain-mask.webp` làm `mask-image` cho tiêu đề lớn (≥ 28px) — chữ có lỗ mực rất nhẹ như in laser; **không áp cho chữ đọc** | raster 1 lần |
| Viết tay giám khảo | Nét bút đỏ chạy theo **path ghi lại từ nét tay thật** (Bang hoặc lead vẽ trên tablet/chuột 1 lần, lưu SVG): ✓ ×6, ✗ ×3, ○ ×3, ◎, hanamaru, gạch dưới ×3, mũi tên chú thích ×2; mỗi lần vẽ chọn ngẫu nhiên biến thể + lệch xoay ±4° | WAAPI `stroke-dashoffset` (chỉ ở cột chấm, ngoài vùng đọc) |
| Con dấu cấp 2 | Dấu kết quả có **3 lớp**: mực chính, quầng thấm loang (ảnh), vết dấu in hụt 1 góc (chọn ngẫu nhiên 1 trong 4 mask) → không bao giờ giống hệt nhau | transform/opacity |
| Chấm bài như máy OMR | Trước bút đỏ: phiếu trượt qua **khe máy quét** 600 ms (thanh sáng xanh-trắng chạy dọc phiếu bằng `translateY`, 1 lần), rồi bút đỏ chấm — chạm để bỏ qua | 1 lần |
| Giấy chứng nhận lên level | Giấy dày màu ngà, **dấu nổi (emboss) nướng sẵn** từ normal map + ánh sáng cùng hướng với "ánh phòng thi" hiện tại; ruy băng lụa đỏ (ảnh); rút khỏi phong bì xi đỏ | 1 lần |
| Highlight bút dạ thật | Dải bút dạ dùng **mask vệt dạ quét thật** (đầu vệt đậm, mép răng cưa, chỗ chồng đậm hơn) thay gradient | 0 |
| Giấy nhớ | Sticky note có **cong mép dưới** (ảnh bóng) + keo mờ ở mép trên | 0 |

### 6.2 Âm — "nghe như ngồi phòng thi"
- Foley thu thật cho **mọi** cue (không còn DSP), mỗi cue 4–8 biến thể + random pitch ±3%, random gain ±1.5 dB (round-robin không lặp liền kề — `sfxBank` sẵn có).
- **Âm theo vật liệu bàn**: đặt giấy/đập dấu trên *gỗ sồi* khác *laminate* khác *gỗ óc chó* (3 bộ cue `paperDown`, `stampThunk` lớp gỗ).
- **Ambience phòng thi** tuỳ chọn (mặc định tắt): room tone + điều hoà xa + 1 tiếng ho/ghế kéo xa mỗi 2–4 phút (ngẫu nhiên, −34 LUFS), đồng hồ treo tường. Tắt tự động ở Listening.
- Âm thanh dừng hết trong `examLock` trừ tô chì/tẩy (đúng D-SK-07).

### 6.3 Trải nghiệm
- **Chế độ bút**: Bút chì 2B (mặc định) · Bút bi đen (phiếu IELTS thật từ 01/05/2025) · Bút gel — đổi nét, mask, âm.
- **"Phòng thi thật"** cho `X1 Mock Test`: đồng hồ giám thị lớn, thông báo "Còn 10 phút" bằng **tờ giấy giám thị giơ lên** (ảnh tay cầm biển, trượt vào 1 lần), không âm báo chói.
- **Tập hồ sơ**: mọi phiếu đã chấm lưu thành chồng giấy trong "Tập hồ sơ" — lật lại xem như lật giấy thật: đọc **chỉ-đọc** 10 bản ghi gần nhất từ bảng `db.attempts` **đã có sẵn** (`src/core/storage/db.ts:59-75`, lọc `status === 'final'`, lấy `gameId, mode, endedAt, score, total, items`), **không thêm bảng/version Dexie** và không import ngược vào `src/skins/**` (truyền dữ liệu tóm tắt qua `slotProps` của `HubLayout`/`TodayLayout`). Copy toàn skin khoá chặt `ielts-vn-copy` (`glossary.md` §2.B: `"Bài luyện hôm nay"`, `"Vào làm bài"` cho bài thường và chỉ dùng `"Vào phòng thi"` cho `X1 Mock Test`, `"Đã nộp bài"`, `"Kết quả bài làm"`, `"Bùa hỗ trợ"`, đúng 1 `[data-ui="btn-primary"]`/màn). <!-- peer-R1 -->

## 7. Kiểm slop & "giấy thật" (reviewer tick)
- [ ] P1–P5 ở §1 đều thấy được ở khung 4 và khung 6 (ảnh 390 và 1280).
- [ ] Phóng 200% ảnh chụp: thớ giấy không lặp lộ ô vuông 512 (kiểm đường nối).
- [ ] Chữ in vẫn ≥ 14:1 trên giấy (thớ giấy không làm bẩn chữ — tile phải tương phản thấp: độ lệch sáng ≤ 6%).
- [ ] Không có âm "noise lọc" nào nghe như máy: mọi tiếng là vật thật.
- [ ] Không thứ gì chạy liên tục trong vùng đọc; ánh sáng/bóng hoàn toàn tĩnh.
