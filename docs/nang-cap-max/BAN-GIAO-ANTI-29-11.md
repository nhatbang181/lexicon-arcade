# Bàn giao Antigravity · 29/11/2026 (tối)

> Người giao: Bang, qua Claude (Claude sắp hết quota). Đọc file này trước, rồi chỉ đọc các file được trỏ tới.
> Luật vận hành: `dieu-phoi`. Builder Neon medium/high; reviewer khác hãng nếu Claude còn quota, còn không thì dùng Carbon. **Commit, không push.**
> Không đụng 3 file skin đang dở: `docs/skin-remaster-29.11.2026/BANG-VIEC-TAY.md`, `docs/skin-studio/bao-cao/REVIEW-GS4.md`, `docs/skin-studio/bao-cao/TRANG-THAI-v3.md`.

## 0. Trạng thái khi bàn giao

- HEAD `c535b33` trên `master`. Tất cả mới ở local, **chưa push**.
- Xong NC-OPT 1–8 (`docs/nang-cap-max/02-KE-HOACH.md` §5) và 10 lỗi review (commit `c535b33`). vitest 1 078/1 078, build và `qa:budget` xanh, E2E 15/15.
- Đã deploy **chỉ frontend** lên https://iceelse.pages.dev (deployment `a794e216`). Tài khoản Cloudflare **chưa có D1, chưa bật R2**. Trang **công khai**, chưa có Zero Trust.
- **Bẫy deploy:** `wrangler.toml` còn `database_id = "REPLACE_WITH_BANG_D1_ID"`, nên `wrangler pages deploy` lỗi `8000022`. Cách làm tạm của Claude:
  - thay tạm `wrangler.toml` bằng 3 dòng `name` / `compatibility_date` / `pages_build_output_dir`;
  - deploy;
  - chạy `git checkout -- wrangler.toml`.

  Làm xong T1 thì không cần cách này nữa.

Thứ tự đề xuất: **T1 → T2 → T3**, sau đó T4–T6 tuỳ quota. Việc nào cần Bang làm tay thì ghi rõ **[BANG]**.

---

## T1 · Dựng backend Cloudflare cho Vocab Studio + Clipper (ưu tiên 1)

Mục tiêu: extension `extensions/iceelse-clipper` và `/api/vocab/*` chạy thật trên `iceelse.pages.dev`.

Các bước (chạy ở `D:\English`, wrangler 4.169 đã đăng nhập):

1. Tạo D1:
   ```
   npx wrangler d1 create iceelse-vocab-db
   ```
   Lấy `database_id` trong kết quả và điền vào `wrangler.toml` thay chuỗi `REPLACE_WITH_BANG_D1_ID`. ID này không phải bí mật, commit được.
2. Chạy migration trên bản remote:
   ```
   npx wrangler d1 migrations apply iceelse-vocab-db --remote
   ```
   Migration nằm ở `functions/migrations/0001_vocab_studio.sql`, tạo 6 bảng.
3. Sinh `EXT_API_KEY` ngẫu nhiên, 32 byte hex:
   - đặt làm secret: `npx wrangler pages secret put EXT_API_KEY --project-name iceelse`;
   - ghi khoá vào `D:\English-vault\secrets\ext-api-key.txt` (ngoài Git), **không** in ra log hay báo cáo.
4. R2 (`VAULT_BUCKET`): **[BANG]** bật R2 trên Dashboard (Cloudflare yêu cầu bấm tay; có gói miễn phí 10 GB). Sau đó chạy:
   ```
   npx wrangler r2 bucket create lexicon-vault-private
   ```
   Nếu Bang chưa bật thì **bỏ khối `[[r2_buckets]]` khỏi bản deploy tạm** như cách ở §0 (chỉ giữ D1 + AI), và ghi lại là còn thiếu.
5. Workers AI: binding `[ai] binding = "AI"` đã có sẵn trong `wrangler.toml`, không cần tạo gì.
6. Secret tuỳ chọn **[BANG]** (chỉ khi Bang đưa khoá; không có thì code tự bỏ qua):
   - `GROQ_API_KEY`, `GEMINI_API_KEY`: dịch dự phòng;
   - `MW_API_KEY`: phát âm Merriam-Webster;
   - `PEXELS_API_KEY`: ảnh;
   - `DATAMUSE_API_KEY`.
7. Build rồi deploy (lần này dùng `wrangler.toml` thật):
   ```
   npm run build
   npx wrangler pages deploy dist --project-name iceelse --branch master
   ```
8. Thử nhanh:
   - `curl -H "X-IceElse-Key: <khoá>" "https://iceelse.pages.dev/api/ext/lookup?..."` (xem tham số trong `functions/api/ext/lookup.ts`) trả 200 JSON;
   - gọi mà không có khoá thì trả 401.
9. Commit `wrangler.toml` với message `chore(cf): real D1 id`.

**[BANG] cài extension** (Claude hoặc Anti không bấm hộ được):
1. Mở `chrome://extensions` và bật Developer mode.
2. Bấm "Load unpacked" và chọn `D:\English\extensions\iceelse-clipper\dist`.
3. Mở Options:
   - Base URL: `https://iceelse.pages.dev`;
   - dán khoá từ `ext-api-key.txt`.

Nếu cần build lại extension: `cd extensions/iceelse-clipper && npm run build`.

**Cổng:**
- `/api/ext/lookup` trả 200 khi có khoá, 401 khi không có khoá.
- Bôi đen một từ trên trang báo tiếng Anh thì popup hiện nghĩa.
- Bấm lưu thì từ hiện trong Vocab Studio của app sau khi đồng bộ.

**Bẫy:**
- Không bao giờ commit secret.
- Đừng dùng `--commit-dirty` để che file bẩn.
- Lỗi `10042` nghĩa là R2 chưa bật; đó là việc của Bang.

## T2 · Khoá Zero Trust cho iceelse.pages.dev (D-MAX-01) [BANG + Anti hướng dẫn]

App phải riêng tư; hiện ai có link cũng mở được.

- **[BANG]** Vào Dashboard → Zero Trust → Access → Applications. Tạo self-hosted app cho `iceelse.pages.dev` và `*.iceelse.pages.dev`, policy Allow theo email của Bang (đăng nhập bằng mã OTP qua email).
- Tạo thêm một application hoặc policy **Service Auth** (Bypass) cho đường dẫn `/api/ext/*`. Extension tự xác thực bằng `X-IceElse-Key`, theo D-VS-07.
- Lấy giá trị `AUD` và team domain, đặt hai secret `CF_ACCESS_AUD` và `CF_ACCESS_TEAM_DOMAIN`. `functions/api/_lib/auth.ts` sẽ tự kiểm JWT khi hai biến này có mặt.

**Cổng:**
- Cửa sổ ẩn danh mở `iceelse.pages.dev` thì bị đòi đăng nhập Access.
- Extension vẫn gọi `/api/ext/lookup` được.

## T3 · Review chéo 10 commit NC-OPT (luật dieu-phoi: người viết là Claude nên người kiểm phải là Gemini)

Phạm vi: `git diff 8ada68b..c535b33 -- src e2e scripts vite.config.ts .github`.

Soi kỹ các điểm sau:
- `src/features/byod/lexpackStream.ts`: tiếp tục, rollback, quota.
- `src/core/storage/vaultManifest.ts`: dọn theo manifest, không được xoá BYOD hay job đang nhập.
- `src/core/diagnostics/cleanExit.ts`: sổ theo tab.
- `src/games/v1-daily-run/V1DailyRun.tsx`: phát clip sprite (tắt tiếng đến khi `seeked`, có hẹn giờ dừng).
- `vite.config.ts`: thứ tự route Workbox, cache `lexicon-vault-audio` và `lexicon-manifest`.

Cách ra kết quả:
- Ghi `docs/nang-cap-max/peer/REVIEW-OPT-ANTI.md` dạng bảng, chỉ ghi lỗi có kịch bản lỗi cụ thể.
- Sửa lỗi P0/P1 trong commit riêng.

**Cổng:** `npx vitest run` xanh, `npm run build` xanh, `node scripts/qa/size-budget.mjs` không vượt ngưỡng.

## T4 · Sprite audio cho dictation (L2), phần dở của OPT-6

- Script đã hỗ trợ sẵn:
  ```
  node scripts/audio/build-sprites.mjs --src public/audio/dictation --name dictation --size 50
  ```
  Thêm lệnh này vào script `build` trong `package.json`, ngay sau lệnh sprite vocab.
- `src/games/l2-dictation-ladder/L2DictationLadder.tsx` phát qua `trackPlayer` (`src/core/audio/trackPlayer.ts`). Cần cho trackPlayer nhận `clip {start, end}`, theo đúng cách V1 làm:
  - `muted = true` cho tới `seeked`;
  - hẹn giờ dừng lại sau `seeked`;
  - `timeupdate` làm đường dự phòng.
- `src/core/audio/spriteMap.ts` hiện chỉ đọc `vocab.json`. Cần tổng quát hoá theo tên map.
- **Bẫy iOS:** `play()` phải được gọi ngay trong cử chỉ chạm. Đừng dời nó vào callback `seeked`.

**Cổng:**
- Một phiên L2 có 10 câu thì tải ≤ 3 file audio (xem trong network).
- Câu đầu và câu cuối của một sprite đều không lộ tiếng câu bên cạnh.
- vitest xanh.

## T5 · Cho V1 dùng kho 16 500 từ trong vault

Hiện V1 đọc `public/data/vocab/words.core.json` (2 207 từ). Bộ nạp shard đã có sẵn:
- `src/core/storage/shardLoader.ts`: `loadLexIndex`, `loadLexShard`, `getLexItem`, LRU 6;
- kho vault ở `D:\English-vault\04_dist_shards`: chỉ mục 137 KB và 66 shard × 250 mục.

Việc cần làm:
- Thêm nguồn từ vault vào `src/games/_shared/vocabLoaders.ts` và `src/games/v1-daily-run/engine.ts`. Thẻ có id dạng `lex:*` thì lấy từ shard; id `vocab:*` giữ như cũ.
- Dev cần phục vụ `/vault/index` và `/vault/shards` từ `D:\English-vault\04_dist_shards`. Plugin `dev-local-vault-skins` trong `vite.config.ts` hiện mới map `skins` và `atmosphere`.
- Bản deploy cần các file này nằm trên R2 (T1 bước 4), đi qua `functions/vault/[[path]].ts`.

**Cổng:**
- Một phiên V1 mở ≤ 3 shard.
- Thẻ đầu tiên hiện ≤ 3 s khi chưa có cache.
- `e2e/v1-srs.spec.ts` xanh.

## T6 · Tách nhỏ shard reading/listening (việc của builder vault)

`npm run qa:vault-shards` đang cảnh báo 9 shard vượt 150 KB gzip:
- `reading-shard-001..006`: 214–287 KB;
- `listening-shard-001`: 185 KB;
- `garden-shard-004/006`: 151 KB.

Sửa trong `D:\English-vault\00_scripts\build_lr_garden_v2.py` (ngoài repo): chia mỗi shard tối đa 10 passage. Sau đó cập nhật `lr-manifest.json` và loader tương ứng nếu đổi số shard.

**Cổng:** không còn dòng `[cảnh báo]`; `validate_vault_release.py` xanh.

---

## Báo cáo về (≤ 12 dòng mỗi việc)

Mỗi việc báo: commit hash, cổng nào đã qua hoặc chưa qua, việc nào cần Bang làm tay, chỗ nào chưa chắc. Không chép lại luật, không kể lại quá trình.
