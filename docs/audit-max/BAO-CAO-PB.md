# Báo cáo Đợt PB — Production bổ sung & Đóng 25/25 cổng `KIEM-THU.md` §2

- **Nhánh / worktree:** `audit-max/PB` tại `D:\English-wt\PB` (từ `master` `8206ddf`), phiên bản `3.4.0`.
- **Vùng cấm (`SR-05`, `SR-06`, `SR-11`, `04` §9):** `git diff --stat 8206ddf..HEAD` trên `src/legacy/**`, `docs/archive/**`, `docs/audit-max/cong-cu/**`, `docs/audit-max/LUAT.md`, `docs/audit-max/KIEM-THU.md`, `src/games/s1-*`, `src/games/s2-*`, `public/audio/speaking/**`, `docs/nang-cap-max/**` = **rỗng (0 thay đổi)**. Không cài WebKit (`PB-10`); giữ `.bat` và `scripts/*.js` cũ (`X15/X16`).

## 1. Phần A — Công cụ QA, STRICT G4 & 7 tinh chỉnh review

1. **`scripts/qa/fold.mjs` (`KIEM-THU` §2.2 #7):** Kiểm tự động `390×844` và `375×667` trên `V1, V2, V3, R1, L2, W2` (seed thẻ `V1`), đòi `top ≤ 80 px`, `≥ 2` lựa chọn/CTA trong màn đầu (`bottom ≤ vh`), `overflowX === 0` → **12/12 PASS**.
2. **`scripts/validate/assets_credits.mjs` (`KIEM-THU` §2.2 #18, `LUAT` K2/K6/K8):** Kiểm đủ 10 trường bắt buộc của `assets.manifest.json`, SHA-256 thực tế cho **153/153** tệp (khớp 100%), và ghi công 3 PWA icon (`pwa-192.png`, `pwa-512.png`, `maskable-512.png`) trong `CREDITS.md`.
3. **TypeScript strict unused (`X18`):** Bật `noUnusedLocals` + `noUnusedParameters` + `exclude: ["src/legacy"]` trong `tsconfig.json`, cô lập `legacyEntry.{js,d.ts}`, dọn 23 biến/import/tham số thừa → `tsc --noEmit -p .` **0 lỗi**.
4. **Đóng `KNOWN_DEBT` & STRICT mặc định (`e2e/a11y.spec.ts`, `e2e/motion.spec.ts`):**
   - Vá `label-content-name-mismatch` ở logo `App.tsx`, tương phản `target-band-S` dark ở `SettingsScreen.tsx`, đổi thẻ Sắp có sang viền nét đứt (bỏ `opacity-80`) và bỏ `transition-colors` trên 7 tab lọc ở `HubScreen.tsx`.
   - Xoá `KNOWN_DEBT` trong `e2e/a11y.spec.ts`, đặt mặc định 0 vi phạm `serious`/`critical` trong `a11y.spec.ts` & `motion.spec.ts` → **24/24 `a11y`** & **10/10 `motion`** PASS (`chromium` + `mobile`).
5. **7 điểm tinh chỉnh review (`REVIEW-T4-C2-A/B`, `HANDOFF`):**
   - `PlayScreen.tsx`: khởi tạo `level` đồng bộ từ đầu (không kẹt `<Skeleton />` lúc cold-load) và đồng bộ `onExamModeChange` từ `R1/W1/L1` lên header để ẩn `CharmHudStrip` + hiện nhãn `Thi` (`B7`).
   - `TodayDashboard.tsx`: `today-busy-toggle` dùng `variant="secondary"` (`aria-pressed`), nâng `"Bắt đầu thiết lập"` thành nút `primary` duy nhất khi chưa định vị (`D6`).
   - `HubScreen.tsx` & `CharmsSheet.tsx`: thêm 1 CTA `primary` (`hub-quick-start-btn`) ở Hero Hub; thêm `sticky top-0 z-10` cho `charms-max-notice`.
   - `Mascot.tsx`: hiện trọn câu thoại ngay, giữ cố định khung thoại.
   - `MilestoneRituals.tsx`, `badges.ts`, `catalog.ts`, `V1DailyRun.tsx`, `PortfolioScreen.tsx`: ánh xạ 12 icon Fluent 3D (`assets/icons/fluent/badges/*.webp`), Việt hoá huy hiệu (bỏ `"Mature"`, `"G1"`), đổi `"Làm placement"` → `"Làm bài định vị"`, đổi dòng phụ KPI 3 trống → `"Chưa có bài chấm"`.
   - `AudioProvider.tsx` + `AudioProvider.test.tsx`: giữ `sfxVolume` đã lưu khi reload lúc `muted = true`.
   - `e2e/daily-loop.spec.ts`: chuyển `waitUntil: 'domcontentloaded'` kèm chờ phần tử chính.

## 2. Phần B — Production bổ sung (`15-PRODUCTION-BO-SUNG.md`) & Hiệu năng

- **`PB-01`:** Nâng `package.json` lên `3.4.0`, nhúng `__APP_VERSION__`/`__GIT_SHA__`/`__BUILD_DATE__` qua `vite.config.ts` (`src/vite-env.d.ts`), hiển thị ở cuối `SettingsScreen` (bấm 5 lần mở khu Chẩn đoán), tạo `CHANGELOG.md` (`3.1.0 → 3.4.0`).
- **`PB-03`, `PB-08`, `PB-09`, `PB-20`:** `.github/workflows/deploy.yml` thêm cron hằng ngày `0 1 * * *` chỉ chạy job `smoke` (`verify`/`audit-ui` có `if: github.event_name != 'schedule'`), `npm audit --omit=dev --audit-level=high`, cache Playwright, job `smoke` kiểm trang chủ 200 + `<title>`, `manifest.webmanifest`, `data/manifest.json`, và HTTP `206`/`200` `Range: bytes=0-1023` trên MP3 thực. `index.html` thêm `referrer=no-referrer` + meta PWA iOS. `vite.config.ts` (`X13`) thêm `worker-src 'self' blob:` vào CSP production.
- **`PB-04`, `PB-19`, `PB-23` (`SR-72` 0 gửi mạng):** `src/core/diagnostics/log.ts` + `log.test.ts` lưu vòng đệm tối đa 200 lỗi (`kv['diag']`), 20 mẫu `LCP`/`INP` (`kv['perf']`), câu báo lỗi (`kv['flagged_items']`); gắn `ErrorBoundary` + `window` listeners; nút `"Xuất chẩn đoán"` & `"Xuất danh sách câu báo lỗi"` trong `SettingsScreen`.
- **`PB-05`, `PB-06`, `PB-18`:** `db.ts` giữ tối đa 2 `pre_upgrade_snapshots` và hỗ trợ `suspended` trên thẻ (`cardRepo.ts`); `backup.ts` bổ sung `getPreUpgradeSnapshots()` + `restoreLatestPreUpgradeSnapshot()`; `SettingsScreen.tsx` hiển thị nút `"Khôi phục bản trước nâng cấp"` (`settings-restore-pre-upgrade`) kèm hộp thoại xác nhận khi có snapshot; fixture `src/test/fixtures/db-v1.json` + `migrateV1.test.ts` kiểm migrate v1 → v2 và phục hồi snapshot; `integrity.ts` + `integrity.test.ts` kiểm toàn vẹn định kỳ khi rảnh.
- **`PB-07`, `PB-12`, `PB-13`, `PB-17`, `PB-21`:** `quota.ts` + banner toàn cục `App.tsx`; `offlinePack.ts` tải trước toàn bộ chunk `MotionScope` + `PlayScreen` + 9 game sẵn sàng (`v1..w2`) + 8 chunk con phụ trợ (`RecapScreen`, `PassageView`, `ChartRenderer`, `GradingPanel`, `MapView`, `Highlighter`, `listeningAnswer`, `sfx`), toàn bộ JSON lõi + bài con từ `reading/index.json`, `listening/index.json`, `writing/task1/index.json`, và audio thẻ đến hạn 7 ngày tới; `scripts/qa/licenses.mjs` sinh `runtimeLicenses.json` (19 gói) + màn `#/credits` (`CreditsScreen.tsx`); cập nhật `README.md` và tạo `docs/ARCHITECTURE.md`.
- **Tối ưu `#/` & INP (`P5`, `SR-44`):** Tách `howler`, `ts-fsrs`, `motion/react`, `zod`, `RecapScreen`, `Sheet`, `CharmsSheet` khỏi `#/` (JS `#/` giảm `226,45 → 147,58 KB` gzip, precache `1363,99 KiB`); đổi vào thẻ V1 sang trục ngang `.lexi-card-in` (`top = 78 px`), bỏ `linear-gradient` trên `ProgressSweepBar`, bỏ `italic` giả trên `Source Serif 4` ở `FeedbackPanel`, nạp trước `JetBrains Mono 700`, và chuyển `words.detail.json` (~2,6 MB) vào Blob Worker trong `extras.ts`.

## 3. Quy trình Rollback (`PB-02`)

1. Tìm SHA cần hoàn tác trên `master` (`git log --oneline -n 10`).
2. Chạy `git revert --no-edit <sha>` (hoặc `-m 1 <merge-sha>`) trên `master` và đẩy lên GitHub để Actions chạy lại `verify → deploy → smoke`.
3. Schema Dexie v2 của Đợt PB chỉ cộng thêm (không xoá bảng/cột cũ; `pre_upgrade_snapshots` giữ tối đa 2 bản chụp), nên dữ liệu cũ vẫn đọc được và có thể khôi phục qua JSON sao lưu trong `Cài đặt`.

## 4. Kết quả đo thực tế trên HEAD

| # | Cổng kiểm | Kết quả đo thực tế | Trạng thái |
|---|---|---|---|
| 1 | `npx tsc --noEmit -p .` | 0 lỗi (`noUnusedLocals/Parameters` bật) | PASS |
| 2 | `npm test` (Vitest) | 63/63 tệp · 654/654 bài (14,14 s) | PASS |
| 3 | `npm run validate:data` | `2207/2207` audio từ vựng · `100/100` SHA-256 manifest | PASS (dev) |
| 4 | `scripts/validate/assets_credits.mjs` | `153/153` SHA-256 · `3/3` PWA icon · `418,53 / 10240 KB` · SFX `54,24 / 400 KB` | PASS |
| 5 | `scripts/qa/licenses.mjs` | 19 gói runtime (`runtimeLicenses.json`) | PASS |
| 6 | `scripts/qa/hardcoded-colors.mjs` | 0 chỗ / 215 tệp | PASS |
| 7 | `scripts/qa/contrast.mjs` | 144/144 cặp (`dark` 48 · `light` 48 · `exam` 48) | PASS |
| 8 | `vite build` + `size-budget --strict-leaks` | JS `#/` `147,58 KB` gz (≤250) · CSS `83,77 KB` (≤130) · Lazy max `48,74 KB` gz (≤120) · Precache `1363,99 KiB` (≤1500) · 0 rò | PASS |
| 9 | `dist/sw.js` (`N-07`) | Regex inline trong `registerRoute`, 0 biến ngoài, phủ `102/102` JS/CSS (`75` precache + `27` `lexicon-chunks`), có `RangeRequestsPlugin` | PASS |
| 10 | `scripts/qa/fold.mjs` (`5264`) | 12/12 PASS (`V1 78, V2 62, V3 64, R1 65, L2 80, W2 78 px`, `overflowX=0`) | PASS |
| 11 | `audit-ui.mjs` (`4204` preview, 54 + 18 lượt) | `0 CHẶN · 0 NẶNG · 0 NHẸ` | PASS |
| 12 | Playwright E2E (`chromium` 93 + `mobile` 17) | `a11y` 24/24 · `motion` 10/10 · `offline` 6/6 (gồm `PB-07` mở lần đầu 9 game) · `perf` 3/3 · `daily-loop` 6/6 (gồm `PB-05` xuất→xoá→nhập + khôi phục trước nâng cấp) · `juice*` / `m1..m4` / `v1-srs` / `shell-flow` / `screenshots` 100% (**110/110**) | PASS |

## 5. Ảnh chụp sau (`docs/audit-max/anh-sau/PB/`, 14 ảnh)

- `#/credits` (6): `375x667-{dark,light}-credits.png`, `390x844-{dark,light}-credits.png`, `1280x800-{dark,light}-credits.png`.
- `#/settings` (8): `375x667-{dark,light}-settings.png`, `390x844-{dark,light}-settings.png`, `1280x800-{dark,light}-settings.png`, `390x844-dark-settings-pb.png`, `1280x800-light-settings-pb.png`.

## 6. Danh sách commit (`audit-max/PB`)

`543eac9` (QA fold + assets SHA-256) · `2139ce8` (TS strict unused) · `ab5f69d` (a11y/motion strict 0) · `a743c01` (7 tinh chỉnh review + AudioProvider) · `60569c5` (PB-01..06,08,09,18,20,23) · `03bf6bf` (PB-07,12,13,17,19,21) · `3844807` (tách bundle `#/` & INP) · `34f9cd0` (CSP `worker-src blob:`) · `e67d66f` (fold ngang V1, bỏ linear-gradient sweep, Worker `words.detail.json`, tách `zod` khỏi Hub) · `8400562` (tương phản HubScreen) · `9ccd06f` (bỏ italic giả FeedbackPanel, preload mono-700, `bootSW` 3 s) · `d7e0ae8` (báo cáo & 14 ảnh PB) · commit bổ sung nghiệm thu `PB-07` (nạp đủ 9 game + JSON con + E2E offline 9 game) & `PB-05` (nút khôi phục trước nâng cấp + E2E xuất→xoá→nhập 100%).

## 7. Mục chờ ngoài phạm vi Đợt PB

- **`[INV-S4]` & `RELEASE_GATE=1`:** Chờ M5 tạo 841 tệp audio Speaking (`public/audio/speaking/`).
- **`X15/X16`:** Tệp `.bat` và `scripts/*.js` cũ giữ nguyên chờ quyết định của Bang.
- **`PB-10`:** Không cài Playwright WebKit theo chỉ dẫn; giữ kiểm Chrome và quy ước WebKit-safe (`SR-45`).
