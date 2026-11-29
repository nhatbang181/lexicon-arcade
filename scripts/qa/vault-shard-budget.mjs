#!/usr/bin/env node
// OPT-3 / OPT-4 / OPT-7: cổng kích thước + toàn vẹn cho thư mục shard vault.
//   lex-idx.json.gz            ≤ 150 KB
//   mỗi *-shard-*.json.gz      ≤ 150 KB
//   lex-shard: 250 mục/shard (trừ shard cuối)
//   shard-manifest.json: index sha256 khớp; tổng shard lex khớp `totalShards`
// Dùng: node scripts/qa/vault-shard-budget.mjs [--dir D:/English-vault/04_dist_shards] [--json]
// Thư mục vault không có (máy CI) ⇒ bỏ qua, thoát 0.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { parseArgs } from './_lib.mjs';

const args = parseArgs();
const DIR = path.resolve(args.dir ?? process.env.VAULT_DIST_DIR ?? 'D:/English-vault/04_dist_shards');
if (!fs.existsSync(DIR)) {
  console.log(`[vault-shard-budget] bỏ qua: không thấy ${DIR}`);
  process.exit(0);
}
const KB = 1024;
const LIMIT_KB = 150;
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

const idxFile = path.join(DIR, 'index', 'lex-idx.json.gz');
if (fs.existsSync(idxFile)) {
  const kb = fs.statSync(idxFile).size / KB;
  check(`lex-idx.json.gz ≤ ${LIMIT_KB} KB`, kb <= LIMIT_KB, `${kb.toFixed(1)} KB`);
} else check('lex-idx.json.gz tồn tại', false, idxFile);

const shardDir = path.join(DIR, 'shards');
const shards = fs.existsSync(shardDir) ? fs.readdirSync(shardDir).filter((f) => /-shard-\d+\.json\.gz$/.test(f)) : [];
const sized = shards.map((f) => ({ f, kb: fs.statSync(path.join(shardDir, f)).size / KB }));
// Cổng cứng chỉ áp cho shard từ vựng (`22` §2.2). Shard bài đọc/nghe chứa cả passage: chỉ cảnh báo.
const overLex = sized.filter((s) => s.f.startsWith('lex-shard-') && s.kb > LIMIT_KB);
const overOther = sized.filter((s) => !s.f.startsWith('lex-shard-') && s.kb > LIMIT_KB);
check(`lex-shard mỗi shard ≤ ${LIMIT_KB} KB`, overLex.length === 0, overLex.map((s) => `${s.f}=${s.kb.toFixed(1)}KB`).join(', '));
if (overOther.length > 0) {
  console.warn(`[cảnh báo] ${overOther.length}/${sized.length} shard khác > ${LIMIT_KB} KB: ${overOther.map((s) => `${s.f}=${s.kb.toFixed(0)}KB`).join(', ')}`);
}

const lex = shards.filter((f) => f.startsWith('lex-shard-')).sort();
const badCount = [];
lex.forEach((f, i) => {
  const items = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(shardDir, f))).toString('utf8'));
  const n = Array.isArray(items) ? items.length : -1;
  if (n !== 250 && !(i === lex.length - 1 && n > 0 && n <= 250)) badCount.push(`${f}=${n}`);
});
check('lex-shard 250 mục/shard', badCount.length === 0, badCount.slice(0, 5).join(', '));

const manFile = path.join(DIR, 'shard-manifest.json');
if (fs.existsSync(manFile)) {
  const man = JSON.parse(fs.readFileSync(manFile, 'utf8'));
  if (man.index?.sha256 && fs.existsSync(idxFile)) {
    const sha = crypto.createHash('sha256').update(fs.readFileSync(idxFile)).digest('hex');
    check('manifest: sha256 chỉ mục khớp', sha === man.index.sha256, sha.slice(0, 12));
  }
  if (Array.isArray(man.shards)) {
    const listed = new Set(man.shards.map((x) => path.basename(x.file)));
    const badSha = man.shards.filter((x) => {
      const f = path.join(DIR, x.file);
      return !fs.existsSync(f) || crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') !== x.sha256;
    });
    check('manifest: sha256 từng shard khớp', badSha.length === 0, badSha.slice(0, 5).map((x) => x.shardId).join(', '));
    const orphans = lex.filter((f) => !listed.has(f));
    check('không có lex-shard mồ côi (ngoài manifest)', orphans.length === 0, orphans.slice(0, 5).join(', '));
  }
  if (typeof man.totalShards === 'number') {
    check('manifest: totalShards khớp số lex-shard', man.totalShards === lex.length, `${man.totalShards} vs ${lex.length}`);
  }
} else check('shard-manifest.json tồn tại', false);

if (args.json) console.log(JSON.stringify(results, null, 2));
else for (const r of results) console.log(`${r.ok ? 'OK  ' : 'FAIL'} ${r.name}${r.detail ? ` — ${r.detail}` : ''}`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
