# 06 · DANH SÁCH 6 MỐC THAO TÁC CHỈ BANG LÀM ĐƯỢC (Ops Runbook)

> Nhạc trưởng **KHÔNG tự tạo tài khoản, không giữ bí mật thay Bang, không đẩy lên Cloudflare khi chưa có thao tác của Bang**. Dưới đây là đúng **6 mốc thao tác tay của Bang**, xếp theo thứ tự thời gian thực thi — Nhạc trưởng sẽ dừng nhắc đúng lúc tại từng cổng!

---

## Mốc 1 — Trước Chặng `V2` (Tại Cổng `GV0`): Tạo Cloudflare D1 `VOCAB_DB` & Bật Workers AI

1. **Tạo D1 Database 0 đồng:**
   ```powershell
   cd D:\English
   npx wrangler d1 create iceelse-vocab-db
   ```
   → Copy giá trị `database_id` in ra và dán thay cho `REPLACE_WITH_BANG_D1_ID` trong `D:\English\wrangler.toml`.
2. **Bật binding `VOCAB_DB` & `AI` trên Cloudflare Pages Dashboard:**
   - Vào **Cloudflare Dashboard → Workers & Pages → `iceelse` → Settings → Bindings**:
     - Add **D1 Database**: Variable name = `VOCAB_DB` → chọn `iceelse-vocab-db`.
     - Add **Workers AI**: Variable name = `AI`.
3. **Chạy Migration 6 bảng (sau khi `r-v2` tạo file `0001_vocab_studio.sql`):**
   ```powershell
   npx wrangler d1 migrations apply iceelse-vocab-db --local
   npx wrangler d1 migrations apply iceelse-vocab-db --remote
   ```

---

## Mốc 2 — Trước Chặng `V2` / `V4`: Tạo Zero Trust `Service Auth` Cho Chrome Extension (`/api/ext/*`)

> **Bẫy `BV-19`:** Policy `Allow + Email` của web chính sẽ chặn Chrome Extension bằng trang đăng nhập `302`. Cần thêm **1 policy riêng loại `Service Auth`** chỉ mở cho `/api/ext/*`!

1. **Tạo Service Token:**
   - Vào **Cloudflare Zero Trust → Access → Service Auth → Service Tokens → Create Service Token** (tên: `iceelse-chrome-clipper`).
   - Lưu lại 2 chuỗi (chỉ hiện 1 lần!): **`CF-Access-Client-Id`** và **`CF-Access-Client-Secret`**.
2. **Tạo Access Application / Policy riêng cho `/api/ext/*`:**
   - Path: `iceelse.pages.dev/api/ext/*`
   - Action: **`Service Auth`** (KHÔNG chọn `Allow`!)
   - Include: `Service Token` → chọn `iceelse-chrome-clipper`.
   - Copy **Application Audience (`AUD`) Tag** và **Team Domain** (`<team>.cloudflareaccess.com`).
3. **Tạo mã cá nhân `EXT_API_KEY` (32 byte ngẫu nhiên):**
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
4. **Dán Secrets vào Cloudflare Pages** (`Settings → Environment variables → Production & Preview`, chọn **Encrypt**):
   - `EXT_API_KEY` = chuỗi 64 hex vừa sinh
   - `CF_ACCESS_AUD` = AUD tag của app `/api/ext/*`
   - `CF_ACCESS_TEAM_DOMAIN` = `<team>.cloudflareaccess.com`
   - *(Khi dev local, dán vào `D:\English\.dev.vars` — file này đã gitignore, TUYỆT ĐỐI không commit!)*

---

## Mốc 3 — Tùy Chọn (Trước `GV-ACC` / Mốc III): Dán API Key Free Dự Phòng & Hạn Datamuse

> **Lưu ý:** App chạy **100% 0 key ngoài** nhờ **Workers AI `qwen3-30b-a3b-fp8`** (~1.600 lượt/ngày miễn phí) + Vault + Google `gtx` + `dictionaryapi.dev`. Các key dưới đây hoàn toàn **tùy chọn** để tăng dự phòng:

| Biến Secret trên Pages | Mức Free | Ghi chú bắt buộc |
|---|---|---|
| `GROQ_API_KEY` | 1k RPD / 200k TPD | Fallback #2 (`openai/gpt-oss-20b` → `qwen/qwen3.8-27b`). |
| `GEMINI_API_KEY` | Free Flash-Lite | Fallback #3. **Cảnh báo riêng tư (`C-VS-05`):** Google Free Tier có thể dùng prompt gửi lên để huấn luyện/cải tiến mô hình (đã đặt đứng cuối #3 sau Workers AI & Groq). |
| `MW_API_KEY` | 1.000 lượt/ngày | Merriam-Webster Collegiate (phi thương mại) — có key thì tự đứng trước `dictionaryapi.dev` cho audio Mỹ ổn định hơn. |
| `PEXELS_API_KEY` | 200/giờ, 20k/tháng | Tùy chọn cho tìm ảnh thật ở Mốc III (`V5`). |
| **`DATAMUSE_API_KEY`** | 100k/ngày | **BẮT BUỘC trước `01/02/2027`** (Datamuse chuyển sang yêu cầu API key từ mốc này; code đã gắn sẵn hỗ trợ biến này từ `V2`). |

---

## Mốc 4 — Tại Chặng `r-a1` / Cổng `GA1`: Duyệt Contact Sheet 4×3 & Đẩy Asset Lên Private R2

1. **Duyệt mắt bảng phong cách chung:** Mở file `D:\English-assets\atmosphere\contact-sheet-4x3.webp` kiểm tra cả 4 không gian (`phonk`, `lofi`, `brainwave`, `ocean` × 3 ảnh) có đồng phong cách, tối mịn ở 2/3 dưới, không bị chói chữ hay không → báo *"Duyệt"* để `r-a1` nén chốt.
2. **Đồng bộ lên Private R2 (`lexicon-vault-private`):**
   ```powershell
   rclone sync "D:\English-assets\atmosphere" "cf-r2:lexicon-vault-private/atmosphere" --progress
   ```
   *(Sau lệnh này, web tự động tải ảnh nền và BGM qua `/vault/atmosphere/*` cùng origin, 0 byte vào Git, 0 byte vào precache PWA!)*

---

## Mốc 5 — Ngay Sau Cổng `GV2` (Tại Cổng `GV-ACC`): Duyệt Bộ 60 Câu Chuẩn Ngữ Cảnh

1. Mở `D:\English\data-src\vocab-golden.json` (60 câu = 30 từ đa nghĩa IELTS × 2 ngữ cảnh) kiểm nhanh đáp án tiếng Việt chuẩn xem có câu nào nghĩa khác với cách Bang học không.
2. Chạy (hoặc để Nhạc trưởng chạy sau khi deploy Preview/local):
   ```powershell
   npm run qa:vocab-acc
   ```
   → Xem báo cáo độ đúng từng provider (ngưỡng ĐẠT: **`≥ 90%`** tức ≥ 54/60 câu; trong số câu sai, **`confidence === 'low'` ở `≥ 50%`**).

---

## Mốc 6 — Tại Cổng Cuối `GA4`: Kiểm Tay 4 Ca Trên iPhone Thật (`C-AT-05`)

Mở `https://iceelse.pages.dev` (PWA cài trên màn hình chính iPhone) và kiểm tra đúng 4 ca sau rồi báo Nhạc trưởng ghi vào `PROGRESS.md`:
1. **Điều khiển & âm lượng:** Mở Không gian `Lofi đêm mưa` → xác nhận UI **không** hiện slider âm lượng bị vô hiệu hóa, công tắc bật/tắt `Nhạc` & `Tiếng nền` hoạt động, phím cứng âm lượng iPhone chỉnh được tiếng bình thường.
2. **Chuyển bài không "tạch":** Bấm `⏭` chuyển bài và nghe qua đoạn hết bài tự chuyển bài kế → không có tiếng "tạch" hay giật khựng.
3. **Khóa màn hình `60 giây` rồi mở lại:**
   - Với BGM `.m4a` (`<audio>` thuần): nhạc tiếp tục phát hoặc dừng sạch — **chạm phát lại được ngay**, không kẹt câm.
   - Với `Tiếng ồn êm` (WebAudio synth): nếu WebKit 291892 làm tạm ngưng khi mở lại, app hiện chip 1 chạm *"Chạm để nghe tiếp"* và chạm 1 cái phát lại ngay.
4. **Thu âm Speaking không lọt nhạc:** Đang bật `Lofi đêm mưa` → vào `S1` hoặc `S2` bấm ghi âm nói thử 5 giây → bấm dừng và nghe lại file `.m4a` vừa thu → **tuyệt đối không nghe lọt tiếng nhạc nền** vào bản ghi âm, thoát/dừng xong không bị treo âm.

---

## Phụ Lục — Cài Đặt Chrome Extension `IceElse Clipper` Trên PC (5 Phút Sau `V2` / `V4`)
1. Build Extension: `npm --prefix D:\English\extensions\iceelse-clipper run build` (tạo thư mục `dist/` `< 75 KB`).
2. Mở Chrome → gõ `chrome://extensions/` → bật **Developer mode** (góc phải trên) → bấm **Load unpacked** → chọn `D:\English\extensions\iceelse-clipper\dist`.
3. Bấm icon **IceElse Clipper** trên thanh tiện ích → dán 3 giá trị từ Mốc 2 (`CF-Access-Client-Id`, `CF-Access-Client-Secret`, `EXT_API_KEY`) → bấm **Kiểm tra kết nối** (`✓ Xanh`).
4. Thử ngay trên 1 bài báo tiếng Anh: bôi đen 1 từ đa nghĩa → bấm **`Alt+Q`** (xem thẻ dịch đúng câu `284 px`) → bấm **`Alt+S`** (lưu 1 chạm vào Hộp chờ) → mở `iceelse.pages.dev/#/vocab` trên iPhone thấy từ tự hiện lên!
