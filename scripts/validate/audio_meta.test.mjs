import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  audioInfoFromBuffer,
  m4aInfo,
  m4aInfoFromBuffer,
  mp3Info,
  mp3InfoFromBuffer,
} from './audio_meta.mjs';

const ROOT = process.cwd();
const VOCAB_SAMPLE = path.join(ROOT, 'public/audio/vocab/abandon.uk.mp3');
const LISTENING_SAMPLE = path.join(ROOT, 'public/audio/listening/p1_001.mp3');
const REAL_VAULT_M4A_SAMPLE = 'D:/English-vault/04_dist_shards/audio/dictation/dict2_0001.m4a';

function makeIsoBox(type, payload) {
  const buf = Buffer.alloc(8 + payload.length);
  buf.writeUInt32BE(buf.length, 0);
  buf.write(type, 4, 'latin1');
  payload.copy(buf, 8);
  return buf;
}

/** Tạo buffer `.m4a` ISO BMFF AAC hợp lệ phục vụ unit test không phụ thuộc file ngoài repo. */
function buildSyntheticM4a({
  majorBrand = 'M4A ',
  timescale = 1000,
  duration = 2500,
  sampleRate = 24000,
  mdatBytes = 15000,
  includeMdat = true,
} = {}) {
  const ftypPayload = Buffer.alloc(16);
  ftypPayload.write(majorBrand, 0, 'latin1');
  ftypPayload.writeUInt32BE(0, 4);
  ftypPayload.write('isom', 8, 'latin1');
  ftypPayload.write('mp42', 12, 'latin1');
  const ftyp = makeIsoBox('ftyp', ftypPayload);

  // mvhd v0 (100 bytes payload)
  const mvhdPayload = Buffer.alloc(100, 0);
  mvhdPayload.writeUInt32BE(timescale, 12);
  mvhdPayload.writeUInt32BE(duration, 16);
  const mvhd = makeIsoBox('mvhd', mvhdPayload);

  // mdhd v0 (24 bytes payload)
  const mdhdPayload = Buffer.alloc(24, 0);
  mdhdPayload.writeUInt32BE(sampleRate, 12);
  mdhdPayload.writeUInt32BE(Math.round((duration / timescale) * sampleRate), 16);
  const mdhd = makeIsoBox('mdhd', mdhdPayload);

  // stsd with mp4a AudioSampleEntry
  const entry = Buffer.alloc(36, 0);
  entry.writeUInt32BE(36, 0);
  entry.write('mp4a', 4, 'latin1');
  entry.writeUInt16BE(1, 24); // mono
  entry.writeUInt16BE(sampleRate, 32);
  const stsdHeader = Buffer.alloc(8, 0);
  stsdHeader.writeUInt32BE(1, 4);
  const stsd = makeIsoBox('stsd', Buffer.concat([stsdHeader, entry]));

  const stbl = makeIsoBox('stbl', stsd);
  const minf = makeIsoBox('minf', stbl);
  const mdia = makeIsoBox('mdia', Buffer.concat([mdhd, minf]));
  const trak = makeIsoBox('trak', mdia);
  const moov = makeIsoBox('moov', Buffer.concat([mvhd, trak]));

  const boxes = [ftyp, moov];
  if (includeMdat) {
    boxes.push(makeIsoBox('mdat', Buffer.alloc(mdatBytes, 0x21)));
  }
  return Buffer.concat(boxes);
}

/** Tạo buffer MP3 MPEG-2 Layer 3 (64 kbps, 24 kHz, 192 B/khung, 576 mẫu/khung) có hoặc không có header Info. */
function buildSyntheticMp3({ declaredFrames, actualAudioFrames, withInfo = true, includeBytesField = false }) {
  const frameLen = 192; // floor(72 * 64000 / 24000)
  // Header: sync 0xFFE, MPEG2 (verBits=2 -> 0x10), Layer3 (layerBits=1 -> 0x02), no CRC (1) => 0xF3
  // Byte 2: bitrate idx 8 (64 kbps -> 0x80), sr idx 1 (24000 Hz -> 0x04), pad 0 => 0x84
  // Byte 3: mono (3 << 6 = 0xC0) => sideInfo = 9
  const makeFrame = () => {
    const f = Buffer.alloc(frameLen, 0);
    f[0] = 0xff;
    f[1] = 0xf3;
    f[2] = 0x84;
    f[3] = 0xc0;
    return f;
  };
  const parts = [];
  if (withInfo) {
    const infoFrame = makeFrame();
    const tagPos = 4 + 9;
    infoFrame.write('Info', tagPos, 'latin1');
    infoFrame[tagPos + 7] = includeBytesField ? 0x03 : 0x01;
    infoFrame.writeUInt32BE(declaredFrames, tagPos + 8);
    if (includeBytesField) {
      infoFrame.writeUInt32BE((declaredFrames + 1) * frameLen, tagPos + 12);
    }
    parts.push(infoFrame);
  }
  for (let i = 0; i < actualAudioFrames; i++) parts.push(makeFrame());
  return Buffer.concat(parts);
}

describe('audio_meta (D3)', () => {
  it('đọc đúng file MP3 thật hợp lệ (vocab + listening)', () => {
    const vocab = mp3Info(VOCAB_SAMPLE);
    expect(vocab).not.toBeNull();
    expect(vocab.durationSec).toBeCloseTo(0.672, 2);

    const listening = mp3Info(LISTENING_SAMPLE);
    expect(listening).not.toBeNull();
    expect(listening.durationSec).toBeCloseTo(255.456, 1);
  });

  it('bắt lỗi file MP3 thật bị cắt cụt (1/2 listening, 1/4 vocab)', () => {
    const listeningBuf = fs.readFileSync(LISTENING_SAMPLE);
    expect(mp3InfoFromBuffer(listeningBuf.subarray(0, Math.floor(listeningBuf.length / 2)))).toBeNull();

    const vocabBuf = fs.readFileSync(VOCAB_SAMPLE);
    expect(mp3InfoFromBuffer(vocabBuf.subarray(0, Math.floor(vocabBuf.length / 4)))).toBeNull();
  });

  it('bắt lỗi file MP3 bị nối lặp bất thường (6× vocab)', () => {
    const vocabBuf = fs.readFileSync(VOCAB_SAMPLE);
    const repeated = Buffer.concat(Array.from({ length: 6 }, () => vocabBuf));
    expect(mp3InfoFromBuffer(repeated)).toBeNull();
  });

  it('bắt lỗi buffer MP3 có Info nhưng không có trường bytes khi cắt cụt > 10%', () => {
    const intact = buildSyntheticMp3({ declaredFrames: 20, actualAudioFrames: 20, withInfo: true, includeBytesField: false });
    const ok = mp3InfoFromBuffer(intact);
    expect(ok).not.toBeNull();
    expect(ok.durationSec).toBeCloseTo((20 * 576) / 24000, 4);

    // Cắt còn 15/20 khung (thiếu 25% > 10%)
    const truncated = buildSyntheticMp3({ declaredFrames: 20, actualAudioFrames: 15, withInfo: true, includeBytesField: false });
    expect(mp3InfoFromBuffer(truncated)).toBeNull();
  });

  it('đọc đúng CBR không có Xing/Info và bắt lỗi khi có rác cắt cụt ở cuối', () => {
    const cbr = buildSyntheticMp3({ declaredFrames: 10, actualAudioFrames: 10, withInfo: false });
    const ok = mp3InfoFromBuffer(cbr);
    expect(ok).not.toBeNull();
    expect(ok.durationSec).toBeCloseTo((10 * 576) / 24000, 4);

    // Gắn thêm 500 byte rác cuối (> 10% dung lượng)
    const corrupted = Buffer.concat([cbr, Buffer.alloc(500, 0xaa)]);
    expect(mp3InfoFromBuffer(corrupted)).toBeNull();
  });

  it('INV-DATA-02: đọc đúng hộp chứa .m4a (ftyp/moov/mvhd/stsd/mdat) và auto-dispatch qua audioInfoFromBuffer', () => {
    const validM4a = buildSyntheticM4a({ duration: 2500, timescale: 1000, sampleRate: 24000, mdatBytes: 15000 });
    const info = m4aInfoFromBuffer(validM4a);
    expect(info).not.toBeNull();
    expect(info.container).toBe('m4a');
    expect(info.codec).toBe('aac');
    expect(info.durationSec).toBeCloseTo(2.5, 2);
    expect(info.sampleRate).toBe(24000);
    expect(info.bitrateKbps).toBe(48);

    // Auto-dispatch cả M4A lẫn MP3
    expect(audioInfoFromBuffer(validM4a)?.container).toBe('m4a');
    expect(audioInfoFromBuffer(fs.readFileSync(VOCAB_SAMPLE))?.container).toBe('mp3');

    if (fs.existsSync(REAL_VAULT_M4A_SAMPLE)) {
      const realInfo = m4aInfo(REAL_VAULT_M4A_SAMPLE);
      expect(realInfo).not.toBeNull();
      expect(realInfo.durationSec).toBeGreaterThan(0.4);
      expect(realInfo.codec).toBe('aac');
    }
  });

  it('INV-DATA-02: từ chối file .m4a bị cắt cụt, thiếu ftyp, thiếu mdat hoặc thời lượng = 0', () => {
    const validM4a = buildSyntheticM4a();
    // Cắt cụt 1/2 file
    expect(m4aInfoFromBuffer(validM4a.subarray(0, Math.floor(validM4a.length / 2)))).toBeNull();
    // Thiếu mdat
    expect(m4aInfoFromBuffer(buildSyntheticM4a({ includeMdat: false }))).toBeNull();
    // Thời lượng = 0
    expect(m4aInfoFromBuffer(buildSyntheticM4a({ duration: 0 }))).toBeNull();
    // Sai brand ftyp
    expect(m4aInfoFromBuffer(buildSyntheticM4a({ majorBrand: 'XXXX' }))).not.toBeNull(); // vẫn có isom trong compat
    const noFtyp = Buffer.from('not-an-mp4-container-at-all-bytes');
    expect(m4aInfoFromBuffer(noFtyp)).toBeNull();
  });
});
