import React, { useMemo, useState } from 'react';
import { CheckCircle2, Lightbulb, Sparkles } from 'lucide-react';
import { Button, Pill } from '../../design/components';

// ---------------------------------------------------------------------------
// Shared PlanGate (20-DANH-MUC-GAME.md §3.9, §3.10 & §3.20)
// Used by W1 Essay Lab & W2 Idea Sprint. Supports referencing up to 2 ideas
// from `idea_bank_120.json` without encouraging rote memorisation.
// ---------------------------------------------------------------------------

export interface IdeaBankEntry {
  id: string;
  topic: string;
  topicVi: string;
  subAngle: string;
  claim: string;
  mechanism: string;
  concreteExample: string;
  counterPoint: string;
  c1Collocations: string[];
}

export interface PlanGateDraft {
  stance: string;
  point1: string;
  example1: string;
  point2: string;
  example2: string;
}

export const EMPTY_PLAN_GATE: PlanGateDraft = {
  stance: '',
  point1: '',
  example1: '',
  point2: '',
  example2: '',
};

export interface PlanGateReadiness {
  completedCount: number;
  totalCount: number;
  isReady: boolean;
  missingLabelsVi: string[];
}

export function evaluatePlanGateReadiness(draft: PlanGateDraft): PlanGateReadiness {
  const checks: Array<{ ok: boolean; labelVi: string }> = [
    { ok: draft.stance.trim().length >= 8, labelVi: 'Lập trường chính' },
    { ok: draft.point1.trim().length >= 8, labelVi: 'Luận điểm 1' },
    { ok: draft.point2.trim().length >= 8, labelVi: 'Luận điểm 2' },
    {
      ok: draft.example1.trim().length >= 6 || draft.example2.trim().length >= 6,
      labelVi: 'Ít nhất 1 ví dụ cụ thể',
    },
  ];
  const completedCount = checks.filter((c) => c.ok).length;
  return {
    completedCount,
    totalCount: checks.length,
    isReady: completedCount === checks.length,
    missingLabelsVi: checks.filter((c) => !c.ok).map((c) => c.labelVi),
  };
}

/**
 * Pick at most `maxSuggestions` (default 2) relevant ideas from `idea_bank_120.json`
 * matching the current topic (with deterministic fallback if topic has fewer matches).
 */
export function selectIdeaBankSuggestions(
  bank: readonly IdeaBankEntry[],
  topic?: string,
  promptText?: string,
  maxSuggestions = 2,
): IdeaBankEntry[] {
  if (bank.length === 0 || maxSuggestions <= 0) return [];
  const normTopic = (topic ?? '').trim().toLowerCase();
  const promptWords = new Set(
    (promptText ?? '')
      .toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4),
  );

  const scored = bank.map((entry, idx) => {
    let score = entry.topic.toLowerCase() === normTopic ? 10 : 0;
    if (promptWords.size > 0) {
      const hay = `${entry.subAngle} ${entry.claim} ${entry.mechanism}`.toLowerCase();
      for (const w of promptWords) {
        if (hay.includes(w)) score += 1;
      }
    }
    return { entry, score, idx };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return scored.slice(0, Math.min(2, maxSuggestions)).map((s) => s.entry);
}

export interface PlanGateProps {
  value: PlanGateDraft;
  onChange: (next: PlanGateDraft) => void;
  ideaBank?: readonly IdeaBankEntry[];
  topic?: string;
  promptText?: string;
  /** Optional button callback when learner finishes filling the plan. */
  onComplete?: () => void;
  completeLabelVi?: string;
  className?: string;
}

export const PlanGate: React.FC<PlanGateProps> = ({
  value,
  onChange,
  ideaBank = [],
  topic,
  promptText,
  onComplete,
  completeLabelVi = 'Xong dàn ý · Chuyển xuống viết bài',
  className = '',
}) => {
  const [revealedIdeas, setRevealedIdeas] = useState(0);
  const readiness = useMemo(() => evaluatePlanGateReadiness(value), [value]);

  const suggestions = useMemo(
    () => selectIdeaBankSuggestions(ideaBank, topic, promptText, 2),
    [ideaBank, topic, promptText],
  );

  const applyIdeaToSlot = (idea: IdeaBankEntry, slot: 1 | 2) => {
    if (slot === 1) {
      onChange({
        ...value,
        point1: `${idea.claim} (${idea.mechanism})`,
        example1: idea.concreteExample,
      });
    } else {
      onChange({
        ...value,
        point2: `${idea.claim} (${idea.mechanism})`,
        example2: idea.concreteExample,
      });
    }
  };

  return (
    <div
      data-testid="plan-gate"
      className={`rounded-[var(--radius-md)] border p-4 space-y-3.5 ${className}`}
      style={{
        backgroundColor: 'var(--color-surface-2)',
        borderColor: readiness.isReady ? 'var(--color-correct)' : 'var(--color-border)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4" style={{ color: 'var(--color-writing)' }} aria-hidden="true" />
          <h3 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
            Plan Gate · Dàn ý 3 phút trước khi viết
          </h3>
        </div>
        <Pill tone={readiness.isReady ? 'correct' : 'neutral'} size="sm">
          {readiness.isReady ? (
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Đủ khung ({readiness.completedCount}/{readiness.totalCount})
            </span>
          ) : (
            `Đã điền ${readiness.completedCount}/${readiness.totalCount} mục`
          )}
        </Pill>
      </div>

      <div className="space-y-2.5">
        <label className="block space-y-1">
          <span className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
            1. Lập trường chính (Thesis / Position)
          </span>
          <input
            type="text"
            value={value.stance}
            onChange={(e) => onChange({ ...value, stance: e.target.value })}
            placeholder="Vd: Đồng ý một phần — nên dạy nền tảng, giữ phần nâng cao là tự chọn..."
            data-testid="plan-gate-stance"
            className="w-full min-h-[44px] rounded-[var(--radius-sm)] border px-3 py-2 text-base sm:text-sm"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          />
        </label>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <div className="space-y-1.5">
            <label className="block space-y-1">
              <span className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                2. Luận điểm thân bài 1 (Ý + Cơ chế)
              </span>
              <input
                type="text"
                value={value.point1}
                onChange={(e) => onChange({ ...value, point1: e.target.value })}
                placeholder="Ý chính 1 + vì sao dẫn đến hệ quả..."
                data-testid="plan-gate-point1"
                className="w-full min-h-[44px] rounded-[var(--radius-sm)] border px-3 py-2 text-base sm:text-sm"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              />
            </label>
            <input
              type="text"
              value={value.example1}
              onChange={(e) => onChange({ ...value, example1: e.target.value })}
              placeholder="Ví dụ cụ thể 1 (địa danh / chương trình / bối cảnh thật)..."
              data-testid="plan-gate-example1"
              className="w-full min-h-[44px] rounded-[var(--radius-sm)] border px-3 py-2 text-base sm:text-sm"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block space-y-1">
              <span className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                3. Luận điểm thân bài 2 (Ý / Phản biện)
              </span>
              <input
                type="text"
                value={value.point2}
                onChange={(e) => onChange({ ...value, point2: e.target.value })}
                placeholder="Ý chính 2 hoặc góc nhìn phản biện cân bằng..."
                data-testid="plan-gate-point2"
                className="w-full min-h-[44px] rounded-[var(--radius-sm)] border px-3 py-2 text-base sm:text-sm"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              />
            </label>
            <input
              type="text"
              value={value.example2}
              onChange={(e) => onChange({ ...value, example2: e.target.value })}
              placeholder="Ví dụ cụ thể 2 (tuỳ chọn nếu thân 1 đã có ví dụ sắc nét)..."
              data-testid="plan-gate-example2"
              className="w-full min-h-[44px] rounded-[var(--radius-sm)] border px-3 py-2 text-base sm:text-sm"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            />
          </div>
        </div>
      </div>

      {/* Idea Bank gợi ý tối đa 2 ý */}
      {suggestions.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Lightbulb className="w-4 h-4" />}
              disabled={revealedIdeas >= suggestions.length}
              onClick={() => setRevealedIdeas((n) => Math.min(suggestions.length, n + 1))}
              data-testid="plan-gate-idea-btn"
            >
              {revealedIdeas === 0
                ? 'Bí ý? Gợi ý 1 ý từ Idea Bank (tối đa 2)'
                : revealedIdeas < suggestions.length
                  ? `Xem thêm ý thứ 2 (${revealedIdeas}/${suggestions.length})`
                  : `Đã mở tối đa ${suggestions.length}/2 ý gợi ý`}
            </Button>

            {onComplete && readiness.isReady && (
              <Button
                variant="secondary"
                size="sm"
                onClick={onComplete}
                data-testid="plan-gate-complete-btn"
              >
                {completeLabelVi}
              </Button>
            )}
          </div>

          {revealedIdeas > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5" data-testid="plan-gate-ideas-list">
              {suggestions.slice(0, revealedIdeas).map((idea, idx) => (
                <div
                  key={idea.id}
                  className="rounded-[var(--radius-sm)] border p-3 text-xs space-y-1.5"
                  style={{
                    backgroundColor: 'var(--color-surface)',
                    borderColor: 'var(--color-border)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold" style={{ color: 'var(--color-writing)' }}>
                      Gợi ý #{idx + 1} · {idea.subAngle}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => applyIdeaToSlot(idea, idx === 0 ? 1 : 2)}
                      data-testid={`plan-gate-apply-idea-${idx}`}
                    >
                      Chèn vào Ý {idx + 1}
                    </Button>
                  </div>
                  <p style={{ color: 'var(--color-text)' }}>
                    <strong>Ý:</strong> {idea.claim}
                  </p>
                  <p style={{ color: 'var(--color-text-dim)' }}>
                    <strong>Ví dụ:</strong> {idea.concreteExample}
                  </p>
                  {idea.c1Collocations.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {idea.c1Collocations.slice(0, 3).map((col) => (
                        <span
                          key={col}
                          className="rounded-full border px-2 py-0.5 font-mono text-[11px]"
                          style={{
                            borderColor: 'var(--color-border)',
                            color: 'var(--color-info)',
                          }}
                        >
                          {col}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PlanGate;
