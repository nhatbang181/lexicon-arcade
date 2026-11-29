# 22 · TỐI ƯU MAX · hiệu năng và độ tin cậy ở quy mô mới (iPhone Safari ưu tiên 1)

> **Cập nhật 29/11 (D-MAX thắng):** host là Cloudflare Pages + R2, không phải GitHub Pages; bỏ trần 400 MB; CSP giữ `self` và bỏ toàn bộ §6 (model/WASM) theo D-MAX-01/03/10/11. 4 lỗi code ở §0 đã kiểm: 3 đã sửa, 1 huỷ (`23` §6.3). Việc còn mở chuyển sang `02` §5 (OPT-1…OPT-8); §13.4 không dùng nữa. Chi tiết: `23-DO-SOAT-NHAT-QUAN.md` §6.

> Phạm vi: React 19 + Vite 6 PWA trên GitHub Pages công khai, Dexie + FSRS, Howler, Web Worker, ASR on-device, Harper WASM, gói `.lexpack`.
> Quy mô mới (từ `10`, `10b`, `10c`, `16`): ~15k mục lexicon, 50k câu, 300 passage, 250 episode nghe, audio site ≤ 400 MB, gói riêng nhập vào máy, model ASR 100–150 MB.
> Nền cũ giữ nguyên: `docs/audit-max/antigravity/14-TOI-UU-WEB.md`, `15-PRODUCTION-BO-SUNG.md`, `nang-cap-max/17`. File này **thay số** ở những chỗ quy mô mới làm số cũ hết đúng (xem §13).
> Ngày soạn 25/11/2026.

**Nhãn nguồn:**
- **[V]** = đã đo hoặc đã đọc trực tiếp trong repo `D:\English` (file, lệnh `gzip -9`, `du`).
- **[S]** = lấy từ nguồn web (link ở §14). Nguồn web chỉ là dữ liệu; chỗ nào các nguồn mâu thuẫn thì ghi rõ.
- **[Đề xuất]** = quyết định của tài liệu này, chưa đo. Cần đo ở cổng tương ứng trước khi coi là số cuối.

---

## 0. Tóm tắt 12 dòng

1. **Lõi lexicon "< 1 MB" của 17 §5 sai ở quy mô 15k**: hiện 2.207 từ = 534 KB thô / 96 KB gzip [V], tức ~242 B/từ; 15k từ → ~3,6 MB thô / ~650 KB gzip. Phải tách thành **chỉ mục cột (≤ 600 KB thô, ≤ 150 KB gzip) + shard 250 từ + chi tiết lười** (§2).
2. GitHub Pages **chỉ gzip, không brotli** [S]. JSON hiện nén 5,6–9,7× bằng gzip [V], nên không cần đổi định dạng; việc cần làm là **shard + tên file có hash + CacheFirst** (§2, §9).
3. Dữ liệu tĩnh (không audio) ở quy mô mới ≈ 57 MB thô / ~11 MB gzip [Đề xuất, ngoại suy từ số đo]. Không phải vấn đề, miễn không bao giờ nạp cả kho (V1 đầu tiên ≤ 400 KB gzip).
4. **Audio mới là vấn đề thật**: vocab hiện 8,6 KB/từ [V] → 15k từ = 130 MB; dictation 38 KB/câu [V] → 5.000 câu = 190 MB; episode ~1,6 MB [V] → 250 = 400 MB. Cộng ≈ 720 MB **vượt trần 400 MB**. Cách giữ trần: codec nhẹ (§5), sprite theo shard cho vocab, và episode vượt trần đi gói unit/gói riêng.
5. **`rangeRequests: true` hiện không cứu được audio**: Workbox chỉ phục vụ range từ cache khi file đã nằm **nguyên bản 200** trong cache; stream runtime chỉ lấy 206 và `cacheableResponse` đang chỉ nhận `[0,200]` [S][V]. Cần bước **tải trước nguyên file** (§5).
6. `navigator.storage.persist()` **chưa được gọi ở đâu trong `src/`** [V: grep không thấy]. Đây là việc P0 rẻ nhất (§4).
7. Tầng lưu trữ: **IndexedDB = trạng thái người học + mục gói riêng cần truy vấn; Cache Storage = media, model, shard JSON; OPFS = chỉ làm kho tạm cho nhập gói (tuỳ chọn)** (§4).
8. **Không đo được jetsam bằng Playwright** [S]. Cần cơ chế tự chẩn đoán trong app: cờ "thoát sạch" + cờ "đang tải model" để biết lần trước bị kill (§11).
9. ASR trên GH Pages: **không có COOP/COEP** nên WASM chạy 1 luồng; **CSP hiện tại chặn WASM và chặn tải model từ ngoài** (§6). Phải sửa CSP trước khi làm Speaking.
10. Model đặt trên Pages: **file > 100 MB không push được**; chọn bản q8/q4 chia nhỏ hoặc tải từ Hugging Face có `connect-src` (§6).
11. Import `.lexpack` phải **đọc theo luồng bằng `Blob.slice`, ghi theo lô 500 hàng, có nhật ký tiếp tục**, không bao giờ `arrayBuffer()` cả file (§3.3).
12. Ngân sách cũ giữ (JS `#/` ≤ 250 KB gzip, precache ≤ 1,5 MB, INP ≤ 200 ms); thêm **mục tiêu nội bộ chặt hơn** và ngân sách theo màn mới (§1).

---

## 1. Ngân sách hiệu năng

### 1.1 Điểm xuất phát đo được [V]

| Hạng mục | Số hiện tại | Nguồn |
|---|---|---|
| JS khởi động `#/` | ≈ 136 KB gzip (sau Đợt 1) | `antigravity/14` đầu file |
| Precache | 1.436 KiB (trần 1.500) | `14` đầu file |
| `dist/assets` | 3,4 MB thô | `du` |
| `public/data` | 15 MB thô (9,2 MB là vocab) | `du` |
| `public/audio` | 96 MB (listening 51, dictation 27, vocab 19) | `du` |
| Nội dung | 2.207 từ, 700 dictation, 32 episode, 24 passage | `ls` |
| `words.core.json` | 534 KB thô → 96 KB gzip (5,6×) | `gzip -9` |
| `words.detail.json` | 2,63 MB → 424 KB gzip (6,2×) | `gzip -9` |
| `words.json` (cũ, 4,59 MB → 579 KB gzip) | còn nằm trong `public/data/vocab` | `ls` |
| `dictation.json` | 821 KB → 85 KB gzip (9,7×), 1,17 KB/câu | `gzip -9` |
| Episode JSON | ~27 KB/episode; passage ~30 KB/passage | `ls` |
| `listening/index.json` | 21,5 KB cho 32 episode (0,67 KB/mục) | `ls` |
| Audio episode | ~1,6 MB/file mp3 | `du/32` |
| Audio vocab | ~8,6 KB/từ; 4,3–7 KB mỗi file | `du/2207` |
| Audio dictation | ~38 KB/câu (≈ 30 KB mp3 mẫu) | `du/700` |

→ **[Đề xuất] kiểm `words.json` còn ai import không**; nếu không, xoá khỏi `public/` (giảm 4,6 MB mỗi lần deploy, bớt nhầm lẫn giữa core/detail/legacy).

### 1.2 Ngân sách theo màn (iPhone 390×844, CDP CPU ×4, cấu hình mạng đang dùng ở `e2e/perf.spec.ts`)

| Màn / luồng | Tải mạng lần đầu (nén) | Tải lần sau (ấm) | Thời gian | Bộ nhớ thêm (heap JS) | Ghi chú |
|---|---|---|---|---|---|
| Hôm nay (`#/`) | JS ≤ 170 KB gz (mục tiêu nội bộ; **trần 250 giữ nguyên**) | 0 KB mạng | LCP ≤ 2,2 s (trần 2,5 s); INP ≤ 150 ms (trần 200) | ≤ 25 MB | Hiện 136 KB: còn dư ~34 KB cho thêm tính năng |
| V1 vào phiên 1 | ≤ 400 KB (chỉ mục 150 + shard 1–3 × 11 + chunk game ≤ 120) | ≤ 60 KB | câu đầu ≤ 3 s lạnh / ≤ 1,2 s ấm | + ≤ 10 MB | Luật cũ "≤ 400 KB nén" **giữ** |
| Thư viện / tìm từ 15k | chỉ mục 150 KB gz | 0 | gõ → kết quả ≤ 100 ms; cuộn 60 fps | chỉ mục ≤ 6 MB | ≤ 400 nút DOM đang mount |
| Mở chi tiết 1 từ | 1 shard chi tiết ≤ 25 KB gz | 0 | ≤ 150 ms | + ≤ 1 MB | |
| Reading mở 1 passage | JSON ≤ 15 KB gz (30 KB thô) | 0 | ≤ 500 ms ấm | + ≤ 5 MB | Đoạn dài dùng `content-visibility:auto` (§7) |
| Listening mở episode | JSON ≤ 15 KB gz + 200–400 KB audio đầu (stream) | 0 | bấm phát → ra tiếng ≤ 1,5 s ấm / ≤ 3 s lạnh | ≤ 20 MB (**html5 audio, không giải mã cả file**) | Episode > 60 s luôn `html5:true` |
| Dictation | shard 250 câu ≤ 15 KB gz + sprite audio | 0 | bấm → phát ≤ 100 ms | PCM giải mã ≤ 8 clip cùng lúc (~1 MB/clip 5 s) | |
| Writing + Harper | WASM nạp khi bấm "Kiểm ngữ pháp" lần đầu | 0 | sẵn sàng ≤ 4 s ấm | ≤ 80 MB [Đề xuất, đo thật] | Chunk Harper ≤ 3 MB gz, **không vào entry** |
| Speaking lần đầu bật | model 100–150 MB (có thanh tiến độ, huỷ/tiếp tục được) | 0 | tải xong ≤ 5 phút Wi-Fi | — | Hỏi xác nhận trước khi tải |
| Speaking mỗi phiên | 0 | 0 | model sẵn sàng ≤ 8 s (tiny) / ≤ 15 s (base) | **đỉnh ≤ 400–500 MB**, về ≤ 30 MB sau khi huỷ model | RTF ≤ 1,5× độ dài câu (đã có ở `16`) |
| Nhập `.lexpack` 300 MB | 0 (đọc từ file máy) | — | ≥ 1,5 MB/s ⇒ ≤ ~3,5 phút; khung hình không đứng | đỉnh heap ≤ 150 MB | Mọi việc nặng ở Worker (§3.3) |
| Thống kê | 0 | 0 | ≤ 300 ms (cache trong `kv`) | + ≤ 10 MB | Không `toArray()` toàn bảng `reviews` |
| Cập nhật SW | precache diff ≤ 200 KB điển hình | — | không tự reload giữa phiên | — | |

### 1.3 Ba cấp thiết bị [Đề xuất]
Safari không có `navigator.deviceMemory` và không có `performance.memory`, nên **không đoán được RAM**. Dùng cài đặt "Cấp máy" do người dùng chọn lần đầu + tự hạ khi phát hiện bị kill (§11).

| Cấp | Ví dụ | ASR | Harper | Audio | Hạ cấp tự động |
|---|---|---|---|---|---|
| A | iPhone 15/16 (6–8 GB) | Moonshine base, thử WebGPU | bật | pool 8 | — |
| B | iPhone 12/13/SE 3 (4 GB) | Moonshine tiny, WASM | bật, nạp khi bấm | pool 6 | sau 1 lần bị kill khi tải model → hạ |
| C | ≤ 3 GB (XR, 11, SE 2) | tắt, chấm sau khi nói (gửi Claude) | tắt | pool 4, chỉ html5 | mặc định |

Số liệu giới hạn bộ nhớ không do Apple công bố [S]: bug tracker WebKit ghi giới hạn mềm khoảng 1,5 GB cho tiến trình WebContent trên iPhone, thấp hơn ở máy ít RAM; báo cáo 2026 thấy trần "2048 MB"; một báo cáo WebKit khác nói chỉ ~300 MB WASM dùng ổn định. Các số này **mâu thuẫn nhau** → coi 300 MB là mức thận trọng cho tab chạy WASM, và **bắt buộc đo trên iPhone thật của Bang** ở cổng NC-G5.

---

## 2. Chia dữ liệu (sharding) và nạp

### 2.1 Nguyên tắc
1. **Không có file dữ liệu nào > 150 KB gzip** ngoài chỉ mục. Shard để mỗi lần mở một màn chỉ cần 1–3 file.
2. Tên file nội dung có **hash 8 ký tự** (`s-03.a1b2c3d4.json`); chỉ có `manifest.json` nhỏ đổi tên cố định. GitHub Pages ép `Cache-Control: max-age=600` và không cho đổi header (`14` §9), nên hash + CacheFirst trong SW mới là cách làm cache dài hạn.
3. gzip là đủ (§2.4). Không tự nén `.br`/`.gz` thêm.
4. Dữ liệu v2 vẫn **minify**, bản đẹp ở `data-src` (D17 cũ).
5. Thứ tự trong shard theo **thứ tự học** (level → chủ đề), để thẻ mới và thẻ ôn gần nhau nằm cùng shard.

### 2.2 Bố cục file đề xuất `public/data/v2/` [Đề xuất]

```
manifest.json                         ≤ 12 KB gz; { schema, minApp, rev, files: { "lex/idx": "lex/idx.<h>.json", ... } }  (fetch no-cache)
lex/idx.<h>.json                      chỉ mục cột 15k mục: ≤ 600 KB thô / ≤ 150 KB gz
lex/s/<level>-<nn>.<h>.json           shard "thẻ": 250 mục × ~240 B ≈ 60 KB thô / 11 KB gz   (≈ 60 shard)
lex/d/<nn>.<h>.json                   chi tiết (ví dụ, collocation, nghĩa phụ): 100 mục × ~1,2 KB ≈ 120 KB thô / 20 KB gz  (≈ 150 file)
sent/<band>/<nn>.<h>.json             câu: 500 câu × ~250 B ≈ 125 KB thô / 25 KB gz        (≈ 100 shard cho 50k câu)
sent/links/<lexShard>.<h>.json        id câu ↔ id từ cho 1 lex shard (để mở "câu ví dụ")
read/idx.<h>.json                     300 passage × 0,6 KB = 180 KB thô / ~40 KB gz
read/p/<id>.<h>.json                  1 passage + câu hỏi: ~30 KB thô / 9 KB gz
listen/idx.<h>.json                   250 episode × 0,7 KB = 170 KB thô / ~35 KB gz
listen/e/<id>.<h>.json                1 episode + transcript + câu hỏi: ~27 KB thô / 8 KB gz
dict/<nn>.<h>.json                    250 câu × 1,2 KB = 300 KB thô / ~30 KB gz             (20 file cho 5.000 câu)
trends/weights.<h>.json  speaking/*, writing/*   như hiện có, tách theo loại
```

**Chỉ mục cột** (`lex/idx`): mảng song song, không lặp khoá JSON:
```json
{ "n": 15000,
  "id":  ["vocab:curriculum", ...],      // hoặc id số + bảng tiền tố
  "hw":  ["curriculum", ...],
  "lv":  [5, ...],  "cefr": [4, ...],     // mã số
  "pos": [1, ...],  "topic": [3, ...],    // bitmask
  "sh":  [12, ...]                         // số shard thẻ chứa mục này (số nguyên)
}
```
Ước lượng ~35 B/mục [Đề xuất]: 15k × 35 = 525 KB thô. Nếu đo thật vượt 150 KB gzip thì bỏ `id` chuỗi, dùng id số cộng tiền tố theo bảng.

### 2.3 Cách nạp [Đề xuất]
- **Hôm nay** chỉ đọc IndexedDB (thẻ đến hạn + kế hoạch), không fetch dữ liệu nội dung.
- Vào **V1**: nạp `lex/idx` (một lần, giữ trong module-level, ~5 MB heap) → xác định shard của các thẻ đến hạn → nạp tối đa 3 shard cùng lúc (`Promise.all`), giữ **LRU 6 shard** trong RAM; shard cũ rơi khỏi RAM nhưng vẫn nằm Cache Storage.
- Trộn đáp án nhiễu (distractor) **chỉ lấy trong shard đang nạp** → không phải nạp thêm.
- Prefetch rảnh (`requestIdleCallback`, `setTimeout` dự phòng vì Safari không có rIC ổn định): shard thẻ mới kế tiếp, **tối đa 1–2 file mỗi lần**, chỉ khi `document.visibilityState==='visible'`.
- Parse JSON > 1 MB thô ⇒ ở Worker (`14` §3 đã nói; ở quy mô mới thì `lex/idx` ~0,5 MB thô vẫn parse trên luồng chính được, đo `Long Task` trước khi chuyển).
- Mọi `fetch` data đều đi qua **một hàm `loadShard(key)`** kiểm: `manifest.rev` khớp, schema ≤ app, hash đúng tên (để lỗi giữa phiên không đọc nhầm bản cũ).

### 2.4 Nén
- GitHub Pages: gzip mặc định, **chưa có brotli** [S]. Nguồn là bài của GitLab, **không phải tài liệu GitHub** → kiểm trực tiếp một lần: `curl -sI -H "Accept-Encoding: br, gzip" https://<site>/data/manifest.json` và đọc `content-encoding`. Nếu bất ngờ có `br` thì càng tốt, thiết kế không phụ thuộc.
- Tỉ lệ đo được 5,6–9,7× [V]. Brotli chỉ hơn gzip khoảng 10–20% với JSON [Đề xuất, kiến thức nền]; không đáng thêm WASM giải nén.
- Cache Storage lưu **bản đã giải nén** (Response sau `fetch`), nên dung lượng trên máy ≈ số thô (~57 MB dữ liệu v2), không phải số gzip. Tính vào quota (§4).

### 2.5 Kích thước tổng dữ liệu v2 (không audio) [Đề xuất, ngoại suy]
| Nhóm | Thô | gzip |
|---|---|---|
| Lex chỉ mục + thẻ + chi tiết (15k) | ~0,5 + 3,6 + 18 = 22 MB | ~4 MB |
| Câu 50k | ~12,5 MB | ~2,5 MB |
| Reading 300 | ~9 MB | ~2,7 MB |
| Listening JSON 250 | ~7 MB | ~2 MB |
| Dictation 5.000 | ~6 MB | ~0,6 MB |
| Collocation, paraphrase, speaking, writing, khác | ~6 MB | ~1 MB |
| **Tổng** | **~57 MB** | **~11 MB** |

---

## 3. IndexedDB (Dexie): schema, index, migrate, nhập `.lexpack`

### 3.1 Hiện trạng [V]
- `LexiconV3DB`, version 2. `cards: 'id, itemId, face, due, state, starred, unlocked'`, `reviews: '++id, cardId, ts, gameId'`, `events: '++id, type, ts'`, `kv: 'key'`, `recordings` có `audioBlob`.
- Truy vấn thật trong `repos/`: `cards.where('due')…`, `cards.where('itemId')`, `reviews.where('ts')`/`where('cardId')`, `attempts.where('startedAt'|'gameId')`.
- Có **`cards.toArray()` toàn bảng** (repo cards) và `events.toArray()`, `recordings.toArray()`. Với ≤ 2k thẻ không sao; ở 15k thẻ (≈ 4–5 MB đối tượng) vẫn chịu được nhưng không được gọi trong đường nóng (Hôm nay, V1).

### 3.2 Nguyên tắc dữ liệu ở quy mô mới
1. **Nội dung tĩnh (từ, câu, passage) không nhân bản vào IndexedDB.** Nó nằm trong shard JSON (Cache Storage). IndexedDB chỉ giữ: thẻ FSRS, review, attempt, hồ sơ, gói riêng, nhật ký.
2. **Thẻ tạo lười khi mở khoá** (hiện đã có cờ `unlocked`): không sinh trước 15k thẻ.
3. **Ngoại lệ có chủ ý:** mục của **gói riêng** cần truy vấn (lọc theo dạng câu, mã lỗi, nguồn) nên đi vào bảng `packItems` (§3.3). Audio gói riêng vào Cache Storage, **không** vào IndexedDB dưới dạng Blob lớn.
4. Chỉ thêm index khi có truy vấn dùng nó (mỗi index làm chậm mọi lần ghi và tốn dung lượng).
5. Mọi bảng tăng vô hạn phải có **trần**: `events` ≤ 5.000 hàng (xoá hàng cũ theo lô khi mở app), `diag` ≤ 500, `perf` ≤ 200, `recordings` ≤ 300 (đã có ở `16`).

### 3.3 Schema đề xuất `version(3)` [Đề xuất]

```ts
this.version(3).stores({
  // giữ nguyên các bảng cũ; chỉ thêm index mới nếu cần cho truy vấn thật
  cards:       'id, itemId, face, due, state, starred, unlocked, [state+due]',   // [state+due] cho "đến hạn theo trạng thái"
  reviews:     '++id, cardId, ts, gameId, [cardId+ts]',                           // lịch sử 1 thẻ theo thời gian
  events:      '++id, type, ts',
  // mới
  diag:        '++id, ts, kind',                         // thay vòng đệm 200 mục trong kv['diag'] (kv ghi cả mảng mỗi lần: O(n))
  perf:        '++id, ts, metric',                       // LCP/INP/ghi nhận phiên dài (PB-23)
  packs:       'id, status, installedAt',                // status: 'staging'|'ready'|'failed'
  packItems:   '[packId+id], packId, [packId+kind], kind, topic',   // khoá phức hợp; không trùng id giữa các gói
  importJobs:  'id, packId, state, updatedAt',           // nhật ký tiếp tục nhập
  snapshots:   'id, createdAt',                          // snapshot trước nâng cấp (PB-05)
});
```
- **Xác nhận bằng truy vấn thật trước khi thêm** `[state+due]`, `[cardId+ts]` (dùng `explain` thủ công hoặc đo `toArray` trước/sau); nếu repo hiện tại chỉ dùng `due` rồi lọc trong bộ nhớ trên ≤ 200 hàng đến hạn thì **không cần** compound index.
- Thêm bảng/index trong Dexie là nâng cấp **nhẹ** (không cần hàm `upgrade`); riêng tạo index mới trên `cards` 15k hàng cần duyệt bảng một lần, đo (< 1 s kỳ vọng) [Đề xuất].
- Nếu cần chuyển dữ liệu (ví dụ chuẩn hoá `itemId` v2 ↔ v1), dùng `.upgrade(tx => tx.table(...).toCollection().modify(...))` **chia lô** bằng cách đọc theo `primaryKeys` từng 1.000, tránh một `modify` khổng lồ giữ giao dịch lâu (Safari dễ kill khi giao dịch quá lâu) [Đề xuất].

### 3.4 Migration dữ liệu v2 (nội dung mới, id mới)
1. Trước khi nâng version Dexie: **snapshot JSON** của `cards`, `userItems`, `attempts`, `profile`, `kv` vào `snapshots` (giữ 2 bản; PB-05 đã có). Kích thước: cards 15k × ~300 B ≈ 4,5 MB; chấp nhận được.
2. Id nội dung: **không đổi id đã phát hành** (luật `UserItemRecord.id`). Mục bị loại khỏi v2 → thẻ gắn `suspended`, không xoá (PB-18).
3. Bảng ánh xạ id cũ → id mới nằm trong `manifest` (`aliases.<h>.json`), áp dụng **khi nạp shard**, không viết lại hàng loạt trong IndexedDB.
4. Mỗi version Dexie có fixture DB thật (`db-v<N>.json`, PB-06). Thêm fixture **v3 với 15.000 thẻ + 50.000 review** (sinh bằng script) để đo thời gian mở/nâng cấp trong CI (mục tiêu ≤ 2 s ở Chromium CPU ×4).
5. `db.on('versionchange', () => db.close())` + hiện toast "Tải lại" để tab/PWA cũ không chặn nâng cấp [S/Đề xuất; Dexie 4 có xử lý].

### 3.5 Ghi dữ liệu (hiệu năng)
- `bulkPut` nhanh hơn `put` trong vòng lặp; Dexie nói rõ điều này [S].
- Lô ghi: **500 hàng hoặc ~1 MB/giao dịch**, giao dịch tuần tự, `await` giữa các lô để nhường luồng [Đề xuất]. Con số 500–1.000 là phổ biến nhưng các nguồn không đo chuẩn cho Safari [S: không có benchmark chính thống] ⇒ **đo trên iPhone thật** với 200/500/1.000/2.000 rồi chốt (script `scripts/qa/idb-bench.html` mở trong PWA).
- `durability: 'relaxed'` là mặc định ở Chrome 121+ và Safari/Firefox [S]; không cần đặt, và **không** hạ xuống `strict` cho ghi hàng loạt. Với dữ liệu quý (review, attempt) vẫn chấp nhận được vì ghi theo lô nhỏ + sao lưu.
- Debounce `saveProgress` 500–1.000 ms (đã có ở `14` §7) giữ nguyên.
- Quan sát lỗi nền Safari [S]: Dexie ghi nhận mất ổn định khi tab thức dậy từ nền ở Safari 15–18, Dexie 4 đã xử lý nhiều ca; **luôn dùng Dexie ≥ 4** (repo: ^4.4.7 [V]). Một báo cáo WebKit 2026 [S, chưa đóng] nói trang ghi IndexedDB theo lô lớn trong Worker bị reload ~30 s một lần trên iOS 26: nên **lô nhỏ + nghỉ giữa lô**, và theo dõi tin này khi nhập gói lớn.

### 3.6 Nhập `.lexpack` (chunked, tiếp tục được, có tiến độ, có kiểm quota)

**Định dạng** [Đề xuất, nối `10b` NC1-P]: zip **không nén** (store) cho audio opus/m4a và JSON; `manifest.json` ở đầu logic gồm: `packId`, `schema`, `bytes`, `entries[{path, offset, size, sha256, kind}]`, `totals{items, audioFiles, bytes}`. Có thư mục `central directory` ở cuối như zip chuẩn để đọc không cần quét cả file.

**Luồng** (toàn bộ trong 1 Worker; giao diện chỉ nhận `postMessage` tiến độ):
1. **Chọn file** (`<input type=file accept=".lexpack,.zip">`). Trên iOS **không giữ được handle** giữa các phiên → tiếp tục nghĩa là người dùng chọn lại file đó.
2. **Đọc manifest bằng `file.slice(-N)`** (đọc 64 KB cuối rồi central directory), **không** `file.arrayBuffer()`. Ngưỡng cứng: không cấp phát một buffer > 16 MB cho bất kỳ bước nào.
3. **Preflight quota:** `need = Σ(sizes) × 1,15 + 50 MB`. So với `navigator.storage.estimate()`; vì Safari có thể làm nhiễu `quota` [S] nên: nếu `quota - usage < need` → chặn và nói rõ cần bao nhiêu MB; nếu `estimate` thiếu → vẫn cho nhập nhưng bật chế độ "dừng sớm khi QuotaExceededError".
4. Tạo `importJobs{id, packId, fileName, size, lastModified, manifestSha, doneEntries, state}` và `packs{status:'staging'}`.
5. Duyệt `entries` theo thứ tự: JSON → parse (≤ 5 MB/file; lớn hơn thì gói phải tách) → `zod` kiểm → `packItems.bulkPut` lô 500, mỗi lô một giao dịch; audio → `cache.put(url, new Response(file.slice(a,b), {headers:{'Content-Type','Content-Length'}}))` (Blob trỏ vào file, **không** nạp vào RAM) rồi kiểm `sha256` bằng `crypto.subtle.digest` theo **mảnh** nếu entry ≤ 32 MB (entry lớn hơn kiểm bằng `Content-Length` và kích thước cache sau ghi).
6. Sau mỗi 20 entry hoặc 5 giây: cập nhật `importJobs.doneEntries`. Nghỉ `await new Promise(r=>setTimeout(r, 0))` giữa lô. **Giữ màn hình sáng** nếu có `navigator.wakeLock` (iOS 16.4+ trên PWA) [Đề xuất].
7. Xong tất cả: kiểm đếm so với manifest → đổi `packs.status='ready'` (**bước nguyên tử cuối**). Chỉ gói `ready` mới xuất hiện trong thư viện.
8. Lỗi/huỷ/`QuotaExceededError`: rollback = xoá `packItems` theo `packId` (lô 2.000), `caches.delete('lexpack-<packId>')`, `packs.status='failed'`. Nếu app bị kill giữa chừng: lần mở sau thấy `importJobs.state='running'` → hiện "Nhập dở dang · Chọn lại file để tiếp tục / Xoá".
9. **Tiếp tục**: so `size`, `lastModified`, `manifestSha`; khớp → bỏ qua entry đã `done`; không khớp → hỏi người dùng (gói mới thay gói cũ).
10. **Cache riêng theo gói:** `lexpack-<packId>` để "Xoá gói" là `caches.delete(...)` một lệnh, nhanh, và không đụng cache app.
11. Audio gói riêng được SW phục vụ qua đường `/_pack/<packId>/<path>` (Workbox route `CacheFirst` + `RangeRequestsPlugin`, `matchOptions` đúng cache). Không bao giờ để SW thử mạng cho đường này (404 → lỗi rõ ràng).

**Tải chạy thử trong CI** (Chromium): gói giả 300 MB (nội dung ngẫu nhiên, 8k entry) → đo thời gian, đỉnh heap (CDP `Performance.getMetrics`), kiểm tiếp tục sau khi `page.close()` giữa chừng, kiểm rollback. Mục tiêu ở §1.2.

---

## 4. Tầng lưu trữ (IndexedDB vs Cache Storage vs OPFS) và quota iOS

### 4.1 Sự thật về iOS [S]
- **Quota từ iOS 17**: một origin của app trình duyệt (Safari / PWA từ Home Screen) tới **60% dung lượng đĩa**, quota tổng 80%; app WKWebView nhúng 15%/20%. Vượt quota → `QuotaExceededError`; **Home Screen web app có cùng quota** như Safari (cài đặt không cho thêm) — WebKit "Updates to Storage Policy".
- **Mặc định best-effort**: có thể bị xoá theo LRU khi hệ thống thiếu chỗ, hoặc site lâu không tương tác. `persist()` được cấp theo heuristic, trong đó có việc "mở dạng Home Screen Web App". `estimate()` có thể bị làm nhiễu.
- **Quy tắc 7 ngày** (ITP): site chỉ dùng trong Safari mà không tương tác 7 ngày bị xoá script-writable storage (IndexedDB, Cache API, SW). **Home Screen app tính bộ đếm riêng, thực tế được xem là miễn trừ.** Các nguồn không nói rõ có miễn trừ chính thức; coi là "an toàn hơn, chưa bảo đảm".
- **Safari tab và app đã cài không chia sẻ IndexedDB (iOS 17.2+)** (đã có ở `14` §9, P0 xuất → cài → nhập).
- Nguồn cũ ghi "~50 MiB cho Cache" là **lỗi thời** so với chính sách 2023 [S: các nguồn mâu thuẫn; tin WebKit blog].
- **OPFS**: có trên iOS Safari từ **15.2** [S]; `createSyncAccessHandle()` **chỉ trong Worker**; không cho truy cập đồng thời cùng file (bug mở 2024); caniuse cho thấy thuộc tính `mode` (kiểu `readwrite-unsafe`) **chưa có** trên iOS. OPFS dùng chung quota origin.

### 4.2 Phân tầng [Đề xuất]

| Tầng | Chứa | Không chứa | Lý do |
|---|---|---|---|
| **IndexedDB** | profile, cards, reviews, attempts, essays, `packItems`, `importJobs`, `diag`, `perf`, `snapshots`, `kv` nhỏ | shard JSON tĩnh, audio, model | Truy vấn theo index, giao dịch; Blob lớn trong IDB gây đỉnh bộ nhớ khi đọc |
| **Cache Storage** (`caches`) | shard JSON v2 (`lexicon-data`), audio site (`lexicon-audio`), audio gói riêng (`lexpack-<id>`), model ML (`lexicon-models-v<n>`), chunk game | dữ liệu người học | SW phục vụ được `Range` → `<audio>`/Howler `html5` phát được từ cache; xoá theo cache name |
| **OPFS** (tuỳ chọn, giai đoạn sau) | kho tạm khi nhập gói **nếu** cần sao chép file để tiếp tục không phải chọn lại | media phát lại, model | iOS Safari: sync handle chỉ ở Worker, ràng buộc đồng thời; **không cho SW đọc dễ như Cache Storage**. Giữ làm phương án B khi Cache Storage ghi chậm |
| `localStorage` | cờ rất nhỏ: `clean-exit`, `asr-loading`, tab đang chọn | gì khác | đọc đồng bộ ở khởi động, sống sót khi trang bị kill |

### 4.3 Việc cần làm
1. **Gọi `navigator.storage.persist()`** khi: app chạy `standalone` (hoặc `matchMedia('(display-mode: standalone)')` đúng) **và** sau tương tác đầu tiên có ý nghĩa (xong một phiên). Ghi kết quả vào `perf`/`diag`. [V: hiện chưa có lệnh gọi trong `src/`]
2. **Thanh dung lượng ở Cài đặt**: `usage` / `quota` (có nhiễu, ghi "ước lượng") + bảng chia theo tầng (đếm theo từng cache bằng cách cộng `Content-Length` đã ghi vào `kv['cacheIndex']` khi `put`, **không** duyệt `cache.keys()` mỗi lần mở màn).
3. **Chính sách giữ chỗ**: tổng ngân sách trên máy cho một người học = dữ liệu v2 ~57 MB + audio site (≤ 400 MB) + model (≤ 150 MB, 250 nếu bật wav2vec2) + gói riêng (người dùng quyết) + IndexedDB (< 50 MB). **Tối đa dự kiến ~1,0 GB**; luôn dưới 60% đĩa của iPhone 128 GB. Cảnh báo ở 70% quota.
4. **Không tải nguyên kho audio mặc định.** Cài đặt → "Tải để học offline" theo **gói unit** (PB-07 mở rộng, §5.4).
5. `QuotaExceededError` ⇒ bắt ở `put` cache và ghi Dexie (PB-17), nút "Giải phóng": thứ tự xoá gợi ý: audio unit xa nhất → model không dùng → shard chi tiết nguội. **Không bao giờ** tự xoá gói riêng hay dữ liệu người học.
6. **Sao lưu là bảo hiểm duy nhất cho dữ liệu người học** (PB-05). Gói riêng và audio có thể tải lại từ file gốc; dữ liệu học thì không.

---

## 5. Audio

### 5.1 Con số ngân sách [V + Đề xuất]
| Loại | Hiện tại | Quy mô mới (mp3 hiện tại) | Mục tiêu (codec nhẹ) |
|---|---|---|---|
| Vocab (1 từ) | 8,6 KB/từ, 2.207 file | 15k → **130 MB**, 15k file | ≤ 3 KB/từ → **~45 MB** (sprite theo shard 250 từ ≈ 0,75 MB/sprite) |
| Dictation (1 câu) | ~38 KB | 5.000 → **190 MB** | ~12 KB (opus/aac ~24 kbps mono, 4–5 s) → **~60 MB** (sprite theo shard 250) |
| Episode (6–8 phút) | ~1,6 MB (số đo thực là 1,53–1,54 MB/file [V]) | 250 → **400 MB** | opus 32 kbps ≈ 240 KB/phút → 6 phút ≈ 1,4 MB ⇒ **~350 MB**; AAC 48 kbps ≈ 360 KB/phút → ~540 MB |
| **Tổng site** | 96 MB | ~720 MB | **~455 MB** → vẫn > 400 MB |

→ [Đề xuất] **Quy tắc trần**: site ≤ 400 MB = vocab sprite 45 + dictation sprite 60 + **tối đa ~290 MB episode** (≈ 200 episode ở 1,4 MB). Phần còn lại (~50 episode, TED, clip người thật) **ra gói unit/gói riêng**. Đo lại sau khi mã hoá thật; `size-budget.mjs` chặn khi `public/audio` > 400 MB.

### 5.2 Codec
- **Phải kiểm trên iPhone thật của Bang trước khi chọn**: Safari phát được Opus trong một số container và khác nhau theo phiên bản iOS; tôi không có nguồn kiểm chứng đầy đủ trong lần tra này [Gap]. Thứ tự thử: (1) **Opus trong `.m4a`/`.caf`/`.webm`** theo kết quả kiểm; (2) **HE-AAC/AAC-LC mono 32–48 kbps `.m4a`** (an toàn tuyệt đối trên mọi iOS); (3) mp3 64 kbps mono dự phòng.
- Script kiểm `scripts/qa/codec-probe.html`: `new Audio().canPlayType(...)` cho các MIME và phát thử 3 giây từng file; ghi kết quả vào `DECISIONS.md`.
- `vite.config.ts`: regex audio hiện chỉ là `mp3|webm|ogg` [V] → **thêm `m4a|opus|caf`**, đồng bộ với `globIgnores`.
- Mono, 24 kHz cho giọng nói 1 người; hội thoại 2 giọng giữ 32 kbps. Chuẩn hoá âm lượng (LUFS −16) khi mã hoá để không phải `gain` lúc phát.

### 5.3 Phát
- **File ≤ 60 s dùng Web Audio (Howler mặc định); file > 60 s `html5:true`** (đã có ở `14` §9) — lý do số học: giải mã 6 phút mono float32 ở 44,1 kHz = 6×60×44.100×4 B ≈ **63 MB PCM** mỗi episode [Đề xuất, tính]; ở dạng html5 chỉ cần bộ đệm stream.
- Pool Howl: tối đa 8 (cấp A) / 6 (B) / 4 (C), `unload()` khi rời màn; không giữ Howl của episode cũ.
- Sprite (vocab, dictation): một Howl/sprite, mỗi từ là một `[offset, length]` trong sprite. 15k từ = 60 Howl sprite thay vì 15k file ⇒ giảm hẳn số request, số mục cache, thời gian deploy.
- iOS: `audioSession.type='playback'` (đã có), mở khoá ở lần chạm đầu, hồi sinh ở `visibilitychange/pageshow` (đã có ở `14` §9).

### 5.4 Range, cache, prefetch
- **Điểm sai cần sửa** [V: `vite.config.ts`]: route audio dùng `CacheFirst` + `rangeRequests:true` + `cacheableResponse:{statuses:[0,200]}`. Theo Workbox [S]: plugin chỉ cắt 206 từ **bản đầy đủ đã nằm trong cache**; khi stream thật lúc đang phát, trình duyệt chỉ xin các mảnh `206`, mà `cacheableResponse` đang chỉ nhận 0/200 ⇒ **cache không bao giờ có file đầy đủ**, mỗi lần phát lại đi mạng. Offline thì câm.
- **Cách đúng** [Đề xuất]:
  1. **Nạp trước nguyên file** bằng `fetch(url)` thường (200) rồi `cache.put` (hàm `warmAudio(unitId)`), chạy tuần tự 1–2 file, tắt khi đang phát audio khác.
  2. Giữ `RangeRequestsPlugin` để SW cắt 206 từ cache khi Howler/`<audio>` xin.
  3. Thẻ `<audio crossorigin="anonymous">` (Howler `html5`: đặt thuộc tính; đã có yêu cầu ở `14` §9) — Workbox khuyên [S].
  4. Nếu **miss cache** lúc phát: để request đi mạng thẳng (206 thật từ GH Pages) và **đồng thời** kích hoạt `warmAudio` ở nền cho phiên sau.
  5. `expiration.maxEntries: 1500` hiện tại [V] **không đủ** (≥ 250 episode + sprite + gói riêng); tách cache: `lexicon-audio-site` (maxEntries 600), gói riêng có cache riêng, **không** dùng `ExpirationPlugin` cho gói riêng (chỉ xoá khi người dùng yêu cầu).
- **Gói unit**: một "unit" = 1 episode + dictation shard + sprite liên quan; nút "Tải unit này (x MB)"; chọn nhiều unit ("7 ngày tới" như PB-07).
- **Prefetch unit kế**: khi người học tới 70% unit hiện tại **và** đang ở Wi-Fi; Safari **không có Network Information API** [Đề xuất, kiến thức nền] nên không đoán được mạng ⇒ mặc định chỉ prefetch **1 unit ≤ 3 MB**, và có công tắc "Chỉ tải trước khi dùng Wi-Fi" (người dùng tự khai).
- Audio ở **site khác (repo audio riêng)** là phương án B nếu vượt 1 GB Pages: khi đó `fetch` phải CORS (Pages gửi `Access-Control-Allow-Origin: *` [Đề xuất, kiểm]), `RangeRequestsPlugin` **không** cắt được phản hồi opaque. Không chọn A ngay.

---

## 6. Model ML (ASR, ngữ pháp) trong trình duyệt

### 6.1 Điều đã biết [S]
- **WebGPU có trong Safari 26 trên iOS/iPadOS/macOS/visionOS** (web.dev). Transformers.js hỗ trợ `device:'webgpu'`. Chưa có nguồn nói về giới hạn bộ nhớ GPU trên iPhone hoặc độ ổn định với Moonshine/Whisper trên iOS [Gap].
- Transformers.js mặc định dùng **Cache API** (`env.useBrowserCache`), khoá `transformers-cache`; mở cache lỗi (riêng tư) thì tải mà không cache; `cacheDir` chỉ Node.
- Kích thước tham khảo: bản ONNX Moonshine tiny cộng đồng ~140 MB trong đó **decoder fp32 116 MB** và encoder q8 7,7 MB; Moonshine base GGUF Q8 ~74 MB (không phải định dạng ONNX/trình duyệt) [S, cộng đồng]. **Phải xem kích thước thật các file `onnx/*` trên trang model** trước khi chốt "100–150 MB" của `16`.
- Safari không có `performance.measureUserAgentSpecificMemory` và không có `performance.memory` [Đề xuất, kiến thức nền] ⇒ không tự đo được RAM tiến trình.

### 6.2 Ràng buộc kỹ thuật cần sửa trước khi làm Speaking [V: `vite.config.ts` CSP]
| CSP hiện tại | Vấn đề | Sửa đề xuất |
|---|---|---|
| `script-src 'self'` | Biên dịch WASM bị chặn nếu không có `'wasm-unsafe-eval'` (ORT, Harper, VAD) [Đề xuất, kiểm trên Safari] | `script-src 'self' 'wasm-unsafe-eval'` |
| `connect-src 'self'` | Chặn tải model từ `huggingface.co` / CDN | **Chọn**: (A) tự host model trên Pages (giữ `'self'`), hoặc (B) thêm `https://huggingface.co https://*.huggingface.co https://cdn-lfs.huggingface.co` |
| `worker-src 'self'` | ORT có thể mở worker từ `blob:` | `worker-src 'self' blob:` nếu cần (kiểm ORT) |
| `media-src 'self' blob:` | OK với Cache + Blob | giữ |

- **Phương án A (tự host)**: ưu điểm là offline chắc, không phụ thuộc bên thứ ba, CSP chặt; nhược: **mỗi file ≤ 100 MB** khi push GitHub [Đề xuất, kiến thức nền], tính vào 1 GB của Pages, mỗi lần deploy lại tải lên cả model nếu nằm trong `dist` (nên đặt model ở nhánh/thư mục không đổi hash để CI cache). **Đặt `env.allowRemoteModels=false`, `env.localModelPath`** (xem doc `env`).
- **Phương án B (HF)**: CSP rộng hơn; chấp nhận được nhưng mở bề mặt ra ngoài (chống chuỗi cung ứng: ghim revision/commit của model, kiểm sha256 khi tải).
- **Chọn: A cho Moonshine tiny/base q8, B cho wav2vec2 (250 MB, tuỳ chọn)** [Đề xuất].
- **WASM đa luồng cần cross-origin isolation (COOP/COEP)**; GH Pages không cho đặt header [Đề xuất, kiến thức nền] ⇒ **`numThreads = 1`**. Thủ thuật `coi-serviceworker` đụng chạm SW riêng của app (rủi ro cao, vì iOS 27 xoá SW nếu script mất, `14` §9) ⇒ **không dùng**. Hệ quả: WASM 1 luồng chậm hơn; **WebGPU là hy vọng** nhưng chưa kiểm trên iOS ⇒ cổng NC-G5 đo RTF 3 cấu hình: WASM-q8-1T, WebGPU, tiny.
- **Cache model riêng**: `lexicon-models-v<n>` (tên theo phiên bản, đọc lại bằng `customCache` của transformers.js nếu `env` có hỗ trợ; nếu không thì dùng `useBrowserCache` mặc định và quản lý xoá qua `caches.delete('transformers-cache')`) [Đề xuất, kiểm doc]. Tiến độ tải: `fetch` thủ công từng file với `ReadableStream` đếm byte, `Range` tiếp tục nếu GH Pages hỗ trợ (206 có) — **tải từng file ≤ 50 MB** để tiếp tục không mất công.

### 6.3 Vòng đời trong bộ nhớ [Đề xuất]
1. **Mỗi model một Worker riêng** (`asr.worker.ts`, `grammar.worker.ts`), module worker (`type:'module'`), nạp động. **Không bao giờ chạy ASR ở luồng chính.**
2. **Một model lớn tại một thời điểm**: vào Speaking thì tắt Harper; vào Writing thì tắt ASR.
3. **Dỡ (unload)**: `worker.terminate()` khi (a) rời màn Speaking, (b) `visibilitychange→hidden` quá 30 s, (c) 60 s không dùng. `terminate()` là cách duy nhất chắc chắn trả bộ nhớ WASM (bộ nhớ WASM không co lại được) [Đề xuất, kiến thức nền].
4. **Cổng bộ nhớ không đo được** ⇒ dùng cờ sống sót:
   - trước khi nạp model: `localStorage['asr-loading']=ts`;
   - sau khi xong và chạy được 1 lần suy luận: xoá cờ;
   - khi khởi động thấy cờ còn ⇒ lần trước **có thể bị kill khi nạp** ⇒ tăng bộ đếm `asrCrash`; 1 lần → hạ xuống tiny hoặc WASM; 2 lần → tắt on-device, chuyển "ghi âm rồi chấm sau" + thông báo rõ.
5. **Dự phòng** (đã có ở `16` §1 "Ngân sách"): nếu RTF > 1,5 → tiny; nếu vẫn chậm → xử lý theo mẻ sau khi dừng nói. **Web Speech API chỉ khi người dùng chọn**.
6. **Harper WASM**: nạp ở `grammar.worker`, khởi tạo khi bấm lần đầu; giữ tối đa 5 phút nhàn rỗi rồi terminate. Ngân sách ≤ 3 MB gzip, ≤ 80 MB heap [Đề xuất, đo thật; chưa có số chính thức].
7. **VAD Silero/`@ricky0123/vad-web`** (ONNX nhỏ) chạy trong cùng worker với ASR để dùng chung runtime; không nạp thêm ORT thứ hai.
8. Tải đồng thời ASR + ghi âm 2 phút + audio phát: kiểm "phiên Speaking 10 phút" trên iPhone thật (cổng NC-G5): không bị reload trang.

---

## 7. Quy tắc render (React 19)

Nối `14` §8; thêm cho quy mô mới:
1. **Danh sách > 100 hàng** (thư viện từ, lịch sử, thẻ lỗi, gói riêng) ⇒ ảo hoá (`@tanstack/react-virtual` hoặc tự làm với `ResizeObserver`; **đo gzip trước khi thêm** theo A5; dự kiến vài KB [S: thư viện không kèm UI] [Đề xuất]). Mục tiêu ≤ 400 nút DOM đang mount, `overscan` 6–8, chiều cao hàng cố định (tránh đo layout) để cuộn Safari mượt.
2. **Văn bản dài** (passage, transcript): `content-visibility: auto; contain-intrinsic-size: auto 600px` cho từng đoạn ngoài màn hình đầu [Đề xuất; Safari có từ 18 — kiểm]. Không dùng với phần đang bôi bằng chứng (R1/R2) vì Highlighter cần đo.
3. **Tìm kiếm 15k mục**: chỉ mục trong RAM, so khớp tiền tố bằng nhị phân trên mảng đã sắp xếp + lọc chứa; kết quả trả ≤ 50; `useDeferredValue` cho ô tìm kiếm và `useTransition` cho lọc; **không** `useLiveQuery` trên bảng lớn.
4. **Nhường luồng chính**: `scheduler.yield()` chưa có sẵn trên Safari [Đề xuất, kiểm]; dùng hàm `yieldToMain()` = `await new Promise(r => setTimeout(r, 0))` (hoặc `MessageChannel`) giữa các lô > 8 ms.
5. **Bộ xử lý sự kiện ở câu trả lời** (INP): chỉ `setState` + phát âm thanh; ghi Dexie, tính FSRS, ghi `events` đẩy sang `queueMicrotask`/hàng đợi lô (flush 500–1.000 ms hoặc `pagehide`). Ngân sách xử lý đồng bộ ≤ 50 ms để INP ≤ 150 ms.
6. **Không `useLiveQuery` nặng lồng nhau**; số liệu Thống kê tính một lần và cache vào `kv` kèm `rev` (đã có ở `14` §7).
7. **Hỗ trợ chuyển đổi route**: `React.lazy` + `Suspense` có khung xương cố định chiều cao (CLS ≤ 0,05).
8. **Hiệu ứng không re-render**: sóng âm theo RMS, tiến độ tải model, thanh tiến độ nhập gói: cập nhật bằng ref + `requestAnimationFrame`, hoặc ≤ 4 lần/giây vào state.
9. **Nguồn dữ liệu chung**: một `Store` zustand cho "shard đang nạp" (giữ LRU) để các màn không tự `fetch` song song cùng một file.
10. [Đề xuất, tuỳ chọn] **React Compiler** chỉ thử khi đo thấy re-render thừa; không đưa vào "vì có".

---

## 8. Offline và luồng cập nhật

- **Precache chỉ vỏ app** (đã đúng, 1,4 MB [V]); `maximumFileSizeToCacheInBytes: 2 MB` giữ.
- **Dữ liệu v2** (`/data/v2/**.json`):
  - `manifest.json` (và `aliases`): `NetworkFirst`, timeout 3 s, fallback cache; `cache:'no-cache'` khi fetch từ app.
  - File có hash: **`CacheFirst`**, không hết hạn theo tuổi; dọn **theo manifest** (xoá file không còn trong `manifest.files` sau khi app nhàn rỗi và không có phiên đang mở). Lý do: `StaleWhileRevalidate` + `maxEntries:200` hiện tại [V] sẽ **đá bớt shard** (≈ 400+ file) và mỗi lần mở lại phải fetch lại.
- **Chunk game**: `CacheFirst` hiện có (`maxEntries: 80`) giữ; theo dõi nếu số chunk > 80.
- **Cập nhật**: giữ `registerType:'prompt'`; toast chỉ ngoài `/play/*` (X9). Khi cập nhật SW:
  1. Giữ **2 phiên bản dữ liệu** trong cache (bản đang dùng + bản mới) cho đến khi tải lại, để phiên đang mở không bị đọc nhầm.
  2. `manifest.schema` > `app.supportedSchema` ⇒ app **không** nạp dữ liệu mới, hiện "Cần cập nhật app" (không tự reload).
  3. Kiểm cập nhật mỗi giờ và khi quay lại foreground (đã có ở `14` §9).
  4. `vite:preloadError` ⇒ reload 1 lần, cờ `sessionStorage` (đã có).
  5. **Không đổi tên/di chuyển `sw.js`** (iOS 27 gỡ SW mất script, đã có).
- **Chế độ offline thật**: sau "Tải để học offline", test E2E: tắt mạng → mở từng màn → phát audio → làm V1/R1/L1 (PB-07). Thêm: mất mạng giữa lúc tải model/gói ⇒ tiếp tục được.
- **Trạng thái tải ngầm**: tuyệt đối không có Background Sync/Fetch trên iOS [S: research PWA]. Mọi tải trước phải xảy ra khi app đang mở ⇒ hiện "Đang tải · giữ app mở".

---

## 9. Build và Workbox (đổi cụ thể)

| Mục | Hiện tại [V] | Đổi đề xuất |
|---|---|---|
| Regex audio | `/audio/` + `mp3|webm|ogg` | thêm `m4a|opus|caf`; tách route site/gói riêng |
| Cache `lexicon-data` | `SWR`, `maxEntries 200`, 90 ngày | `CacheFirst` cho file có hash, `NetworkFirst` cho manifest, bỏ `maxEntries`, dọn theo manifest |
| Cache `lexicon-audio` | `CacheFirst` + `rangeRequests` + `[0,200]`, `maxEntries 1500` | đúng như §5.4; thêm `warmAudio`; `maxEntries` 600 cho site |
| `cacheableResponse` audio | `[0,200]` | giữ `[200]` (không cache 206), thêm kiểm `Content-Length` |
| Chunk game | `maxEntries 80` | giữ; cảnh báo nếu > 70 |
| CSP | xem §6.2 | `'wasm-unsafe-eval'`, `worker-src blob:` nếu cần, `connect-src` theo phương án model |
| `manualChunks` | chưa đọc kỹ ở lần này | giữ `vendor`, `data`, `zod`; **`transformers`, `harper`, `ort` luôn là chunk động**, chặn lọt vào entry bằng `rollup-plugin-visualizer` + script kiểm (đã có ở 17 §5) |
| Worker | — | `worker: { format: 'es' }`; mỗi worker một entry riêng, không import React |
| Hash dữ liệu | — | script `scripts/data2/export.py` sinh tên có hash + `manifest.json`; `validate` kiểm khớp |
| `base` | `/lexicon-arcade/` | giữ; mọi URL dữ liệu/worker/model dùng `import.meta.env.BASE_URL` |
| Deploy | — | `public/audio` đặt tên theo hash nội dung, **không mã hoá lại** file đã phát hành (tránh phình lịch sử git và thời gian upload artifact) |

---

## 10. Kiểm thử và CI

### 10.1 Công cụ và giới hạn
- **Playwright WebKit không phải Safari iOS** [S]: là bản WebKit dựng từ nguồn, hồ sơ `iPhone` chỉ là cỡ màn + UA + cảm ứng. **Không** tái hiện jetsam, thức dậy từ nền, công tắc im lặng, giới hạn bộ nhớ thật. ⇒ dùng cho **smoke chức năng**, không dùng làm bằng chứng bộ nhớ.
- Máy dev là Windows ⇒ **không có Web Inspector từ xa / Instruments** (cần Mac) [Đề xuất]. Phương án: (a) chẩn đoán trong app (§11); (b) thử dịch vụ iPhone thật có hỗ trợ Playwright (BrowserStack) — **trả phí, hỏi Bang** [S]; (c) Bang thử tay theo checklist.

### 10.2 Cổng CI [Đề xuất]
| Cổng | Công cụ | Ngưỡng | Chặn? |
|---|---|---|---|
| Kích thước build | `scripts/qa/size-budget.mjs` (mở rộng) | JS `#/` ≤ 250 KB gz (cảnh báo > 170); chunk game ≤ 120; precache ≤ 1.500 KiB; **mỗi shard dữ liệu ≤ 150 KB gz, chỉ mục ≤ 150 KB gz**; **không file nào > 50 MB trong `dist`**; `public/audio` ≤ 400 MB; tổng site ≤ 900 MB | Chặn |
| Lighthouse CI (`@lhci/cli`) | `lighthouserc.json`, preset mobile, **3 lần/URL**, chạy `vite preview` với `base` thật | `largest-contentful-paint ≤ 2500`, `cumulative-layout-shift ≤ 0.05`, `total-blocking-time ≤ 300`, `resource-summary:script:size ≤ 260 KB`, `resource-summary:total:size ≤ 1.7 MB` (chỉ shell) [S: dạng assertion `resource-summary:<loại>:size`] | Chặn bằng `error` ở LCP/CLS/script; `warn` phần còn lại |
| Hiệu năng tương tác | `e2e/perf.spec.ts` (CDP CPU ×4) | INP chọn đáp án ≤ 150 ms (trần 200); frame > 32 ms = 0 trong 30 s V1 | Chặn |
| Smoke WebKit | project `webkit-iphone` (`devices['iPhone 13']`) | Hôm nay, V1 1 câu, R1 1 câu, lật thẻ (PB-10) | Chặn khi đã được Bang đồng ý tải WebKit (~100 MB) |
| Bộ nhớ (Chromium) | Playwright + CDP `Performance.getMetrics` (`JSHeapUsedSize`) | chơi 10 phút: heap +≤ 30 MB (luật cũ); chuyển 5 màn × 20 vòng không tăng > 15 MB sau GC (`HeapProfiler.collectGarbage`) | Chặn |
| Phiên dài | `e2e/long-session.spec.ts` (nightly, 30–60 phút) | lấy mẫu heap 30 s/lần; độ dốc hồi quy ≤ 0,5 MB/phút; số `Howl` sống ≤ pool; không lỗi console; số nút DOM ≤ ngưỡng | Cảnh báo (nightly); chặn khi tăng đơn điệu |
| Nhập gói | `e2e/lexpack-import.spec.ts` | gói giả 300 MB: ≤ 6 phút trên runner, đỉnh heap ≤ 150 MB, tiếp tục được, rollback đúng | Chặn |
| Migration | test fixture db-vN (PB-06) + v3 15k thẻ | mở + nâng ≤ 2 s (CPU ×4) | Chặn |
| `validate:data:v2` | mở rộng | hash tên file khớp nội dung; manifest đủ; không mồ côi | Chặn |
| Smoke production | job `smoke` (PB-03) | thêm: `Range` 206 cho 1 audio; `content-encoding` của `manifest.json` ghi vào log | Cảnh báo |
| Chuỗi cung ứng | `npm audit --omit=dev --audit-level=high` (PB-08) | 0 lỗi high | Cảnh báo |

Số lượng test nặng (phiên dài, nhập gói 300 MB) **chạy theo lịch/nhãn PR**, không chạy mọi commit, để verify ≤ 6 phút (PB-20).

### 10.3 Checklist thủ công trên iPhone thật (mỗi cổng, ghi `BAO-CAO.md`)
1. Cài PWA, mở từ Home Screen, `persisted()` trả `true`/`false` (ghi lại).
2. Nhập gói 300 MB thật; khoá màn hình giữa chừng; tiếp tục.
3. Bật Speaking: tải model, chạy 10 phút liên tục, đọc `diag` sau đó (có "bị kill" không).
4. Phát episode 8 phút ở chế độ máy bay (đã tải); công tắc im lặng; chuyển app qua lại.
5. Mở 3 ứng dụng nặng khác rồi quay lại: dữ liệu còn, trang không mất tiến độ (`saveProgress`).
6. Ghi LCP/INP từ `perf` (Safari 26.2+ có LCP + Event Timing; INP Safari đôi khi cao bất thường ⇒ xem p75 [S]).

---

## 11. Chẩn đoán cục bộ (không gửi đi đâu, nối PB-04/PB-23)

1. **Cờ thoát sạch** (phát hiện bị kill, vì jetsam **không** gọi `pagehide`/`beforeunload`):
   - lúc khởi động: nếu `localStorage['alive']` tồn tại và `localStorage['clean']!=='1'` ⇒ ghi `diag{kind:'unclean-exit', lastRoute, lastAction, sinceMs, deviceTier}`;
   - đặt `alive=ts` mỗi 15 s khi `visible`; đặt `clean='1'` ở `pagehide` và `visibilitychange→hidden`; xoá `clean` khi `visible` trở lại.
   - *Hạn chế*: "bị kill khi ở nền" và "người dùng vuốt tắt" trông giống nhau ⇒ chỉ tính là đáng ngờ nếu trước đó đang ở `visible` ≤ 30 s và có tác vụ nặng (`asr-loading`, `importing`, `audioPlaying`).
2. **Dấu tác vụ nặng**: `kv`/`localStorage` giữ `activeHeavy: 'asr'|'import'|'harper'|null` + thời điểm; kết hợp cờ trên để biết tác vụ nào thủ phạm; tự hạ cấp (§6.3).
3. **Hồ sơ phiên**: `perf` ghi mỗi 60 s: số nút DOM (`document.getElementsByTagName('*').length`), số Howl sống, số shard trong RAM, kích thước hàng đợi ghi, `usage/quota`, `Date.now()`; trong `diag` xuất cùng file "Xuất chẩn đoán". Không có RAM tiến trình nên đây là **proxy**.
4. **Quan sát Long Task / LoAF**: `PerformanceObserver({type:'longtask'})` có thể không có ở Safari ⇒ bọc `try/catch`; ghi nếu có. Ghi LCP/INP bằng `web-vitals` (Safari 26.2+).
5. **Bắt lỗi nền**: `QuotaExceededError`, `AbortError` của Dexie, lỗi tải shard (kèm hash), lỗi giải mã audio, `error` của `Worker` và `messageerror`; ghi vào `diag` (đã có ở PB-04).
6. **"Bấm 5 lần vào phiên bản"** (PB-01) mở màn chẩn đoán: bảng cấp thiết bị, số lần kill đáng ngờ 7 ngày, `persisted`, dung lượng theo tầng, nút xuất.
7. **Chạy tự kiểm toàn vẹn dữ liệu** hằng tuần (PB-18) thêm: shard hash khớp manifest; số mục `packItems` khớp `packs.totals`.

---

## 12. Bảng rủi ro

| # | Rủi ro | Khả năng | Ảnh hưởng | Giảm thiểu | Phát hiện |
|---|---|---|---|---|---|
| R1 | iPhone kill tab khi tải ASR (jetsam) | Cao (cấp B/C) | Mất phiên Speaking | Worker riêng, một model/lần, `terminate`, cờ sống sót + hạ cấp; chấm sau khi nói | Cờ `asr-loading`, `diag` |
| R2 | Audio không chạy offline (cache chưa có 200) | **Đã xảy ra theo cấu hình hiện tại** | Câm ở offline | `warmAudio` + bỏ phụ thuộc stream (§5.4) | E2E offline phát audio |
| R3 | `maxEntries` đá shard/audio khỏi cache | Cao ở quy mô mới | Mỗi phiên tải lại | Bỏ SWR/maxEntries, dọn theo manifest | Đếm cache hit trong `perf` |
| R4 | Vượt trần 400 MB audio | Cao (§5.1) | Hỏi Bang; CI đỏ | Codec nhẹ, sprite, gói unit/riêng | `size-budget.mjs` |
| R5 | Lõi lexicon phình (3,6 MB thô) làm V1 chậm | Chắc chắn nếu giữ cách cũ | LCP, INP | Chỉ mục cột + shard (§2) | Budget từng shard |
| R6 | Mất dữ liệu học do Safari xoá | Trung bình | **Nghiêm trọng** | `persist()`, cài PWA, nhắc sao lưu 7 ngày, snapshot trước nâng cấp | `persisted()`, `lastBackupAt` |
| R7 | `QuotaExceededError` giữa lúc nhập gói | Trung bình | Gói dở | Preflight, rollback, tiếp tục | `importJobs` |
| R8 | Nhập gói làm app reload (bug IDB Worker iOS 26) | Thấp–trung bình [S, báo cáo 2026 chưa đóng] | Nhập dở | Lô nhỏ, nghỉ giữa lô, tiếp tục được, giữ màn sáng | `unclean-exit` khi `importing` |
| R9 | CSP chặn WASM/model, lỗi chỉ lộ khi bật Speaking | Cao nếu quên | Speaking không chạy | Sửa CSP ở §6.2 + test E2E tải model giả nhỏ | E2E smoke Speaking |
| R10 | WASM 1 luồng quá chậm (không COOP/COEP) | Cao | RTF > 1,5 | WebGPU thử, tiny, chấm theo mẻ | Đo RTF ở NC-G5 |
| R11 | Model > 100 MB không push được GitHub | Trung bình | Chặn deploy | q8/q4 chia file, hoặc HF (phương án B) | Hook CI kiểm kích thước file |
| R12 | 15k file audio nhỏ làm deploy/cache chậm | Cao nếu giữ 1 từ = 1 file | CI chậm, cache lộn xộn | Sprite theo shard | Số file trong `dist` ≤ 3.000 |
| R13 | Dexie nâng version bị chặn bởi tab/PWA cũ | Trung bình | Không mở được DB | `versionchange` đóng DB + toast | `diag` |
| R14 | Chunk cũ biến mất sau deploy (GH Pages 600 s) | Trung bình | Lỗi tải | `vite:preloadError` reload 1 lần, prompt update, giữ 2 phiên bản dữ liệu | `diag` |
| R15 | iOS xoá SW nếu `sw.js` đổi tên | Thấp nếu giữ luật | Mất offline | Không đổi tên | Test smoke |
| R16 | Hồi quy hiệu năng lọt vì chỉ đo trên laptop | Cao | Cảm giác chậm | CDP CPU ×4 + Fast 4G; thử iPhone thật mỗi cổng | LHCI + perf spec |
| R17 | Playwright WebKit cho xanh giả (không phải Safari iOS) | Chắc chắn | Lỗi thật lọt | Dùng làm smoke, kèm checklist iPhone thật | Biên bản `BAO-CAO.md` |
| R18 | Rò rỉ bộ nhớ trong phiên dài (Howl, shard, listener) | Trung bình | Chậm dần, bị kill | Pool, LRU, test phiên dài, `unload` | Hồ sơ `perf` |
| R19 | `persist()` bị từ chối | Trung bình | Dữ liệu best-effort | Nhắc cài PWA; sao lưu | `persisted()` |
| R20 | Chia sẻ gói riêng vô tình vào repo | Thấp | Pháp lý | Hook `.gitignore`, CI chặn `*.lexpack` (đã có ở `10b`) | CI |

---

## 13. Bảng lệch so với `antigravity/14` và `nang-cap-max/17` + chỉnh sửa đề xuất (KHÔNG sửa trong lượt này)

### 13.1 Lệch so với `docs/audit-max/antigravity/14-TOI-UU-WEB.md`
| # | Vị trí | Nội dung cũ | Vấn đề ở quy mô mới | Đề xuất sửa chính xác |
|---|---|---|---|---|
| 14-a | §0 dòng 4; §3 dòng 2 | "`words.core.json` … < 1 MB thô" | 2.207 từ = 534 KB; 15k từ ≈ 3,6 MB thô | Thay bằng: "Lõi lexicon tách **chỉ mục cột ≤ 600 KB thô (≤ 150 KB gzip)** + shard thẻ 250 mục (≤ 60 KB thô) + chi tiết lười; xem `nang-cap-max/22` §2" |
| 14-b | §1, hàng "Tải đầu dữ liệu 1 game" | ≤ 400 KB nén | Vẫn đúng | **Giữ**; thêm "gồm chỉ mục 150 KB + ≤ 3 shard" |
| 14-c | §1, hàng JS `#/` | ≤ 250 KB gzip | Đúng, nhưng hiện 136 KB, dư địa cho Harper/ASR không nằm ở entry | **Giữ** 250 là trần; thêm "mục tiêu nội bộ ≤ 170; transformers/harper/ort chỉ là chunk động" |
| 14-d | §1, hàng "Bộ nhớ JS heap … `performance.memory` (Chrome)" | chỉ Chrome | Safari không có; cần proxy | Thêm hàng: "Phiên dài 30–60 phút: độ dốc heap ≤ 0,5 MB/phút (Chromium CDP) + proxy trong app (§11)" |
| 14-e | §3 dòng 5 | "file nội dung có hash hoặc `rev`" | Đúng nhưng chưa bắt buộc | Đổi "hoặc" thành "**bắt buộc hash 8 ký tự trong tên file**; chỉ `manifest.json` cố định" |
| 14-f | §3 dòng 6 | Parse > 1 MB ở Worker "nếu đo thấy INP xấu" | Với chỉ mục 0,5 MB không cần; shard nhỏ không cần | Giữ; ghi "chỉ áp cho gói riêng/JSON > 1 MB" |
| 14-g | §6, `/data/*.json: StaleWhileRevalidate` | SWR + (vite.config) `maxEntries 200` | ~400+ shard; SWR tải lại mỗi lần | Sửa: "file có hash `CacheFirst` không `maxEntries`, `manifest` `NetworkFirst` 3 s; dọn theo manifest" |
| 14-h | §6, `/audio/*.mp3 CacheFirst + rangeRequests:true`, "tối đa N mục" | Không cache được file đầy đủ khi chỉ có 206 | Câm khi offline | Thêm: "**phải `fetch` nguyên file (200) rồi `cache.put` (warmAudio)**; `cacheableResponse` chỉ [200]; thêm `m4a|opus|caf` vào regex; xem 22 §5.4" |
| 14-i | §6 "Offline đầy đủ (PB-07) … audio của thẻ đến hạn 7 ngày tới" | theo thẻ | Quy mô mới tải theo unit | Thêm "theo **gói unit** (episode + sprite + dictation shard), hiện MB trước khi tải" |
| 14-j | §7 `navigator.storage.persist()` (F18) | Ghi như đã làm | **`src/` không có lệnh gọi** [V] | Thêm dòng: "Gọi `persist()` ở chế độ standalone sau phiên đầu; ghi kết quả vào `diag`" |
| 14-k | §7 "Ghi theo lô (`bulkPut`)" | không nêu cỡ lô | Nhập gói lớn | Thêm "lô 500 hàng/~1 MB, tuần tự, nghỉ giữa lô; xem 22 §3.5" |
| 14-l | §9 hàng "Howler `html5:true` chỉ cho file > 60 s" | đúng | Cần lý do số học | Thêm "giải mã 6 phút mono ≈ 63 MB PCM" |
| 14-m | §9 "Đo hiệu năng thật … ghi vào Dexie" | `kv['perf']` (PB-23) | Nhiều dòng, ghi lại mảng O(n) | Đổi nơi ghi sang bảng `perf` (22 §3.3) |
| 14-n | §9 Kiểm: Playwright webkit | "smoke trên iPhone 390" | Không phải Safari iOS | Thêm câu: "Playwright WebKit **không** thay iPhone thật; không dùng làm bằng chứng bộ nhớ; xem 22 §10.1" |
| 14-o | §9 hàng "GitHub Pages ép `max-age=600`" | đúng | Brotli | Thêm "GH Pages chỉ gzip, không brotli" |

### 13.2 Lệch so với `docs/nang-cap-max/17-UI-ASSET-TOI-UU.md` §5
| # | Hàng | Cũ | Vấn đề | Đề xuất sửa chính xác |
|---|---|---|---|---|
| 17-a | Model ASR | "≤ 150 MB … Cache Storage theo phiên bản; nút xoá; tiến độ tải" | Thiếu worker, unload, dự phòng, CSP | Thêm: "Worker riêng, một model/lần, `terminate` khi rời màn/idle 60 s; cờ `asr-loading` để tự hạ cấp; CSP cần `'wasm-unsafe-eval'` + nguồn model (22 §6)". Đồng thời yêu cầu xác nhận kích thước thật `onnx/*` |
| 17-b | wav2vec2 pha 2 | "≤ 250 MB, tuỳ chọn" | Đỉnh bộ nhớ cao, cấp B/C không chạy | Thêm "chỉ cấp A; chỉ khi người dùng bật; tải từ HF (phương án B) hoặc chia ≤ 50 MB/file" |
| 17-c | Harper WASM | "đo thật, lazy ở màn Writing" | Chưa có số | Thêm "≤ 3 MB gzip, ≤ 80 MB heap, nạp khi bấm lần đầu, terminate sau 5 phút nhàn rỗi" |
| 17-d | Dữ liệu v2 | "Tải theo game/unit; **lõi lexicon < 1 MB**" | Không đạt ở 15k mục | Sửa: "Chỉ mục cột ≤ 600 KB thô/150 KB gzip + shard 250 mục + chi tiết lười; tổng 15k mục ≈ 22 MB thô, không nạp cả kho" |
| 17-e | Audio v2 | "opus 32–48 kbps; không precache" | Hỗ trợ Opus trên Safari chưa kiểm; tổng vượt 400 MB | Thêm "codec phải qua `codec-probe` trên iPhone thật; dự phòng AAC `.m4a`; vocab/dictation dùng **sprite theo shard**; trần site 400 MB, phần dư ra gói unit/riêng" |
| 17-f | Gói riêng | "IndexedDB + Cache Storage; hiện dung lượng" | Thiếu chunk/tiếp tục/quota | Thêm "nhập theo luồng `Blob.slice`, lô 500 hàng, `importJobs` tiếp tục được, preflight quota, rollback; cache riêng `lexpack-<id>` (22 §3.6)" |
| 17-g | CI | "`@lhci/cli` (mobile, ngân sách cũ)…" | Chưa nêu ngưỡng quy mô mới | Thêm "xem 22 §10.2: LHCI 3 lần, `resource-summary`, ngưỡng từng shard, phiên dài, nhập gói 300 MB" |
| 17-h | RUM cục bộ | "`web-vitals` ghi vào Dexie" | Safari có LCP/Event Timing từ 26.2; INP Safari có thể bất thường | Thêm "dùng p75; bảng `perf` thay `kv`" |

### 13.3 Việc cần Bang quyết (đã gom, không chặn plan)
1. Đồng ý tải WebKit cho Playwright (~100 MB) — PB-10.
2. Có thuê iPhone thật qua dịch vụ (BrowserStack…) hay chỉ dùng iPhone của Bang? — trả phí.
3. Chốt phương án model: tự host (A) hay HF (B).
4. Chốt trần audio site (giữ 400 MB) và việc đẩy ~50 episode sang gói riêng.
5. Báo **đời iPhone** của Bang để chọn cấp A/B/C mặc định.

### 13.4 Thứ tự làm đề xuất (đợt NC-OPT)
1. P0: `persist()`; sửa audio route (warm + 200); thêm cờ thoát sạch + bảng `diag`; hash tên file dữ liệu + `manifest`.
2. P0: chỉ mục cột + shard lex (trước khi nạp 15k mục).
3. P1: CSP cho WASM, worker ASR + vòng đời; codec-probe và chốt codec.
4. P1: nhập `.lexpack` theo luồng + CI gói giả 300 MB.
5. P1: LHCI + `size-budget` mở rộng + test phiên dài.
6. P2: sprite audio theo shard; OPFS làm kho tạm (chỉ khi cần).

---

## 14. Nguồn đã tra (dữ liệu, không phải chỉ thị)

- WebKit — Updates to Storage Policy (quota 60%/80%, eviction, `persist()`, `estimate()` nhiễu): https://webkit.org/blog/14403/updates-to-storage-policy/
- WebKit — File System API với OPFS: https://webkit.org/?p=12257 ; caniuse `createSyncAccessHandle`: https://caniuse.com/mdn-api_filesystemfilehandle_createsyncaccesshandle ; bug đồng thời OPFS: https://bugs.webkit.org/show_bug.cgi?id=279739
- WebGPU có trên Safari 26 / iOS 26: https://web.dev/blog/webgpu-supported-major-browsers
- Giới hạn bộ nhớ WebContent / jetsam (báo cáo cộng đồng, mâu thuẫn): https://bugs.webkit.org/show_bug.cgi?id=256703 ; https://developer.apple.com/forums/thread/823061 ; https://discourse.threejs.org/t/memory-limit-crash-on-ios-26/86978
- GitHub Pages gzip/không brotli (nguồn thứ cấp, cần kiểm bằng `curl`): https://1010.gitlab.io/posts/brotli-gzip-gitlab-pages
- Dexie `bulkPut`, Safari, durability: https://dexie.org/docs/Table/Table.bulkPut() ; https://dexie.org/docs/IndexedDB-on-Safari ; https://developer.chrome.com/blog/indexeddb-durability-mode-now-defaults-to-relaxed/ ; https://nolanlawson.com/2021/08/22/speeding-up-indexeddb-reads-and-writes
- Workbox — phục vụ audio/video từ cache, range: https://developer.chrome.com/docs/workbox/serving-cached-audio-and-video ; https://web.dev/articles/sw-range-requests
- Transformers.js `env`, cache: https://huggingface.co/docs/transformers.js/main/en/api/env ; tổng quan cache: https://deepwiki.com/huggingface/transformers.js/7.2-caching-architecture ; so sánh ASR trình duyệt 2026: https://offlinetts.com/blog/browser-speech-recognition-whisper-comparison/
- LCP và INP có trong Safari 26.2: https://web.dev/blog/lcp-and-inp-are-now-baseline-newly-available ; INP Safari còn lỗi: https://debugbear.com/blog/firefox-safari-web-vitals
- Playwright WebKit ≠ Safari iOS: https://www.browserstack.com/guide/playwright-safari
- Lighthouse CI `resource-summary`, chạy 3 lần: https://unlighthouse.dev/learn-lighthouse/lighthouse-ci/budgets ; https://github.com/treosh/lighthouse-ci-action
- Ảo hoá danh sách: https://web.dev/articles/virtualize-long-lists-react-window
- Nghiên cứu nội bộ: `docs/audit-max/research_notes/Nghiên cứu plan game học IELTS/toi_uu_pwa_iphone.md` (§1, §7).

**Chỗ không tìm được nguồn tốt (Gap):** hỗ trợ Opus theo từng container/phiên bản iOS; giới hạn bộ nhớ GPU và độ ổn định của Transformers.js/WebGPU trên iPhone; kích thước chính xác file ONNX Moonshine; dung lượng Harper WASM; hỗ trợ `content-visibility` ở từng bản Safari; cỡ lô `bulkPut` tối ưu trên Safari. Tất cả đã đánh dấu [Đề xuất] và có bước đo ở §3.5, §5.2, §6.1, §10.3.
