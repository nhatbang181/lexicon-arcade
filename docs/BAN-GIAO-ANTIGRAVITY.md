# BÀN GIAO → ANTIGRAVITY (27/11/2026)

Vocab Studio + Atmosphere Studio đã qua 2 vòng phản biện (Gemini R1 → Claude 4 kênh → Gemini Hydrogen R2). Sẵn sàng cho `/dieu-phoi`.

## 1. Prompt dán sang Antigravity

> Sửa 3 dòng "Bang chốt" nếu bạn muốn khác, rồi dán nguyên khối dưới đây.

```text
/dieu-phoi Triển khai 2 phân hệ IceElse theo bộ .md đã chốt tại D:\English\docs\.

Bang chốt:
- Duyệt cả 2 bộ. Thứ tự: Vocab Studio (V1→V5) TRƯỚC; Atmosphere chỉ chạy r-a1-asset-hunt (ngoài Git) song song, xong Vocab mới vào GA0.
- Bản 0 = atmosphere "standard" + theme "light" (giữ màu 4 kỹ năng); đơn sắc exam chỉ trong X1 / ?mode=exam.
- Bảng màu 4 không gian: dùng bảng mới trong atmosphere-studio/01-SPEC §4.1 (peer-R2), contrast.mjs là cổng chốt.

Đọc theo thứ tự:
1. D:\English\docs\BAN-GIAO-ANTIGRAVITY.md (lưu ý bắt buộc)
2. D:\English\docs\vocab-studio\00-DOC-TRUOC.md → 01-SPEC → 02-LUAT → 03-PLAN
3. D:\English\docs\atmosphere-studio\00-DOC-TRUOC.md → 01-SPEC → 02-LUAT → 03-PLAN
Nguồn sự thật = 01/02/03 (đã áp vá, dấu <!-- peer-R2 -->). Lý do vá: peer\CLAUDE-R1-REVIEW.md + peer\vong2\PEER-R1-REPLY.md (lệch nhau thì vong2 thắng).

Bước 0 bắt buộc trước khi tách worktree: commit toàn bộ docs/vocab-studio, docs/atmosphere-studio, docs/BAN-GIAO-ANTIGRAVITY.md lên master (hiện đang untracked — worktree sẽ KHÔNG thấy nếu chưa commit).
Phân vai: implement Gemini 4 Neon medium/high (cấm xhigh, cấm low cho code nhiều file); nhạc trưởng & kiểm cổng Carbon high / Hydrogen xhigh. Dừng ở mỗi cổng GVn/GAn báo Bang.
```

## 2. Lưu ý bắt buộc cho nhạc trưởng

1. **Docs chưa commit.** `git status` trên `master` (`21e0e5a`) đang báo `?? docs/atmosphere-studio/`, `?? docs/vocab-studio/`. Commit trước khi tạo worktree.
2. **Không chạy 2 phân hệ code song song.** Cả hai sửa `src/app/App.tsx`, `vite.config.ts`, `src/design/tokens.css`, `DECISIONS.md`.
3. **`GV0` phải ghim `"ts-fsrs": "6.0.0"`** (hiện `^6.0.0`; bản 6.0.1 ra 22/11/2026 đổi mặc định sang FSRS-7 → cài sạch sẽ đổi lịch ôn ngầm). Nâng FSRS-7 là quyết định riêng, không làm trong đợt này.
4. **`vitest.config.ts` và `tsconfig.json` chưa bao `functions/**`** → `GV0` phải thêm, nếu không test của Pages Functions chạy 0 file mà vẫn "xanh".
5. **CSP `script-src 'self'` (`vite.config.ts:48`)** chặn script inline → script chống chớp màu theme phải là file `public/theme-boot.js`.
6. **iPhone: BGM phát bằng `<audio>` thuần**, chỉ PC đi `GainNode` (WebKit bug 291892). Không "tối ưu" ngược lại.
7. **Workers AI Qwen3:** bắt buộc `chat_template_kwargs: { enable_thinking: false }`; `response_format.json_schema` nhận schema trần; có lúc trả `content: null` và chữ nằm ở `reasoning_content`.
8. **LLM không được tự đặt tên nghĩa** — chỉ chọn nghĩa trong kho cố định (Vault → `dt=bd` → ngữ cảnh); khóa `pvocab:<lemmaSlug>_<senseHash6>` băm FNV-1a theo 01-SPEC (peer-R2).
9. **GPL:** Yomitan, Read Frog, Blanket, Kakapo chỉ học pattern, **không chép mã**. Moodist (MIT) dùng được code, **không** dùng file âm thanh của nó.
10. **Không thêm `offline` vào `internal-jargon.mjs`** (gãy `e2e/offline.spec.ts` và `V1DailyRun.tsx:846`). **Không** ẩn Lexi / tắt SFX `tap` ở Bản 0 (gãy `e2e/juice.spec.ts`). Hai điểm này peer-R2 đã bác — đừng áp lại từ `03-CLAUDE-DESIGN.md`.
11. **Quota Claude:** weekly còn ~4% tới khoảng 07:59 sáng 28/11 (giờ VN). Đừng gọi nhánh peer Claude trước giờ đó.

## 3. Việc chỉ Bang làm được (nhạc trưởng nhắc đúng lúc)

| Lúc | Việc |
|---|---|
| Trước V2 | `wrangler d1 create` cho `VOCAB_DB`; bật Workers AI binding `AI` |
| Trước V2/V4 | Tạo Cloudflare Access **Service Token** + policy riêng cho `/api/ext/*` |
| Tùy chọn | Dán key free: `GROQ_API_KEY`, `GEMINI_API_KEY` (free tier dùng dữ liệu để huấn luyện), `MW_API_KEY`; **`DATAMUSE_API_KEY` bắt buộc trước 01/02/2027** |
| r-a1 | Duyệt ảnh ghép phong cách wallpaper 4×3 trước khi nén; `rclone sync` asset lên R2 |
| GA4 | 4 ca kiểm tay trên iPhone thật: slider/âm lượng, chuyển bài không tạch, khóa màn 60 s, thu Speaking không lọt nhạc |
| GV-ACC | Duyệt đáp án bộ 60 câu chuẩn `data-src/vocab-golden.json` (ngưỡng đúng ngữ cảnh ≥ 90%) |

## 4. Bản đồ file

```text
docs/
├─ BAN-GIAO-ANTIGRAVITY.md            ← file này
├─ vocab-studio/
│  ├─ 00-DOC-TRUOC.md · 01-SPEC-VOCAB-STUDIO.md · 02-LUAT-BAY-VA-CONG-DO.md · 03-PLAN-DIEU-PHOI.md
│  ├─ nghien-cuu/ 00-NGHIEN-CUU-4-KENH · 01-CLAUDE-DOI-THU-MXH-KHOA-HOC · 02-CLAUDE-GITHUB · 03-CLAUDE-DESIGN
│  └─ peer/ PEER-R1-* (Gemini) · CLAUDE-R1-REVIEW.md · vong2/PEER-R1-* (Hydrogen R2, 9.5/10)
└─ atmosphere-studio/
   ├─ 00-DOC-TRUOC.md · 01-SPEC-ATMOSPHERE-STUDIO.md · 02-LUAT-BAY-VA-CONG-DO.md · 03-PLAN-DIEU-PHOI.md
   ├─ nghien-cuu/ 00-NGHIEN-CUU-4-KENH · 01-CLAUDE-DOI-THU-MXH-KHOA-HOC-IOS · 02-CLAUDE-GITHUB · 03-CLAUDE-DESIGN
   └─ peer/ PEER-R1-* (Gemini) · CLAUDE-R1-REVIEW.md · vong2/PEER-R1-* (Hydrogen R2, 9.6/10)
```
