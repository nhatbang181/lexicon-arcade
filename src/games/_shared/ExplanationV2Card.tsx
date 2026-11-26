import React, { useState } from 'react';
import { ArrowRightLeft, BookmarkCheck, BookmarkPlus, Compass, MapPin, ShieldAlert } from 'lucide-react';
import type { Span } from '../../core/content/schemas';
import { userItemRepo } from '../../core/storage/repos/userItemRepo';
import { Pill } from '../../design/components';

export interface RichAnswerExplanation {
  preScanHintVi: string;
  evidenceSpan: { paragraphId: string; start: number; end: number; quote: string };
  paraphrasePair?: { questionPhrase: string; passagePhrase: string; noteVi: string };
  distractorNotes: Array<{ optionKey: string; trapCode: string; whyWrongVi: string }>;
}

export interface ExplanationV2CardProps {
  explanation: RichAnswerExplanation;
  /** Optional question id used to create a deterministic paraphrase item id for V3 Ao cặp */
  questionId?: string;
  /** Source tag recorded in userItemRepo (e.g. 'r1_explanation', 'r2_explanation', 'r3_explanation') */
  sourceTag?: string;
  /** Called when learner clicks the evidence quote to jump to that paragraph in PassageView */
  onJumpToEvidence?: (span: Span) => void;
  /** Optional callback after successfully saving paraphrase pair */
  onSavedParaphrase?: (itemId: string) => void;
  compact?: boolean;
  className?: string;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
}

/**
 * Fallback builder for legacy passages (24 bài đọc cũ) that don't yet carry `explanationV2`.
 */
export function buildFallbackExplanationV2(params: {
  explanationVi: string;
  evidence?: readonly Span[];
  steps?: readonly string[];
  trapType?: string;
  distractors?: ReadonlyArray<{ key: string; type: string; whyVi: string }>;
  preScanHintVi?: string;
}): RichAnswerExplanation {
  const firstEv = params.evidence?.[0];
  const evidenceSpan = firstEv
    ? {
        paragraphId: firstEv.paragraph,
        start: firstEv.start,
        end: firstEv.end,
        quote: firstEv.quote,
      }
    : {
        paragraphId: 'A',
        start: 0,
        end: 0,
        quote: '',
      };

  let paraphrasePair: RichAnswerExplanation['paraphrasePair'] | undefined;
  const pairRegex = /["“']([^"”']{2,80})["”']\s*(?:↔|<->)\s*["“']([^"”']{2,80})["”']/;
  for (const step of params.steps ?? []) {
    const m = step.match(pairRegex);
    if (m) {
      paraphrasePair = {
        questionPhrase: m[1].trim(),
        passagePhrase: m[2].trim(),
        noteVi: step,
      };
      break;
    }
  }

  const distractorNotes: RichAnswerExplanation['distractorNotes'] = (params.distractors ?? []).map(
    (d) => ({
      optionKey: d.key,
      trapCode: d.type,
      whyWrongVi: d.whyVi,
    }),
  );

  if (distractorNotes.length === 0 && params.trapType) {
    distractorNotes.push({
      optionKey: 'Bẫy đề',
      trapCode: params.trapType,
      whyWrongVi: params.explanationVi,
    });
  }

  return {
    preScanHintVi:
      params.preScanHintVi ??
      (firstEv
        ? `Xác định từ khóa neo và kiểm chứng trực tiếp tại đoạn ${firstEv.paragraph}.`
        : 'Đọc kỹ từ khóa giới hạn mức độ và đối chiếu trực tiếp với bài đọc.'),
    evidenceSpan,
    paraphrasePair,
    distractorNotes,
  };
}

export const ExplanationV2Card: React.FC<ExplanationV2CardProps> = ({
  explanation,
  questionId = 'q',
  sourceTag = 'reading_explanation_v2',
  onJumpToEvidence,
  onSavedParaphrase,
  compact = false,
  className = '',
}) => {
  const [savedPair, setSavedPair] = useState(false);
  const [savingPair, setSavingPair] = useState(false);

  const handleSaveParaphrase = async () => {
    const pair = explanation.paraphrasePair;
    if (!pair || savedPair || savingPair) return;
    setSavingPair(true);
    const id = `para:${slugify(`${questionId}-${pair.questionPhrase}`) || Date.now()}`;
    try {
      await userItemRepo.upsertWithCard(
        {
          id,
          kind: 'paraphrase',
          front: pair.questionPhrase,
          back: pair.passagePhrase,
          noteVi: pair.noteVi || `${pair.questionPhrase} ↔ ${pair.passagePhrase}`,
          source: sourceTag,
        },
        'para_match',
        { cardSource: 'user' },
      );
      setSavedPair(true);
      onSavedParaphrase?.(id);
    } catch {
      // Allow UI to continue smoothly in constrained environments
    } finally {
      setSavingPair(false);
    }
  };

  const hasQuote = Boolean(explanation.evidenceSpan.quote && explanation.evidenceSpan.quote.trim());

  return (
    <div
      data-testid="explanation-v2-card"
      className={`rounded-[var(--radius-md)] border ${compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'} ${className}`}
      style={{
        backgroundColor: 'var(--color-surface-2)',
        borderColor: 'var(--color-border)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="text-xs font-bold uppercase tracking-wider"
          style={{ color: 'var(--color-reading)' }}
        >
          Giải thích 4 phần
        </span>
        {explanation.evidenceSpan.paragraphId && (
          <Pill tone="reading">Đoạn {explanation.evidenceSpan.paragraphId}</Pill>
        )}
      </div>

      {/* 1. Gợi ý đoán trước (Pre-Scan) */}
      {explanation.preScanHintVi && (
        <div className="flex items-start gap-2 text-xs leading-relaxed">
          <Compass
            className="w-4 h-4 shrink-0 mt-0.5"
            style={{ color: 'var(--color-info)' }}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <span className="font-semibold" style={{ color: 'var(--color-info)' }}>
              1. Định hướng đọc:{' '}
            </span>
            <span style={{ color: 'var(--color-text)' }}>{explanation.preScanHintVi}</span>
          </div>
        </div>
      )}

      {/* 2. Câu bằng chứng (bấm nhảy tới đoạn văn) */}
      {hasQuote && (
        <div className="space-y-1">
          <div
            className="text-xs font-semibold flex items-center gap-1.5"
            style={{ color: 'var(--color-partial)' }}
          >
            <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>2. Câu bằng chứng (Đoạn {explanation.evidenceSpan.paragraphId}):</span>
          </div>
          <button
            type="button"
            data-testid="explanation-v2-jump-evidence"
            onClick={() =>
              onJumpToEvidence?.({
                paragraph: explanation.evidenceSpan.paragraphId,
                start: explanation.evidenceSpan.start,
                end: explanation.evidenceSpan.end,
                quote: explanation.evidenceSpan.quote,
              })
            }
            className="w-full text-left min-h-[44px] px-3 py-2 rounded-[var(--radius-sm)] border-l-4 text-xs sm:text-sm italic leading-relaxed cursor-pointer transition-colors"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-partial) 12%, var(--color-surface))',
              borderColor: 'var(--color-partial)',
              color: 'var(--color-text)',
            }}
            title={`Nhảy tới đoạn ${explanation.evidenceSpan.paragraphId}`}
          >
            “{explanation.evidenceSpan.quote}”
          </button>
        </div>
      )}

      {/* 3. Cặp Paraphrase + 1 chạm lưu V3 Ao cặp */}
      {explanation.paraphrasePair && (
        <div
          className="p-2.5 rounded-[var(--radius-sm)] border space-y-2"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-info) 8%, var(--color-surface))',
            borderColor: 'color-mix(in srgb, var(--color-info) 35%, var(--color-border))',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--color-info)' }}>
              <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>3. Cặp Paraphrase:</span>
            </div>
            <button
              type="button"
              disabled={savedPair || savingPair}
              onClick={() => void handleSaveParaphrase()}
              data-testid="explanation-v2-save-paraphrase"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer disabled:cursor-default transition-colors"
              style={{
                backgroundColor: savedPair
                  ? 'color-mix(in srgb, var(--color-correct) 16%, var(--color-surface))'
                  : 'var(--color-surface)',
                borderColor: savedPair ? 'var(--color-correct)' : 'var(--color-info)',
                color: savedPair ? 'var(--color-correct)' : 'var(--color-info)',
              }}
            >
              {savedPair ? (
                <>
                  <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>Đã lưu V3 Ao cặp</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-3.5 h-3.5 shrink-0" />
                  <span>Lưu vào V3 Ao cặp</span>
                </>
              )}
            </button>
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm font-medium"
            style={{ color: 'var(--color-text)' }}
          >
            <span
              className="px-2 py-0.5 rounded-[var(--radius-sm)] border"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
              }}
            >
              {explanation.paraphrasePair.questionPhrase}
            </span>
            <span aria-hidden="true" style={{ color: 'var(--color-info)' }}>
              ↔
            </span>
            <span
              className="px-2 py-0.5 rounded-[var(--radius-sm)] border"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-reading)',
              }}
            >
              {explanation.paraphrasePair.passagePhrase}
            </span>
          </div>

          {explanation.paraphrasePair.noteVi && (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
              {explanation.paraphrasePair.noteVi}
            </p>
          )}
        </div>
      )}

      {/* 4. Phân tích bẫy phương án nhiễu */}
      {explanation.distractorNotes.length > 0 && (
        <div className="space-y-1.5">
          <div
            className="text-xs font-semibold flex items-center gap-1.5"
            style={{ color: 'var(--color-wrong)' }}
          >
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>4. Phân tích bẫy nhiễu:</span>
          </div>
          <ul className="space-y-1.5">
            {explanation.distractorNotes.map((d, idx) => (
              <li
                key={`${d.optionKey}-${idx}`}
                className="p-2 rounded-[var(--radius-sm)] border text-xs leading-relaxed"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                <span className="font-bold mr-1.5" style={{ color: 'var(--color-wrong)' }}>
                  [{d.optionKey}]
                </span>
                <span
                  className="inline-block px-1.5 py-0.5 mr-1.5 rounded text-[11px] font-semibold"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--color-partial) 18%, var(--color-surface-2))',
                    color: 'var(--color-partial)',
                  }}
                >
                  {d.trapCode}
                </span>
                <span>{d.whyWrongVi}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
