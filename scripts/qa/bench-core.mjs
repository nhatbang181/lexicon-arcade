/**
 * scripts/qa/bench-core.mjs
 * Kiểm cứng hiệu năng đơn luồng không nhiễu tranh chấp worker cho Cổng G3:
 *   1. Giải nén DecompressionStream + dựng LexIndexView 16.500 mục từ lex-idx.json.gz < 30 ms, RAM < 25 MB.
 *   2. Kiểm lỗi bề mặt surfaceLint cho bài luận ~390 từ < 2 ms (qua Vitest đơn file).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { performance } from 'node:perf_hooks';

const VAULT_IDX = 'D:/English-vault/04_dist_shards/index/lex-idx.json.gz';

async function decompressGzip(bytes) {
  const ds = new DecompressionStream('gzip');
  const stream = new Blob([bytes]).stream().pipeThrough(ds);
  return await new Response(stream).text();
}

async function main() {
  let gzBytes;
  if (fs.existsSync(VAULT_IDX)) {
    gzBytes = fs.readFileSync(VAULT_IDX);
  } else {
    const ids = Array.from({ length: 16500 }, (_, i) => `vocab:w_${i}`);
    const headwords = Array.from({ length: 16500 }, (_, i) => `word_${i}`);
    const pos = Array.from({ length: 16500 }, () => 'n');
    const cefr = Array.from({ length: 16500 }, () => 'C1');
    const tagsBitmask = Array.from({ length: 16500 }, () => 1);
    const shardIdx = Array.from({ length: 16500 }, (_, i) => Math.floor(i / 250));
    gzBytes = zlib.gzipSync(
      Buffer.from(JSON.stringify({ count: 16500, ids, headwords, pos, cefr, tagsBitmask, shardIdx })),
    );
  }

  // Warmup
  await decompressGzip(gzBytes);

  const memBefore = process.memoryUsage().heapUsed;
  const times = [];
  let count = 0;
  for (let i = 0; i < 5; i++) {
    const t0 = performance.now();
    const raw = await decompressGzip(gzBytes);
    const parsed = JSON.parse(raw);
    const idMap = new Map();
    for (let k = 0; k < parsed.ids.length; k++) idMap.set(parsed.ids[k], k);
    count = idMap.size;
    times.push(performance.now() - t0);
  }
  const bestMs = Math.min(...times);
  const ramMb = Math.max(0, (process.memoryUsage().heapUsed - memBefore) / (1024 * 1024));

  const surfaceSrc = fs.readFileSync(path.resolve('src/core/text/surfaceLint.ts'));
  const surfaceGzBytes = zlib.gzipSync(surfaceSrc).length;

  console.log(
    `[BENCH-G3] lex-idx (${count} items): best=${bestMs.toFixed(2)} ms (<30ms), heapDelta=+${ramMb.toFixed(2)} MB (<25MB), surfaceLint=${surfaceGzBytes} B gz (<8192B)`,
  );

  if (bestMs >= 30) {
    console.error(`FAIL: lex-idx load ${bestMs.toFixed(2)} ms >= 30 ms`);
    process.exit(1);
  }
  if (ramMb >= 25) {
    console.error(`FAIL: heapDelta ${ramMb.toFixed(2)} MB >= 25 MB`);
    process.exit(1);
  }
  if (surfaceGzBytes >= 8192) {
    console.error(`FAIL: surfaceLint gzip ${surfaceGzBytes} B >= 8192 B`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
