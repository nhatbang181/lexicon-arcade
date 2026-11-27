#!/usr/bin/env node
/**
 * Cổng GV-ACC — Đo độ chính xác phân giải ngữ cảnh trên bộ chuẩn 60 câu (`data-src/vocab-golden.json`).
 *
 * Cách dùng:
 *   node scripts/qa/vocab-acc.mjs --validate-only
 *   node scripts/qa/vocab-acc.mjs --url http://127.0.0.1:8788/api/vocab/lookup --provider all
 *   node scripts/qa/vocab-acc.mjs --url https://iceelse.pages.dev/api/ext/lookup --api-key <KEY> --provider workers_ai
 *
 * Ngưỡng ĐẠT (03-LUAT-CUNG-BAY-VA-CONG-DO-TONG.md):
 *   - `matched_context` đúng >= 90% (>= 54/60)
 *   - Trên các ca sai, tỷ lệ `confidence === 'low'` >= 50%
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const GOLDEN_PATH = path.join(ROOT, 'data-src', 'vocab-golden.json');

const VALID_PROVIDERS = ['workers_ai', 'groq', 'gemini'];

function parseArgs(argv) {
  const opts = {
    url: process.env.VOCAB_LOOKUP_URL || 'http://127.0.0.1:8788/api/vocab/lookup',
    provider: 'all',
    apiKey: process.env.EXT_API_KEY || '',
    limit: 0,
    json: false,
    validateOnly: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--url' && argv[i + 1]) opts.url = argv[++i];
    else if (a === '--provider' && argv[i + 1]) opts.provider = argv[++i];
    else if (a === '--api-key' && argv[i + 1]) opts.apiKey = argv[++i];
    else if (a === '--limit' && argv[i + 1]) opts.limit = Number(argv[++i]) || 0;
    else if (a === '--json') opts.json = true;
    else if (a === '--validate-only') opts.validateOnly = true;
  }
  return opts;
}

function normalizeVi(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
}

function validateGoldenSet(items) {
  const errors = [];
  if (!Array.isArray(items)) {
    return ['vocab-golden.json must be a JSON array'];
  }
  if (items.length !== 60) {
    errors.push(`Expected exactly 60 items, got ${items.length}`);
  }
  const ids = new Set();
  const byLemma = new Map();
  for (let i = 0; i < items.length; i += 1) {
    const it = items[i];
    const prefix = `Item[${i}] (${it?.id ?? 'unknown'})`;
    if (!it || typeof it !== 'object') {
      errors.push(`${prefix}: not an object`);
      continue;
    }
    if (!it.id || ids.has(it.id)) errors.push(`${prefix}: missing or duplicate id`);
    ids.add(it.id);
    if (!it.term || !it.lemma) errors.push(`${prefix}: missing term/lemma`);
    if (!it.sourceSentence || it.sourceSentence.length > 300) {
      errors.push(`${prefix}: sourceSentence missing or > 300 chars`);
    }
    if (!it.expectedPos) errors.push(`${prefix}: missing expectedPos`);
    if (!Array.isArray(it.expectedMeaningKeywordsVi) || it.expectedMeaningKeywordsVi.length === 0) {
      errors.push(`${prefix}: expectedMeaningKeywordsVi must be a non-empty array`);
    }
    if (!it.expectedSenseTagEn) errors.push(`${prefix}: missing expectedSenseTagEn`);
    const count = byLemma.get(it.lemma) ?? 0;
    byLemma.set(it.lemma, count + 1);
  }
  if (byLemma.size !== 30) {
    errors.push(`Expected 30 distinct polysemous lemmas, got ${byLemma.size}`);
  }
  for (const [lemma, count] of byLemma.entries()) {
    if (count !== 2) {
      errors.push(`Lemma "${lemma}" should have 2 distinct contexts, got ${count}`);
    }
  }
  return errors;
}

function evaluateMatch(item, response) {
  const dis = response?.disambiguation;
  const senses = Array.isArray(response?.senses) ? response.senses : [];
  const idx = dis?.matchedSenseIndex;
  const chosen = typeof idx === 'number' && idx >= 0 && idx < senses.length ? senses[idx] : null;
  const confidence = dis?.confidence ?? 'low';
  const mode = dis?.mode ?? 'no_context';

  if (!chosen) {
    const okAmbiguous = Boolean(item.allowAmbiguous && confidence === 'low');
    return { correct: okAmbiguous, confidence, mode, pickedMeaning: null };
  }

  const haystack = normalizeVi(
    [
      chosen.meaningVi,
      chosen.contextTagVi,
      chosen.definitionEn,
      dis?.whyInContextVi,
      response?.sourceSentenceVi,
    ].join(' | '),
  );

  const keywordMatched = item.expectedMeaningKeywordsVi.some((kw) =>
    haystack.includes(normalizeVi(kw)),
  );
  const tagMatched = haystack.includes(normalizeVi(item.expectedSenseTagEn));
  const correct = mode === 'matched_context' && (keywordMatched || tagMatched);

  return {
    correct,
    confidence,
    mode,
    pickedMeaning: chosen.meaningVi,
  };
}

async function runProviderBenchmark(items, opts, provider) {
  const results = [];
  let correctCount = 0;
  let wrongCount = 0;
  let wrongWithLowConf = 0;
  let totalLatencyMs = 0;

  for (const item of items) {
    const start = Date.now();
    const headers = { 'Content-Type': 'application/json' };
    if (opts.apiKey) headers['X-IceElse-Key'] = opts.apiKey;

    let resBody = null;
    let errorMsg = null;
    try {
      const res = await fetch(opts.url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          term: item.term,
          sourceSentence: item.sourceSentence,
          forceProvider: provider,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        errorMsg = `HTTP ${res.status}`;
      } else {
        resBody = await res.json();
      }
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : String(err);
    }

    const latencyMs = Date.now() - start;
    totalLatencyMs += latencyMs;

    const evalRes = resBody
      ? evaluateMatch(item, resBody)
      : { correct: false, confidence: 'low', mode: 'error', pickedMeaning: null };

    if (evalRes.correct) {
      correctCount += 1;
    } else {
      wrongCount += 1;
      if (evalRes.confidence === 'low') wrongWithLowConf += 1;
    }

    results.push({
      id: item.id,
      term: item.term,
      expected: item.expectedMeaningKeywordsVi[0],
      picked: evalRes.pickedMeaning,
      correct: evalRes.correct,
      confidence: evalRes.confidence,
      mode: evalRes.mode,
      latencyMs,
      error: errorMsg,
    });
  }

  const total = items.length;
  const accuracyPct = total > 0 ? (correctCount / total) * 100 : 0;
  const wrongLowConfPct = wrongCount > 0 ? (wrongWithLowConf / wrongCount) * 100 : 100;
  const avgLatencyMs = total > 0 ? Math.round(totalLatencyMs / total) : 0;
  const passed = accuracyPct >= 90 && wrongLowConfPct >= 50;

  return {
    provider,
    total,
    correctCount,
    wrongCount,
    wrongWithLowConf,
    accuracyPct: Number(accuracyPct.toFixed(2)),
    wrongLowConfPct: Number(wrongLowConfPct.toFixed(2)),
    avgLatencyMs,
    passed,
    failures: results.filter((r) => !r.correct),
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const raw = fs.readFileSync(GOLDEN_PATH, 'utf8');
  const golden = JSON.parse(raw);
  const validationErrors = validateGoldenSet(golden);

  if (validationErrors.length > 0) {
    console.error('Golden dataset validation failed:');
    for (const err of validationErrors) console.error(`  - ${err}`);
    process.exit(1);
  }

  if (opts.validateOnly) {
    console.log(`OK: data-src/vocab-golden.json valid (60 items = 30 polysemous lemmas x 2 contexts).`);
    process.exit(0);
  }

  const providers =
    opts.provider === 'all'
      ? VALID_PROVIDERS
      : VALID_PROVIDERS.includes(opts.provider)
        ? [opts.provider]
        : null;

  if (!providers) {
    console.error(`Invalid --provider "${opts.provider}". Expected one of: ${VALID_PROVIDERS.join(', ')}, all`);
    process.exit(1);
  }

  const subset = opts.limit > 0 ? golden.slice(0, opts.limit) : golden;
  const summaries = [];
  for (const p of providers) {
    summaries.push(await runProviderBenchmark(subset, opts, p));
  }

  if (opts.json) {
    console.log(JSON.stringify({ url: opts.url, summaries }, null, 2));
  } else {
    console.log(`\nGV-ACC Benchmark (${opts.url}, n=${subset.length})`);
    console.log('Provider     | Correct     | Acc %   | Wrong Low-Conf % | Avg ms | Gate');
    console.log('-------------|-------------|---------|------------------|--------|------');
    for (const s of summaries) {
      console.log(
        `${s.provider.padEnd(12)} | ${String(`${s.correctCount}/${s.total}`).padEnd(11)} | ${String(`${s.accuracyPct}%`).padEnd(7)} | ${String(`${s.wrongLowConfPct}%`).padEnd(16)} | ${String(s.avgLatencyMs).padEnd(6)} | ${s.passed ? 'PASS' : 'FAIL'}`,
      );
    }
  }

  const anyPass = summaries.some((s) => s.passed);
  process.exit(anyPass ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
