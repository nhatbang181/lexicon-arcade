# BÁO CÁO `r-s0b` (Chặng 0 · Lõi thuần Skin Engine & đồng bộ `AtmosphereId` audio)

- **Đã làm:** Triển khai TDD trọn gói lõi thuần (0 React/DOM `INV-SK-02`, 0 màu cứng `INV-SK-04`, 0 jargon): `DEFAULT_MOTION`/`DEFAULT_JUICE` (37 events)/`DEFAULT_VOICE`, `judgement` (`INV-SK-06`), `sessionScore` (`INV-SK-05`), `rank`, `juice/{calm,resolve,governor,index}` (G2, G5–G20 + stub executor), `beatClock` (drift >30ms snap, stall >500ms, BT >80ms tắt quantize), `sfxBank` (G12/G13/G14), và cập nhật key `AtmosphereId` (`standard|phonk|lofi|pixel`) ở `sfx.ts`, `bgmEngine.ts` + test.
- **File tạo/sửa:** `src/skins/_contract/defaults{,.test}.ts`, `src/core/gamification/{judgement,sessionScore,rank}{,.test}.ts`, `src/core/gamification/index.ts`, `src/design/juice/{calm,resolve,governor}{,.test}.ts`, `src/design/juice/index.ts`, `src/core/audio/{beatClock,sfxBank}{,.test}.ts`, `src/core/audio/{sfx,bgmEngine}{,.test}.ts`.
- **Cổng đo:**
  - `vitest run src/skins/ src/design/juice/ src/core/gamification/ src/core/audio/ --coverage`: **21/21 files, 123/123 tests PASS** (gồm `TU-03` `'ambient'`).
  - Line coverage lõi thuần: **97.76% tổng** (`defaults` 100%, `judgement` 100%, `sessionScore` 100%, `rank` 100%, `sfxBank` 100%, `beatClock` 98.93%, `governor` 97.70%, `index` 96.77%, `calm` 94.73%, `resolve` 94.33% — tất cả ≥ 90%).
  - `tsc --noEmit -p .` trong phạm vi `r-s0b`: **0 lỗi** · `qa:colors`: **0** · `qa:jargon`: **0**.
- **Lưu ý / chưa chắc:** `ambientSynth.ts` giữ nguyên fallback âm sóng biển 0 KB (`startFallback('ocean' | 'rain')` độc lập `AtmosphereId`) nên `ambientSynth.test.ts` xanh 100% không cần đổi API. `src/design/juice/index.ts` dùng stub `noopExecutor` chờ `r-s3a` nối `execute.ts`.
