#!/usr/bin/env node
/**
 * OPT-6 (`nang-cap-max/22` §5.3): ghép audio vocab thành sprite (250 từ/sprite).
 *
 * Ghép byte các khung MP3 (bỏ ID3v2/ID3v1 và khung Xing/Info), đọc header từng khung để tính
 * offset chính xác. Ra: public/audio/sprites/vocab-NNN.mp3 + public/audio/sprites/vocab.json
 *   { version, sprites: [file...], map: { "audio/vocab/x.uk.mp3": [spriteIdx, startSec, endSec] } }
 * Chỉ ghép các file cùng sample rate + số kênh với sprite đang dựng; lệch thì mở sprite mới.
 *
 * Dùng: node scripts/audio/build-sprites.mjs [--src public/audio/vocab] [--out public/audio/sprites] [--size 250] [--name vocab]
 */
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const arg = (k, d) => {
  const i = argv.indexOf(`--${k}`);
  return i >= 0 ? argv[i + 1] : d;
};
const ROOT = process.cwd();
const SRC = path.resolve(ROOT, arg('src', 'public/audio/vocab'));
const OUT = path.resolve(ROOT, arg('out', 'public/audio/sprites'));
const SIZE = Number(arg('size', '250'));
const NAME = arg('name', 'vocab');
const PUBLIC = path.resolve(ROOT, 'public');
/** Khoảng lặng an toàn giữa 2 từ khi phát clip (giây) — lùi điểm kết thúc để không lấn sang từ sau. */
const END_GUARD = 0.01;

const BITRATES = {
  // [version][layer] → kbps; chỉ cần MPEG1/2/2.5 Layer III
  1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0],
  2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0],
};
const SAMPLE_RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

function stripId3(buf) {
  let start = 0;
  if (buf.length > 10 && buf.toString('latin1', 0, 3) === 'ID3') {
    const size = ((buf[6] & 0x7f) << 21) | ((buf[7] & 0x7f) << 14) | ((buf[8] & 0x7f) << 7) | (buf[9] & 0x7f);
    start = 10 + size + (buf[5] & 0x10 ? 10 : 0);
  }
  let end = buf.length;
  if (end - start > 128 && buf.toString('latin1', end - 128, end - 125) === 'TAG') end -= 128;
  return buf.subarray(start, end);
}

/** Trả danh sách khung { offset, length, samples, sampleRate, channels }. */
function parseFrames(buf) {
  const frames = [];
  let i = 0;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff || (buf[i + 1] & 0xe0) !== 0xe0) {
      i++;
      continue;
    }
    const verBits = (buf[i + 1] >> 3) & 0x03; // 3=MPEG1, 2=MPEG2, 0=MPEG2.5
    const layerBits = (buf[i + 1] >> 1) & 0x03; // 1 = Layer III
    const brIdx = (buf[i + 2] >> 4) & 0x0f;
    const srIdx = (buf[i + 2] >> 2) & 0x03;
    const pad = (buf[i + 2] >> 1) & 0x01;
    const chMode = (buf[i + 3] >> 6) & 0x03;
    if (verBits === 1 || layerBits !== 1 || brIdx === 0 || brIdx === 15 || srIdx === 3) {
      i++;
      continue;
    }
    const isV1 = verBits === 3;
    const kbps = BITRATES[isV1 ? 1 : 2][brIdx];
    const sr = SAMPLE_RATES[verBits][srIdx];
    const samples = isV1 ? 1152 : 576;
    const length = Math.floor(((samples / 8) * kbps * 1000) / sr) + pad;
    if (length < 4 || i + length > buf.length + 1) break;
    frames.push({ offset: i, length, samples, sampleRate: sr, channels: chMode === 3 ? 1 : 2 });
    i += length;
  }
  return frames;
}

function isInfoFrame(buf, f) {
  const slice = buf.toString('latin1', f.offset, Math.min(buf.length, f.offset + 64));
  return slice.includes('Xing') || slice.includes('Info') || slice.includes('VBRI');
}

if (!fs.existsSync(SRC)) {
  console.log(`[sprites] bỏ qua: không thấy ${SRC}`);
  process.exit(0);
}
const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.mp3')).sort();
fs.mkdirSync(OUT, { recursive: true });
for (const old of fs.readdirSync(OUT)) {
  if (old.startsWith(`${NAME}-`) && old.endsWith('.mp3')) fs.unlinkSync(path.join(OUT, old));
}

const sprites = [];
const map = {};
let parts = [];
let cursor = 0;
let fmt = null;
let count = 0;
let skipped = 0;

const flush = () => {
  if (parts.length === 0) return;
  const file = `${NAME}-${String(sprites.length).padStart(3, '0')}.mp3`;
  fs.writeFileSync(path.join(OUT, file), Buffer.concat(parts));
  sprites.push(path.relative(PUBLIC, path.join(OUT, file)).split(path.sep).join('/'));
  parts = [];
  cursor = 0;
  fmt = null;
  count = 0;
};

for (const f of files) {
  const raw = stripId3(fs.readFileSync(path.join(SRC, f)));
  let frames = parseFrames(raw);
  if (frames.length > 0 && isInfoFrame(raw, frames[0])) frames = frames.slice(1);
  if (frames.length === 0) {
    skipped++;
    continue;
  }
  const key = `${frames[0].sampleRate}/${frames[0].channels}`;
  if (fmt !== null && (fmt !== key || count >= SIZE)) flush();
  fmt = key;
  const start = cursor;
  for (const fr of frames) {
    parts.push(raw.subarray(fr.offset, fr.offset + fr.length));
    cursor += fr.samples / fr.sampleRate;
  }
  const rel = path.relative(PUBLIC, path.join(SRC, f)).split(path.sep).join('/');
  map[rel] = [sprites.length, +start.toFixed(4), +Math.max(start, cursor - END_GUARD).toFixed(4)];
  count++;
}
flush();

const manifest = { version: 1, generatedAt: new Date().toISOString(), sprites, map };
fs.writeFileSync(path.join(OUT, `${NAME}.json`), JSON.stringify(manifest));
console.log(`[sprites] ${Object.keys(map).length} file → ${sprites.length} sprite (${skipped} bỏ qua) → ${path.relative(ROOT, OUT)}`);
