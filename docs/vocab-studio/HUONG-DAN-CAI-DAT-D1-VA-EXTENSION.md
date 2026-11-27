# Hướng Dẫn Cài Đặt Vocab Studio (D1 + AI + Chrome Extension) Trong 5 Phút

Tài liệu rút gọn giúp bạn bật đồng bộ đa thiết bị (PC ↔ iPhone), tra từ đa nghĩa theo ngữ cảnh, vẽ ảnh gợi nhớ (trần 15 ảnh/ngày) và tiện ích bắt từ **IceElse Clipper** chỉ trong 5 bước.

---

## Bước 1 (1 phút) — Tạo D1 Database & Chạy Migration 6 Bảng

Chạy tại thư mục dự án:

```powershell
npx wrangler d1 create iceelse-vocab-db
```

Copy `database_id` vừa tạo vào file `wrangler.toml` (thay dòng `REPLACE_WITH_BANG_D1_ID`), sau đó chạy migration:

```powershell
npx wrangler d1 migrations apply iceelse-vocab-db --remote
```

> Migration `functions/migrations/0001_vocab_studio.sql` tạo sẵn 6 bảng: `personal_vocab`, `srs_cards_sync`, `dict_cache`, `context_cache`, `daily_quotas`, `sync_seq_counter`.

---

## Bước 2 (1 phút) — Gắn Bindings & Biến Môi Trường Trên Cloudflare Pages

Trong **Cloudflare Dashboard → Workers & Pages → dự án `iceelse` → Settings**:

1. **Bindings** (gắn cho cả Production & Preview):
   - **D1 Database:** `VOCAB_DB` → `iceelse-vocab-db`
   - **R2 Bucket:** `VAULT_BUCKET` → `lexicon-vault-private`
   - **Workers AI:** `AI`
2. **Environment Variables (Encrypted Secrets):**
   - **Bắt buộc cho Extension:**
     - `EXT_API_KEY`: chuỗi ngẫu nhiên dài ≥ 32 ký tự (ví dụ sinh bằng `node -e "console.log(crypto.randomBytes(24).toString('hex'))"`).
     - `CF_ACCESS_AUD`: Application Audience (AUD) Tag trong Zero Trust Access.
     - `CF_ACCESS_TEAM_DOMAIN`: `<ten-team>.cloudflareaccess.com`.
   - **Tùy chọn (nâng chất lượng tra từ & tìm ảnh, không điền vẫn chạy được):**
     - `PEXELS_API_KEY`: khóa miễn phí Pexels (nếu bỏ trống tự chuyển sang Wikimedia Commons 0 cần khóa).
     - `GROQ_API_KEY` / `GEMINI_API_KEY`: dự phòng khi Workers AI hết hạn mức ngày.
     - `MW_API_KEY`: khóa Merriam-Webster Learner's Dictionary (nếu cần thêm phát âm Mỹ chuẩn).

Deploy lại 1 lần để Pages Functions nhận đủ bindings.

---

## Bước 3 (1 phút) — Bật Service Token Cho `/api/ext/*`

1. Vào **Cloudflare Zero Trust → Access → Service Auth → Service Tokens → Create Service Token** (đặt tên `IceElse-Clipper`).
2. Lưu lại 2 giá trị chỉ hiện 1 lần:
   - `CF-Access-Client-Id`
   - `CF-Access-Client-Secret`
3. Trong **Zero Trust → Access → Applications**, tạo thêm Application cho path `<domain>/api/ext/*` với Policy **Action = `Service Auth`** → Include **Service Token = `IceElse-Clipper`** (chi tiết xem [HUONG-DAN-CLOUDFLARE-PRIVATE.md](../plan-tong-max/HUONG-DAN-CLOUDFLARE-PRIVATE.md) §4).

---

## Bước 4 (1 phút) — Build & Nạp Extension Vào Chrome / Edge

```powershell
npm run build:ext
```

1. Mở `chrome://extensions` (hoặc `edge://extensions`).
2. Bật **Developer mode (Chế độ dành cho nhà phát triển)**.
3. Bấm **Load unpacked (Tải tiện ích đã giải nén)** → chọn thư mục `extensions/iceelse-clipper/dist`.

---

## Bước 5 (1 phút) — Ghép Nối Extension & Kiểm Tra

1. Bấm chuột phải biểu tượng **IceElse Clipper** → **Options (Tùy chọn)**.
2. Điền:
   - **Địa chỉ IceElse:** `https://<ten-du-an>.pages.dev`
   - **Mã bí mật cá nhân:** đúng giá trị `EXT_API_KEY` ở Bước 2
   - **Mã kết nối 1** và **Mã kết nối 2:** tương ứng `CF-Access-Client-Id` và `CF-Access-Client-Secret` ở Bước 3
3. Bấm **Lưu cài đặt**. Thấy báo đã lưu thành công là xong!
4. Thử bôi đen 1 từ tiếng Anh trên trang báo bất kỳ → bấm lưu → mở `/vocab` trên web để thấy từ hiện ngay trong **Hộp chờ**.
