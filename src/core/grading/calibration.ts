import { roundIeltsBand } from '../band/tables';
import { computeWritingTaskBand, type WritingCriteriaBands } from './bands';
import type { GradingConfidence } from './schemas';

// ---------------------------------------------------------------------------
// Calibrated Band Interval & Rubric Anchor MAE Verification (INV-PED-02 & G3)
// ---------------------------------------------------------------------------

export interface CalibratedBandInterval {
  /** Cận dưới của khoảng hiệu chỉnh (bước 0.5) — dùng để xét Band Gate (`INV-PED-02`). */
  lowerBound: number;
  /** Cận trên của khoảng hiệu chỉnh (bước 0.5). */
  upperBound: number;
  /** Điểm trung tâm sau làm tròn IELTS 0.5. */
  midpoint: number;
  /** Điểm trung bình thô trước làm tròn. */
  rawScore: number;
  /** Chuỗi hiển thị chuẩn tiếng Việt (vd `"7.0 – 7.5 · ước lượng"`). */
  displayVi: string;
}

export interface BandIntervalOptions {
  /** Bias offset hiệu chỉnh từ bài thi thật của Bang (mặc định 0). */
  biasOffset?: number;
  /** Mức độ tin cậy của lượt chấm (`low` mở rộng khoảng ±0.5; `medium/high` ±0.25..0.5). */
  confidence?: GradingConfidence;
  /** Độ lệch giữa tiêu chí cao nhất và thấp nhất (nếu có). */
  criterionSpread?: number;
}

function clampBand(v: number): number {
  return Math.min(9, Math.max(0, v));
}

function floorHalfBand(v: number): number {
  return clampBand(Math.floor(v * 2 + 1e-9) / 2);
}

function ceilHalfBand(v: number): number {
  return clampBand(Math.ceil(v * 2 - 1e-9) / 2);
}

/**
 * Compute a calibrated IELTS band range (`INV-PED-02`):
 * Never displays a bare single number like "7.5" for Writing/Speaking; always produces
 * `[lowerBound, upperBound]` where `lowerBound` is conservative for Band Gate checks.
 */
export function computeCalibratedBandRange(
  rawScore: number,
  options: BandIntervalOptions = {},
): CalibratedBandInterval {
  const { biasOffset = 0, confidence = 'medium', criterionSpread = 0 } = options;
  const shifted = clampBand(rawScore + biasOffset);
  const midpoint = roundIeltsBand(shifted);

  let halfWidth = confidence === 'low' ? 0.5 : confidence === 'high' ? 0.25 : 0.35;
  if (criterionSpread >= 1.5) {
    halfWidth = Math.max(halfWidth, 0.5);
  }

  let lowerBound = floorHalfBand(shifted - halfWidth);
  let upperBound = ceilHalfBand(shifted + halfWidth);

  // Ensure interval spans at least 0.5 band (unless clamped at 0 or 9)
  if (upperBound - lowerBound < 0.5) {
    if (midpoint >= 9) {
      lowerBound = 8.5;
      upperBound = 9.0;
    } else if (midpoint <= 0) {
      lowerBound = 0;
      upperBound = 0.5;
    } else {
      lowerBound = Math.max(0, midpoint - 0.5);
      upperBound = midpoint;
    }
  }

  return {
    lowerBound,
    upperBound,
    midpoint,
    rawScore: shifted,
    displayVi: `${lowerBound.toFixed(1)} – ${upperBound.toFixed(1)} · ước lượng`,
  };
}

export interface WritingCalibrationAnchor {
  id: string;
  essay: string;
  wordCount: number;
  overallBand: number;
  criteria: {
    TR: number;
    CC: number;
    LR: number;
    GRA: number;
  };
  evidenceQuotes?: string[];
}

export interface AnchorCalibrationReport {
  totalAnchors: number;
  mae: number;
  maxError: number;
  withinHalfBandRate: number;
  intervalCoverageRate: number;
  passesG3Gate: boolean;
}

/**
 * Verify rubric band computation & calibrated interval coverage against a set of
 * IELTS 4-criterion calibration anchors (`writing_calibration_anchors_60.json`).
 * Gate G3 requires `MAE <= 0.45` band.
 */
export function evaluateWritingCalibrationAnchors(
  anchors: readonly WritingCalibrationAnchor[],
  options: { biasOffset?: number; applyUnderLengthCap?: boolean } = {},
): AnchorCalibrationReport {
  if (anchors.length === 0) {
    return {
      totalAnchors: 0,
      mae: 0,
      maxError: 0,
      withinHalfBandRate: 1,
      intervalCoverageRate: 1,
      passesG3Gate: true,
    };
  }

  const { biasOffset = 0, applyUnderLengthCap = true } = options;
  let absErrSum = 0;
  let maxError = 0;
  let withinHalf = 0;
  let covered = 0;

  for (const anchor of anchors) {
    const crit: WritingCriteriaBands = {
      TR_TA: anchor.criteria.TR,
      CC: anchor.criteria.CC,
      LR: anchor.criteria.LR,
      GRA: anchor.criteria.GRA,
    };

    const computed = computeWritingTaskBand(
      crit,
      applyUnderLengthCap
        ? { kind: 'task2', wordCount: anchor.wordCount, relevance: 'on_topic' }
        : undefined,
    );

    const spread =
      Math.max(crit.TR_TA, crit.CC, crit.LR, crit.GRA) -
      Math.min(crit.TR_TA, crit.CC, crit.LR, crit.GRA);

    const range = computeCalibratedBandRange(computed.rawAverage, {
      biasOffset,
      confidence: 'medium',
      criterionSpread: spread,
    });

    const err = Math.abs(range.midpoint - anchor.overallBand);
    absErrSum += err;
    if (err > maxError) maxError = err;
    if (err <= 0.5 + 1e-9) withinHalf++;
    if (
      anchor.overallBand >= range.lowerBound - 1e-9 &&
      anchor.overallBand <= range.upperBound + 1e-9
    ) {
      covered++;
    }
  }

  const mae = Number((absErrSum / anchors.length).toFixed(4));
  return {
    totalAnchors: anchors.length,
    mae,
    maxError: Number(maxError.toFixed(4)),
    withinHalfBandRate: Number((withinHalf / anchors.length).toFixed(4)),
    intervalCoverageRate: Number((covered / anchors.length).toFixed(4)),
    passesG3Gate: mae <= 0.45,
  };
}
