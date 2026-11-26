# Kiến trúc kỹ thuật · Lexicon Arcade V3

> Tài liệu tóm gọn kiến trúc thực tế của bản phát hành `3.4.0` (`PB-21`, ≤ 2 trang).

## 1. Luồng dữ liệu đầu-cuối

```text
public/data/*.json + public/audio/*.mp3
        │  (StaleWhileRevalidate / CacheFirst qua PWA Service Worker)
        ▼
  Loaders (src/core/content/ & src/games/*/loader.ts)
        │  chuẩn hoá dữ liệu + kiểm schema Zod
        ▼
  Lazy Game Module (src/games/<id>/, mount bởi PlayScreen.tsx)
        │  registerProgressSaver() lưu giữa phiên khi bấm thoát Esc
        │  useCharms() tính thưởng Bùa (tắt 100% ở Exam / Retry / câu sai)
        ▼
  Repositories (src/core/storage/repos/*) ──► Dexie IndexedDB (LexiconV3DB v2)
        │
        ├─► SRS FSRS (src/core/srs/fsrsAdapter.ts, ts-fsrs retention 0.90)
        ├─► Độ khó thích ứng (src/core/adaptive/applySessionLevel.ts, cửa sổ 20 lượt)
        ├─► Ước lượng Band (src/core/band/estimator.ts) & Gamification (XP, Streak, Huy hiệu)
        ▼
  TodayDashboard (src/core/planner/today.ts: xếp kế hoạch ngày + cân bằng 4 mạch 7 ngày)
```

- **Chấm Writing/Speaking không API:** `GradingPanel` ghép đề + bài làm + prompt chuẩn (`docs/grading/*.md?raw`, có `PROMPT_VERSION`) để người học dán vào Claude chat, rồi kiểm kết quả JSON dán lại bằng `zod.safeParse` + hậu kiểm trước khi ghi `essays`, `bandSnapshots` và rút thẻ lỗi sang `userItems` + `cards`.
- **Không rò dữ liệu dev/test:** Route `/dev/*` bọc sau `import.meta.env.DEV`; fixture test chỉ nằm trong test hoặc dynamic import bản dev; kiểm chặn bằng `scripts/qa/size-budget.mjs --strict-leaks`.

## 2. Ranh giới mô-đun

| Lớp | Thư mục | Ranh giới cứng |
|---|---|---|
| **Lõi thuần** | `src/core/**`, `src/games/*/engine.ts` | Không import React, không phụ thuộc DOM (trừ wrapper trình duyệt rõ ràng như `installGlobalDiagnostics`); 100% có unit test Vitest (`core-node`). |
| **Hệ thiết kế** | `src/design/**` | Token tập trung tại `src/design/tokens.css` (3 theme `dark`/`light`/`exam`), component dùng chung (`Button`, `LiveCard`, `Modal`, `Sheet`, `Mascot`, `RecapScreen`), engine hạt 1 canvas `src/design/fx/` tự hạ bậc theo FPS (`fxTier`) và tôn trọng `prefers-reduced-motion`. |
| **Vỏ ứng dụng** | `src/app/**` | Hash router (`wouter`), `AppShell`, `PlayScreen`, `HubScreen`, `ErrorBoundary`, `ThemeProvider`, `AudioProvider`. Mọi route ngoài `#/` nạp lười bằng `React.lazy`. |
| **Tính năng & Game** | `src/features/**`, `src/games/**` | Game **không import trực tiếp game khác**; chỉ chia sẻ qua `src/core`, `src/design` và `src/games/_shared`. |
| **Kho cũ (đóng băng)** | `src/legacy/**` | Tách chunk riêng qua `src/app/screens/legacyEntry.js`, chỉ nạp khi vào `#/legacy`; stylesheet legacy tự tắt khi rời `#/legacy`. |

## 3. Cơ sở dữ liệu IndexedDB (`LexiconV3DB`, Dexie schema v2)

| Bảng | Khoá chính & Index | Vai trò |
|---|---|---|
| `profile` | `id` (`'me'`) | Mục tiêu Band, Band ước lượng, bậc kỹ năng 12 chế độ, mục tiêu phút/ngày, XP, chuỗi ngày học, huy hiệu, cài đặt âm thanh/giao diện. |
| `cards` | `id`, `itemId`, `face`, `due`, `state`, `starred`, `unlocked` | Thẻ ôn FSRS chung cho mọi kỹ năng (có cờ `suspended` để cô lập an toàn thẻ hỏng mà không xoá dữ liệu). |
| `reviews` | `++id`, `cardId`, `ts`, `gameId` | Nhật ký từng lượt ôn thẻ phục vụ thống kê & trần thẻ mới theo ngày. |
| `attempts` | `++id`, `gameId`, `mode`, `startedAt` | Kết quả từng phiên chơi (`status: 'in_progress' \| 'final'`), lưu tiến độ giữa phiên chống mất bài. |
| `userItems` | `id`, `kind`, `source`, `createdAt` | Nội dung mặt trước/sau & đoạn audio của thẻ rút ra từ bài viết, bẫy nghe, chính tả, bài đọc (thêm từ v2). |
| `essays` | `++id`, `taskType`, `promptId`, `createdAt` | Bài luận Writing Task 1/2, điểm ước lượng Claude và điểm thi thật đối chiếu. |
| `recordings` | `++id`, `part`, `promptId`, `createdAt` | Bản thu Speaking (audio Blob cục bộ), transcript và chỉ số fluency. |
| `dailyPlans` | `date` (`YYYY-MM-DD`, đổi ngày lúc 04:00 giờ địa phương) | Danh sách nhiệm vụ hôm nay và trạng thái hoàn thành. |
| `bandSnapshots` | `++id`, `skill`, `ts` | Mốc bằng chứng Band phục vụ biểu đồ tiến bộ. |
| `events` | `++id`, `type`, `ts` | Sự kiện sư phạm nội bộ (vd `missing_item` khi thiếu audio/nội dung). |
| `kv` | `key` | Cài đặt giao diện/motion, cờ tính năng (`flags`), bộ Bùa (`charms`), nhật ký lỗi cục bộ (`diag`, tối đa 200), mẫu LCP/INP (`perf`, tối đa 20), câu hỏi báo lỗi (`reported_items`), mốc kiểm toàn vẹn (`integrity.lastRunAt`) và snapshot trước nâng cấp DB (`pre_upgrade_snapshots`, giữ tối đa 2 bản). |

## 4. PWA, Ngân sách hiệu năng & Độ tin cậy

- **Chiến lược cache (`vite.config.ts`):** Precache chỉ giữ vỏ ứng dụng (`≤ 1 500 KiB`); chunk game & màn phụ (kể cả `CreditsScreen`) dùng `CacheFirst` (`lexicon-chunks`); dữ liệu JSON dùng `StaleWhileRevalidate` (`lexicon-data`); audio MP3 dùng `CacheFirst` có hỗ trợ `rangeRequests` (`lexicon-audio`). Người học có thể tải trước gói offline hoặc xoá riêng cache audio trong Cài đặt.
- **Bảo vệ dữ liệu người học:** Xuất/nhập sao lưu JSON kiểm checksum + `zod.safeParse` (mặc định chế độ **Gộp**), tự chụp `pre_upgrade_snapshots` trước khi Dexie nâng version, tự kiểm toàn vẹn dữ liệu mỗi tuần lúc rảnh (`src/core/storage/integrity.ts`, chỉ gắn `suspended`, không xoá), và bắt `QuotaExceededError` toàn cục gợi ý dọn cache audio.
- **Chẩn đoán & Quyền riêng tư:** Nhật ký lỗi (`window.onerror`, `unhandledrejection`, `ErrorBoundary`) và mẫu `LCP`/`INP` lưu 100% cục bộ, xuất thủ công thành JSON ở Cài đặt — không gửi dữ liệu ra mạng.
