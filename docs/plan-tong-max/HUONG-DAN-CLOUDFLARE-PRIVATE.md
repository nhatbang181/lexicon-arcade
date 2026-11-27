# Hướng Dẫn Triển Khai Riêng Tư (Cloudflare Pages + R2 + Zero Trust Access)

Tài liệu thực chiến đưa **Lexicon Arcade V3 (18 chế độ)** lên mạng **chỉ 1 mình bạn dùng** (0 bị Google index, 0 lộ kho đề/audio riêng trên GitHub, chạy mượt PWA offline trên iPhone & PC).

---

## 1. Kiến Trúc Tổng Quan (Cùng Origin `/vault/*`)

- **Cloudflare Pages** phục vụ bản build tĩnh `dist/` (`base: '/'`) + header khóa bot trong `public/_headers` (`X-Robots-Tag: noindex, nofollow, noarchive`).
- **Cloudflare R2 (`lexicon-vault-private`)** lưu kho shard nén & audio (`.json.gz`, `.m4a`, `.lexpack`) — **không bật Public Access**.
- **Pages Function `functions/vault/[[path]].ts`** làm proxy cùng origin `/vault/*` → đọc trực tiếp binding `VAULT_BUCKET`, hỗ trợ `HTTP Range 206` cho audio `.m4a` trên Safari iOS.
- **Cloudflare Zero Trust Access** đặt tường đăng nhập OTP/Google trước toàn bộ domain, chỉ duyệt đúng **1 địa chỉ Gmail của bạn**.

---

## 2. Đẩy Kho Dữ Liệu Riêng Lên Cloudflare R2

1. Trong Cloudflare Dashboard → **R2 Object Storage** → tạo bucket tên **`lexicon-vault-private`** (giữ nguyên chế độ Private, không mở Public URL).
2. Cài `rclone` (hoặc dùng `wrangler r2 object put`) và cấu hình remote `cf-r2` trỏ tới R2 S3 endpoint của tài khoản Cloudflare.
3. Đồng bộ thư mục shard & audio từ máy cục bộ (`D:\English-vault\04_dist_shards\`) lên bucket:

```powershell
# Dùng rclone (khuyên dùng cho nhiều file nhỏ .json.gz và .m4a)
rclone sync "D:\English-vault\04_dist_shards" "cf-r2:lexicon-vault-private" --transfers 16 --checkers 16 --progress
```

Hoặc tải lẻ từng tệp bằng Wrangler CLI:

```powershell
npx wrangler r2 object put lexicon-vault-private/shard-manifest.json --file "D:\English-vault\04_dist_shards\shard-manifest.json" --remote
```

> **Lưu ý an toàn:** `.gitignore` đã chặn `*.lexpack`, `public/vault-shards/`, `public/vault-audio/`. Tuyệt đối không đưa file từ `D:\English-vault` vào repo Git.

---

## 3. Kết Nối Cloudflare Pages & R2 Binding `VAULT_BUCKET`

1. Vào **Workers & Pages → Create → Pages → Connect to Git** (chọn repo **Private**).
2. Cấu hình Build:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Environment variable:** không cần đặt `VITE_BASE_PATH` (mặc định `'/'`).
3. Gắn R2 Binding (khớp `wrangler.toml`):
   - Vào **Settings → Functions → R2 bucket bindings** (cả Production & Preview):
   - **Variable name:** `VAULT_BUCKET`
   - **R2 bucket:** `lexicon-vault-private`
4. Deploy lại 1 lần để Pages Function `functions/vault/[[path]].ts` nhận binding.
5. Kiểm tra nhanh sau khi đăng nhập: mở `/vault/shard-manifest.json` → phải trả `200 OK` JSON (không trả HTML) và header `X-Content-Type-Options: nosniff`.

---

## 4. Khóa Riêng Tư Tuyệt Đối Với Cloudflare Zero Trust Access

1. Vào **Zero Trust → Access → Applications → Add an application → Self-hosted**.
2. Điền thông tin:
   - **Application name:** `Lexicon Arcade Private`
   - **Application domain:** domain Pages của bạn (vd `lexicon-private.pages.dev` hoặc tên miền riêng).
   - **Session Duration:** chọn `1 month` để đỡ phải đăng nhập lại nhiều lần trên iPhone.
3. Tạo Policy **Allow**:
   - **Rule:** `Include` → `Emails` → nhập **đúng 1 Gmail duy nhất của bạn**.
4. Lưu Policy. Mọi truy cập trái phép (kể cả bot crawl) đều bị chặn ngay tại edge Cloudflare.
   - Service Worker đã được gia cố (`vite.config.ts`) chỉ cache phản hồi `HTTP 200`, chặn `302` / `opaqueredirect` / `text/html` nên **không bao giờ cache nhầm trang đăng nhập Cloudflare Access**.
5. **Bổ sung Policy `Service Auth` riêng cho `/api/ext/*` (dành cho Chrome Extension IceElse Clipper):**
   - Vào **Zero Trust → Access → Service Auth → Service Tokens → Create Service Token** (tên `IceElse-Clipper`), lưu `CF-Access-Client-Id` và `CF-Access-Client-Secret`.
   - Tạo thêm 1 Application Self-hosted với **Domain + Path:** `<domain-pages>/api/ext/*`.
   - Tạo Policy có **Action = `Service Auth`** (KHÔNG dùng `Allow` email vì Extension không có cookie trình duyệt):
     - **Rule:** `Include` → `Service Token` → chọn `IceElse-Clipper`.
   - Copy **Application Audience (AUD) Tag** của Application `/api/ext/*` dán vào secret `CF_ACCESS_AUD` trên Cloudflare Pages (cùng `CF_ACCESS_TEAM_DOMAIN` và `EXT_API_KEY`).
   - Khi Extension gọi `/api/ext/lookup`, `/api/ext/capture`, `/api/ext/recent`, `/api/ext/lemmas`, Cloudflare Access xác thực Service Token và gắn header `Cf-Access-Jwt-Assertion`; Pages Function tiếp tục kiểm tra lớp 2 (`X-IceElse-Key` constant-time + chữ ký RS256 JWKS).

---

## 5. Cài PWA Trên iPhone (Tránh Safari ITP Dọn Bộ Nhớ Sau 7 Ngày)

Safari thường tự dọn IndexedDB & Cache nếu không tương tác trong 7 ngày, nhưng **PWA đã thêm ra Màn hình chính (Home Screen)** được cấp vùng lưu trữ độc lập và bền hơn:

1. Mở trang trên **Safari iPhone** và đăng nhập qua Cloudflare Access.
2. Nếu đã có tiến độ học trong tab Safari, vào **Cài đặt → Sao lưu trước khi cài** để tải tệp `.json` dự phòng.
3. Bấm **Chia sẻ (Share)** → **Thêm vào MH chính (Add to Home Screen)** → mở app từ biểu tượng mới.
4. Vào **Cài đặt**:
   - Bấm **Giữ dữ liệu bền vững** (`navigator.storage.persist()`).
   - Bấm **Tải để học offline** để lưu sẵn 18 chế độ + dữ liệu lõi + audio 7 ngày tới.
   - Nếu cần kho đề riêng, bấm **Đồng bộ từ Kho Đám Mây Riêng** (đọc `/vault/shard-manifest.json` cùng origin) hoặc nhập `.lexpack` trực tiếp từ Files.
5. Duy trì thói quen **Xuất bản sao lưu (.json)** mỗi tuần 1 lần để an toàn tuyệt đối.
