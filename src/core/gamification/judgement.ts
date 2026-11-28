import type { AnswerReport, Judgement, JuiceEvent } from '../../skins/_contract/types';

export interface JudgementResult {
  judgement: Judgement;
  event: JuiceEvent;
}

const JUDGEMENT_TO_EVENT: Readonly<Record<Judgement, JuiceEvent>> = {
  PERFECT: 'answer.perfect',
  GREAT: 'answer.great',
  GOOD: 'answer.good',
  NEAR: 'answer.near',
  MISS: 'answer.miss',
};

export function judgementToJuiceEvent(judgement: Judgement): JuiceEvent {
  return JUDGEMENT_TO_EVENT[judgement];
}

/**
 * Đánh giá chất lượng câu trả lời theo bảng 02-KIEN-TRUC §5.4.
 * Bất biến INV-SK-06: tuyệt đối KHÔNG phụ thuộc thời gian hay tốc độ trả lời.
 */
export function evaluateJudgement(report: AnswerReport): JudgementResult {
  if (report.correct) {
    const rawAttempt = report.attempt;
    const attempt = typeof rawAttempt === 'number' && Number.isFinite(rawAttempt) && rawAttempt >= 1 ? Math.floor(rawAttempt) : 1;
    const hintUsed = Boolean(report.hintUsed);

    if (attempt >= 2) {
      return { judgement: 'GOOD', event: 'answer.good' };
    }
    if (hintUsed) {
      return { judgement: 'GREAT', event: 'answer.great' };
    }
    return { judgement: 'PERFECT', event: 'answer.perfect' };
  }

  const partial = report.partial;
  if (typeof partial === 'number' && Number.isFinite(partial) && partial >= 0.5) {
    return { judgement: 'NEAR', event: 'answer.near' };
  }
  return { judgement: 'MISS', event: 'answer.miss' };
}
