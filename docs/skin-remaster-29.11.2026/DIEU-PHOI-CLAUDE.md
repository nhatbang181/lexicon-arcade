# ĐIỀU PHỐI TRÊN CLAUDE — Skin Remaster v3 (thay `PROMPT-BAN-GIAO-ANTIGRAVITY.md`)

> Bang chốt 29/11/2026: *"xong tất cả dùng 1 cái tương tự /dieu-phoi nhưng của Claude, không cho Antigravity làm, làm chất lượng từng task, làm dần dần (không phải vì quota hết mà làm ẩu)"* + *"tài nguyên liên quan đều thoải mái tải, không bị chặn bởi bản quyền"*.
> → Đây là **ngoại lệ rõ ràng** cho luật quota của skill `dieu-phoi` (Claude chỉ làm `.md`): lần này **Claude Code thực thi toàn bộ**. `PROMPT-BAN-GIAO-ANTIGRAVITY.md` giữ làm lưu trữ, không dùng.

## 1. Nguyên tắc chạy
1. **Tuần tự, từng task một là mặc định**; chỉ chạy song song khi 2 task khác hẳn file và không cùng cần Playwright (RAM 16 GB). Không vội: mỗi task phải qua cổng của nó **trước khi** mở task kế.
2. **Chất lượng hơn tốc độ**: builder dùng effort `high`; task lỗi 2 lần → nâng model hoặc nhạc trưởng tự chẩn đoán gốc rễ (`superpowers:systematic-debugging`) rồi mới giao lại.
3. **Gói ngữ cảnh nguyên văn** (`node docs/skin-studio/cong-cu/goi-ngu-canh-skin.mjs <TASK> <vai>`, sau T0.4) — không tóm tắt luật cho worker.
4. **Người kiểm ≠ người làm** và **khác model**; reviewer không nhận báo cáo/điểm của builder hay của reviewer kia.
5. **Báo Bang theo mốc** (cuối mỗi Đợt): 1 bảng ngắn + ảnh/video; không dừng chờ ký, trừ: (a) `GA-ART` nếu Bang chọn chặn, (b) cần Bang tải tay (`BANG-VIEC-TAY.md`), (c) phải xoá dữ liệu, (d) đổi phạm vi.
6. **Trạng thái sống** ở `docs/skin-studio/bao-cao/TRANG-THAI-v3.md` (task, người giữ file, cổng, kết quả) + `PROGRESS.md` cuối mỗi Đợt → phiên mới đọc là chạy tiếp được.
7. **Tải tài nguyên**: theo `07-ASSET-V3` §0 (mọi license miễn phí, không lọc bản quyền) + `15-ASSET-MEGA-LIST`. Hai việc Claude vẫn không tự làm: rip YouTube/Spotify/TikTok, lấy fan-art nhân vật có sẵn — Bang thả vào `bgm-rieng\` / `art-rieng\`.

## 2. Phân vai model (Claude-only)
| Vai | Model · effort | Dùng cho |
|---|---|---|
| Nhạc trưởng | Opus 5.5 (phiên này) | chia việc, giữ cổng, gộp, chẩn đoán, sửa `.md` |
| Builder lõi / thẩm mỹ | **Opus** · high | T3.5 lõi dùng chung, Taste Gate từng skin (Đợt 3), slot tích hợp phức tạp |
| Builder theo spec rõ | **Sonnet** · high | Đợt 0 sửa lỗi, gỡ Phonk, script tải/nướng/âm thanh, tích hợp theo parity |
| Việc cơ học | **Haiku** · medium | chạy lệnh đo, chụp ảnh, gom số liệu, kiểm danh sách file |
| Reviewer mù A | **Sonnet** · high | mọi cổng kỹ thuật + Taste Gate |
| Reviewer mù B | **Fable** · high | Taste Gate + GS7 (khác model với cả builder Opus và reviewer A) |
| Fixer | model khác builder gốc · high | sửa theo REVIEW |
Ghi chú: "khác hãng" (Gemini) không còn — thay bằng **2 model Claude khác nhau + chấm mù + bộ tham chiếu cố định `tham-chieu/`**; Bang là trọng tài cuối ở GS7.

## 3. Cây flow (thứ tự chạy thật)
```
Nhạc trưởng: Opus — chia việc, giữ cổng, gộp
Đợt 0 (SK-A)
  r-gs4-fix        T0.1 sửa 4 lỗi CHẶN GS4            → Sonnet high
  rv-gs4           121/121 e2e + REVIEW-GS4 ĐẠT       → Haiku (chạy) + Sonnet (đọc kết quả)
  r-merge-docs     T0.2 merge + commit docs            → nhạc trưởng
  r-go-phonk       T0.3 gỡ Phonk 28 file + di trú      → Sonnet high
  rv-gs-go         cổng GS-GO                          → Fable high
  r-goi-ngu-canh   T0.4                                → Sonnet high
  r-perf-tools     T0.5 port perf-fps/anim-audit       → Sonnet high
  r-audio-opt      T0.6 tuỳ chọn im lặng               → Sonnet medium
  r-vault-local    T0.8 vault cục bộ + offline         → Sonnet high
Đợt 1 (assets, ngoài git — chạy xen khi Đợt 0 chờ Playwright)
  r-v3-dp          T1.0 lấy từ date-planner            → Sonnet high
  r-v3-tai         T1.1–T1.2 nguồn + tải + BANG-TAI-TAY → Sonnet high (+ trình duyệt mở trang)
  ⏸ Bang tải tay (không chặn: dùng dự phòng)
  r-v3-sfx         T1.5–T1.7 âm thanh + QC + SOURCES   → Sonnet high
  rv-gs1-am        audio_qc + soundboard               → Haiku chạy, nhạc trưởng xem số
Đợt 2 (art)
  r-spike-img      T2.0 kiểm image tool                → Opus high
  r-paper-art      T2.1–T2.2                           → Sonnet high
  r-lofi-art       T2.3                                → Opus high
  r-pixel-art      T2.4 (+ T2.4b mẹo NPC: Opus viết, Fable duyệt chuyên môn) → Sonnet high
  r-tham-chieu     T2.4c                               → nhạc trưởng
  GA-ART           (chặn hoặc không — theo Bang)
  r-art-mass       T2.5 sản xuất hàng loạt             → Opus high (ảnh) + Sonnet (script)
  rv-gs1-v3        verify_skins_pack --v3              → Haiku chạy, Sonnet đọc
Đợt 2.5 (SK-A, sau Đợt 0, song song Đợt 1–2; xong trước Đợt 3)
  r-v3-core        lõi dùng chung (slot, skinPrefs, SoundKit v3, WebAudio mixer, ChoiceCard, fxTier, qa) → Opus high ; rv → Sonnet high
Đợt 3 (SK-T rebase sau 2.5; từng skin khi asset sẵn: Paper → Lofi → Pixel)
  r-v3-tg-<skin>   code thật + sandbox + quay 60 fps   → Opus high
  rv-v3-tg-<skin>-A / -B   chấm mù ≥ 9.0, 0 slop       → Sonnet high / Fable high
Đợt 4A (Paper SK-A → rồi Lofi SK-B; tích hợp code song song được, Playwright lần lượt) → rv-gs5
Đợt 4B (Pixel) → rv-gs6
  r-v3-s5/s6-<skin>                                    → Sonnet high (Opus nếu trượt 2 lần)
  rv-gs5 / rv-gs6                                      → Fable high
Đợt 5 polish + GS7 (2 reviewer mù ≥ 9.3 trên app thật: Sonnet + Fable) + dọn worktree + bàn giao
Song song tối đa: 1 làn nặng (Playwright/dev server) + 1 làn nhẹ (script asset/.md)
```

## 4. Mẫu brief cho mỗi worker (≤ 10 dòng báo lại)
```
Mục tiêu (1 câu):
Worktree / cổng Vite / cổng PW:
File được sửa:            File cấm sửa:
Gói ngữ cảnh: <dán output goi-ngu-canh-skin.mjs>  — thiếu/nghi ngờ thì tra file gốc theo mã
Cổng phải qua (lệnh + ngưỡng):
Báo lại: đã làm gì · file nào · cổng ra sao (số thật) · chỗ chưa chắc
```

## 5. Báo cáo cuối
Bảng `task | model | cổng | kết quả`, ảnh/video 3 skin × 7 khổ, `IPHONE-CHECK.md` cho Bang, lệnh `rclone sync`, phần chưa kiểm ghi rõ.
