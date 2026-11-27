# 02 — Nghiên cứu GitHub cho Vocab Studio (kênh Claude + `gh` CLI)

> Ngày tra: 2026-11-27. Nguồn: `gh search repos/code/issues` + đọc README / file nguồn qua `gh api`. Chỉ đọc, không star/fork/comment.
> Số sao và ngày "push gần nhất" lấy tại thời điểm tra. Chỗ nào chỉ đọc README mà chưa đọc mã thì có ghi rõ.

## Tóm tắt 1 phút

1. **ts-fsrs đã lên v6.0.1 (22/11/2026)** — API đổi hẳn (`await DefaultScheduler()`, mặc định **FSRS-7**, thẻ có thêm `stabilityFast`, `engines.node >= 24`). Spec phải chốt phiên bản + model ngay, vì nó quyết định schema D1.
2. **Read Frog (GPL-3.0, 10.5k sao)** là sản phẩm gần Vocab Studio nhất (chọn từ → dịch → "difficult words" → tab ôn tập ngay trong popover). Học kiến trúc, **không chép mã**.
3. Popup từ điển nên là **iframe trang extension bọc trong closed Shadow DOM** (cách Yomitan làm), không render thẳng React vào DOM trang.
4. Service worker MV3 chết là chuyện thật (Yomitan #922, #114): mọi trạng thái phải nằm ở `chrome.storage`/IndexedDB, content script phải tự phục hồi khi gặp `Extension context invalidated`.
5. Endpoint `translate_a/single?client=gtx&dt=bd` vẫn được extension đang sống dùng (MouseTooltipTranslator, push 14/11/2026) — nhưng là API không chính thức: bắt buộc cache + hàng đợi có giới hạn tốc độ + ngắt mạch khi 429.

---

## Phát hiện

### F1. ts-fsrs v6 — API mới, FSRS-7 mặc định
- Repo: https://github.com/open-spaced-repetition/ts-fsrs — 895 sao — push 2026-11-27 — **MIT**
- Release: `v6.0.1` ngày 2026-11-22 (`packages/fsrs/package.json`: `"version": "6.0.1"`, `"engines": {"node": ">=24.0.0"}`).
- README xác nhận:
  - `const scheduler = await DefaultScheduler()` (bất đồng bộ), `scheduler.newCard({now})`, `scheduler.preview({card, now})` (xem trước 4 kết quả), `scheduler.review({card, grade: Rating.Good, now})` trả `{card, revlog}`.
  - Mặc định **FSRS-7**; hỗ trợ FSRS-3/4/4.5/5/6/7 trong cùng một bản. FSRS-7 cần trạng thái `stability`, `stabilityFast`, `difficulty` và **giữ số ngày lẻ** (`elapsedDays` dạng thập phân).
  - Tuỳ chọn: `desiredRetention`, `maximumInterval`, `enableShortTerm`, `learningSteps`, `relearningSteps`, `enableFuzz`, `version`.
  - Có hướng dẫn di trú v5 → v6: https://open-spaced-repetition.github.io/ts-fsrs/guide/migration (chưa đọc trang này, chỉ thấy link trong README).
- Roadmap v6 (issue #373, đóng 2026-10-22): https://github.com/open-spaced-repetition/ts-fsrs/issues/373 — nêu lý do đổi: scheduler cũ dính chặt `Date`, server chạy UTC nên `elapsedDays` **lệch so với ngày địa phương của người học**; v6 cho phép truyền `elapsedDays` trực tiếp; thêm `card_id` để fuzz ổn định theo thẻ.
- **Pattern tái dùng:** lưu nguyên object `card` + toàn bộ `revlog` (append-only) lên D1; tính lịch ở **client** (extension/PWA) theo giờ địa phương, server chỉ lưu. Dùng `preview()` để hiện "Again 10 phút / Good 3 ngày" trên nút.
- **Bẫy:**
  - Mọi ví dụ `fsrs()`, `f.repeat()`, `createEmptyCard()` trên mạng là API v4/v5 — không khớp v6.
  - `engines.node >= 24`: máy build (Cloudflare Pages, CI) dùng Node cũ hơn có thể cảnh báo hoặc lỗi cài đặt. Phải kiểm tra phiên bản Node của pipeline trước khi chốt.
  - FSRS-7 thêm cột `stabilityFast`: nếu schema D1 thiết kế theo FSRS-5/6 (chỉ `stability`, `difficulty`) thì thiếu cột.
  - Tính `elapsedDays` ở Worker (UTC) sẽ lệch với người học ở UTC+7 — đúng vấn đề #373 nêu.
- Các issue liên quan: #125 (cách dùng `reschedule`) https://github.com/open-spaced-repetition/ts-fsrs/issues/125 ; #249 (rollback/đánh giá tay) https://github.com/open-spaced-repetition/ts-fsrs/issues/249

### F2. Read Frog — đối chiếu kiến trúc gần nhất
- Repo: https://github.com/mengxi-ream/read-frog — 10 561 sao — push 2026-11-27 — **GPL-3.0**
- Đọc cây thư mục + `package.json` + 2 file background:
  - Khung: **WXT 0.21.5** + React + `@webext-core/messaging` + `@webext-core/isolated-element` (Shadow DOM) + **Dexie 4** + jotai + zod.
  - `src/entrypoints/background/` tách theo việc: `translation-queues.ts`, `proxy-fetch.ts`, `difficult-words.ts`, `db-cleanup.ts`, `context-menu.ts`, `side-panel.ts`.
  - `translation-queues.ts`: `RequestQueue` (token bucket `rate`/`capacity`, mặc định 8/20, có `timeoutMs`) + `BatchQueue` có `getDedupKey: data => data.hash` (SHA-256 của văn bản + cấu hình) → trùng yêu cầu thì gộp; cache bản dịch trong bảng Dexie `translation-cache`.
  - `proxy-fetch.ts`: content script không fetch trực tiếp, gửi message cho background fetch hộ; cache phiên lưu ở `storage.session` để **sống qua lần service worker khởi động lại**.
  - Có `selection-popover/review-due-tab.tsx`: tab "thẻ đến hạn" ngay trong popover chọn chữ; có "outbox" cho difficult-words (`clearDifficultWordsOutbox`) — tức ghi cục bộ trước, đẩy lên server sau.
- **Pattern tái dùng (chỉ ý tưởng):** (a) mọi gọi mạng đi qua background; (b) khoá cache = hash(từ + câu ngữ cảnh + model + ngôn ngữ đích); (c) outbox cục bộ rồi đồng bộ D1; (d) nhắc ôn tập ngay tại popover.
- **Bẫy đã có issue:**
  - Gặp 429 rồi vẫn bắn tiếp gần 2000 request: https://github.com/mengxi-ream/read-frog/issues/1427 (đóng 2026-04-30) → cần ngắt mạch (circuit breaker), không chỉ retry.
  - Nội dung lazy-load dịch sai/thiếu: https://github.com/mengxi-ream/read-frog/issues/1277 → highlighter cũng phải xử lý DOM thêm sau.
  - Đoán ngôn ngữ trên chuỗi ngắn không tin được ("boilerplate" → giọng Romania): https://github.com/mengxi-ream/read-frog/issues/1647 → với 1 từ, **đừng auto-detect**, cố định `sl=en`.
  - Popup trắng trên Edge: https://github.com/mengxi-ream/read-frog/issues/908 , https://github.com/mengxi-ream/read-frog/issues/906

### F3. Yomitan — cấu trúc popup và MV3
- Repo: https://github.com/yomidevs/yomitan — 2 965 sao — push 2026-11-26 — **GPL-3.0**
- Đọc `dev/data/manifest-variants.json` và `ext/js/app/popup.js`:
  - `background: {service_worker: "sw.js", type: "module"}`; quyền `storage, unlimitedStorage, scripting, offscreen, declarativeNetRequest, contextMenus, clipboardWrite`; `host_permissions: <all_urls>`; `minimum_chrome_version: 102`.
  - Content script: `run_at: document_idle`, `all_frames: true`, `match_about_blank: true`, `match_origin_as_fallback: true`; chỉ nạp 1 file wrapper nhỏ (`content-script-wrapper.js`) rồi import động phần còn lại.
  - Popup = `document.createElement('iframe')` trỏ `chrome.runtime.getURL('/popup.html')` (khai báo trong `web_accessible_resources`), đặt trong `container.attachShadow({mode: 'closed', delegatesFocus: true})`. Có xử lý riêng cho fullscreen (gắn popup vào phần tử đang fullscreen) và ghi chú Chrome thoát fullscreen nếu gọi `window.focus()`.
  - Có `offscreen.js` / `offscreen-proxy.js` (việc cần DOM mà service worker không làm được, ví dụ clipboard), và worker riêng cho cơ sở dữ liệu từ điển.
  - Có `ext/js/language/en/english-transforms.js` + `language-transformer.js`: bảng luật **khử biến tố** tiếng Anh (running → run).
- **Pattern tái dùng:** iframe-trong-closed-shadow để CSS trang không rò vào popup và popup chạy trong origin extension (dùng được IndexedDB/`chrome.*` trực tiếp, không bị CSP của trang chặn). Cần bước lemma hoá cho highlighter gặp-lại (đã lưu "run" thì phải tô cả "running/ran").
- **Bẫy đã có issue:**
  - Extension chết nhiều lần mỗi giờ trên Chrome, lỗi `Extension context invalidated`, maintainer nghi do quy tắc service worker MV3: https://github.com/yomidevs/yomitan/issues/922 (đóng 2024-12-10)
  - Chết khi extension reload/cập nhật: https://github.com/yomidevs/yomitan/issues/114
  - Clipboard qua offscreen hỏng theo phiên bản Chrome: https://github.com/yomidevs/yomitan/issues/2294 , https://github.com/yomidevs/yomitan/issues/2289
  - Safari chưa hỗ trợ sau nhiều năm: https://github.com/yomidevs/yomitan/issues/66 (mở, 48 bình luận) → đừng hứa bản Safari/iOS cho extension.

### F4. Endpoint Google `translate_a/single` — cách extension đang sống gọi
- Repo: https://github.com/ttop32/MouseTooltipTranslator — 1 384 sao — push 2026-11-14 — **MIT**
- Đọc `src/translator/google.js`: URL `https://translate.googleapis.com/translate_a/single`, tham số `client=gtx, q, sl, tl, dj=1, hl=<tl>` + `&dt=rm&dt=bd&dt=t`. Với `dj=1` phản hồi là **JSON có tên trường**: `res.sentences[].trans`, `res.sentences[].src_translit`, `res.dict[].pos`, `res.dict[].terms[]`, `res.src`. Họ cắt 3 nghĩa đầu mỗi từ loại. Repo có cả `googleGTX.js`, `googleV2.js`, `googleWeb.js` → tức họ phải giữ **nhiều đường dự phòng**.
- **Pattern tái dùng (MIT, được phép chép có ghi nguồn):** thêm `dj=1` để khỏi phải đọc mảng lồng theo chỉ số; ghép `sentences[].trans` bằng chuỗi rỗng (Google đã chèn sẵn dấu cách).
- **Bẫy đã có issue (thư viện cùng endpoint):**
  - 429 Too Many Requests: https://github.com/vitalets/google-translate-api/issues/9 ; https://github.com/matheuss/google-translate-api/issues/100 (mở)
  - 403 Forbidden kéo dài: https://github.com/matheuss/google-translate-api/issues/79 (mở, 26 bình luận)
  - Trả lại nguyên văn gốc thay vì bản dịch: https://github.com/ssut/py-googletrans/issues/457 (mở, cập nhật 2026-11-03) → phải kiểm `trans !== q` trước khi lưu.
  - Dịch vụ không chính thức có thể biến mất hẳn (Yandex): https://github.com/FilipePS/Traduzir-paginas-web/issues/995 (mở)
- Ghi chú: `gh search code "translate_a/single dt=bd"` không trả kết quả (giới hạn của code search), nên bằng chứng ở đây là file nguồn đọc trực tiếp, không phải thống kê độ phổ biến.

### F5. CSS Custom Highlight API trong content script
- Ví dụ đọc được (repo nhỏ, không ghi giấy phép → **chỉ tham khảo ý tưởng**):
  - https://github.com/SoundOfTheSky/japanese — 2 sao — push 2026-08-20 — `src/extension/content.ts`: tạo sẵn một `Highlight()` cho **mỗi mức thuộc** (xám/xanh/lục/vàng/đỏ theo ngưỡng số ngày), đăng ký `::highlight(tên-mức)`, dùng `MutationObserver` để tô phần DOM thêm sau.
  - https://github.com/marks0131/chrome-ner-highlighter — 0 sao — push 2025-11-12 — `src/content.ts`: `createTreeWalker(element, NodeFilter.SHOW_TEXT)` → gom `Range[]` → `new Highlight(...ranges)`.
  - Dự án lớn dùng cùng API cho tìm-trong-trang: lichess-org/lila `ui/lib/src/highlight.ts`, usememos/memos, laurent22/joplin, TriliumNext/Trilium.
- Chuẩn: đề xuất mở rộng Highlight API đang bàn — https://github.com/w3c/csswg-drafts/issues/14613 (mở, 2026-11-03); nội dung nêu rõ highlight hiện **không có phần tử nền**, nên không gắn được hiệu ứng/phần tử con.
- **Pattern tái dùng:** một `Highlight` cho mỗi trạng thái FSRS (mới / đang học / đến hạn / thuộc) thay vì một cái cho mỗi từ; TreeWalker chỉ quét text node; `MutationObserver` + gom nhóm theo lô.
- **Bẫy:** highlight không phải phần tử → **không nhận sự kiện chuột/hover**; muốn bấm vào từ đã tô để mở thẻ thì phải tự dò (`caretPositionFromPoint`/`caretRangeFromPoint` rồi so với các Range). Chỉ đổi được màu chữ, nền, gạch chân — không đổi được cỡ chữ, viền, padding. (Hai ý cuối là hiểu biết chung về API, không lấy từ issue nào ở trên.)

### F6. Saladict — MV2 chết, bài học di trú
- Repo: https://github.com/crimx/ext-saladict — 13 454 sao — push 2026-11-06 — **MIT**
- Issue: "Manifest V3 không hỗ trợ Saladict" https://github.com/crimx/ext-saladict/issues/2265 (đóng 2026-04-29, sửa ở v7.21.0); "Bị gỡ khỏi Chrome store?" https://github.com/crimx/ext-saladict/issues/2279 (20 bình luận); "giữ chạy nền không cài được" https://github.com/crimx/ext-saladict/issues/2324
- **Bài học:** tính năng "chạy nền liên tục" không còn trong MV3; thiết kế từ đầu theo kiểu thức-dậy-theo-sự-kiện. MIT nên có thể tham khảo/chép cách tổ chức nhiều nguồn từ điển (có ghi nguồn).

### F7. Vòng đời service worker MV3 (chuẩn)
- https://github.com/w3c/webextensions/issues/72 — "Use cases not well served by service workers" (mở, 114 bình luận, cập nhật 2026-05-30): WebSocket/kết nối dài, WASM, trạng thái trong bộ nhớ.
- https://github.com/w3c/webextensions/issues/170 — Offscreen Documents (mở, 44 bình luận).
- https://github.com/w3c/webextensions/issues/406 — `alarms` không nhất quán về việc tồn tại qua khởi động lại (mở, cập nhật 2026-10-16) → nếu dùng alarm cho đồng bộ định kỳ/nhắc ôn, phải **tạo lại alarm mỗi lần service worker khởi động**.

### F8. Khung dựng extension
- https://github.com/wxt-dev/wxt — 10 789 sao — push 2026-11-27 — **MIT**. Read Frog và `ishiko732/fsrs-wxt` (tác giả ts-fsrs, https://github.com/ishiko732/fsrs-wxt) đều dùng WXT + React. Hợp với app hiện có (Vite + React).
- https://github.com/ninja33/ODH — 1 617 sao — push 2026-11-15 — MIT: popup từ điển + đẩy thẻ Anki, tham khảo được luồng "tra → lưu thẻ kèm câu ngữ cảnh".

### Chưa tìm được bằng chứng
- `CF-Access-Client-Id` trong extension: code search và issue search đều **không có kết quả**. Không có tiền lệ công khai để dựa vào; cần tự thử (service token trong `chrome.storage.local`, gọi từ background, không bao giờ từ content script).
- Tìm issue "MV3 service worker killed 30 seconds" theo từ khoá chung chỉ ra rác; bằng chứng dùng ở F3/F7 là issue trong repo cụ thể.

---

## Điều nên ĐỔI trong thiết kế

| # | Thay đổi | Căn cứ |
|---|---|---|
| 1 | Chốt `ts-fsrs@6.x` + ghi rõ model (FSRS-7 hay ép `version: 'FSRS-6'`); schema D1 có `stabilityFast`, lưu `revlog` append-only; kiểm Node ≥ 24 ở pipeline build | F1 |
| 2 | Lịch ôn tính ở client theo giờ địa phương, Worker chỉ lưu/merge | F1 (#373) |
| 3 | Popup = iframe trang extension trong closed Shadow DOM | F3 |
| 4 | Mọi fetch qua background; cache theo hash; token bucket; **ngắt mạch khi 429**; dự phòng Workers AI khi Google lỗi; kiểm `trans !== q` | F2, F4 |
| 5 | Gọi Google với `dj=1`, `sl=en` cố định | F4, F2 (#1647) |
| 6 | Không giữ trạng thái trong biến toàn cục của service worker; content script bắt `Extension context invalidated` và tự gỡ/gắn lại | F3, F7 |
| 7 | Highlighter: một `Highlight` cho mỗi trạng thái; tự dò vị trí chuột để bấm; có bước lemma hoá; `MutationObserver` theo lô | F5, F3 |
| 8 | Ghi cục bộ trước (outbox) rồi đồng bộ D1 | F2 |
| 9 | Dựng bằng WXT | F8 |

## Ghi chú giấy phép

- **GPL-3.0 / AGPL — KHÔNG chép mã vào app** (chỉ học pattern, tự viết lại): Yomitan, Read Frog, asbplayer (AGPL-3.0), PairTranslate.
- **MIT — được chép/sửa, giữ thông báo bản quyền:** ts-fsrs, WXT, MouseTooltipTranslator, Saladict, ODH.
- **MPL-2.0** (Traduzir-paginas-web): chép file nào thì file đó phải giữ MPL — nên tránh, chỉ tham khảo.
- **Không có LICENSE** (SoundOfTheSky/japanese, marks0131/chrome-ner-highlighter): mặc định giữ toàn quyền → chỉ tham khảo ý tưởng.
- Endpoint `translate_a/single` không phải API công khai của Google; không có cam kết ổn định hay điều khoản cho phép — chấp nhận được cho app riêng tư dùng cá nhân, nhưng phải có đường dự phòng.
