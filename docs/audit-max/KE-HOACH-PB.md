# KẾ HOẠCH ĐỢT PB (`15-PRODUCTION-BO-SUNG.md` & Cổng G4 25/25)

> Nhánh: `audit-max/PB` (`D:\English-wt\PB`) · Port: Vite `5264`, PW `5274`, Preview `4204`.

## 1. Hạng mục thực hiện (theo thứ tự commit)
1. **QA & Asset (`KIEM-THU` #7, #18):** Viết `scripts/qa/fold.mjs` (`390×844` & `375×667` trên `V1,V2,V3,R1,L2,W2`); nâng cấp `scripts/validate/assets_credits.mjs` kiểm `assets.manifest.json` (đủ trường + băm `sha256` thật 100%) + ghi công 3 icon PWA vào `public/assets/CREDITS.md`.
2. **TypeScript strict (`X18`):** Bật `noUnusedLocals` & `noUnusedParameters` trong `tsconfig.json` (`exclude: ["src/legacy"]`) và dọn sạch 0 lỗi `tsc --noEmit`.
3. **A11y & Motion strict (`HANDOFF` T1-C #5):** Chạy `A11Y_STRICT=1`, vá `label-content-name-mismatch` (`App.tsx`), `scrollable-region-focusable`, `color-contrast` còn sót; gỡ `KNOWN_DEBT` khỏi `e2e/a11y.spec.ts` & `e2e/motion.spec.ts` (mặc định 0 vi phạm).
4. **7 tinh chỉnh review (`REVIEW-T4-C2-A/B`):**
   - `PlayScreen.tsx` + `R1/W1/L1`: level khởi tạo đồng bộ (bỏ cold `<Skeleton />`) + đồng bộ chế độ Exam nội bộ lên header (`<CharmHudStrip>` + badge `Thi`).
   - `TodayDashboard.tsx`: `today-busy-toggle` đổi sang `secondary` (`aria-pressed`), giữ 1 `primary`; chưa định vị → `"Bắt đầu thiết lập"` là `primary` duy nhất.
   - `HubScreen.tsx` & `CharmsSheet.tsx`: thêm 1 CTA `primary` trên Hero Hub; `sticky top-0 z-10` cho `charms-max-notice`.
   - `Mascot.tsx`: giữ ổn định kích thước thoại, hiện trọn câu thoại tránh cắt chữ dở.
   - `MilestoneRituals.tsx`, `badges.ts`, `catalog.ts`, `V1DailyRun.tsx`, `PortfolioScreen.tsx`: map đủ 12 icon Fluent 3D huy hiệu, Việt hoá mô tả (bỏ `"Mature"`, `"G1"`), đồng bộ tên huy hiệu, đổi `"Làm placement"` → `"Làm bài định vị"`, KPI 3 trống → `"Chưa có bài chấm"`.
   - `AudioProvider.tsx` (+ unit test): không ghi đè `sfxVolume` về `0` khi reload lúc `muted = true`; `e2e/daily-loop.spec.ts` đổi `networkidle` → `domcontentloaded`.
5. **Production P0/P1 (`PB-01,03,04,05,06,07,08,09,12,13,17,18,19,20,21,23`):**
   - `PB-01`: `version: 3.4.0`, `define` version/sha/date (`vite.config.ts`, `vite-env.d.ts`), dòng phiên bản bấm 5 lần mở Chẩn đoán ở `SettingsScreen`, tạo `CHANGELOG.md`.
   - `PB-03/08/09/20`: `.github/workflows/deploy.yml` (cron 08:00 VN chỉ chạy `smoke`, bước `npm audit`, job `smoke` kiểm live URL/manifest/Range MP3); `index.html` thêm `no-referrer` & meta iPhone PWA.
   - `PB-04/23`: `src/core/diagnostics/log.ts` (vòng đệm 200 lỗi `kv['diag']` + 20 mẫu `LCP`/`INP` `kv['perf']`), gắn `ErrorBoundary` + global error, nút `"Xuất chẩn đoán"` + unit test.
   - `PB-05/06`: fixture `src/test/fixtures/db-v1.json` + snapshot trước nâng cấp DB + test `migrateV1.test.ts` (0 rò prod).
   - `PB-07/17/18/19`: mục `"Tải để học offline"` (`scaleX`) + `"Xoá bộ nhớ đệm âm thanh"`, bắt `QuotaExceededError`, kiểm toàn vẹn hằng tuần (`integrity.ts`, gắn `suspended`, không xoá), xuất JSON `"Xuất danh sách báo lỗi câu hỏi"`.
   - `PB-12/13/21`: `scripts/qa/licenses.mjs` → `runtimeLicenses.json`; màn lazy `#/credits` (`CreditsScreen.tsx`, thêm vào `LAZY_CHUNK_GLOBS` & `runtimeCaching` regex literal giữ precache ≤ 1500 KiB); cập nhật `README.md` + viết `docs/ARCHITECTURE.md`.

## 2. Chức năng giữ nguyên trên các màn bị đụng (`SR-80`)
- **`AppShell` (`App.tsx`):** Logo về `/`, 5 mục nav (Hôm nay, Hub, Thống kê, Thư viện, Cài đặt), streak/XP desktop & mobile, toast cập nhật SW ngoài `/play/*`.
- **`TodayDashboard`:** Banner Onboarding (`Bắt đầu thiết lập`, `Vào Hub chơi thử`), `Việc tiếp theo` (`Bắt đầu ngay`/`Enter`, `Ngày bận`, `Giữ chuỗi 5 phút`), danh sách nhiệm vụ (`Đổi bài`, `Bắt đầu`/`Chơi lại`), nhắc lịch `.ics`, nhắc sao lưu, Band ước lượng, 4 mạch học, ăn mừng mục tiêu ngày & `MilestoneRituals`.
- **`HubScreen` & `CharmsSheet`:** Hero (+ nút CTA mới + `Bộ Bùa Học Tập`), 7 tab lọc kỹ năng, 12 thẻ chế độ → Sheet chọn chế độ Luyện/Thi/Tăng tốc; `CharmsSheet` đeo/tháo trần 3/3 + bật lại hệ Bùa.
- **`PlayScreen`:** Nút thoát `Esc` (Modal Lưu & thoát / Chơi tiếp), dải Bùa HUD (ẩn ở Exam), chip Band/Thi, nút tắt/bật âm thanh.
- **`SettingsScreen` & `#/credits`:** Hồ sơ (lưu tên), 3 theme (Sáng/Tối/Thi máy), 4 công tắc chuyển động/nhân vật + công tắc Bùa (`PB-16`), 4 select Band mục tiêu, 5 mức thời lượng ngày, giờ nhắc + `.ics`, âm thanh SFX (tắt tiếng + slider), cảnh báo iPhone PWA (`Sao lưu trước khi cài`, `Giữ dữ liệu bền vững`), **mới:** gói offline (`Tải để học offline`, `Xoá bộ nhớ đệm âm thanh`), Sao lưu/Khôi phục Gộp/Thay thế/Xoá 2 bước, **mới:** Chẩn đoán (`Xuất chẩn đoán`, `Xuất danh sách báo lỗi câu hỏi`, bấm 5 lần phiên bản), Quyền riêng tư + liên kết `#/credits`, mở Legacy V1/V2.
- **`PortfolioScreen` & `V1DailyRun`:** Giữ đủ 4 KPI, biểu đồ Band, thẻ lỗi, lọc/xem/chấm/xoá bài, nhập điểm thật; V1 giữ nút nạp 15 từ khởi động & link `"Làm bài định vị"`.
