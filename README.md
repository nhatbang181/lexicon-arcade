# Lexicon Arcade V3 · "Lộ trình IELTS 8.0"

Ứng dụng web học **IELTS Academic** (mục tiêu từ ~6.0 lên 8.0) theo mô hình Focus Arcade, lưu trữ 100% cục bộ bằng IndexedDB (Dexie), chạy offline qua PWA và không gọi API AI trả phí.

## 1. 12 chế độ luyện tập

| Kỹ năng | Chế độ sẵn sàng (9) | Đang hoàn thiện (3) |
|---|---|---|
| **Từ vựng** | **V1** Daily Run · **V2** Collocation Forge · **V3** Paraphrase Radar | — |
| **Listening** | **L1** Trap Detector · **L2** Dictation Ladder | — |
| **Reading** | **R1** TFNG Judge · **R2** Headline Editor | — |
| **Writing** | **W1** Essay Lab · **W2** Writing Sprints (+ Kho bài viết `#/portfolio`) | — |
| **Speaking & Thi thử** | — | **S1** Mock Examiner · **S2** 3-Second Rule · **X1** Exam Room |

## 2. Chạy phát triển & Kiểm thử cục bộ

Yêu cầu: **Node.js ≥ 20** (CI dùng Node 22).

```bash
# Cài phụ thuộc theo lockfile
npm ci

# Chạy dev server (chỉ lắng nghe 127.0.0.1:5173)
npm run dev

# Kiểm kiểu TypeScript strict (gồm noUnusedLocals + noUnusedParameters)
npx tsc --noEmit -p .

# Chạy toàn bộ unit & component test (Vitest)
npm test

# Kiểm tính toàn vẹn dữ liệu, manifest SHA-256 và asset CREDITS.md
npm run validate:data

# Build production (base /lexicon-arcade/) và kiểm ngân sách bundle
npm run build
node scripts/qa/size-budget.mjs --strict-leaks
```

### Kiểm thử giao diện & E2E (Playwright)

```bash
# Chạy toàn bộ E2E trên Chromium (hỗ trợ PW_CHANNEL=chrome trên Windows)
npx playwright test --project=chromium

# Chạy kiểm trợ năng (a11y, 0 vi phạm) & giảm chuyển động trên cả desktop và mobile
npx playwright test e2e/a11y.spec.ts e2e/motion.spec.ts

# Các script QA độc lập
npm run qa:colors     # 0 màu hard-code ngoài tokens.css
npm run qa:contrast   # 144/144 cặp tương phản AA (dark/light/exam)
npm run qa:fold       # Kiểm đầu màn hình 390×844 & 375×667 (cần BASE_URL)
npm run qa:licenses   # Cập nhật danh sách thư viện runtime cho #/credits
```

Mở nhanh trên Windows: bấm đúp `CHOI_GAME_TIENG_ANH.bat` hoặc `run_game.bat`.

## 3. Deploy & Production

- **CI/CD (`.github/workflows/deploy.yml`):** mỗi PR/push chạy lần lượt `npm ci` → `npm audit` → `tsc` → `vitest` → `validate:data` → Playwright E2E → `vite build` → `size-budget --strict-leaks`. Khi `verify` xanh trên `master`, job `deploy` xuất bản lên GitHub Pages và job `smoke` kiểm tra trang chủ, `manifest.webmanifest`, `data/manifest.json` và HTTP Range 206 trên MP3 (cũng chạy tự động hằng ngày lúc 08:00 giờ VN).
- **Quyền riêng tư:** dữ liệu học lưu 100% cục bộ trong IndexedDB; chấm Writing/Speaking thực hiện bằng gói chấm copy/dán qua Claude chat (`docs/grading/*.md`).

## 4. Cấu trúc thư mục chính

```text
src/
  app/          # Shell, hash router, PlayScreen, HubScreen, ErrorBoundary, providers
  core/         # Logic thuần (KHÔNG React/DOM): srs/, band/, adaptive/, planner/, gamification/, storage/, diagnostics/
  design/       # tokens.css, motion.ts, components/, fx/ (canvas hạt & fxTier)
  features/     # Today, Stats, Portfolio, Onboarding, Placement, Settings, Credits
  games/        # 9 game module lazy-load độc lập + _shared/ (charms, PassageView, GradingPanel...)
  legacy/       # Bản V1/V2 đóng băng (lazy-load tại #/legacy)
public/
  data/         # Nội dung học JSON (vocab, reading, listening, writing) + manifest.json
  audio/        # Audio MP3 render ngoại tuyến (vocab, listening, dictation)
  assets/       # Icon Fluent 3D, minh hoạ unDraw, SFX sprite, font WOFF2 + CREDITS.md
scripts/        # Bộ validate dữ liệu/asset và script QA (fold, contrast, size-budget, licenses)
e2e/            # Bộ Playwright E2E (a11y, motion, juice, offline, perf, daily-loop, v1-srs...)
```

Xem chi tiết kiến trúc tại [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) và nhật ký phiên bản tại [CHANGELOG.md](CHANGELOG.md).
