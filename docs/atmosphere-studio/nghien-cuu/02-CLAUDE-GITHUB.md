# 02 — Nghiên cứu GitHub cho Atmosphere Studio (kênh Claude + `gh` CLI)

> Ngày tra: 2026-11-27. Nguồn: `gh search repos/code/issues` + đọc README / file nguồn qua `gh api`. Chỉ đọc, không star/fork/comment.
> Số sao và ngày "push gần nhất" lấy tại thời điểm tra. Không có thiết bị iOS trong kênh này — mọi kết luận về iOS là **từ issue và mã nguồn người khác**, chưa tự kiểm trên máy thật.

## Tóm tắt 1 phút

1. **Moodist (MIT, ~4k sao)** đã giải đúng bài toán của ta trên iOS: `navigator.audioSession.type = 'playback'` (iOS 17+) để WebAudio kêu khi gạt nút im lặng và khi khoá màn hình, kèm một thẻ `<audio>` "chủ" để có điều khiển ở màn hình khoá qua Media Session.
2. Chính tác giả Moodist xác nhận: **phát vòng lặp bằng HTML5 `<audio>` có khoảng lặng nhỏ giữa các vòng** — đúng điểm yếu của thiết kế "2 `<audio>` → MediaElementSource" nếu trông vào `loop` gốc. Phải tự crossfade chồng mép, hoặc chuyển sang `AudioBufferSourceNode`.
3. iOS có trạng thái `AudioContext.state === 'interrupted'` (cuộc gọi, Siri, chuyển app); chỉ kiểm `'suspended'` thì **âm thanh chết đến khi tải lại trang**.
4. Tiếng ồn hồng/nâu: công thức Paul Kellet trong `noise.js` (MIT) dùng được, nhưng bản gốc chạy trên `ScriptProcessorNode` đã lỗi thời → chuyển sang AudioWorklet hoặc buffer dựng sẵn.
5. Binaural/isochronic: Moodist làm chỉ với vài node gốc (2 Oscillator + 2 StereoPanner; hoặc Oscillator + LFO vuông điều chế gain) — không cần thư viện.

---

## Phát hiện

### F1. Moodist — bộ trộn âm thanh nền, đã qua bài iOS
- Repo: https://github.com/remvze/moodist — 3 972 sao — push 2026-09-27 — **MIT**
- Stack (`package.json`): Astro + React 19 + **howler 2.2.4** + zustand + `@vite-pwa/astro`. Gần với stack của IceElse (React + Howler + PWA).
- Đọc `src/hooks/use-sound.ts`:
  - Mỗi âm một `Howl({src, html5, preload})`; tham số `html5` mặc định `false` (tức đi đường WebAudio, giải mã cả file vào bộ nhớ → lặp liền mạch).
  - Ngay sau khi tạo: `if (window.navigator.audioSession) window.navigator.audioSession.type = 'playback'`.
  - Fade 250 ms khi đổi âm lượng; có chế độ "oscillate" (âm lượng dao động chu kỳ 10 s, đáy 0.4, cập nhật mỗi 50 ms bằng `setInterval`) để tiếng nền bớt đều; dùng `transitionToken` tăng dần để huỷ các fade cũ khi người dùng bấm liên tiếp.
- Đọc `src/components/media-controls/media-session-track.tsx`: một thẻ `<audio>` chủ được `play()` khi bắt đầu, rồi mới đặt `navigator.mediaSession.metadata`, `playbackState`, và `setActionHandler('play'|'pause')`. Riêng Safari: khi dừng phải gọi `.load()` thay vì `.pause()`, "nếu không thì không phát lại được qua điều khiển media session" (chú thích trong mã).
- Tiếng ồn trắng/hồng/nâu của Moodist là **file `.wav` thu sẵn** (`src/data/sounds/noise.tsx`), không tổng hợp.
- **Pattern tái dùng (MIT, chép được có ghi nguồn):** đặt `audioSession.type='playback'` có kiểm tra tồn tại; thẻ `<audio>` chủ + Media Session; token huỷ fade; dao động âm lượng chậm.
- **Bẫy đã có issue:**
  - Khoá màn hình là tắt tiếng trên iOS Safari: https://github.com/remvze/moodist/issues/81 (đóng 2025-11-25). Tác giả: *"I've tried using HTML5 audio... but it results in a small pause between loops, which becomes really annoying with shorter audio files"*; kết: "fixed for iOS 17+".
  - Phát nền iOS: https://github.com/remvze/moodist/issues/58 (đóng 2025-11-25) — "AudioContext isn't fully supported on iOS and stops working when running in the background", sau đó sửa cho iOS 17+.
  - Không có tiếng khi gạt nút im lặng / AirPlay: https://github.com/remvze/moodist/issues/4 (đóng 2025-11-25).
  - File âm thanh hỏng đường dẫn khi host dưới subpath: https://github.com/remvze/moodist/issues/118 (mở, 2026-11-21) → nhớ khi phục vụ `.m4a` từ R2/Pages.
  - Người dùng vẫn xin app iOS/Android riêng: https://github.com/remvze/moodist/issues/80 (mở).

### F2. Howler.js — các bẫy iOS đã được ghi nhận nhiều năm
- Repo: https://github.com/goldfire/howler.js — 25 465 sao — push 2025-11-23 (ít bảo trì) — **MIT**
- **Bẫy đã có issue:**
  - Nút im lặng iOS tắt WebAudio nhưng không tắt HTML5 audio: https://github.com/goldfire/howler.js/issues/1436 (mở, 10 bình luận, cập nhật 2025-09-26). Cách vòng người dùng nêu: ép `html5: true`, hoặc thư viện `swevans/unmute`. Cùng chủ đề: https://github.com/goldfire/howler.js/issues/753
  - Về từ nền không còn tiếng trên iOS: https://github.com/goldfire/howler.js/issues/1753 (mở, 2025-07-14). Cách sửa người dùng báo chạy được: nghe `statechange` trên `Howler.ctx`, nếu khác `'running'` thì `resume()`. Bình luận nêu Safari có trạng thái riêng `"interrupted"`.
  - `autoSuspend` làm mất tiếng sau khi về app (PWA trên màn hình chính): https://github.com/goldfire/howler.js/issues/1234 (mở) → đặt `Howler.autoSuspend = false` **trước** khi dùng Howler.
  - `_autoResume` ném lỗi khi Siri đang chạy: https://github.com/goldfire/howler.js/issues/1559 (mở).
  - Lặp không liền mạch: https://github.com/goldfire/howler.js/issues/360 (22 bình luận) và https://github.com/goldfire/howler.js/issues/39 — kết luận trong luồng: dùng WebAudio với `loopStart`/`loopEnd` (qua sprite trong Howler); file nén (mp3) có đệm đầu/cuối nên dù thế vẫn có thể còn tiếng "tách".
  - "HTML5 Audio pool exhausted" trên Safari: https://github.com/goldfire/howler.js/issues/1110 (mở, 49 bình luận, cập nhật 2026-02-13) → không tạo/huỷ thẻ `<audio>` liên tục; giữ đúng 2 thẻ và đổi `src`.
  - Phát ngẫu nhiên dừng trên iOS: https://github.com/goldfire/howler.js/issues/862
- **Pattern tái dùng:** vì app đã có Howler, BGM lặp có thể dùng Howler đường WebAudio + sprite để đặt điểm lặp, thay vì tự dựng `MediaElementAudioSourceNode`.

### F3. Chuẩn: trạng thái `interrupted` và Audio Session
- https://github.com/WebAudio/web-audio-api/issues/2392 — "Support 'interrupted' state in AudioContext" (đóng 2025-05-12): trong lúc bị gián đoạn (cuộc gọi…), **mọi `resume()` đều bị từ chối**; chuyển trạng thái: running → interrupted → running (nếu được phép) hoặc → suspended.
- https://github.com/WebKit/standards-positions/issues/410 (mở, 2026-11-23) và https://github.com/mozilla/standards-positions/issues/1083 (đóng 2026-11-18) — vẫn đang được các trình duyệt bàn.
- https://github.com/w3c/audio-session/issues/10 — "Does media session work with WebAudio?" (đóng 2024-10-14): WebAudio **không tự chiếm audio focus**; hướng giải là Audio Session API với `type = "playback"`.
- https://github.com/w3c/audio-session/issues/5 (mở) — chưa gắn được AudioSession riêng cho từng thẻ/Context: cài đặt là **toàn trang**. Hệ quả: đặt `'playback'` thì cả hiệu ứng âm thanh UI của IceElse cũng đổi hành vi (kêu cả khi gạt im lặng, ngắt nhạc app khác).
- Ví dụ thực tế cùng lỗi (2026-11-25): https://github.com/SilasSch/kritzelschlacht/issues/63 — chỉ kiểm `'suspended'` nên tiếng chết sau khi khoá màn hình; cách sửa: coi mọi trạng thái khác `'running'`/`'closed'` là cần `resume()`, gọi lại khi `visibilitychange`, và chờ promise `resume()` xong mới phát.
- **Pattern tái dùng:** một hàm `ensureRunning()` duy nhất: `if (ctx.state !== 'running' && ctx.state !== 'closed') await ctx.resume()`; gọi ở cử chỉ người dùng, `visibilitychange`, `statechange`. `resume()` thất bại trong lúc interrupted là bình thường → thử lại ở sự kiện kế tiếp, không báo lỗi.

### F4. Tổng hợp tiếng ồn trắng / hồng / nâu
- https://github.com/zacharydenton/noise.js — 115 sao — push 2017-10-28 — **MIT**. Đọc `noise.js`:
  - Trắng: `Math.random()*2-1`.
  - Hồng: lọc Paul Kellet 7 biến trạng thái (`b0 = 0.99886*b0 + white*0.0555179; … b6 = white*0.115926`), nhân `0.11` bù độ lớn.
  - Nâu: `out = (lastOut + 0.02*white)/1.02`, nhân `3.5` bù độ lớn.
  - Toàn bộ chạy trong `createScriptProcessor(4096,1,1)`.
- https://github.com/girapet/noiseworklet — 4 sao — push 2020-12-28 — **MIT**: cùng ý nhưng trong `AudioWorkletProcessor` (`js/noise-processor.js`); chỉ thấy cây thư mục, chưa đọc mã.
- **Pattern tái dùng (MIT):** giữ các hệ số Kellet; đổi vỏ chạy. Hai lựa chọn: (a) AudioWorklet sinh liên tục; (b) dựng sẵn một `AudioBuffer` dài (ví dụ 10–30 s) rồi `AudioBufferSourceNode.loop = true` — đơn giản hơn, không cần file worklet riêng, rẻ CPU trên điện thoại.
- **Bẫy:** `ScriptProcessorNode` đã bị chuẩn đánh dấu lỗi thời và chạy trên luồng chính (giật UI thì rè tiếng). Với phương án (b), buffer lặp của tiếng ồn hồng/nâu có **bước nhảy ở mối nối** vì bộ lọc có trạng thái → phải crossfade đoạn đầu/cuối buffer khi dựng. (Hai ý này là suy luận kỹ thuật, không lấy từ issue.)

### F5. Binaural và isochronic bằng node gốc
- Nguồn: Moodist (MIT), `src/components/modals/binaural/binaural.tsx` và `.../isochronic/isochronic.tsx`.
  - **Binaural:** 2 `OscillatorNode` (tần số trái/phải tính từ tần số nền ± nửa tần số phách) → mỗi cái qua `StereoPannerNode` (`pan = -1` / `+1`) → 1 `GainNode` → `destination`. Đổi tần số bằng gán `frequency.value`.
  - **Isochronic:** 1 Oscillator nền → `beatGain` (gain khởi đầu 0) → gain tổng; 1 Oscillator điều chế `type='square'` tần số = tần số phách → `modulatorGain(0.5)` → nối vào `beatGain.gain` (bật/tắt theo nhịp).
  - Mỗi modal tự `new AudioContext()` và `close()` khi đóng.
- **Pattern tái dùng:** đúng sơ đồ node trên.
- **Bẫy:** (1) Moodist tạo `AudioContext` riêng cho từng tính năng — trên iOS mỗi context phải mở khoá bằng cử chỉ riêng và số context có hạn; ta nên dùng **một context chung** cho BGM + tiếng ồn + phách. (2) Gán `frequency.value` trực tiếp và sóng vuông bật/tắt gain dễ gây tiếng "tách"; dùng `setTargetAtTime`/ramp ngắn. (3) Binaural vô nghĩa khi không đeo tai nghe hoặc loa mono → cần ghi chú trong UI. (Ba ý này là nhận định của tôi khi đọc mã, không phải từ issue.)

### F6. Lặp liền mạch và crossfade
- https://github.com/regosen/Gapless-5 — 173 sao — push 2026-05-14 — **MIT**. README nêu thẳng: *HTML5 Audio "the last chunk of audio gets cut off, making gapless transitions impossible"*; WebAudio thì "can't play a file until it's fully loaded". Giải pháp của họ: bắt đầu bằng HTML5 Audio, **chuyển sang WebAudio khi tải xong**; có sẵn crossfade. Trang demo liệt kê "Woodhelm — a live ambience mixing website" dùng thư viện này.
- Khớp với lời tác giả Moodist ở issue #81 (F1) và Howler #360/#39 (F2).
- **Pattern tái dùng:** BGM `.m4a` vài phút: giải mã bằng `decodeAudioData` → `AudioBufferSourceNode` lặp là liền mạch nhất, đổi lại tốn RAM (PCM chưa nén: khoảng 10 MB mỗi phút stereo 44.1 kHz — ước tính của tôi). Nếu giữ thiết kế 2 `<audio>`: không dùng `loop`, mà khi còn N giây thì phát thẻ thứ hai từ đầu và crossfade hai GainNode.
- **Bẫy:** crossfade bằng timer JS khi tab ở nền bị bóp nhịp; lên lịch bằng `linearRampToValueAtTime` theo `ctx.currentTime` thay vì `setInterval`.
- Ghi chú: `gh search code "createMediaElementSource crossfade …"` không trả kết quả; tìm issue theo tiêu đề "createMediaElementSource iOS/Safari" cũng trống. Tức **chưa tìm được tiền lệ công khai** cho đúng tổ hợp "2 `<audio>` → MediaElementSource → Gain crossfade trên iOS" — đây là phần rủi ro nhất, cần thử trên máy thật trước khi chốt.

### F7. Hạt nền canvas
- https://github.com/tsparticles/tsparticles — 9 135 sao — push 2026-11-27 — **MIT**: đầy đủ, có gói React, nhưng nặng so với nhu cầu "vài chục hạt trôi".
- https://github.com/catdad/canvas-confetti — 12 876 sao — push 2025-10-25 — **ISC**: mẫu tốt về vẽ trên canvas riêng/worker và tôn trọng `prefers-reduced-motion` (tuỳ chọn `disableForReducedMotion`).
- https://github.com/hustcc/canvas-nest.js — 4 330 sao — push 2025-05-08 — MIT: mẫu hạt + đường nối tối giản.
- **Pattern tái dùng:** tự viết một canvas 2D nhỏ (ít hạt, `requestAnimationFrame`, dừng khi `document.hidden`, tắt khi `prefers-reduced-motion`). Chưa đọc sâu mã ba repo này — đánh giá dựa trên mô tả và hiểu biết chung.

### F8. Sản phẩm tham chiếu khác
- https://github.com/rafaelmardojai/blanket — 2 251 sao — push 2026-11-14 — **GPL-3.0** (app GTK): chỉ tham khảo danh mục âm thanh và UX preset.
- https://github.com/codybrom/Blankie — 412 sao — push 2026-11-25 — MIT (Swift, iOS/Mac): tham khảo UX trộn lớp + preset.
- https://github.com/bluedaniel/Kakapo-app — 389 sao — push 2026-11-26 — **GPL-3.0**.
- https://github.com/magenta/lofi-player — 681 sao — push 2026-11-10 — Apache-2.0: phòng ảo lo-fi tương tác, tham khảo ý "chủ đề hình ảnh gắn với âm thanh".
- https://github.com/swevans/unmute — 155 sao — push 2024-05-01 — MIT; https://github.com/feross/unmute-ios-audio — 123 sao — push 2022-03-07 — MIT: mẹo cũ (phát một thẻ `<audio>` im lặng để kéo WebAudio sang kênh media) cho iOS < 17, nơi chưa có `navigator.audioSession`.

---

## Điều nên ĐỔI trong thiết kế

| # | Thay đổi | Căn cứ |
|---|---|---|
| 1 | Đặt `navigator.audioSession.type = 'playback'` (có kiểm tồn tại) khi người dùng bật Atmosphere; ghi rõ mức hỗ trợ: iOS 17+; iOS cũ hơn dùng mẹo thẻ `<audio>` im lặng hoặc chấp nhận hạn chế | F1, F3, F8 |
| 2 | Cân nhắc lại phạm vi `'playback'`: nó áp cho cả trang → hiệu ứng UI cũng kêu khi gạt im lặng. Chỉ bật khi Atmosphere đang phát, trả về `'auto'`/`'ambient'` khi tắt | F3 (audio-session #5) |
| 3 | Không dựa vào `<audio loop>` cho BGM. Hoặc tự crossfade chồng mép giữa 2 thẻ, hoặc dùng buffer đã giải mã (qua Howler WebAudio + sprite, hoặc `AudioBufferSourceNode`) | F1 (#81), F2 (#360), F6 |
| 4 | Một `AudioContext` dùng chung; hàm `ensureRunning()` xử lý cả `'interrupted'`; nghe `statechange` + `visibilitychange`; `Howler.autoSuspend = false` | F2 (#1753, #1234), F3 |
| 5 | Thêm thẻ `<audio>` chủ + Media Session để có nút phát/dừng ở màn hình khoá; Safari dừng bằng `.load()` | F1 |
| 6 | Tiếng ồn: hệ số Kellet, chạy bằng buffer dựng sẵn có crossfade mối nối (hoặc AudioWorklet) — không dùng ScriptProcessor | F4 |
| 7 | Binaural/isochronic theo sơ đồ node của Moodist, dùng ramp thay vì gán thẳng, có nhắc "cần tai nghe" | F5 |
| 8 | Giữ đúng 2 thẻ `<audio>` suốt vòng đời, đổi `src` thay vì tạo mới | F2 (#1110) |
| 9 | Hạt nền tự viết, không kéo tsparticles | F7 |
| 10 | **Thử máy thật iOS trước khi chốt** đường `MediaElementAudioSourceNode` — không tìm được tiền lệ công khai | F6 |

## Ghi chú giấy phép

- **MIT / ISC / Apache-2.0 — được chép/sửa, giữ thông báo bản quyền:** Moodist (mã), Howler, noise.js, noiseworklet, Gapless-5, tsparticles, canvas-confetti, canvas-nest.js, unmute, unmute-ios-audio, lofi-player, Blankie.
- **GPL-3.0 — KHÔNG chép mã vào app** (chỉ học pattern/UX): Blanket, Kakapo-app.
- **File âm thanh là chuyện riêng với giấy phép mã.** Moodist có issue mở hỏi nguồn gốc file âm thanh: https://github.com/remvze/moodist/issues/113 (2026-10-03) và một file mưa lẫn giai điệu nền: https://github.com/remvze/moodist/issues/94 → **không lấy file âm thanh từ Moodist**; BGM/ambience của IceElse phải có nguồn và giấy phép rõ ràng riêng.
- Hệ số lọc tiếng ồn hồng của Paul Kellet là công thức phổ biến công khai; bản cài đặt tham chiếu ở đây (noise.js) là MIT.
