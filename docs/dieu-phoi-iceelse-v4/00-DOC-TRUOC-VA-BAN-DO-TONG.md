# 00 · ĐỌC TRƯỚC & BẢN ĐỒ TỔNG — Điều Phối Hoàn Thiện IceElse V4 (Vocab Studio + Atmosphere Studio)

> **Thư mục nguồn sự thật hợp nhất duy nhất để chạy `/dieu-phoi` trọn gói:** `D:\English\docs\dieu-phoi-iceelse-v4\`
>
> **Dự án đích:** **`D:\English`** (**IceElse · Lexicon Arcade V3 "Lộ trình 8.0" Level Max**, `https://iceelse.pages.dev`, `master` @ `21e0e5a` sau Cổng `G7 = 9.35/10`, `893/893` vitest, `17/17` E2E, `18` chế độ học).
>
> **Tình trạng kiểm định tài liệu:** Đã hoàn tất **2 vòng phản biện liên hãng** (*Gemini R1 → Claude 4 kênh R1 → Gemini Hydrogen R2*: Vocab Studio **`9.5/10`**, Atmosphere Studio **`9.6/10`**) và hợp nhất toàn bộ 3 quyết định chốt của Bang + 11 lưu ý bắt buộc từ [`BAN-GIAO-ANTIGRAVITY.md`](../BAN-GIAO-ANTIGRAVITY.md) vào 1 thư mục triển khai duy nhất. **Không cần chạy lại bước peer `.md` trước khi code** (và **cấm** gọi nhánh peer Claude trước `07:59 sáng 28/11` giờ VN do quota weekly Claude chỉ còn ~4%).

---

## 1. Bản Đồ 8 File Trong Thư Mục Này (Thứ Tự Đọc & Phân Vai)

| # | File | Vai trò & Nội dung chính | Ai đọc |
|---|---|---|---|
| 0 | [`00-DOC-TRUOC-VA-BAN-DO-TONG.md`](00-DOC-TRUOC-VA-BAN-DO-TONG.md) *(file này)* | 3 quyết định Bang chốt, 11 lưu ý bắt buộc, 14 quyết định `DECISIONS.md` (`D-VS-01..07` & `D-AT-01..07`), cây luồng `/dieu-phoi` tổng thể, bảng model/effort, worktree & port cô lập. | **Nhạc trưởng** (đọc đầu tiên) & Bang duyệt. |
| 1 | [`01-SPEC-CHI-TIET-VOCAB-STUDIO.md`](01-SPEC-CHI-TIET-VOCAB-STUDIO.md) | **Đặc tả thực thi cấp code cho Vocab Studio & Chrome Clipper (`V1 → V5`):** TypeScript interfaces, công thức FNV-1a `senseHash6`, SQL 6 bảng D1, 9 API Pages Functions, Phễu dịch 2 pha (`Workers AI Qwen3 → Groq → Gemini`), 10 kỹ thuật gom thành `Ôn ngay` + `Phòng tập` 6 chế độ, nối `V1/N4/W1`, Chrome Extension MV3 (iframe closed Shadow DOM 284px, Highlighter `CSS.highlights`, YouTube `?t=`), 8 trạng thái UI & 24 chuỗi `tuoi-teen`. | Nhạc trưởng trích Gói Ngữ Cảnh cho `r-v1..v5` & `rv-GV*`. |
| 2 | [`02-SPEC-CHI-TIET-ATMOSPHERE-VA-UX.md`](02-SPEC-CHI-TIET-ATMOSPHERE-VA-UX.md) | **Đặc tả thực thi cấp code cho Atmosphere Studio & Nâng cấp UI/UX/Optimize (`GA0 + A1 → A4`):** Bản 0 (`standard + light` + `examLock`), bảng 22 token hex WCAG AA cho 4 họ sắc, mô hình sân khấu & trang giấy (thẻ đặc 100%), `public/theme-boot.js` hợp CSP, âm thanh 2 đường (iOS `<audio>` thuần vs PC `GainNode`), WebAudio Synth 0 KB + 5 hồ sơ SFX, Auto-Ducking, Governor v2, UI `AtmospherePill`/`AtmosphereDrawer`, 8 trạng thái UI, 22 chuỗi `tuoi-teen` & quy chuẩn săn asset `r-a1`. | Nhạc trưởng trích Gói Ngữ Cảnh cho `r-a1..a4` & `rv-GA*`. |
| 3 | [`03-LUAT-CUNG-BAY-VA-CONG-DO-TONG.md`](03-LUAT-CUNG-BAY-VA-CONG-DO-TONG.md) | **Sổ tay hợp nhất 26 Bất biến (`INV-VS-01..14`, `INV-AT-01..12`), 47 Bẫy thực chiến (`BV-01..27`, `BA-01..20`), luật bản quyền/riêng tư, 13 Cổng đo được (`Bước 0`, `GV0..GV5 + GV-ACC`, `GA0..GA4`) & Rubric chấm mù.** | Mọi vai (`builder`, `reviewer`, `fixer`) theo đúng mã task. |
| 4 | [`04-PLAYBOOK-TASK-VOCAB-V0-DEN-V5.md`](04-PLAYBOOK-TASK-VOCAB-V0-DEN-V5.md) | **Sổ tay lệnh triển khai chi tiết `Bước 0`, `GV0`, `V1..V5`:** Exact diff/code khóa hợp đồng `GV0`, ranh giới file ĐƯỢC PHÉP / CẤM SỬA, checklist TDD viết test trước, và **mẫu `brief` nguyên văn** sẵn sàng gọi `swarm(action="add", workspace="inherit")`. | Nhạc trưởng điều phối đợt Vocab (`V1 → V5`). |
| 5 | [`05-PLAYBOOK-TASK-ATMOSPHERE-A0-DEN-A4.md`](05-PLAYBOOK-TASK-ATMOSPHERE-A0-DEN-A4.md) | **Sổ tay lệnh triển khai chi tiết `GA0`, `A1..A4`:** Exact diff khóa hợp đồng `GA0`, ranh giới file 0 chồng chéo, checklist TDD (gồm sửa `sfx.test.ts:83` & hồi quy 17 E2E sau đổi `dark → light`), và **mẫu `brief` nguyên văn** cho `swarm`. | Nhạc trưởng điều phối đợt Atmosphere (`A1 → A4`). |
| 6 | [`06-CHECKLIST-THAO-TAC-CUA-BANG.md`](06-CHECKLIST-THAO-TAC-CUA-BANG.md) | **6 mốc thao tác chỉ Bang làm được** (D1/AI binding, Access Service Token + `Service Auth`, secrets tùy chọn + hạn Datamuse `01/02/2027`, duyệt 4×3 wallpaper + `rclone sync`, duyệt 60 câu `vocab-golden.json`, kiểm tay 4 ca iPhone thật tại `GA4`) + hướng dẫn cài Extension 5 phút. | Bang & Nhạc trưởng (nhắc đúng cổng). |
| 7 | [`07-TIEN-DO-DIEU-PHOI.md`](07-TIEN-DO-DIEU-PHOI.md) | **Bảng trạng thái sống (Session-Resumable Tracker):** trạng thái 13 bước, bảng số đo cổng, nhật ký worktree/commit/quota để phiên mới đọc 1 file là chạy nối tiếp ngay. | Nhạc trưởng cập nhật sau mỗi cổng. |

### Tham chiếu truy ngược (khi cần tra nguồn lý do vá hoặc research gốc)
- Bàn giao tổng: [`D:\English\docs\BAN-GIAO-ANTIGRAVITY.md`](../BAN-GIAO-ANTIGRAVITY.md)
- Vocab Studio gốc (`<!-- peer-R2 -->`): [`docs/vocab-studio/`](../vocab-studio/00-DOC-TRUOC.md) · Lý do vá (`vong2` thắng khi lệch): [`CLAUDE-R1-REVIEW.md`](../vocab-studio/peer/CLAUDE-R1-REVIEW.md) + [`vong2/PEER-R1-REPLY.md`](../vocab-studio/peer/vong2/PEER-R1-REPLY.md) · Research 4 kênh: [`00-NGHIEN-CUU-4-KENH.md`](../vocab-studio/nghien-cuu/00-NGHIEN-CUU-4-KENH.md), [`01-CLAUDE-DOI-THU-MXH-KHOA-HOC.md`](../vocab-studio/nghien-cuu/01-CLAUDE-DOI-THU-MXH-KHOA-HOC.md), [`02-CLAUDE-GITHUB.md`](../vocab-studio/nghien-cuu/02-CLAUDE-GITHUB.md), [`03-CLAUDE-DESIGN.md`](../vocab-studio/nghien-cuu/03-CLAUDE-DESIGN.md)
- Atmosphere Studio gốc (`<!-- peer-R2 -->`): [`docs/atmosphere-studio/`](../atmosphere-studio/00-DOC-TRUOC.md) · Lý do vá (`vong2` thắng khi lệch): [`CLAUDE-R1-REVIEW.md`](../atmosphere-studio/peer/CLAUDE-R1-REVIEW.md) + [`vong2/PEER-R1-REPLY.md`](../atmosphere-studio/peer/vong2/PEER-R1-REPLY.md) · Research 4 kênh: [`00-NGHIEN-CUU-4-KENH.md`](../atmosphere-studio/nghien-cuu/00-NGHIEN-CUU-4-KENH.md), [`01-CLAUDE-DOI-THU-MXH-KHOA-HOC-IOS.md`](../atmosphere-studio/nghien-cuu/01-CLAUDE-DOI-THU-MXH-KHOA-HOC-IOS.md), [`02-CLAUDE-GITHUB.md`](../atmosphere-studio/nghien-cuu/02-CLAUDE-GITHUB.md), [`03-CLAUDE-DESIGN.md`](../atmosphere-studio/nghien-cuu/03-CLAUDE-DESIGN.md)

---

## 2. Ba Quyết Định Bang Đã Chốt & 11 Luật Bắt Buộc Tuyệt Đối

### 2.1 Ba dòng Bang chốt (27/11/2026)
1. **Duyệt cả 2 phân hệ · Chạy tuần tự có kiểm soát:** **Vocab Studio (`V1 → V5`) TRƯỚC**; trong lúc Vocab chạy, phía Atmosphere **CHỈ chạy `r-a1-asset-hunt` (ngoài Git tại `D:\English-assets\atmosphere\`)** song song. Chỉ sau khi Vocab qua cổng `GV5` và merge sạch vào `master` mới mở `GA0` → `A2 → A3 → A4`.
2. **Bản 0 mặc định = `atmosphere: "standard"` + `theme: "light"`:** Giao diện giấy trắng phẳng sạch (`4 px` radius, không bóng đổ), **vẫn giữ màu nhận diện 4 kỹ năng**, **vẫn giữ linh vật Lexi ở màn khung và phản hồi học + SFX `tap`** ở chế độ luyện hàng ngày; đơn sắc exam `#374151` + ẩn Lexi + tắt SFX chỉ cưỡng chế trong **`X1 Exam Room`** / `?mode=exam` qua cờ `examLock` tạm thời.
3. **Bảng màu 4 không gian (nâng cấp v2 Full Theme Packs):** Dùng bảng 4 họ sắc v2 trong [`02-SPEC-CHI-TIET-ATMOSPHERE-VA-UX.md`](02-SPEC-CHI-TIET-ATMOSPHERE-VA-UX.md) §2.1 (**2 Sáng/Ấm**: `Biển nắng #EBF7FC`, `Lofi quán quen #F5ECE0` + **2 Tối Dịu/Neon**: `Cực quang êm #102027`, `Phonk Tokyo #120B24`, chữ đọc `12.3–14.5:1`), lấy `scripts/qa/contrast.mjs` (7 bảng màu + mô phỏng chip `16% color-mix`) làm cổng chốt.

### 2.2 Mười Một Luật Bắt Buộc Từ Bàn Giao (Vi Phạm 1 Dòng = Chặn Cổng Ngay)
1. **Bước 0 bắt buộc trước khi tách bất kỳ worktree nào:** `git add` và `git commit` toàn bộ `docs/dieu-phoi-iceelse-v4/`, `docs/vocab-studio/`, `docs/atmosphere-studio/`, `docs/BAN-GIAO-ANTIGRAVITY.md` lên `master` (hiện đang untracked — git worktree sẽ **KHÔNG THẤY** file nếu chưa commit!).
2. **Cấm code 2 phân hệ song song:** Cả Vocab và Atmosphere đều sửa chung `src/app/App.tsx`, `vite.config.ts`, `src/design/tokens.css`, `DECISIONS.md`.
3. **`GV0` bắt buộc ghim chính xác `"ts-fsrs": "6.0.0"`** trong `D:\English\package.json` (hiện dòng 41 đang `"^6.0.0"`; bản `6.0.1` đổi mặc định sang FSRS-7 & đòi Node ≥ 24 → phá ngầm 893 test & lịch ôn). Không nâng FSRS-7 trong đợt này.
4. **`GV0` bắt buộc thêm `'functions/**/*.test.ts'`** vào `D:\English\vitest.config.ts` (dự án `core-node` dòng 26) và tạo `D:\English\tsconfig.functions.json` — nếu thiếu, lệnh `vitest run functions/` chạy `0` file mà vẫn báo xanh giả!
5. **CSP `script-src 'self'` (`vite.config.ts:48`) chặn inline `<script>`:** Script chống chớp màu theme (FOUC) ở `A3` **bắt buộc** là file ngoài `D:\English\public\theme-boot.js` nạp đồng bộ bằng `<script src="./theme-boot.js"></script>` trong `<head>` (được Workbox precache), cấm inline `<script>` trần.
6. **iPhone/iPad BGM phát bằng `<audio>` thuần (`C-AT-05`):** Chỉ PC/Android (`el.volume = 0.5` readback === `0.5`) mới đi qua `MediaElementAudioSourceNode + GainNode`. Cấm "tối ưu" nối iOS vào `GainNode` vì dính WebKit Bug `291892` (câm/treo `resume()` sau khi về từ nền PWA).
7. **Cloudflare Workers AI Qwen3 (`@cf/qwen/qwen3-30b-a3b-fp8`):** Bắt buộc truyền `chat_template_kwargs: { enable_thinking: false }`; `response_format.json_schema` truyền **bare schema** (không bọc thêm lớp OpenAI); luôn đọc fallback `choices?.[0]?.message?.content ?? choices?.[0]?.message?.reasoning_content ?? response`.
8. **LLM cấm tự đặt tên nghĩa (`C-VS-01`):** LLM chỉ trả `matchedSenseIndex` chọn trong mảng `senses[]` cố định dựng ở Pha 1 (`Vault → gtx dt=bd → ngữ cảnh`); khóa `pvocab:<lemmaSlug>_<senseHash6>` băm tất định bằng FNV-1a 64-bit (`backup.ts:213`).
9. **Kỷ luật bản quyền (GPL & Audio):** Yomitan, Read Frog, Blanket, Kakapo (GPL) → chỉ học kiến trúc/pattern, **tuyệt đối không chép mã**. Moodist (MIT) → học/dùng pattern code được, **tuyệt đối không lấy file âm thanh** (issue #113). Cấm lấy nhạc/ảnh từ StreamBeats, YouTube Audio Library, Wallhaven.
10. **Cấm áp lại 2 đề xuất đã bị `peer-R2` bác bỏ trong `03-CLAUDE-DESIGN.md`:**
    - **KHÔNG** thêm từ `"offline"` vào `scripts/qa/internal-jargon.mjs` (làm gãy `V1DailyRun.tsx:846` và `e2e/offline.spec.ts:159` vốn assert cứng `'Đã tải gói học offline thành công'`).
    - **KHÔNG** ẩn linh vật Lexi hay tắt SFX `tap` / phản hồi học ở Bản 0 hàng ngày (làm gãy `DECISIONS.md:42` và `e2e/juice.spec.ts:291-312`).
    - **KHÔNG** dùng chung thanh 4 nút tự chấm FSRS cho `V1DailyRun` (V1 là quiz/gõ `autoRate`).
11. **Luật quota Claude:** Quota weekly Claude còn ~4% tới `~07:59 sáng 28/11` (giờ VN) → **không gọi nhánh peer Claude hay model Claude trước giờ đó**. Kiểm tra % quota thật bằng `swarm(action="models", all=true)` trước khi bắt đầu mỗi đợt.

---

## 3. Cây Luồng `/dieu-phoi` Tổng Thể (2 Đợt · 6 Mốc · 9 Chặng · 13 Cổng)

> **Quy tắc dừng cổng (Bang yêu cầu):** **DỪNG Ở MỌI CỔNG `GVn` / `GAn` ĐỂ BÁO BANG** (kèm bảng số đo thực + nhắc thao tác Bang nếu tới mốc trong [`06-CHECKLIST-THAO-TAC-CUA-BANG.md`](06-CHECKLIST-THAO-TAC-CUA-BANG.md)) trước khi mở chặng kế tiếp.

```text
Nhạc trưởng: gemini-4-carbon-high — khóa hợp đồng (GV0, GA0), dựng Gói Ngữ Cảnh, giữ cổng, gộp nhánh, báo Bang tại từng cổng

[BƯỚC 0 — BẮT BUỘC TRƯỚC KHI TÁCH WORKTREE]
  • Nhạc trưởng commit docs/dieu-phoi-iceelse-v4/, docs/vocab-studio/, docs/atmosphere-studio/, docs/BAN-GIAO-ANTIGRAVITY.md lên master
  • Kiểm git status sạch + kiểm `swarm(action="models", all=true)` % quota thật

═══════════════════════════════════════════════════════════════════════════════
ĐỢT 1 · VOCAB STUDIO & CHROME CLIPPER (V1 → V5)  [Song song r-a1 ngoài Git]
═══════════════════════════════════════════════════════════════════════════════

[CỔNG GV0 — Khóa Hợp Đồng Trên master Sạch (Nhạc trưởng tự làm)]
  • Ghim "ts-fsrs": "6.0.0" · Thêm functions/**/*.test.ts vào vitest.config.ts + tsconfig.functions.json
  • Tạo src/core/vocab/types.ts · Thêm 'personal_vocab' vào CardSource · Tạo src/app/profileSubtabs.ts
  • Mở rộng scripts/qa/internal-jargon.mjs (+ cờ --dir, KHÔNG cấm "offline") · Cập nhật tsconfig.json, tokens.css, wrangler.toml, package.json
  • Ghi D-VS-01..07 vào DECISIONS.md · Chạy cổng GV0 → BÁO BANG (+ nhắc Bang tạo D1 VOCAB_DB, bật AI, tạo Service Token trước V2!)

── MỐC V-I: LÁT DỌC DÙNG ĐƯỢC NGAY (Đọc Web Dịch Ngay + Lưu 1 Chạm + Hộp Chờ + Flashcard FSRS) ──
  r-v1-core-slice   [Lane VS-A · D:\English-wt\VS-A · :5430/:4430]  Dexie v4, backup v4, FNV-1a senseHash6, van 8/15, syncClient, Ctrl+V compress, V1/N4, /vocab & /vocab/study MVP  → gemini-4-neon-high
  r-v2-api-ext-mvp  [Lane VS-B · D:\English-wt\VS-B · :5440/:4440]  D1 6 bảng, Pages Functions (Auth JWKS, Phễu Qwen3→Groq→Gemini, R2 media), vocab-golden.json (60 câu), Chrome Ext MVP (Alt+Q 284px, Alt+S, Offline Queue)  → gemini-4-neon-high
  r-a1-asset-hunt   [Lane AT-B · D:\English-assets\ · NGOÀI GIT]    Săn & chuẩn hóa Wallpaper WebP + contact-sheet 4×3 + Playlist 6–8 track .m4a (-24 LUFS) + ambience (-28 LUFS) + CREDITS.md  → gemini-4-neon-medium (chạy song song nhẹ, không đụng Git!)
  rv-GV1            Kiểm Cổng GV1 (unit test lõi, migrate v3→v4, hash 3× trùng ID, V1/N4, /vocab & /vocab/study)  → gemini-4-hydrogen-high
  rv-GV2 + GV-ACC   Kiểm Cổng GV2 (test functions/ + Ext MVP <75KB) + chạy `npm run qa:vocab-acc` (60 câu ≥ 90%)  → gemini-4-carbon-high
  rv-GA1            Kiểm Cổng GA1 (`verify_atmosphere_pack.py` + Bang duyệt 4×3 sheet + `rclone sync` R2)          → gemini-3.8-flash-medium
  [Nhạc trưởng merge V1 & V2 về master sạch → DỪNG BÁO BANG tại GV1 / GV2 / GV-ACC / GA1]

── MỐC V-II: PHÒNG TẬP 6 CHẾ ĐỘ & CHROME EXTENSION ĐẦY ĐỦ ──
  r-v3-gym-eco      [Lane VS-A]  gymEngines (6 chế độ + cổng độ chín ≥21d / ≥2 đúng, Audio Walk & Speed 0 FSRS), bulkCodec, VocabGymScreen, VocabDetailPanel + Word Network, Ctrl+K, RescueSheet, Hub/Today/W1, vite.config.ts  → gemini-4-neon-high
  r-v4-ext-full     [Lane VS-B]  Side Panel 360px (sidePanel.open đồng bộ), YouTube caption + ?t=, Web Highlighter CSS.highlights 1px 0.5 + lemma + caretPositionFromPoint, /api/ext/lemmas  → gemini-4-neon-high
  rv-GV3            Kiểm Cổng GV3 (tsc, vitest, build, size-budget ≤1500KiB, qa:colors/jargon/contrast)            → gemini-4-hydrogen-high
  rv-GV4            Kiểm Cổng GV4 (Ext typecheck, test, build <75KB, qa:jargon, kiểm MV3)                          → gemini-3.8-flash-medium
  [Nhạc trưởng merge V3 & V4 về master sạch → DỪNG BÁO BANG tại GV3 / GV4]

── MỐC V-III: ẢNH TÙY CHỌN, E2E PLAYWRIGHT & CHẤM MÙ CUỐI VOCAB ──
  r-v5-e2e-polish   [Lane VS-A]  Ảnh Pexels/Wikimedia + FLUX.1 Schnell (15/ngày) tùy chọn & Rescue, e2e/vocab-studio.spec.ts (8 trạng thái, INP/CLS/axe/4 khổ × 2 theme), Hướng dẫn D1 + Ext 5p, vá lỗi review  → gemini-4-neon-medium
  rv-GV5-A & B      2 Reviewer độc lập chấm mù (`REVIEW-GV5-A.md` + `REVIEW-GV5-B.md`, ≥9.0/10, 0 CHẶN/NẶNG)       → gemini-4-carbon-high + gemini-4-hydrogen-xhigh
  [Nhạc trưởng merge V5 về master sạch, dọn worktree VS-A/VS-B → DỪNG BÁO BANG ĐÓNG ĐỢT 1 VOCAB]

═══════════════════════════════════════════════════════════════════════════════
ĐỢT 2 · ATMOSPHERE STUDIO & GLOBAL UI/UX/OPTIMIZE (GA0 → A2 → A3 → A4)
═══════════════════════════════════════════════════════════════════════════════

[CỔNG GA0 — Khóa Hợp Đồng Trên master Sạch SAU KHI VOCAB V5 ĐÃ MERGE (Nhạc trưởng tự làm)]
  • Tạo src/design/atmosphere/types.ts (0 hex/rgba) · Cập nhật src/design/tokens.css (Bản 0 phẳng + 4 bảng màu 22 token + CSS mesh + .cv-auto)
  • Mở rộng scripts/qa/contrast.mjs (đọc @theme + :root + :root[data-atmosphere], mặc định 7 bảng màu, kiểm on-accent, fail-fast <15 token)
  • Đồng bộ docs/10-MOTION-AND-SOUND.md (160/240/400ms) · Cập nhật internal-jargon.mjs (+ jargon Atmosphere, KHÔNG cấm "offline")
  • Ghi D-AT-01..07 vào DECISIONS.md · Chạy cổng GA0 (`contrast 0 lỗi` 7 bảng) → DỪNG BÁO BANG

── MỐC A-I: LÕI ÂM THANH 2 ĐƯỜNG (iOS/PC), WEBAUDIO SYNTH 0 KB, DUCKING & GOVERNOR V2 ──
  r-a2-audio-fx-core  [Lane AT-A · D:\English-wt\AT-A · :5450/:4450]  duckingCoordinator, bgmEngine (feature test el.volume: iOS <audio> vs PC GainNode), ambientSynth (0 ScriptProcessorNode, Brown default, Nhịp rì rì tắt), sfx.ts (foleyMasterGain, syncAudioSession, sửa sfx.test.ts:83), trackPlayer/recorder/V1 ducking, fxTier v2 + emit/celebrate, test header functions/vault/vault.test.ts  → gemini-4-neon-high
  rv-GA2              Kiểm Cổng GA2 (tsc, toàn bộ vitest 100%, 0 rò AudioContext, header R2 test)                  → gemini-4-hydrogen-high
  [Nhạc trưởng merge A2 về master sạch → DỪNG BÁO BANG tại GA2]

── MỐC A-II: UI 5 KHÔNG GIAN, SÂN KHẤU & TRANG GIẤY, 0 FOUC CSP-SAFE & TỐI ƯU TOÀN CỤC ──
  r-a3-ui-optimize    [Lane AT-A]  AtmosphereProvider (dynamic import bgm/synth, examLock, default tắt khi ẩn tab), AtmosphereBackdrop (thẻ đặc 100%, scrim theo vùng, mobile /play/* tắt ảnh), AmbientCanvas (lazy 24-30fps DPR 1.0 tự pause), AtmospherePill (44×44, 5 trạng thái) & AtmosphereDrawer (360px PC / 78dvh mobile), public/theme-boot.js + index.html (light), ThemeProvider, App.tsx (xóa nền đặc che canvas, chuyển tab 160ms, dọn lexicon-atmosphere), X1/PlayScreen examLock, .cv-auto (N4 & Stats), SettingsScreen, vite.config.ts (lexicon-atmosphere TRƯỚC lexicon-audio)  → gemini-4-neon-high
  rv-GA3              Kiểm Cổng GA3 (tsc, vitest, build, size-budget ≤1500KiB, contrast 7 bảng, colors=0, jargon=0, 0 CSP)  → gemini-4-hydrogen-high
  [Nhạc trưởng merge A3 về master sạch → DỪNG BÁO BANG tại GA3]

── MỐC A-III: E2E 5 KHÔNG GIAN + HỒI QUY 17 E2E + KIỂM TAY IPHONE THẬT + CHẤM MÙ CUỐI ──
  r-a4-e2e-polish     [Lane AT-A]  e2e/atmosphere.spec.ts (Bản 0 light, 10× FOUC CLS=0 0 CSP, Tab Drawer, X1 examLock, Ducking, Phonk R*/W*/N4, Offline mesh, INP≤200ms, axe 5 không gian, 4 khổ 0 tràn) + kiểm 17 E2E cũ sau đổi light + cập nhật rclone sync doc + vá lỗi review  → gemini-4-neon-medium
  [Bang kiểm tay 4 ca iPhone thật (C-AT-05) → ghi vào PROGRESS.md]
  rv-GA4-A & B        2 Reviewer độc lập chấm mù (`REVIEW-GA4-A.md` + `REVIEW-GA4-B.md`, ≥9.0/10, 0 CHẶN/NẶNG)     → gemini-4-carbon-high + gemini-4-hydrogen-xhigh
  [Nhạc trưởng merge A4 về master sạch, dọn worktree AT-A, đóng sóng V4 → BÁO CÁO CUỐI CHO BANG]

Song song tối đa: 2 làn nặng (VS-A ∥ VS-B) + 1 làn nhẹ ngoài Git (AT-B) | Token ước lượng: Khá (chia 6 mốc, mỗi mốc dừng báo Bang)
```

---

## 4. Bảng Phân Vai Model, Worktree & Port Cô Lập

### 4.1 Phân vai Model & Effort (Tuân thủ tuyệt đối luật Bang)
| Vai trò | Model ID (`swarm`) | Effort | Quy định cứng |
|---|---|---|---|
| **Nhạc trưởng · Khóa hợp đồng `GV0/GA0` · Giữ cổng** | `gemini-4-carbon-high` | High | Không tự ôm code lớn; dựng Gói Ngữ Cảnh nguyên văn; merge nhánh. |
| **Builder code nhiều file (`r-v1..v4`, `r-a2..a3`)** | `gemini-4-neon-high` | High | **CẤM `xhigh`** (overthinking), **CẤM `low`** (gây ẩu). |
| **Builder polish/E2E/asset (`r-v5`, `r-a1`, `r-a4`)** | `gemini-4-neon-medium` | Medium | Bám sát spec; kẹt cùng lỗi 2 lần mới nâng lên `gemini-4-neon-high`. |
| **Reviewer cổng kỹ thuật (`rv-GV1/3`, `rv-GA2/3`)** | `gemini-4-hydrogen-high` | High | Khác hoàn toàn dòng model với builder (`Neon`). |
| **Reviewer chấm mù cuối (`rv-GV5-A/B`, `rv-GA4-A/B`)** | `gemini-4-carbon-high` + `gemini-4-hydrogen-xhigh` | High / XHigh | **Bảo mật chấm mù `swarm`:** chỉ ghi điểm vào `REVIEW-*.md`, trên board chỉ đăng 1 dòng hoàn thành, cấm đọc bài nhau. |
| **Kiểm cơ học / asset / Ext bundle (`rv-GV4`, `rv-GA1`)** | `gemini-3.8-flash-medium` | Medium | Chạy script đo & đối chiếu checklist số học. |

> **Luật Quota:** Bể quota 1 hãng `< 25%` → chỉ chạy 1 worker hãng đó; `< 10%` → dừng an toàn ở cổng gần nhất, ghi vào [`07-TIEN-DO-DIEU-PHOI.md`](07-TIEN-DO-DIEU-PHOI.md) và báo Bang.

### 4.2 Bảng Worktree & Port Mạng Cô Lập (0 Đụng Port, 0 Đụng File)
> Luôn truyền **`workspace: "inherit"`** khi gọi `swarm(action="add", ...)` và chỉ rõ đường dẫn tuyệt đối của worktree trên `D:\English-wt\` trong `brief`!

| Làn | Đường dẫn làm việc | Nhánh Git | Vite Dev | Preview / PW Builder | PW Reviewer A (`+40`) | PW Reviewer B (`+70`) | Phạm vi file sở hữu |
|---|---|---|---:|---:|---:|---:|---|
| **Master** | `D:\English` | `master` | `5173` | `4173` | — | — | Chỉ Nhạc trưởng chạy `Bước 0`, `GV0`, `GA0`, merge & đóng cổng. |
| **Lane VS-A** | `D:\English-wt\VS-A` | `feat/vocab-studio-a` | `5430` | `4430` | `4470` | `4500` | `src/**`, `vite.config.ts`, `e2e/vocab-studio.spec.ts`, `docs/vocab-studio/HUONG-DAN-*` (riêng `V5` mới chạm `imageProviders.ts`). |
| **Lane VS-B** | `D:\English-wt\VS-B` | `feat/vocab-studio-b` | `5440` | `4440` | `4480` | `4510` | `functions/**`, `extensions/iceelse-clipper/**`, `data-src/vocab-golden.json`, `scripts/qa/vocab-acc.mjs`. |
| **Lane AT-B** | `D:\English-assets` | *(Ngoài Git)* | *(Không)* | *(Không)* | — | — | `D:\English-assets\atmosphere\**`, `D:\English-assets\00_scripts\*atmosphere*` (**cấm** chạm `D:\English`). |
| **Lane AT-A** | `D:\English-wt\AT-A` | `feat/atmosphere-a` | `5450` | `4450` | `4490` | `4520` | Chỉ tạo **sau khi Vocab `V5` đã merge `master` + qua `GA0`**: `src/core/audio/**`, `src/design/**`, `src/app/**`, `public/theme-boot.js`, `index.html`, `vite.config.ts`, `e2e/atmosphere.spec.ts`, `functions/vault/vault.test.ts`. |

---

## 5. Tổng Hợp 14 Quyết Định Kiến Trúc Ghi Vào `DECISIONS.md`

### 5.1 Nhóm Vocab Studio (`D-VS-01..07` — ghi tại `GV0`)
1. **`D-VS-01` (Tự chủ 100%, bỏ Read Frog):** Không dùng Read Frog MCP/OAuth; toàn bộ dịch ngữ cảnh, lưu đa nghĩa, ôn FSRS-6 & Chrome Extension MV3 chạy khép kín trên IceElse (`0` đồng, `0` giới hạn từ).
2. **`D-VS-02` (Phễu dịch 2 pha 0 đồng & tách `dict_cache` / `context_cache`):** Pha 1 (`Vault 16.5k` client → `dict_cache` → `gtx dj=1&sl=en` có token bucket/circuit breaker → `Chrome Translator API` trên Ext, **bỏ MyMemory**); Pha 2 (`context_cache` → **Workers AI `qwen3-30b-a3b-fp8`** thinking off `800/ngày` → **Groq `gpt-oss-20b / qwen3.8-27b`** → **Gemini Flash-Lite**). LLM chỉ chọn `matchedSenseIndex` trong kho nghĩa cố định Pha 1; `senseHash6` tính bằng FNV-1a 64-bit (`backup.ts:213`).
3. **`D-VS-03` (Ưu tiên US IPA & giọng Mỹ + Audio iOS):** Ưu tiên `ipaUs` & audio `en-US` (`Vault → MW [tùy chọn] → dictionaryapi.dev 1.5s / Wiktionary → giọng máy en-US có nhãn`), cache MP3 Mỹ vào R2 `user-media/audio/`; Audio Walk chạy `<audio>` thuần cho thẻ có MP3 thật; cấm giọng máy ở `listen_spell`.
4. **`D-VS-04` (Ảnh mặc định tắt — `Ctrl+V` Mốc I, Pexels/FLUX Mốc III):** Mốc I chỉ giữ dán ảnh `Ctrl+V` nén client WebP `≤ 80 KB`; Pexels/Wikimedia (`≤ 150 KB`) và `@cf/black-forest-labs/flux-1-schnell` (trần cứng `15/ngày`) dời Mốc III tùy chọn & Giải cứu từ cứng đầu (`lapses ≥ 3`).
5. **`D-VS-05` (1 Lõi `ts-fsrs@6.0.0` ghim cứng + `Ôn ngay` + `Phòng tập` 6 chế độ):** Ghim `"ts-fsrs": "6.0.0"` (không lên FSRS-7); lịch tính 100% ở client; van tự co 8/15 đồng bộ `queue.ts` + auto-snooze 30 ngày + bump khi gặp lại; cổng độ chín (`stability ≥ 21d` cho Contrastive/Speed, `≥ 2` đúng nhận diện cho Story Weaver); Audio Walk & Speed không ghi FSRS; `V1/N4/W1` nối trực tiếp `personalVocab` (không qua `userItems`).
6. **`D-VS-06` (Dexie v4 + Backup v4 + D1 `server_seq` + R2):** Dexie `version(4)` giữ `pre_upgrade_snapshots`; `clearAllUserData()` xóa sạch `personalVocab`; đồng bộ 2 chiều qua D1 6 bảng dùng `server_seq` đơn điệu (`mergeSrsCard` không lùi `reps`); media phát cùng origin `/api/vocab/media/*` (`Range 206`).
7. **`D-VS-07` (Chrome Extension MV3 Vite nhẹ `< 75 KB` + `Service Auth`):** Cô lập tại `extensions/iceelse-clipper/`, `minimum_chrome_version: "116"`, popup `<iframe>` trong closed Shadow DOM (`284 px`, `CLS=0`, fallback inline sau `150 ms`, font hệ thống), stateless SW + `chrome.alarms` + Offline Queue, skip input/password & domain blocklist mặc định, Side Panel 360px, YouTube `?t=`, Highlighter `CSS.highlights` gạch chấm `1px opacity 0.5`.

### 5.2 Nhóm Atmosphere Studio v2.1 — Pure 5-Layer Theme Packs, Không Wallpaper (`D-AT-01..07` — ghi tại `GA0`)
1. **`D-AT-01` (Bản 0 = `standard` + `light`, `examLock` cho `X1`):** Mặc định giấy trắng phẳng `4px`, giữ màu 4 kỹ năng, Lexi khung & E0–E3 juice; chỉ `X1`/`?mode=exam` bật `examLock` tạm thời ép đơn sắc `#374151` không ghi đè lựa chọn đã lưu.
2. **`D-AT-02` (Pure 5-Layer Theme Packs — Không Wallpaper & Governor v2):** Bỏ hoàn toàn ảnh nền wallpaper (0 byte tải ảnh nền, 0 scrim phức tạp, 0 rủi ro đọc chữ ngoài `<Card>`); dùng **nền CSS Ambient Mesh 0 KB** + **thẻ đặc 100%** + 16 icon 3D MIT/AI (`42.5 KB`) + Theme UI Chrome CSS thuần (cấm video/GIF/`backdrop-filter` cuộn); Ambient Canvas vẽ 8 VFX sprite `.webp` (`≤ 15 KB`/sprite) ở `24–30 fps`, DPR `1.0`, tự đóng băng 5 điều kiện.
3. **`D-AT-03` (Playlist Instrumental `-24 LUFS` + Tách 2 đường PC/iOS + WebAudio 0 KB):** 19 bài BGM `.m4a` AAC-LC 64 kbps (`phonk-1..8`, `lofi-1..7`, `ocean-music-1..4`, 0 lời/vocal chop, cấm `decodeAudioData` BGM) + 4 Ambience `-28 LUFS`; feature test `el.volume=0.5`: iOS `<audio>` thuần (tránh WebKit 291892), PC `MediaElementAudioSourceNode + GainNode`; Cực quang êm (mặc định Brown Noise, Nhịp rì rì tắt mặc định) & Sóng biển dự phòng WebAudio 0 KB (buffer dựng sẵn, 0 `ScriptProcessorNode`, 1 `AudioContext` bền vững, `Howler.autoSuspend=false`).
4. **`D-AT-04` (Auto-Ducking Callback & Luật nhịp Đọc/Viết):** `duckingCoordinator.ts` dùng cơ chế `registerDuckHandler` (không import tĩnh `bgmEngine`/`ambientSynth`); `acquireAudioPriority('exam' | 'speaking_mic' | 'listening' | 'vocab_tts')`; mic Speaking hạ 0% ≤ 80ms + `pause()` trước `getUserMedia`; `R*/W*/N4` hạ trần BGM PC ≤ 20% (iOS tạm dừng nhạc giữ tiếng nền) + gợi ý Lofi 1 lần khi đang Phonk; mặc định tắt phát khi ẩn tab.
5. **`D-AT-05` (2-Layer `Howl` Real Theme SFX Sprites + WebAudio Fallback & `syncAudioSession`):** `sfx.ts` giữ `baseHowl` cho 7 cue hệ thống (`sessionDone`, `levelUp`, `tick`, `countdownEnd`, `highlight`, `recordStart`, `recordStop`) và nạp lười `themeHowl` (`html5: false`, `${getBaseUrl()}vault/atmosphere/sfx/${id}.m4a` ~30 KB `-22 LUFS`) cho 5 cue tương tác (`tap`, `correct`, `wrong`, `streak/combo`, `flip/page`) + fallback WebAudio 0 KB qua `foleyMasterGain ≤ -1 dBFS`; thay mọi `ensurePlaybackAudioSession()` cứng bằng `syncAudioSession()` (`'ambient'` SFX-only vs `'playback'` BGM/noise/track, cấm `'transient'`).
6. **`D-AT-06` (UI/UX, Motion & Workbox 2-Cache Tối Ưu):** Đồng bộ `docs/10` với `tokens.css` (`160/240/400ms`); `public/theme-boot.js` 0 FOUC hợp CSP (gộp 1 thẻ `<meta name="theme-color">` trong `index.html`); `.cv-auto` chỉ gắn `N4InputGarden` & cuối `StatsScreen`; đặt 2 cache **`lexicon-atmosphere-ui`** (`maxEntries: 40`) & **`lexicon-atmosphere-bgm`** (`maxEntries: 30`) **TRƯỚC** `lexicon-vault-shards` & `lexicon-audio` (`0` byte vào precache).
7. **`D-AT-07` (WCAG AA 7 bảng màu Sáng/Ấm + Tối Dịu & Chip `16% color-mix`):** `contrast.mjs` đọc gộp `@theme` + `:root` + `:root[data-atmosphere]`, mặc định kiểm đủ **7 bảng** (`dark, light, exam, ocean, lofi, brainwave, phonk`) + `--color-on-accent` + accent trên `surface-2` & mô phỏng chip `16% color-mix` (fail-fast `< 15` token/bảng), đạt `0` cặp lỗi.

### 5.3 Bốn Ngoại Lệ Phạm Vi Hẹp So Với Luật Gốc `AGENTS.md` / `DECISIONS.md`
| Luật gốc | Ngoại lệ hẹp được Bang duyệt trong V4 |
|---|---|
| `DECISIONS.md B.3` (App không gọi AI API) | Chỉ áp dụng server-side cho **dịch ngữ cảnh & gợi nhớ ảnh cá nhân** trong Free Tier 0 đồng (có fallback 0-AI 100%). **Giữ nguyên 100%** luật 0-AI cho chấm Writing/Speaking. |
| `DECISIONS.md B.2` (Cấm `speechSynthesis`) | Chỉ bật dự phòng giọng Mỹ `en-US` cho từ cá nhân chưa có MP3 thật kèm nhãn `"Giọng máy đọc tạm"`; **cấm tuyệt đối** ở `listen_spell` và đề IELTS chuẩn. |
| `D-MAX-01` (1 Access policy Allow email) | Thêm 1 policy **`Service Auth`** riêng cho đường dẫn `/api/ext/*` + verify WebCrypto JWKS + `X-IceElse-Key`; không đổi lớp bảo vệ web chính. |
| `App.tsx` (4 tab đáy) & `vite.config.ts` (`≤ 1500 KiB`) | Giữ nguyên **4 tab đáy** (thêm `/vocab` vào nhánh `/stats` & 1 icon Không gian `44×44` ở header mobile); toàn bộ chunk Vocab & Atmosphere lazy-load, media đi từ R2 (`0` byte vào precache). |
