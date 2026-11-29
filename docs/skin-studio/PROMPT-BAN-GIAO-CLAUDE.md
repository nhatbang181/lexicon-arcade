# PROMPT BÀN GIAO CHO CLAUDE — IceElse Skin Studio (Tiếp nối từ `ffc0346` / `ce8cbc4`)

> **Cách dùng:** Copy toàn bộ phần bên dưới (từ `---` trở đi) dán trực tiếp cho Claude Code / Claude Opus làm việc trong workspace `D:\English`.

---

Bạn tiếp quản và hoàn tất đợt **IceElse Skin Studio** cho project **`D:\English`** (**Lexicon Arcade V3 "Lộ trình 8.0"** — app luyện thi IELTS Academic 6.0 → 8.0, Cloudflare Pages + Private R2 + D1 + Zero Trust Access).

## 1. Chỉ thị trực tiếp của Bang & Thứ tự nguồn sự thật
- **Mục tiêu:** Xây hoàn chỉnh **4 thế giới skin sâu có game-feel thật** (`standard` Paper làm lại · `phonk` · `lofi` · `pixel`), mỗi skin đủ 8 lớp (Color tokens, Material `[data-ui]`, Lazy Vietnamese-verified Fonts, Motion Grammar, Juice Bus + Governor G1–G20, Sound Kit + Beat Clock, Lazy Layout Slots, Voice tự nhiên).
- **Chế độ chạy của Bang (29/11/2026):** Bang đã chốt **"cứ làm all xong đi rồi tôi chấm sau"** — **KHÔNG dừng chờ Bang ký giữa Wave 1 và Wave 2**; chạy liền mạch tới khi hoàn tất 100% cả 4 skin + Chặng 7 (`GS7`) rồi mới trình trọn bộ ảnh/video/báo cáo cho Bang nghiệm thu 1 lần. Tuy nhiên, **vẫn giữ nguyên 100% kỷ luật chất lượng**: mỗi skin phải qua **2 reviewer mù độc lập (`≥ 8.5/10`, `0` AI slop)** trước khi tích hợp, và mọi cổng `GS4 → GS5 → GS6 → GS7` phải xanh tuyệt đối.
- **Luật ngôn ngữ IELTS tiếng Việt (`D-SK-11` — BẮT BUỘC):** Mọi chữ hiển thị trên UI (app chính + cả 4 skin) PHẢI tuân thủ skill vừa tạo:
  - `C:\Users\nhatb\.gemini\config\skills\ielts-vn-copy\SKILL.md`
  - `C:\Users\nhatb\.gemini\config\skills\ielts-vn-copy\references\glossary.md`
  - Nguyên tắc: song ngữ học thuật tự nhiên 80/20 chuẩn British Council VN / IDP / ZIM / DOL / Prep (giữ tiếng Anh chuẩn cho `Band`, `Reading`, `Passage`, `Task 1/2`, `TFNG`, `Collocation`, `Paraphrase`, `Distractor`, `Overview`, `Dictation`, `Shadowing`, `Mock Test`, `BPM` trong player…; xóa sạch giọng công văn hành chính, dịch máy, và ép ẩn dụ skin làm mờ nghĩa IELTS).
- **Thứ tự nguồn sự thật (khi mâu thuẫn):** `D:\English\DECISIONS.md` (`D-SK-01..11`) > `D:\English\docs\skin-studio\00..10` (trong đó `<!-- lead-R1 -->` ở `peer/LEAD-R1-DOI-CHIEU.md` thắng `<!-- peer-R1 -->`) > `D:\English\AGENTS.md` §2–§8 > code hiện có.
- **Gói ngữ cảnh nguyên văn:** Khi giao việc cho subagent/worker, luôn tạo gói nguyên văn bằng:
  `node docs/skin-studio/cong-cu/goi-ngu-canh-skin.mjs <TASK> <builder|reviewer|fixer>` (không tự tóm tắt luật).

---

## 2. Trạng thái Disk, Git Worktree & Tài nguyên hiện tại (29/11/2026 13:54 VN)

| Vị trí | Nhánh / Commit | Trạng thái hiện tại |
|---|---|---|
| `D:\English` | `master` @ `ffc0346` | Đã gộp `GS0` (`d7a1dfb`), `devLocalVaultSkins` (`ff97d44`), Chặng 3 (`r-s3b-codemod` + `r-s3a-shell` + `f-gs3` `599741a`), Chặng 4 (`r-s4-a` + `r-s4-b` `f6e76c0`), `D-SK-11` (`587e24d`), và `r-copy-app` (`ffc0346`, 23 file copy tiếng Việt tự nhiên). Untracked: `docs/skin-studio/bao-cao/REVIEW-GS3.md`, `REVIEW-GS4.md`, `docs/skin-studio/goi/*`. |
| `D:\English-wt\SK-A` | `feat/skin-a` @ `ffc0346` (Vite `5460`, PW `4460`) | Có 1 file WIP chưa commit `src/features/settings/SettingsScreen.tsx` do `f-gs4` mới sửa dở phần tràn ngang 375px trước khi tạm dừng (xem `git diff` để nối tiếp ngay). |
| `D:\English-wt\SK-B` | `feat/skin-b` @ `ffc0346` (Vite `5470`, PW `4470`) | Sạch, sẵn sàng cho Chặng 5 (`r-s5-phonk`) & Chặng 6 (`r-s6-pixel`). |
| `D:\English-wt\SK-T` | `feat/skin-taste` @ `ce8cbc4` (Vite `5480`, PW `4480`) | Chứa đầy đủ Taste Gate **Paper (`standard`)** & **Phonk (`phonk` Vòng 2 `60 fps`)** đã áp `ielts-vn-copy`, kèm `scripts/taste/record-sandbox.mjs` (hỗ trợ `--skin`, `--port`, `--fps 60`, WebAudio `MediaRecorder`, `ffmpeg +faststart`, `beatSyncLog`). Untracked: `docs/skin-studio/bao-cao/REVIEW-TG-phonk-2A.md`. |
| `D:\English-assets\skins\` | Ngoài Git (`GS1` ĐẠT) | **65/65 file** đã qua `verify_skins_pack.py` EXIT 0 (`19/19` `.woff2` 0 thiếu dấu Việt; **Ark Pixel 12px proportional 5.9 KB ĐẠT 100%** gồm `Ơ/ơ/Ư/ư` và `▶/▼`; 8 track Phonk + `beatgrid.json`; 4 chiptune Pixel; 4 SFX sprite `-22 LUFS`; 7 texture tĩnh; 4 `PROMPTS.md`). Vite DEV phục vụ tại `/vault/skins/*` qua `devLocalVaultSkins()`. |

---

## 3. Tiến độ chi tiết (Đã xong vs Việc cần làm tiếp)

### Đã hoàn tất
- ✅ **Chặng 0 (`GS0`):** ĐẠT (`503/503` WCAG AA 7 theme, `0` leaks, toàn bộ QA scripts + core engine + governor G1–G20 + `beatClock` + `sfxBank`).
- ✅ **Chặng 1 (`GS1`):** ĐẠT (`65/65` assets tại `D:\English-assets\skins\`, `0` Git leaks).
- ✅ **Chặng 3 + Chặng 4 code + `r-copy-app`:** Đã merge lên `master` (`ffc0346`). Kiểm tĩnh xanh 100%: `tsc = 0`, `vitest = 120/120 (1.048/1.048 PASS)`, `qa:contrast/colors/jargon/skin-contract/font-glyph/juice/calm-zone = 0`, `qa:fold = 12/12`, `Precache = 1446.65 / 1500 KiB`.
- ✅ **Taste Gate Paper (`standard`):** ĐẠT 2 reviewer mù Vòng 2 (`9.45/10` & `9.20/10`, TB **`9.33/10` · `0` slop**), và đã cập nhật sạch copy `ielts-vn-copy` + chụp/quay lại 15 PNG + 2 MP4 ở `ce8cbc4` (`cardTop = 57px`, `4/4` fold, `THUNK` vượt `+8.5 dB`).
- 🟡 **Taste Gate Phonk (`phonk` Vòng 2 @ `ce8cbc4`):** Đã sửa sạch 8 lỗi Vòng 1 (Anton khổng lồ nghiêng ở Sảnh/Hôm nay, `0px` shift K4, tia chạm Magic Tiles, `HẠNG S · QUÁ MƯỢT`, cel shadow, `Be Vietnam Pro` cho TFNG K5, `540+800Hz` cowbell, video **`60 fps`** + `beat-sync-{390,1280}.json` lệch `0.11–1.00` khung) và áp `ielts-vn-copy`. **Reviewer mù 2A đã chấm ĐẠT `9.40/10 · 0 slop`** (`D:\English-wt\SK-T\docs\skin-studio\bao-cao\REVIEW-TG-phonk-2A.md`).

### Kế hoạch thực thi tiếp theo (theo đúng thứ tự ưu tiên)

#### Bước 1 — Chốt sạch Cổng `GS3 + GS4` trên `master` VÀ đóng Reviewer 2B cho Phonk (chạy song song được)
1. **Sửa 4 lỗi CHẶN trong `D:\English\docs\skin-studio\bao-cao\REVIEW-GS4.md`** (tiếp nối trên `D:\English-wt\SK-A`, kiểm `git diff SettingsScreen.tsx` đang dở):
   - **[CHẶN 1] `e2e/exam-and-planner.spec.ts:580`:** `#/settings` ở `375×667` tràn ngang `14px` → sửa `SettingsScreen.tsx` / `SkinPicker.tsx` về `0px` overflow.
   - **[CHẶN 2] `e2e/juice-listening.spec.ts:153,278`:** L1 thiếu `popTexts` `+5 XP` & `highlight` SFX; L2 thiếu `popTexts` `XP` (`81ecef3` thay `numberPop` bằng `reportAnswer`) → khôi phục qua `juice(...)` bus (`execute.ts` + L1/L2) để giữ **`qa:juice = 0`**.
   - **[CHẶN 3] `e2e/juice-writing.spec.ts:181,257,306`:**
     - `PlayScreen.tsx:300`: bỏ gắn `calm={isReadingRoute}` lên cả `<main data-ui="stage">` cho W1/W2 (Calm Zone chỉ khóa vùng đọc/ô viết, không chặn hạt chúc mừng khi nộp W1 Training / W2!).
     - `PlayStage.tsx:35-44`: giữ 1 cây JSX ổn định khi đổi `examLock` (không swap `SlotHost` ↔ `defaultStage` làm remount `W1EssayLab` mất `essayMode` và mất `data-theme="exam"` ở `w1-writing-workspace`).
   - **[CHẶN 4] `e2e/skin-perf.spec.ts:108`:** `over33Pct = 6.21% > 5%`, chạy lẻ `answerLong100To150 = 2 > 1` → soi diff `eb994e8` trên `V1DailyRun.tsx` & tối ưu đường nóng V1 để PASS `2/2` lượt liên tiếp (`over33Pct <= 4.5%`, `answerLongOver150 = 0`, `answerLong100To150 <= 1`, **KHÔNG nới ngưỡng test**).
   - Merge lên `master`, chạy hậu kiểm `GS4` xác nhận **`121/121` E2E PASS** (`REVIEW-GS4.md` → `ĐẠT GS3 + GS4`), rebase `SK-A` & `SK-B`.
2. **Đóng Taste Gate Phonk Vòng 2:** Chạy **1 reviewer mù 2B** độc lập (KHÔNG đọc `REVIEW-TG-phonk-2A.md` hay `TASTE-GATE-phonk.md`) chấm `ce8cbc4` tại `D:\English-wt\SK-T`, ghi `REVIEW-TG-phonk-2B.md` (ngưỡng `≥ 8.5/10`, `0` slop). Nếu đạt → cập nhật `TASTE-GATE-phonk.md` & commit trên `SK-T`. *(Nếu phát hiện lỗi nhỏ như badge `✕ MISS` cắt `...` trên 390px thì ghi chú sửa luôn ở Chặng 5 hoặc vá nhanh).*

#### Bước 2 — Chặng 5 (Tích hợp Wave 1: Paper + Phonk) ∥ Chặng 6a (Taste Gate Wave 2: Lofi → Pixel)
- **Chuẩn bị:** Merge `src/skins/standard/skin.css`, `src/skins/phonk/skin.css`, `docs/skin-studio/bao-cao/taste/{standard,phonk}/parity-spec.json` (và báo cáo) từ `SK-T` lên `master`, rebase `SK-A` & `SK-B`.
- **Chặng 5 (`r-s5-paper` trên `SK-A` ∥ `r-s5-phonk` trên `SK-B`):**
  - Đọc gói `r-s5-paper-builder.md` & `r-s5-phonk-builder.md` (`03-SKIN-PAPER.md`, `04-SKIN-PHONK.md`, `02-KIEN-TRUC-SKIN-ENGINE.md`).
  - Nối đầy đủ `src/skins/standard/**` (skin.css thật + lazy slots HUD/Hub/Play/Result + OMR/con dấu THUNK + các ghi chú tinh chỉnh từ `REVIEW-TG-standard-2B`: `⊕` gọn `< sm`, WAAPI `stroke-dashoffset`, vùng chạm `[Ngược] ≥ 44px`, chuyển bút chì/bi trên mobile, grain `0.065`) và `src/skins/phonk/**` (lazy `skin.css` + lazy slots Track-Select/HUD tachometer/Rank Slam + `beatClock` nối `beatgrid.json` thật + cowbell 808 + sidechain ducking + `e2e/beat-sync.spec.ts`).
  - **Bắt buộc kiểm `GS5` (`rv-gs5`):** `qa:skin-parity` (cả Paper & Phonk khớp `parity-spec.json`), `e2e/beat-sync.spec.ts`, `e2e/skin-perf.spec.ts` (cả Paper & Phonk), `qa:fold`, `qa:taps`, `size-budget --strict-leaks` (**Precache `≤ 1500 KiB`**, toàn bộ `phonk/skin.css` & slots PHẢI lazy!).
- **Chặng 6a (Taste Gate Wave 2 trên `SK-T`, cổng `5480` — nhớ KHÔNG chạy Playwright đồng thời với `GS5`):**
  - **Lofi (`r-tg-lofi`, theo `05-SKIN-LOFI.md` + `ielts-vn-copy`):** `src/skins/lofi/skin.css` (file ship thật) + sandbox 7 khung `#/dev/skin-sandbox/lofi` + `RainWindow` canvas `≤ 30 fps` (dừng khi tab hidden/Calm Zone) + chế độ ngày/đêm + vật phẩm mở khóa góc phòng + âm mưa/lofi thật từ `D:\English-assets\skins\lofi\` → quay 15 PNG + `parity-spec.json` + 2 `.mp4` có tiếng thật → **2 reviewer mù độc lập (`≥ 8.5/10`, `0` slop)**.
  - **Pixel (`r-tg-pixel`, theo `06-SKIN-PIXEL.md` + `ielts-vn-copy`):** `src/skins/pixel/skin.css` (BẮT BUỘC lazy ngoài entry CSS!) + sandbox 7 khung `#/dev/skin-sandbox/pixel` + font `Ark Pixel 12px` thật (`0` thiếu dấu Việt!) + bản đồ thế giới 6 khu ở Hub + thoại typewriter theo `Intl.Segmenter` NFC + âm ZzFX (`≤ 2 KB`) + chiptune thật từ `D:\English-assets\skins\pixel\` + sub-palette Game Boy / Cotton Candy → quay 15 PNG + `parity-spec.json` + 2 `.mp4` có tiếng thật → **2 reviewer mù độc lập (`≥ 8.5/10`, `0` slop)**.
  - *(Lưu ý ảnh minh họa key art Lofi/Pixel: kiểm tra `D:\English-assets\skins\{lofi,pixel}\PROMPTS.md` và asset đã có sẵn trong `D:\English-assets\skins\` — chỉ dùng asset sạch không có chữ giả/slop, ưu tiên CSS/SVG/Canvas pixel-crisp đồng nhất nếu chưa có ảnh key art sạch).*

#### Bước 3 — Chặng 6b (Tích hợp Wave 2: Lofi + Pixel → `GS6`)
- Merge `lofi/skin.css` + `pixel/skin.css` + parity-specs từ `SK-T` → chạy `r-s6-lofi` (`SK-A`) ∥ `r-s6-pixel` (`SK-B`).
- Tích hợp `RainWindow` (`≤ 30 fps`, pause on hidden), vendored ZzFX (`≤ 2 KB`), NFC `Intl.Segmenter` typewriter, 6-zone world map Hub (mở `≤ 150 ms`), `qa:pixel-grid`, đảm bảo `'pixelated'` **0 xuất hiện** trong entry CSS (`size-budget.mjs`).
- Kiểm định **`GS6`** (`qa:skin-parity` cả Lofi & Pixel, `skin-perf`, `qa:fold`, `qa:taps`, `size-budget --strict-leaks` `≤ 1500 KiB`).

#### Bước 4 — Chặng 7 (Đánh bóng toàn diện & Cổng cuối `GS7`)
- Rà soát `skin-perf` cả **4 skin** (`standard`, `phonk`, `lofi`, `pixel`), `a11y` 40/40, `motion` (reduced-motion), mức hiệu ứng Đầy/Nhẹ/Tắt, offline/quota, rà lại copy tiếng Việt lần cuối theo `ielts-vn-copy`, `npm run verify:all` xanh 100%.
- **2 reviewer mù cuối (`GS7`, ngưỡng `≥ 9.0/10` mỗi skin, `0` slop)** đối chiếu trực tiếp app thật (không chỉ sandbox) trên cả 4 skin!
- Cập nhật `PROGRESS.md`, `README.md`, `CHANGELOG.md`.
- **Dọn worktree an toàn trên Windows (BẮT BUỘC làm đúng thứ tự):**
  ```powershell
  cmd /c rmdir D:\English-wt\SK-A\node_modules
  cmd /c rmdir D:\English-wt\SK-B\node_modules
  cmd /c rmdir D:\English-wt\SK-T\node_modules
  git -C D:\English worktree remove D:\English-wt\SK-A
  git -C D:\English worktree remove D:\English-wt\SK-B
  git -C D:\English worktree remove D:\English-wt\SK-T
  ```
- **Bàn giao cuối cho Bang chấm:** trình bảng điểm 4 skin, ảnh/video demo cả 4 skin, checklist 8 mục test iPhone thật (`10-TASTE-GATE.md` §5 → `bao-cao/IPHONE-CHECK.md`) và lệnh đồng bộ R2:
  `rclone sync "D:\English-assets\skins" "cf-r2:lexicon-vault-private/skins" --progress`

---

## 4. Các luật cứng & bẫy chết người KHÔNG ĐƯỢC VI PHẠM
1. **Windows Directory Junction Trap:** `SK-A/B/T\node_modules` là directory junction trỏ về `D:\English\node_modules`. **TUYỆT ĐỐI KHÔNG** chạy `git worktree remove --force` khi chưa `cmd /c rmdir ...\node_modules` trước (sẽ xóa sạch `node_modules` của repo gốc!).
2. **Trần Precache PWA (`1446.65 / 1500 KiB`, chỉ còn ~53 KiB):** Mọi skin (`phonk`, `lofi`, `pixel`) CSS, slot React, `RainWindow`, `zzfx`, và asset đều PHẢI lazy-load (`LAZY_CHUNK_GLOBS` + `/vault/skins/*`) để Precache luôn `≤ 1500 KiB`. Entry CSS cấm chứa `'pixelated'`.
3. **RAM 16 GB:** Không bao giờ chạy Playwright ở 2 worktree cùng lúc.
4. **Bất biến kiến trúc (`08-LUAT-BAY-CONG-DO.md`):**
   - `src/games/**` & `src/features/**` không bao giờ import `src/skins/**` (`qa:skin-contract = 0`); `qa:juice = 0` (chỉ trừ allowlist hệ thống).
   - Judgement (`PERFECT/GREAT/GOOD/NEAR/MISS`) chỉ dựa trên chất lượng đáp án — không theo tốc độ/nhịp; điểm phiên & Hạng S–C chỉ để hiển thị (không đụng SRS/Band/XP, không ghi số Band trong huy hiệu hạng).
   - Calm Zone (`[data-ui="passage"]`, input, textarea, transcript, `examLock`): 0 animation/particle/tilt/beat.
   - Tap SFX (L1) phát ngay `0 ms` (không quantize); không `backdrop-filter`, `mix-blend-mode`, `will-change`, `feTurbulence`, không animate `box-shadow`/`filter`/`background-position`; 0 hex/rgb trần trong `src/skins/*/skin.css`.
   - Bảo toàn 4 tab đáy, hash route, Dexie version, mọi `data-testid` cũ, `qa:fold` (`cardTop ≤ 80px` @ `375×667`), và `e2e/motion.spec.ts` (`transform === 'none'` khi reduced-motion).
