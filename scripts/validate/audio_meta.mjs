// Đọc thông tin MP3 không cần thư viện ngoài (D3): thời lượng + sha256 + kiểm toàn vẹn byte/khung.
// Khi có tiêu đề Xing/Info: đối chiếu byte và số khung khai báo với dữ liệu thật (lệch > 10% → lỗi/null).
// Khi không có Xing/Info: duyệt từng khung MPEG thật để tính thời lượng và phát hiện cắt cụt.
import crypto from 'node:crypto';
import fs from 'node:fs';

const BITRATES = {
  // [mpegVersion][layer] -> kbps theo chỉ số 1..14
  1: {
    1: [32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448],
    2: [32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
    3: [32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  },
  2: {
    1: [32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256],
    2: [8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
    3: [8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
  },
};
const SAMPLE_RATES = { 1: [44100, 48000, 32000], 2: [22050, 24000, 16000], 25: [11025, 12000, 8000] };
const MAX_MISMATCH_RATIO = 0.1;

function id3v2Size(buf) {
  if (buf.length >= 10 && buf.toString('latin1', 0, 3) === 'ID3') {
    return 10 + ((buf[6] & 0x7f) << 21) + ((buf[7] & 0x7f) << 14) + ((buf[8] & 0x7f) << 7) + (buf[9] & 0x7f);
  }
  return 0;
}

function id3v1Size(buf, audioStart) {
  if (buf.length - audioStart >= 128 && buf.toString('latin1', buf.length - 128, buf.length - 125) === 'TAG') {
    return 128;
  }
  return 0;
}

function parseFrameHeader(buf, pos) {
  if (pos + 4 > buf.length) return null;
  if (buf[pos] !== 0xff || (buf[pos + 1] & 0xe0) !== 0xe0) return null;
  const verBits = (buf[pos + 1] >> 3) & 3;
  const layerBits = (buf[pos + 1] >> 1) & 3;
  const brIdx = (buf[pos + 2] >> 4) & 15;
  const srIdx = (buf[pos + 2] >> 2) & 3;
  const pad = (buf[pos + 2] >> 1) & 1;
  if (verBits === 1 || layerBits === 0 || brIdx === 0 || brIdx === 15 || srIdx === 3) return null;
  const version = verBits === 3 ? 1 : 2;
  const layer = 4 - layerBits;
  const mpeg = verBits === 3 ? 1 : verBits === 2 ? 2 : 25;
  const bitrateKbps = BITRATES[version][layer][brIdx - 1];
  const sampleRate = SAMPLE_RATES[mpeg][srIdx];
  const samplesPerFrame = layer === 1 ? 384 : layer === 2 || version === 1 ? 1152 : 576;
  const frameLength =
    layer === 1
      ? Math.floor((12 * bitrateKbps * 1000) / sampleRate + pad) * 4
      : Math.floor(((samplesPerFrame / 8) * bitrateKbps * 1000) / sampleRate + pad);
  if (frameLength <= 0) return null;
  const mono = ((buf[pos + 3] >> 6) & 3) === 3;
  const sideInfo = version === 1 ? (mono ? 17 : 32) : mono ? 9 : 17;
  return { version, layer, mpeg, bitrateKbps, sampleRate, samplesPerFrame, frameLength, sideInfo };
}

function walkFrames(buf, startPos, audioEnd) {
  let p = startPos;
  let frames = 0;
  let bytes = 0;
  let durationSec = 0;
  let firstBitrate = null;
  let vbr = false;
  while (p + 4 <= audioEnd) {
    const hdr = parseFrameHeader(buf, p);
    if (!hdr || p + hdr.frameLength > audioEnd) break;
    if (firstBitrate === null) firstBitrate = hdr.bitrateKbps;
    else if (hdr.bitrateKbps !== firstBitrate) vbr = true;
    frames += 1;
    bytes += hdr.frameLength;
    durationSec += hdr.samplesPerFrame / hdr.sampleRate;
    p += hdr.frameLength;
  }
  return { frames, bytes, durationSec, vbr };
}

/** @returns {{durationSec:number, bitrateKbps:number, sampleRate:number, vbr:boolean}|null} */
export function mp3InfoFromBuffer(buf) {
  let pos = id3v2Size(buf);
  const audioEnd = buf.length - id3v1Size(buf, pos);
  if (pos >= audioEnd) return null;

  while (pos + 4 <= audioEnd) {
    const hdr = parseFrameHeader(buf, pos);
    if (hdr && pos + hdr.frameLength <= audioEnd) {
      const audioBytes = audioEnd - pos;
      const tagPos = pos + 4 + hdr.sideInfo;
      const hasXingArea = tagPos + 12 <= pos + hdr.frameLength;
      const tag = hasXingArea ? buf.toString('latin1', tagPos, tagPos + 4) : '';
      if ((tag === 'Xing' || tag === 'Info') && (buf[tagPos + 7] & 1)) {
        const flags = buf[tagPos + 7];
        const declaredFrames = buf.readUInt32BE(tagPos + 8);
        if (declaredFrames === 0) return null;
        const xingBytes =
          (flags & 2) && tagPos + 16 <= pos + hdr.frameLength ? buf.readUInt32BE(tagPos + 12) : null;

        // Đối chiếu dung lượng byte và số khung thật với header Xing/Info (lệch > 10% = cắt cụt hoặc nối hỏng).
        const nextHdr = parseFrameHeader(buf, pos + hdr.frameLength);
        const bytesPerAudioFrame = nextHdr ? nextHdr.frameLength : hdr.frameLength;
        const expectedBytes =
          xingBytes && xingBytes > 0 ? xingBytes : hdr.frameLength + declaredFrames * bytesPerAudioFrame;
        if (Math.abs(audioBytes - expectedBytes) / expectedBytes > MAX_MISMATCH_RATIO) return null;

        const walked = walkFrames(buf, pos + hdr.frameLength, audioEnd);
        if (Math.abs(walked.frames - declaredFrames) / declaredFrames > MAX_MISMATCH_RATIO) return null;
        const walkedTotalBytes = hdr.frameLength + walked.bytes;
        if (Math.abs(audioBytes - walkedTotalBytes) / audioBytes > MAX_MISMATCH_RATIO) return null;

        return {
          durationSec: (declaredFrames * hdr.samplesPerFrame) / hdr.sampleRate,
          bitrateKbps: hdr.bitrateKbps,
          sampleRate: hdr.sampleRate,
          vbr: tag === 'Xing' || walked.vbr,
        };
      }

      const walked = walkFrames(buf, pos, audioEnd);
      if (walked.frames === 0) return null;
      if (Math.abs(audioBytes - walked.bytes) / audioBytes > MAX_MISMATCH_RATIO) return null;
      return {
        durationSec: walked.durationSec,
        bitrateKbps: hdr.bitrateKbps,
        sampleRate: hdr.sampleRate,
        vbr: walked.vbr,
      };
    }
    pos += 1;
  }
  return null;
}

/** @returns {{durationSec:number, bitrateKbps:number, sampleRate:number, vbr:boolean}|null} */
export function mp3Info(file) {
  return mp3InfoFromBuffer(fs.readFileSync(file));
}

const MP4_CONTAINER_BOXES = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl']);
const VALID_M4A_BRANDS = new Set([
  'M4A ',
  'M4B ',
  'mp42',
  'mp41',
  'isom',
  'iso2',
  'iso5',
  'iso6',
  'qt  ',
  'dash',
]);

function readBoxHeader(buf, offset, end) {
  if (offset + 8 > end) return null;
  let size = buf.readUInt32BE(offset);
  const type = buf.toString('latin1', offset + 4, offset + 8);
  let headerSize = 8;

  if (size === 1) {
    if (offset + 16 > end) return null;
    const big = buf.readBigUInt64BE(offset + 8);
    if (big > BigInt(Number.MAX_SAFE_INTEGER)) return null;
    size = Number(big);
    headerSize = 16;
  } else if (size === 0) {
    size = end - offset;
  }

  if (size < headerSize || offset + size > end) return null;
  return { type, size, headerSize, payloadStart: offset + headerSize, boxEnd: offset + size };
}

function parseTimeDurationBox(buf, start, end) {
  if (start + 4 > end) return null;
  const version = buf[start];
  if (version === 0) {
    if (start + 20 > end) return null;
    const timescale = buf.readUInt32BE(start + 12);
    const duration = buf.readUInt32BE(start + 16);
    if (timescale === 0) return null;
    return { timescale, duration, durationSec: duration / timescale };
  }
  if (version === 1) {
    if (start + 32 > end) return null;
    const timescale = buf.readUInt32BE(start + 20);
    const duration = Number(buf.readBigUInt64BE(start + 24));
    if (timescale === 0) return null;
    return { timescale, duration, durationSec: duration / timescale };
  }
  return null;
}

function parseStsdAudio(buf, start, end) {
  // stsd fullbox: 4 bytes version+flags + 4 bytes entryCount + first SampleEntry
  if (start + 16 > end) return null;
  const entryCount = buf.readUInt32BE(start + 4);
  if (entryCount < 1) return null;
  const entryOff = start + 8;
  const entrySize = buf.readUInt32BE(entryOff);
  if (entrySize < 36 || entryOff + entrySize > end) return null;
  const codec = buf.toString('latin1', entryOff + 4, entryOff + 8);
  // AudioSampleEntry: 8 header + 6 reserved + 2 dataRefIdx + 8 reserved + 2 channels + 2 sampleSize + 4 preDefined/reserved + 2 sampleRate(hi)
  const channels = buf.readUInt16BE(entryOff + 24);
  const sampleRate = buf.readUInt16BE(entryOff + 32);
  return { codec, channels, sampleRate };
}

/**
 * Đọc thông tin hộp chứa `.m4a` (ISO BMFF / MP4 AAC) không cần thư viện ngoài (`INV-DATA-02`):
 * - Bắt buộc có hộp `ftyp` hợp lệ (M4A/MP4/isom), `moov` (mvhd/mdhd/stsd) và `mdat` không rỗng.
 * - Kiểm chặt toàn vẹn biên hộp: mọi hộp cấp 1 phải vừa khít chiều dài buffer (phát hiện cắt cụt).
 * @returns {{container:'m4a', codec:string, durationSec:number, bitrateKbps:number, sampleRate:number, vbr:boolean}|null}
 */
export function m4aInfoFromBuffer(buf) {
  if (!buf || buf.length < 16) return null;

  let hasFtyp = false;
  let hasValidBrand = false;
  let hasMoov = false;
  let mdatPayloadBytes = 0;

  let mvhdDurationSec = 0;
  let audioMdhdDurationSec = 0;
  let audioSampleRate = 0;
  let audioCodec = null;
  let hasVbrSamples = false;

  function walkMoov(start, end) {
    let off = start;
    while (off < end) {
      const box = readBoxHeader(buf, off, end);
      if (!box) return false;

      if (box.type === 'mvhd') {
        const parsed = parseTimeDurationBox(buf, box.payloadStart, box.boxEnd);
        if (parsed && parsed.durationSec > 0) {
          mvhdDurationSec = parsed.durationSec;
        }
      } else if (box.type === 'mdhd') {
        const parsed = parseTimeDurationBox(buf, box.payloadStart, box.boxEnd);
        if (parsed && parsed.durationSec > 0 && parsed.timescale >= 8000) {
          audioMdhdDurationSec = parsed.durationSec;
          if (audioSampleRate === 0) audioSampleRate = parsed.timescale;
        }
      } else if (box.type === 'stsd') {
        const stsd = parseStsdAudio(buf, box.payloadStart, box.boxEnd);
        if (stsd) {
          audioCodec = stsd.codec;
          if (stsd.sampleRate > 0) audioSampleRate = stsd.sampleRate;
        }
      } else if (box.type === 'stsz' && box.payloadStart + 12 <= box.boxEnd) {
        const constantSampleSize = buf.readUInt32BE(box.payloadStart + 4);
        if (constantSampleSize === 0) hasVbrSamples = true;
      } else if (MP4_CONTAINER_BOXES.has(box.type)) {
        if (!walkMoov(box.payloadStart, box.boxEnd)) return false;
      }

      off = box.boxEnd;
    }
    return true;
  }

  let off = 0;
  while (off < buf.length) {
    const box = readBoxHeader(buf, off, buf.length);
    if (!box) return null;

    if (box.type === 'ftyp') {
      if (off !== 0 || box.boxEnd - box.payloadStart < 8) return null;
      hasFtyp = true;
      const majorBrand = buf.toString('latin1', box.payloadStart, box.payloadStart + 4);
      if (VALID_M4A_BRANDS.has(majorBrand)) hasValidBrand = true;
      for (let b = box.payloadStart + 8; b + 4 <= box.boxEnd; b += 4) {
        const compat = buf.toString('latin1', b, b + 4);
        if (VALID_M4A_BRANDS.has(compat)) hasValidBrand = true;
      }
    } else if (box.type === 'moov') {
      hasMoov = true;
      if (!walkMoov(box.payloadStart, box.boxEnd)) return null;
    } else if (box.type === 'mdat') {
      mdatPayloadBytes += box.boxEnd - box.payloadStart;
    }

    off = box.boxEnd;
  }

  if (!hasFtyp || !hasValidBrand || !hasMoov || mdatPayloadBytes <= 0) return null;

  const durationSec = mvhdDurationSec > 0 ? mvhdDurationSec : audioMdhdDurationSec;
  if (!Number.isFinite(durationSec) || durationSec <= 0) return null;

  const bitrateKbps = Math.round((mdatPayloadBytes * 8) / (durationSec * 1000));
  return {
    container: 'm4a',
    codec: audioCodec === 'mp4a' ? 'aac' : (audioCodec ?? 'aac'),
    durationSec,
    bitrateKbps,
    sampleRate: audioSampleRate || 24000,
    vbr: hasVbrSamples,
  };
}

/** @returns {{container:'m4a', codec:string, durationSec:number, bitrateKbps:number, sampleRate:number, vbr:boolean}|null} */
export function m4aInfo(file) {
  return m4aInfoFromBuffer(fs.readFileSync(file));
}

/**
 * Tự động nhận diện & đọc metadata cho cả `.m4a` (ISO BMFF `ftyp`) và `.mp3` (`INV-DATA-02`).
 */
export function audioInfoFromBuffer(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf.toString('latin1', 4, 8) === 'ftyp') {
    return m4aInfoFromBuffer(buf);
  }
  const mp3 = mp3InfoFromBuffer(buf);
  return mp3 ? { container: 'mp3', codec: 'mp3', ...mp3 } : null;
}

export function audioInfo(file) {
  return audioInfoFromBuffer(fs.readFileSync(file));
}

export function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
