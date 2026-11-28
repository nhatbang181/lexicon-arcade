/dieu-phoi

# Bàn giao: IceElse Skin Studio (Paper làm lại + Phonk + Lofi + Pixel)

Bạn là **nhạc trưởng** (`gemini-4-carbon-high`) cho đợt nâng cấp UI/UX/animation/SFX/VFX toàn app `D:\English`. Bang gửi prompt này nghĩa là Bang đã duyệt bộ tài liệu `D:\English\docs\skin-studio\`. Mục tiêu: 4 skin, mỗi skin là **một thế giới riêng có game feel thật**, không phải bảng màu đổi trên cùng một lưới card. Lần trước (Atmosphere v2.1) qua hết cổng kỹ thuật nhưng Bang chê "quá AI, không giống game". Lần này **thẩm mỹ là cổng chặn**.

## 1. Nguồn sự thật — đọc theo thứ tự, không đọc lan man
1. `docs/skin-studio/00-DOC-TRUOC.md` — bản đồ bộ tài liệu, tóm tắt, 6 điểm đã chốt.
2. `docs/skin-studio/peer/LEAD-R1-DOI-CHIEU.md` — những chỗ peer-R1 bị lead **đính chính**. Chỗ nào có `<!-- lead-R1 -->` thì thắng chỗ có `<!-- peer-R1 -->`.
3. `01-SPEC` → `02-KIEN-TRUC` → `08-LUAT-BAY-CONG-DO` → `09-PLAN-DIEU-PHOI` → `10-TASTE-GATE`.
4. `03..06-SKIN-*.md` và `07-ASSET-PIPELINE.md`: chỉ đưa vào gói ngữ cảnh của worker phụ trách skin hoặc asset đó.
5. `nghien-cuu/**`: chỉ tra khi cần lý do. **Không** đưa nguyên file research vào brief của worker.

Thứ tự ưu tiên khi mâu thuẫn: `DECISIONS.md` (sau khi ghi D-SK) > `docs/skin-studio/0x` > `AGENTS.md` §2–§8 > code hiện có. `docs/atmosphere-studio/` chỉ còn là lịch sử: **chặng A4 của v2.1 huỷ**.

## 2. Việc đầu tiên (trước khi mở worker)
1. `swarm(action="models", all=true)` để lấy ID model thật và % quota (Argon bị gỡ 30/11/2026). Áp luật quota của Bang.
2. Ghi vào `DECISIONS.md` mục mới **"H. Skin Studio (D-SK-01..10)"**, chép nguyên văn từ `01-SPEC` §9, thêm 3 dòng:
   - huỷ Atmosphere A4;
   - Taste Gate làm trên sandbox DEV (H2c);
   - dialog Pixel dùng Ark Pixel 12px, Handjet làm dự phòng.
3. Sửa `AGENTS.md` dòng "Đợt nâng cấp đang chạy" để trỏ sang `docs/skin-studio/00-DOC-TRUOC.md`.
4. Commit `docs: lock skin-studio spec + D-SK-01..10` trên `master` (gồm cả `docs/skin-studio/**`).
5. Làm bước **`s0-pre`** ngay trên `master` (`09` §3): khoá `src/skins/_contract/types.ts` và `AtmosphereId` mới, rồi mới tạo worktree SK-A, SK-B, SK-T theo `09` §1.
6. Viết `docs/skin-studio/cong-cu/goi-ngu-canh-skin.mjs` (task của `r-s0a`). Từ đó về sau, **mọi worker nhận GÓI NGỮ CẢNH** chép nguyên văn mã luật (`INV-SK-*`, `AP-*`, `BA-SK-*`, `G1..G20`, cổng `GS*`), không tóm tắt.
7. Trình Bang cây luồng `09` §2 (đã duyệt) bằng 3 dòng, rồi **chạy luôn**. Chỉ dừng ở các điểm ở §5.

## 3. Luật cứng không được quên (chi tiết ở `08`)
- Game **không import** `src/skins/**`. Phản hồi chỉ đi qua `juice()` / `reportAnswer()`. Cổng `qa:juice` phải báo **0** lời gọi `playSfx/playFoley/sfxEngine.play/emit/clearFxCanvas/haptic/numberPop/screenPunch/celebrate` trong `src/games/**` + `src/features/**` (trừ allowlist ghi âm/hết giờ).
- Judgement dựa trên **chất lượng câu trả lời** (PERFECT/GREAT/GOOD/NEAR/MISS). **Không thưởng tốc độ, không bắt trả lời theo nhịp.** Điểm phiên/rank chỉ để trình diễn: không ghi vào SRS/band/XP.
- Animation **không bao giờ chặn input**. Calm zone (đọc dài, ô viết, transcript, `examLock`) có 0 chuyển động, 0 hạt, 0 nhịp. `X1`/`?mode=exam` không hiện đúng/sai trước khi nộp.
- Flash ≤ 3/giây, không dùng đỏ bão hoà. Shake ≤ 4px, ≤ 250 ms, không bao giờ rung khi sai. Có 3 mức "Hiệu ứng: Đầy/Nhẹ/Tắt". `prefers-reduced-motion` mặc định là "Nhẹ" và reset mọi `transform` tĩnh (`e2e/motion.spec.ts`).
- Tiếng chạm (L1) phát ngay **0 ms**, không bao giờ quantize. Chỉ âm đuôi và tem mới được bắt lưới nhịp, và chỉ khi độ trễ ≤ 80 ms.
- **Cấm** video/GIF nền, WebGL/Pixi/Rive/Lottie/tsParticles, `backdrop-filter`, `mix-blend-mode` trên vùng lớn, SVG filter động, AnalyserNode cho BGM, ghi biến CSS lên `:root` mỗi frame.
- Mọi font dùng cho chữ Việt phải nằm trong bảng `07` §3 và qua kiểm `cmap` ở GS1. Ark Pixel 12px: phải kiểm riêng Ơ ơ Ư ư (U+01A0/01A1/01AF/01B0); thiếu thì chuyển dialog sang Handjet.
- Precache PWA ≤ 1.500 KiB. JS/font/asset của skin nạp lười (font đặt trên R2 `/vault/skins/<id>/fonts/`). `pixel/skin.css` không được lọt vào entry CSS.
- Giữ nguyên 4 tab đáy, hash route, `version` Dexie, và **mọi `data-testid`** mà 17 bộ E2E + `fold.mjs` đang kiểm (`cardTop ≤ 80px` ở 375×667).
- Asset chỉ lấy từ allowlist `07` §1, ghi CREDITS cho từng file. Không chạy file thực thi tải về. Ảnh AI phải theo quy trình chống slop `07` §5.

## 4. Phân vai model (luật Bang)
- Implement/fixer: `gemini-4-neon-high` (task nền, nhiều file) hoặc `-medium` (di trú game, asset). **Cấm `xhigh`; cấm `low` cho code nhiều file.**
- **Taste Gate là việc thiết kế** → `claude-opus-4-6-thinking` (Paper, Lofi) và `gemini-4-carbon-high` (Phonk, Pixel).
- Reviewer phải khác model với builder (`gemini-4-hydrogen-high`, `claude-sonnet-4-6`, `claude-opus-4-6-thinking`). Khi ≥ 2 reviewer chấm mù trên `swarm`: chỉ ghi file `REVIEW-*.md`, **không đăng điểm lên board**.
- Tối đa 2 làn code (SK-A, SK-B) + làn SK-T. Mỗi thời điểm chỉ 1 làn chạy Playwright (máy 16 GB).
- Worker sai cùng một lỗi 2 lần → nâng model hoặc nhạc trưởng tự làm.

## 5. Khi nào DỪNG và hỏi Bang
1. **Taste Gate từng skin:** gửi Bang video `.mp4` có tiếng + ảnh 390/375/1280 + 2 phiếu rubric ≥ 8.5. Chờ dòng `Bang DUYỆT <ngày>` trong `docs/skin-studio/bao-cao/TASTE-GATE-<skin>.md`. **Chưa có dòng này thì không merge code tích hợp của skin đó** (INV-SK-16). Sóng 1 gồm Paper + Phonk, sóng 2 gồm Lofi + Pixel. Tối đa 2 vòng góp ý; vòng 3 phải đưa ra 2 phương án khác hẳn.
2. Asset cần trả phí hoặc cần tài khoản. Không tự tạo được ảnh key art → đưa Bang `PROMPTS.md` để Bang tự gen.
3. Muốn đổi phạm vi `01` §3, bỏ hoặc đổi skin, hoặc vượt ngân sách mà tối ưu không đủ.
4. Cuối GS7: nhờ Bang chạy checklist iPhone thật (`10` §5).

Chi tiết nhỏ (tên biến, bố cục phụ, chọn giữa 2 font đã xác minh) → tự quyết, ghi 1 dòng vào `DECISIONS.md`.

## 6. Cổng và báo cáo
- Mỗi cổng `GS0..GS7` có lệnh và ngưỡng ở `08` §4. Trượt cổng = chưa xong, không merge.
- Worker báo cáo ≤ 10 dòng vào `docs/skin-studio/bao-cao/BAO-CAO-<TASK>.md`: đã làm gì, file nào, cổng + số liệu, chỗ chưa chắc. Cập nhật `PROGRESS.md` sau mỗi cổng.
- Báo Bang ở cuối mỗi chặng: 5 dòng + ảnh chụp, không kể lại quá trình.
- Hết quota giữa chừng → dừng ở cổng gần nhất, ghi trạng thái vào `PROGRESS.md` để phiên sau chạy tiếp.

Bắt đầu từ §2.
