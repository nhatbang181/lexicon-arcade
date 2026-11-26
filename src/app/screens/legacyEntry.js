// Điểm vào duy nhất của kho V1/V2 (Legacy). CSS legacy (Tailwind lần 2, image-rendering: pixelated)
// chỉ được nạp khi chunk này được import, tức là khi người dùng mở #/legacy (X4).
// Giữ file .js + .d.ts để `tsc --noEmit` tôn trọng exclude `src/legacy` theo SR-06 mà không đụng src/legacy/**.
import '../../legacy/index.css';
export { default } from '../../legacy/App';
