# MỤC LỤC TỔNG · Lexicon Arcade V3 — Level Max (mở file này trước tiên)

> Cập nhật `26/11/2026` bởi Nhạc trưởng Antigravity (`Gemini 4 Carbon High`) theo lệnh hợp nhất `/brainstorm` + `/dieu-phoi` của Bang.
> **NGUỒN SỰ THẬT DUY NHẤT KHI XUNG ĐỘT:** Bộ tài liệu hợp nhất tại **[docs/plan-tong-max/](plan-tong-max/00-SPEC-TONG-LEVEL-MAX.md)** cùng mục `E (D-MAX-01..09)` trong **[DECISIONS.md](../DECISIONS.md)** có thẩm quyền cao nhất trên toàn dự án. Shortcut trên Desktop `Lexicon - Muc luc tong` trỏ thẳng tới file này.

---

## 0. Bộ Tài Liệu Master Plan Hợp Nhất Level Max (Đọc Đầu Tiên)

| Thứ tự | Tài liệu | Nội dung cốt lõi |
|---|---|---|
| **0.1** | **[00-SPEC-TONG-LEVEL-MAX.md](plan-tong-max/00-SPEC-TONG-LEVEL-MAX.md)** | Spec tổng 1 trang + Phán quyết 10 xung đột tài liệu cũ (`D-MAX-01..10`) + Bảng phản biện `/brainstorm` §3 + Bảng chấm đa chiều §4 (`47/50`) + Bản đồ **18 Mode trong 6 Khu Arcade** + Lớp công tắc **"Ngược"** + Cut List + Ma trận 8 trạng thái. |
| **0.2** | **[01-KIEN-TRUC-VAULT-DATA-MAX.md](plan-tong-max/01-KIEN-TRUC-VAULT-DATA-MAX.md)** | Kiến trúc kho `D:\English-vault\` 4 tầng (ngoài Git, cầu chì đĩa `D: >= 8 GB`), phân hạng **Chuẩn Vàng Cambridge** vs **Kho Mở Quy Mô Cực Đại** (`ECDICT`, `word-atlas`, `hefengxian/my-ielts`, `kaikki`, `ELLIPSE`, `OWID`...), Schema v2 (Giải thích 4 phần, Cú pháp 3 lớp, Sharding 250 mục) & hạ tầng **Cloudflare Pages + R2 + Access**. |
| **0.3** | **[02-CO-CHE-HOC-CHAM-UI-ASSET-MAX.md](plan-tong-max/02-CO-CHE-HOC-CHAM-UI-ASSET-MAX.md)** | FSRS-6 cứu thẻ `R`-giảm dần, nút Bỏ qua Ngày 0, Sổ tay 5 cấp; Chấm `w-2.0` Mở khóa 2 giai đoạn qua **Draft 2**; Luồng Speaking Zero-AI 4 bước (Cổng 30s tự chép + Chia sẻ 2 chạm `.m4a` + Take 2 HUD + 15 Master Stories); Art Style Soft 3D Pastel, 4 chế độ Giấy Đọc & **Hệ 4 Mức Hiệu Năng Thích Ứng (`Tier 0–3`)**. |
| **0.4** | **[03-LUAT-BAY-CONG-DO.md](plan-tong-max/03-LUAT-BAY-CONG-DO.md)** | 16 Bất biến cứng (`INV-PED/DATA/DISK/PERF/UI/PRIV`), 10 Bẫy kỹ thuật thực chiến (`V1 INP`, Safari `RangeRequests`, `.m4a` user-gesture, Cloudflare `302` SW guard...) & **Bảng Cổng Đo Được `G0 → G7`**. |
| **0.5** | **[04-KE-HOACH-DIEU-PHOI-TONG.md](plan-tong-max/04-KE-HOACH-DIEU-PHOI-TONG.md)** | Cây luồng `/dieu-phoi` thực thi từ **Chặng 0 đến Chặng 7**, bảng cô lập Port & Worktree, phân vai `model × effort` và ranh giới file độc quyền `0` đụng độ. |
| **0.6** | **[00-NGHIEN-CUU-4-KENH-TONG-HOP.md](plan-tong-max/nghien-cuu/00-NGHIEN-CUU-4-KENH-TONG-HOP.md)** | Tổng hợp bằng chứng 4 kênh (Web/SLA/WebKit · GitHub `gh` · Mạng xã hội · Design/Copywriting) nối tới báo cáo chi tiết 26 nền tảng tại **[00-BAO-CAO-TONG-HOP.md](nang-cap-max/nghien-cuu/web-ielts/00-BAO-CAO-TONG-HOP.md)**. |

---

## 1. Trạng Thái Các Đầu Việc Chuyển Giao (Cập nhật `27/11/2026`)

- [x] **1.1 Nghiên cứu sâu 3 nhóm web/app IELTS còn thiếu:** Đã hoàn tất 100% (`mochi_duolingo_anki.md`, `zim_fighter_izone.md`, `writing_speaking_tools.md`).
- [x] **1.2 Báo cáo tổng hợp 26 nền tảng VN & quốc tế:** Đã hoàn tất tại `D:\Booking\reports\Cách dạy 4 kỹ năng web IELTS.md` (113 KB).
- [x] **1.3 & 1.7 Hợp nhất toàn bộ Plan cũ + Plan mới + Blueprint Data/Asset + Research & Chốt xung đột:** Đã kết tinh vào `docs/plan-tong-max/` và ghi `DECISIONS.md` mục `E (D-MAX-01..11)`.
- [x] **1.4 Đồng bộ toàn bộ ghi chú nghiên cứu vào repo:** Đã chép đủ 9 file vào `docs/nang-cap-max/nghien-cuu/web-ielts/`.
- [x] **1.5 Thực thi `/dieu-phoi` Toàn Cục (Chặng 0 → Chặng 7 — HOÀN TẤT 100% & VƯỢT CHÍNH THỨC CỔNG CUỐI `G7` TRÊN `master`):**
  - **Cổng `G0 → G6`:** Đã vượt 100% (`PB` + `M5`, `D:\English-vault\` 26 nguồn mở + `Road to IELTS`, `D:\English-assets\` 241 asset, Lõi V3, đủ **18/18 chế độ** + Lớp `Ngược` + `X1 Exam Room` + `Hôm nay v2` + BYOD `.lexpack` + Cloudflare R2 `/vault/*`, [`HUONG-DAN-CLOUDFLARE-PRIVATE.md`](plan-tong-max/HUONG-DAN-CLOUDFLARE-PRIVATE.md)).
  - **Cổng `G7` (Cuối — ĐẠT CHÍNH THỨC `9.35/10`, `0 CHẶN · 0 NẶNG`):** Chấm mù 160 ảnh đạt **`Δ = +5.37`** ([REVIEW-G7-R2-A.md](plan-tong-max/REVIEW-G7-R2-A.md)) & **`Δ = +4.03`** ([REVIEW-G7-R2-B.md](plan-tong-max/REVIEW-G7-R2-B.md)); ký khóa nghiệm thu cuối cùng đạt **`9.42/10` (`ĐẠT`)** tại [REVIEW-G7-LOCK-A.md](plan-tong-max/REVIEW-G7-LOCK-A.md) và **`9.27/10` (`ĐẠT`)** tại [REVIEW-G7-LOCK-B.md](plan-tong-max/REVIEW-G7-LOCK-B.md) (`893/893` Vitest + `17/17` bộ Playwright E2E + `40/40` `a11y` PASS).

---

## 2. Bản Đồ Tham Chiếu Lịch Sử & Chi Tiết Phụ Trợ

- **Chi tiết bảng từng mode & hệ thống xuyên game:** [nang-cap-max/20-DANH-MUC-GAME.md](nang-cap-max/20-DANH-MUC-GAME.md) *(lưu ý các điểm sửa bởi `00-SPEC-TONG-LEVEL-MAX.md`: bỏ ML Moonshine/wav2vec2 trong trình duyệt, bỏ chấm lặp 2 lần, thêm mở khóa 2 giai đoạn Draft 2)*.
- **Tài liệu chi tiết `nang-cap-max/` (tham khảo chuyên đề):** [10-DATA](nang-cap-max/10-DATA-PIPELINE.md) · [10b-BYOD](nang-cap-max/10b-GOI-RIENG-LOCAL.md) · [10c-TRENDS](nang-cap-max/10c-XU-HUONG-DE.md) · [11-NOI-DUNG](nang-cap-max/11-DE-THI-NOI-DUNG.md) · [12-CHAM](nang-cap-max/12-CHAM-DIEM-HIEU-CHINH.md) · [14-LO-TRINH](nang-cap-max/14-LO-TRINH-HOC.md) · [16-SPEAKING](nang-cap-max/16-SPEAKING.md) · [21-UI-ASSET](nang-cap-max/21-UI-UX-ANIMATION-ASSET-MAX.md) · [22-TOI-UU](nang-cap-max/22-TOI-UU-MAX.md) · [25-ART-STYLE](nang-cap-max/25-ART-STYLE.md) · [R8-DATA](nang-cap-max/nghien-cuu/R8-BLUEPRINT-DATA.md) · [R9-ASSET](nang-cap-max/nghien-cuu/R9-BLUEPRINT-ASSET-UI.md).
- **Tài liệu kiểm toán `audit-max/` (dùng đóng nốt Chặng 0 `PB` + rubric kiểm mù):** [KIEM-THU.md](audit-max/KIEM-THU.md) · [LUAT.md](audit-max/LUAT.md) · [06-PRODUCTION.md](audit-max/06-PRODUCTION.md) · [cong-cu/goi-ngu-canh.mjs](audit-max/cong-cu/goi-ngu-canh.mjs).
- **Luật, Quyết định & Tiến độ gốc:** [../DECISIONS.md](../DECISIONS.md) · [../PROGRESS.md](../PROGRESS.md) · [../AGENTS.md](../AGENTS.md).
