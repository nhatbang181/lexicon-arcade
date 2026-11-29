#!/usr/bin/env node
/**
 * OPT-1: công cụ gói `.lexpack` dạng luồng (NDJSON, gzip).
 *
 *   node scripts/vault/lexpack-ndjson.mjs convert <vao.lexpack|.json|.json.gz> <ra.lexpack>
 *     Đổi gói JSON một khối kiểu cũ sang NDJSON gzip (nhập theo luồng, tiếp tục được).
 *   node scripts/vault/lexpack-ndjson.mjs fake <ra.lexpack> <MB>
 *     Tạo gói giả cỡ ~MB (chưa nén) để thử cổng OPT-1 (300 MB, đỉnh heap ≤ 150 MB).
 */
import { createWriteStream, readFileSync } from 'node:fs';
import { createGzip, gunzipSync } from 'node:zlib';
import { once } from 'node:events';

async function writeLines(out, iter) {
  const gz = createGzip({ level: 6 });
  const file = createWriteStream(out);
  gz.pipe(file);
  for (const row of iter) {
    if (!gz.write(JSON.stringify(row) + '\n')) await once(gz, 'drain');
  }
  gz.end();
  await once(file, 'finish');
}

function* convertRows(pack) {
  yield {
    t: 'header',
    format: 'lexpack-ndjson',
    ...(pack.id ? { id: pack.id } : {}),
    ...(pack.name ? { name: pack.name } : {}),
    version: pack.version ?? '1.0',
    ...(pack.provenanceTier ? { provenanceTier: pack.provenanceTier } : {}),
  };
  if (pack.index) yield { t: 'index', data: pack.index };
  for (const [id, entry] of Object.entries(pack.shards ?? {})) {
    const wrapped = entry && typeof entry === 'object' && !Array.isArray(entry) && 'payload' in entry;
    yield wrapped
      ? { t: 'shard', id, ...(entry.domain ? { domain: entry.domain } : {}), payload: entry.payload, ...(entry.sha256 ? { sha256: entry.sha256 } : {}) }
      : { t: 'shard', id, payload: entry };
  }
  for (const set of pack.examSets ?? []) yield { t: 'exam', data: set };
}

function* fakeRows(mb) {
  yield { t: 'header', format: 'lexpack-ndjson', id: `fake-${mb}mb`, name: `Gói giả ${mb} MB`, version: '1', provenanceTier: 'BYOD' };
  const target = mb * 1024 * 1024;
  let bytes = 0;
  let i = 0;
  while (bytes < target) {
    const payload = Array.from({ length: 250 }, (_, k) => ({
      id: `w${i}-${k}`,
      hw: `headword${i}_${k}`,
      def: 'lorem ipsum dolor sit amet consectetur adipiscing elit '.repeat(4),
    }));
    const row = { t: 'shard', id: `lex-shard-${String(i).padStart(5, '0')}`, payload };
    bytes += JSON.stringify(row).length + 1;
    i++;
    yield row;
  }
}

const [cmd, a, b] = process.argv.slice(2);
if (cmd === 'convert' && a && b) {
  let buf = readFileSync(a);
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf);
  await writeLines(b, convertRows(JSON.parse(buf.toString('utf8'))));
  console.log(`OK ${b}`);
} else if (cmd === 'fake' && a && b) {
  await writeLines(a, fakeRows(Number(b)));
  console.log(`OK ${a}`);
} else {
  console.error('Dùng: convert <vao> <ra> | fake <ra> <MB>');
  process.exit(2);
}
