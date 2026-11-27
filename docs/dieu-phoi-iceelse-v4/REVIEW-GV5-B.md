# REVIEW MÙ CỔNG GV5 — REVIEWER B (`rv-gv5-b`)

- **Đối tượng rà soát:** `D:\English-wt\VS-A` · nhánh `feat/vocab-studio-a` · Vòng 1 `@ 00e5a38` (`:4500/:4501`), Hậu kiểm `@ c037288`.
- **Nguồn đối chiếu:** `03-LUAT-CUNG-BAY-VA-CONG-DO-TONG.md` (§1.1 `INV-VS-01..14`, §2.1 `BV-01..27`, §4 Rubric), `01-SPEC-CHI-TIET-VOCAB-STUDIO.md`.
- **Phán quyết cuối (sau hậu kiểm `c037288`):** **`ĐẠT GV5`** (**9.48 / 10** · **0 CHẶN · 0 NẶNG · 0 NHẸ**; Vòng 1 `@ 00e5a38`: `8.72 / 10`, `CẦN VÁ` với `3 NẶNG · 6 NHẸ`).

---

## 1. Bảng Điểm 5 Tiêu Chí *(Sau hậu kiểm `c037288`)*

| # | Tiêu chí | Trọng số | Điểm | Quy đổi | Nhận xét cốt lõi (Vòng 1 → Hậu kiểm `c037288`) |
|---|---|---:|---:|---:|---|
| 1 | Đúng Spec & Bất biến cứng (`INV-VS-01..14`, `BV-01..27`) | `×3` | **9.6** | **28.80** | Đã vá dứt điểm cả 3 `NẶNG`: `FlashcardStudyScreen` render đúng 4 bậc `stage` & truyền `desiredRetention` (`0.88/0.91/0.92`); `QuickLookupModal` giữ van `8/15`; `extensions/iceelse-clipper` `typecheck` PASS độc lập. |
| 2 | Chất lượng trải nghiệm & thẩm mỹ ảnh chụp (`360/375/390/1280` × light/dark) | `×2` | **9.3** | **18.60** | Đã soi lại `vocab-375x667-light.png` (có dữ liệu thật `3 từ đang học · 0 Hộp chờ`, placeholder gọn) & `study-back-{375x667,1280x800}-light.png` (IPA US + 4 nút chấm rõ, `0 px` tràn); nút modal/sheet/gym ≥ `44px`. |
| 3 | Độ bền dữ liệu, đồng bộ, offline & an toàn bảo mật | `×2` | **9.5** | **19.00** | `normalizeSentence` phía server (`syncSeq.ts`) đã đồng bộ strip dấu câu với client; `options.html` sạch tên biến/header kỹ thuật; giữ nguyên Dexie v4, FSRS, JWKS RS256, offline queue 500 mục. |
| 4 | Hiệu năng thực tế (`INP`, `CLS`, `FPS`, `Precache`) | `×1.5` | **9.5** | **14.25** | `JS #/ = 162.01 KB gz`, `CSS = 89.02 KB`, `Max lazy = 48.76 KB gz`, `Precache = 1354.61 KiB`, `0` leaks; `extensions/iceelse-clipper/dist/` giảm xuống `74.90 KiB` (`76,700 B < 75 KiB`). |
| 5 | Ngôn ngữ `tuoi-teen`, A11y & không phá E2E | `×1.5` | **9.4** | **14.10** | `qa:colors = 0`, `qa:jargon = 0` (`313` web + `11` file ext `.html,.ts,.css`), `qa:contrast = 0` (`144` cặp), `vocabStudio` + `vocab.test` `24/24` PASS, ext `20/20` PASS; 12 suite E2E cũ chưa chạy lại ở lượt hẹp này. |
| **Tổng** | **Thang chuẩn 10** *(đạt ≥ 9.0, không trục < 8.5, 0 CHẶN, 0 NẶNG)* | **10** | — | **9.48** | **`ĐẠT GV5`** — toàn bộ `3 NẶNG + 6 NHẸ` của Vòng 1 đã đóng sạch trên `c037288`. |

---

## 2. Bảng Số Đo Thực Tế (Chạy trực tiếp tại `D:\English-wt\VS-A`)

| Hạng mục | Lệnh chạy thực tế | Kết quả đo | Ghi chú phạm vi |
|---|---|---|---|
| TypeScript Web & Functions | `npx tsc --noEmit -p . ; npx tsc --noEmit -p tsconfig.functions.json` | **PASS** (`0` lỗi, exit `0`) | `"ts-fsrs": "6.0.0"` ghim cứng (`package.json:44`). |
| Vitest Web + Functions | `npm test -- --run` | **PASS** (`102` file, `945` test, `21.41s`) | Gồm `personalVocab`, `queuePersonal`, `gymEngines`, `syncClient`, `n4Bridge`, `vocabStudio`, `api/vocab.test.ts`. |
| QA Tĩnh (`colors`, `jargon`, `contrast`) | `npm run qa:colors ; npm run qa:jargon ; npm run qa:contrast` | **PASS** (`0` colors / `313` file; `0` jargon / `313` file; `144` cặp dark/light/exam `0` lỗi WCAG) | Sạch token semantic & copy web. |
| QA Ngân sách & Precache | `node scripts/qa/size-budget.mjs --strict-leaks` | **PASS** (`JS #/ 162 KB gz` ≤250; `CSS 89.02 KB` ≤130; `Max lazy 48.76 KB gz` ≤120; `Precache 1354.49 KiB / 143 files` ≤1500; `0` rò) | `dist/sw.js` loại trừ chunk Vocab Studio khỏi precache, khớp `lexicon-chunks`. |
| Extension Typecheck | `npm --prefix extensions/iceelse-clipper run typecheck` | **FAIL** (`TS2688: Cannot find type definition file for 'chrome'`) | `extensions/iceelse-clipper/node_modules` thiếu deps, root cũng không có `@types/chrome`. |
| Extension Test & Jargon | `npm --prefix extensions/iceelse-clipper test ; node scripts/qa/internal-jargon.mjs --dir extensions/iceelse-clipper/src` | **PASS** (`2` file, `20` test; `0` jargon / `10` file `src/`) | `clipper.test.ts` (8) + `v4Features.test.ts` (12). |
| Extension Build (`dist/`) | `npm --prefix extensions/iceelse-clipper run build` | **81.26 KB raw** (`83,209 B` / 13 file) · **65.63 KB JS raw** (`67,208 B`) · **30.37 KB gzip** (`31,098 B`) | JS raw < 75 KB nhưng tổng `dist/` raw > 75 KB. |
| Playwright E2E (`PW_PORT=4500`, `PERF_STRICT=1`, Chrome) | `npx playwright test e2e/vocab-studio.spec.ts e2e/a11y.spec.ts e2e/motion.spec.ts e2e/perf.spec.ts e2e/offline.spec.ts e2e/v1-srs.spec.ts` | **PASS** (`69/69` test trong `6` suite, `5.8m`) | **Lưu ý phạm vi:** 12 suite E2E cũ còn lại trong `verify:all` chưa chạy lại ở lượt rà này. |
| QA Tap Targets & Fold (`:4501`) | `node scripts/qa/tap-targets.mjs --routes vocab,vocab/study ; node scripts/qa/fold.mjs` | **PASS** (`tap-targets`: `0/16` @360, `0/17` @1280, `0/1` `/vocab/study`; `fold`: `12/12 PASS`) | Mới quét DOM mặc định, chưa phủ nút mở bên trong modal/sheet. |
| Release Data / Golden AI | `npm run validate:data:release` / `node scripts/qa/vocab-acc.mjs` | **FAIL** / **0/60 (0%)** | `assets_credits.mjs` lệch LF→CRLF SVG khi checkout Windows (`w1.svg` 759 vs 760 bytes); `vocab-acc` fail do chưa bật local Wrangler/secrets `:8788`. |

---

## 3. Danh Sách Lỗi Vòng 1 `@ 00e5a38` *(Đã đóng ở `c037288` — xem §5)*

### Lỗi `CHẶN` (`0`) · `NẶNG` (`3` → `0`)

1. **`FlashcardStudyScreen` bỏ qua `stage` & `DR_PRODUCTION = 0.91` (`src/features/vocab/FlashcardStudyScreen.tsx:66-231`, `:204`; `queuePersonal.ts:138-153`):** UI không đọc `currentItem.stage` (mọi bậc đều hiện mặt trước nhận diện) và `handleRate` gọi `scheduleCard(currentItem.card, rating, now)` mặc định `0.88`, không truyền `desiredRetention` (`0.91`).
2. **`QuickLookupModal` vượt van `8/15` (`src/features/vocab/QuickLookupModal.tsx:165-189`, `INV-VS-02`):** `Học luôn` truyền thẳng `canActivateImmediately: learnImmediately` không kiểm `computePersonalNewLimit` / `valve.remainingToday > 0` như `VocabStudioScreen.tsx:220`.
3. **`extensions/iceelse-clipper` fail `typecheck` & `dist/` > 75 KB (`extensions/iceelse-clipper/{package.json:12,tsconfig.json:13,dist/}`):** `npm --prefix extensions/iceelse-clipper run typecheck` lỗi `TS2688` (thiếu `@types/chrome` trong worktree); `dist/` (13 file) tổng raw `83,209 B` (`81.26 KB > 75 KB`).

### Lỗi `NHẸ` (`6` → `0`)

1. **`e2e/vocab-studio.spec.ts:478-534`:** Thiếu `reload()` sau seed nên `vocab-*.png` chụp lúc trống (`0 từ`); `study-*.png` chưa chụp mặt sau kèm IPA US & 4 nút chấm; placeholder bị cắt nhẹ ở `360px`/`375px`.
2. **`VocabStudioScreen.tsx:630-646`:** Màn hình trống chưa auto-focus `searchInputRef` và chưa hiện 3 bước cài Extension `1. 2. 3.`.
3. **Nút `< 44px` trong modal/sheet/Gym:** `QuickLookupModal.tsx:394,440,470`, `VocabStudioScreen.tsx:547`, `VocabDetailPanel.tsx:621`, `VocabGymScreen.tsx:1203,1275`.
4. **`options.html:110-122` & `HUONG-DAN-CAI-DAT-D1-VA-EXTENSION.md:76`:** Lộ `EXT_API_KEY`, `CF-Access-Client-Id/Secret` trong nhãn UI; doc ghi `"Lưu & Kiểm tra kết nối"` lệch nút `"Lưu cài đặt"`.
5. **`personalVocabRepo.ts:47-54` vs `functions/api/_lib/syncSeq.ts:41-46`:** `normalizeSentence` phía server chưa strip dấu câu đầu/cuối như client.
6. **`VocabGymScreen.tsx:766-770`:** `Audio Walk` hiện gợi ý giữ sáng nhưng chưa gọi `navigator.wakeLock?.request('screen')`.

---

## 4. Điểm Sáng Xác Nhận Đã Đạt (Qua đọc code & kiểm chứng)

- **Bất biến lõi & FSRS:** `personalVocabRepo.ts:27-98` hash FNV-1a ổn định 3×, giữ 2 nghĩa khác hash cùng lemma; `queuePersonal.ts:16-130, 278-416` khóa van `8/15`, throttle `3`, pause `0` khi Recovery, Tinkham Guard `2` ngày, `snooze` 30d + `bumpEncounter`; `syncClient.ts:34-57` giữ `mergeSrsCard` đơn điệu.
- **Gym & Tích hợp Game:** `gymEngines.ts:10-12, 266-363, 738-767` khóa độ chín ≥21d (`speed_60s`, `contrastive`), ≥2 lần đúng (`story_weaver`), Audio Walk & Speed 60s ghi `exposures` với `0` lệnh ghi FSRS; `V1DailyRun`, `N4InputGarden`, `W1EssayLab` đọc `pvocab:*` & `/api/*` sạch sẽ, bảo toàn 4 tab đáy ở `App.tsx:137-173`.
- **Cloudflare Functions & Clipper:** `contextTranslator.ts:254-296, 396-534` bật `enable_thinking: false` + bare `json_schema` + đọc `content ?? reasoning_content ?? response` + timeout 4s + 0-AI fallback; `dictSources.ts` dùng `gtx dj=1` + 0 MyMemory + proxy audio R2; `auth.ts` RS256 JWKS cache 1h + XOR; `offlineQueue.ts` `redirect: 'manual'`; `content.ts` closed Shadow DOM `<iframe credentialless>` + fallback 150ms; `highlighter.ts` `CSS.highlights` 1px `0.5` + TreeWalker 7.5ms + debounce 250ms.

---

## 5. Kết Quả Hậu Kiểm Hẹp (`c037288`)

- **Phạm vi:** Đối chiếu `git diff 00e5a38..c037288` (18 file, `+741/-719`) cho toàn bộ `3 NẶNG + 6 NHẸ` của Vòng 1; chạy lệnh hậu kiểm hẹp & mở xem 3 ảnh chụp mới trong `test-results/vocab-studio/`. *(Không chạy lại 6 suite E2E đã pass ở Vòng 1 hay `e2e/vocab-studio.spec.ts` do `r-v5` đã chạy `:4430`.)*
- **Lệnh kiểm chứng thực tế tại `c037288`:**
  - `npx tsc --noEmit -p .` & `npx tsc --noEmit -p tsconfig.functions.json` → **PASS (`0` lỗi)**.
  - `npx vitest run src/features/vocab/vocabStudio.test.tsx functions/api/vocab.test.ts` → **PASS (`2` file, `24/24` test)**, gồm 2 test mới khóa 4 bậc `stage` + `DR` (`0.88`/`0.91`/`0.92`) và van `QuickLookupModal` về `inbox` khi `remainingToday === 0`.
  - `npm --prefix extensions/iceelse-clipper run typecheck` → **PASS (`0` lỗi)** nhờ `src/chrome-env.d.ts` + bỏ `"types": ["chrome"]` trong `tsconfig.json`.
  - `npm --prefix extensions/iceelse-clipper test` → **PASS (`2` file, `20/20` test)**.
  - `npm --prefix extensions/iceelse-clipper run build` → tổng `dist/` (13 file) **`76,700 B` (`74.90 KiB` < `75 KiB = 76,800 B`)**.
  - `node scripts/qa/size-budget.mjs --strict-leaks` → **PASS** (`JS #/ 162.01 KB gz`, `CSS 89.02 KB`, `Max lazy motion-B9pg5PGE.js 48.76 KB gz`, `Precache 1354.61 KiB / 143 files`, `0` rò).
  - `npm run qa:colors ; npm run qa:jargon ; npm run qa:contrast ; node scripts/qa/internal-jargon.mjs --dir extensions/iceelse-clipper/src --exts .html,.ts,.css` → **PASS (`0` colors, `0` jargon trên `313` file web + `11` file ext, `0/144` lỗi WCAG)**.
- **Xác nhận từng mục `3 NẶNG + 6 NHẸ` (Vòng 1 → ĐÃ ĐÓNG):**
  1. `NẶNG 1`: `queuePersonal.ts` xuất `desiredRetention`; `FlashcardStudyScreen.tsx` phân nhánh `recog` / `recall_cloze` / `listen_spell` (tự hạ `recall_meaning` nếu thiếu MP3 thật) / `use` + truyền `resolveEffectiveDesiredRetention` vào `previewCardRatings` & `scheduleCard`.
  2. `NẶNG 2`: `QuickLookupModal.tsx` gọi `buildPersonalStudyQueue` kiểm van trước khi kích hoạt `Học luôn`, hết lượt giữ ở `inbox` + thông báo `"Hôm nay đủ lượt nhận từ mới rồi, mình cất vào Hộp chờ nha"`.
  3. `NẶNG 3`: `extensions/iceelse-clipper` `typecheck` PASS độc lập & `dist/` raw `76,700 B < 75 KiB`.
  4. `6 NHẸ`: `e2e/vocab-studio.spec.ts` `reload()` sau seed + chụp `study-back-*` (đã soi `vocab-375x667-light.png` & `study-back-{375x667,1280x800}-light.png` rõ nét, không cắt chữ, không tràn); `VocabStudioScreen` auto-focus + 3 bước; nút modal/sheet/gym lên `44px`; `options.html` & `HUONG-DAN-CAI-DAT-D1-VA-EXTENSION.md` sạch jargon & khớp `"Lưu cài đặt"`; `syncSeq.ts` đồng bộ `normalizeSentence`; `Audio Walk` dùng `navigator.wakeLock?.request('screen')`.
- **Phán quyết sau hậu kiểm:** **`ĐẠT GV5`** (**9.48 / 10** · **0 CHẶN · 0 NẶNG · 0 NHẸ**).
