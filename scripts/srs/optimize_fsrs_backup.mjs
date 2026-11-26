#!/usr/bin/env node
/**
 * scripts/srs/optimize_fsrs_backup.mjs
 * CLI tối ưu tham số FSRS-6 (`w[21]`) offline từ file sao lưu JSON của Bang (D-MAX-10).
 *
 * Cách dùng:
 *   node scripts/srs/optimize_fsrs_backup.mjs <path-to-backup.json> [--min-reviews 400] [--force] [--json]
 *
 * Xuất mảng 21 tham số `w[21]` (dán vào Cài đặt -> `UserProfile.fsrsParams`) kèm đối chiếu
 * Log-Loss & RMSE trước/sau tối ưu để xác nhận cải thiện thật sự.
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { default_w, createEmptyCard, fsrs, generatorParameters, Rating } from 'ts-fsrs';

export const FSRS6_DEFAULT_W = [...default_w];
export const FSRS6_PARAM_COUNT = 21;
export const DEFAULT_MIN_REVIEWS = 400;

// Cận an toàn chuẩn FSRS-6 (tránh phân kỳ / overfit trên tập dữ liệu cá nhân nhỏ)
const W_BOUNDS = [
  [0.01, 100],   // w0: S0(Again)
  [0.01, 100],   // w1: S0(Hard)
  [0.01, 100],   // w2: S0(Good)
  [0.01, 100],   // w3: S0(Easy)
  [1.0, 10.0],   // w4: D0(1)
  [0.01, 4.0],   // w5: D0 slope
  [0.01, 6.0],   // w6: D delta
  [0.001, 0.75], // w7: mean reversion
  [0.0, 4.5],    // w8: SInc exp
  [0.0, 0.8],    // w9: SInc S^-w9
  [0.01, 3.5],   // w10: SInc (1-R)
  [0.01, 5.0],   // w11: SFail mult
  [0.01, 0.5],   // w12: SFail D^-w12
  [0.01, 0.9],   // w13: SFail (S+1)^w13
  [0.01, 4.0],   // w14: SFail exp(1-R)
  [0.01, 1.0],   // w15: Hard penalty
  [1.0, 6.0],    // w16: Easy bonus
  [0.01, 2.0],   // w17: short-term
  [0.01, 2.0],   // w18: short-term
  [0.01, 0.8],   // w19: short-term
  [0.1, 0.8],    // w20: forgetting curve decay
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Đọc file backup JSON (v1/v2/v3) và gom chuỗi lượt ôn hợp lệ theo từng `cardId` theo thứ tự thời gian.
 * @param {object} backupObj
 * @returns {{ byCard: Map<string, Array<{ ts: number, rating: number }>>, totalReviews: number, transitionCount: number }}
 */
export function extractReviewLogs(backupObj) {
  const reviews = backupObj?.data?.reviews ?? backupObj?.reviews;
  if (!Array.isArray(reviews)) {
    throw new Error('Không tìm thấy mảng `data.reviews` hợp lệ trong file sao lưu JSON.');
  }

  const byCard = new Map();
  let totalReviews = 0;

  for (const row of reviews) {
    if (!row || typeof row.cardId !== 'string' || typeof row.ts !== 'number') continue;
    const rating =
      typeof row.rating === 'number' && row.rating >= 1 && row.rating <= 4
        ? Math.round(row.rating)
        : row.correct === false
        ? Rating.Again
        : Rating.Good;

    let list = byCard.get(row.cardId);
    if (!list) {
      list = [];
      byCard.set(row.cardId, list);
    }
    list.push({ ts: row.ts, rating });
    totalReviews++;
  }

  let transitionCount = 0;
  for (const list of byCard.values()) {
    list.sort((a, b) => a.ts - b.ts);
    for (const item of list) {
      item.date = new Date(item.ts);
    }
    if (list.length > 1) {
      transitionCount += list.length - 1;
    }
  }

  return { byCard, totalReviews, transitionCount };
}

/**
 * Tính Log-Loss (binary cross-entropy), RMSE và tỷ lệ nhớ thực tế của mảng tham số `w[21]`
 * trên lịch sử ôn của người học bằng chính động cơ FSRS-6 của `ts-fsrs`.
 */
export function evaluateFsrsLogLoss(byCard, weights, l2Lambda = 0.002) {
  const scheduler = fsrs(
    generatorParameters({
      w: weights,
      enable_fuzz: false,
      maximum_interval: 365,
    }),
  );

  let sumLoss = 0;
  let sumSqErr = 0;
  let count = 0;
  let recalled = 0;

  for (const logs of byCard.values()) {
    if (logs.length === 0) continue;
    let card = createEmptyCard(logs[0].date ?? new Date(logs[0].ts));

    for (let i = 0; i < logs.length; i++) {
      const { ts, rating, date } = logs[i];
      const now = date ?? new Date(ts);

      if (i > 0 && card.stability > 0 && ts > logs[i - 1].ts) {
        const pRaw = scheduler.retrievability(card, now);
        const p = clamp(Number.isFinite(pRaw) ? pRaw : 0.5, 1e-6, 1 - 1e-6);
        const y = rating === Rating.Again ? 0 : 1;
        sumLoss += -(y * Math.log(p) + (1 - y) * Math.log(1 - p));
        sumSqErr += (y - p) * (y - p);
        recalled += y;
        count++;
      }

      const next = scheduler.next(card, now, rating);
      card = next.card;
    }
  }

  if (count === 0) {
    return { logLoss: 0, rmse: 0, objective: 0, sampleCount: 0, empiricalRetention: 0 };
  }

  let l2Penalty = 0;
  for (let k = 0; k < FSRS6_PARAM_COUNT; k++) {
    const scale = Math.max(0.1, Math.abs(FSRS6_DEFAULT_W[k]));
    const diff = (weights[k] - FSRS6_DEFAULT_W[k]) / scale;
    l2Penalty += diff * diff;
  }

  const logLoss = sumLoss / count;
  const rmse = Math.sqrt(sumSqErr / count);
  return {
    logLoss,
    rmse,
    objective: logLoss + l2Lambda * l2Penalty,
    sampleCount: count,
    empiricalRetention: recalled / count,
  };
}

/**
 * Tối ưu mảng `w[21]` từ file backup bằng coordinate pattern search có điều chuẩn L2 quanh mặc định FSRS-6.
 */
export function optimizeFsrsParameters(backupObj, options = {}) {
  const minReviews = options.minReviews ?? DEFAULT_MIN_REVIEWS;
  const force = Boolean(options.force);
  const maxPasses = options.maxPasses ?? 4;
  const l2Lambda = options.l2Lambda ?? 0.002;

  const { byCard, totalReviews, transitionCount } = extractReviewLogs(backupObj);
  const baseline = evaluateFsrsLogLoss(byCard, FSRS6_DEFAULT_W, l2Lambda);

  if (transitionCount === 0 || (totalReviews < minReviews && !force)) {
    return {
      optimized: false,
      reason:
        transitionCount === 0
          ? 'Chưa có đủ cặp lượt ôn liên tiếp trên cùng thẻ để tối ưu.'
          : `Mới có ${totalReviews} lượt ôn (< ${minReviews} lượt khuyến nghị). Giữ tham số FSRS-6 mặc định hoặc truyền --force.`,
      totalReviews,
      cardCount: byCard.size,
      transitionCount,
      baseline,
      after: baseline,
      weights: FSRS6_DEFAULT_W.map((v) => Number(v.toFixed(4))),
    };
  }

  // Nhóm chỉ số có ảnh hưởng lớn nhất lên đường cong quên & tăng trưởng độ bền trong FSRS-6
  const activeIndices = [0, 1, 2, 3, 4, 6, 8, 9, 10, 11, 14, 15, 16, 20];
  let bestW = [...FSRS6_DEFAULT_W];
  let bestEval = baseline;

  let stepRatio = 0.2;
  for (let pass = 0; pass < maxPasses; pass++) {
    let improved = false;
    for (const idx of activeIndices) {
      const [lo, hi] = W_BOUNDS[idx];
      const delta = Math.max(0.01, Math.abs(bestW[idx]) * stepRatio);
      for (const dir of [-1, 1]) {
        const cand = clamp(bestW[idx] + dir * delta, lo, hi);
        if (Math.abs(cand - bestW[idx]) < 1e-6) continue;
        const trial = [...bestW];
        trial[idx] = cand;
        const ev = evaluateFsrsLogLoss(byCard, trial, l2Lambda);
        if (ev.objective + 1e-5 < bestEval.objective) {
          bestW = trial;
          bestEval = ev;
          improved = true;
        }
      }
    }
    stepRatio *= improved ? 0.6 : 0.4;
  }

  return {
    optimized: true,
    reason: null,
    totalReviews,
    cardCount: byCard.size,
    transitionCount,
    baseline,
    after: bestEval,
    weights: bestW.map((v) => Number(v.toFixed(4))),
  };
}

function parseCliArgs(argv) {
  let filePath = null;
  let minReviews = DEFAULT_MIN_REVIEWS;
  let force = false;
  let jsonOut = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--force') force = true;
    else if (arg === '--json') jsonOut = true;
    else if (arg === '--min-reviews' && argv[i + 1]) {
      minReviews = Number(argv[++i]);
    } else if (!arg.startsWith('-') && !filePath) {
      filePath = arg;
    }
  }
  return { filePath, minReviews, force, jsonOut };
}

async function main() {
  const { filePath, minReviews, force, jsonOut } = parseCliArgs(process.argv.slice(2));
  if (!filePath) {
    console.error(
      'Cách dùng: node scripts/srs/optimize_fsrs_backup.mjs <backup.json> [--min-reviews 400] [--force] [--json]',
    );
    process.exit(1);
  }

  const resolved = path.resolve(filePath);
  const raw = fs.readFileSync(resolved, 'utf8');
  const parsed = JSON.parse(raw);
  const result = optimizeFsrsParameters(parsed, { minReviews, force });

  if (jsonOut) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  console.log('=== Tối ưu tham số FSRS-6 offline (D-MAX-10) ===');
  console.log(`Tệp nguồn       : ${resolved}`);
  console.log(`Số thẻ / lượt ôn: ${result.cardCount} thẻ · ${result.totalReviews} lượt (${result.transitionCount} bước chuyển)`);
  console.log(`Tỷ lệ nhớ thật  : ${(result.baseline.empiricalRetention * 100).toFixed(1)}%`);
  console.log(`Log-Loss gốc    : ${result.baseline.logLoss.toFixed(4)} (RMSE ${result.baseline.rmse.toFixed(4)})`);
  console.log(`Log-Loss tối ưu : ${result.after.logLoss.toFixed(4)} (RMSE ${result.after.rmse.toFixed(4)})`);
  if (result.reason) {
    console.log(`Ghi chú         : ${result.reason}`);
  }
  console.log('\nDán mảng w[21] sau vào Cài đặt → Tham số FSRS-6 cá nhân:');
  console.log(JSON.stringify(result.weights));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error('Lỗi tối ưu FSRS:', err.message);
    process.exit(1);
  });
}
