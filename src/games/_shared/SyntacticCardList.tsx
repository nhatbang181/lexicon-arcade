import React, { useState } from 'react';
import { BookmarkCheck, BookmarkPlus, ChevronDown, ChevronUp, Layers } from 'lucide-react';
import type { ReadingPassage } from '../../core/content/schemas';
import { userItemRepo } from '../../core/storage/repos/userItemRepo';
import { Card, Pill } from '../../design/components';

export interface SyntacticHarvestChunk {
  span: string;
  meaningVi: string;
  register: 'academic' | 'neutral';
}

export interface SyntacticSentenceCard {
  paragraphId?: string;
  fullSentence: string;
  coreSvo: string;
  clauseBreakdownVi: string[];
  harvestChunks: SyntacticHarvestChunk[];
}

export interface SyntacticCardListProps {
  cards: readonly SyntacticSentenceCard[];
  passageId?: string;
  defaultExpanded?: boolean;
  className?: string;
}

function slugifyChunk(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
}

/**
 * Fallback nhẹ cho 24 bài đọc cũ chưa có sẵn `syntacticCards`:
 * tự trích tối đa 3 câu phức dài nhất từ bài đọc, tách khung S-V-O sơ bộ và ghi chú mệnh đề.
 */
export function buildFallbackSyntacticCards(
  passage: Pick<ReadingPassage, 'paragraphs'>,
  limit = 3,
): SyntacticSentenceCard[] {
  const candidates: Array<{ paragraphId: string; sentence: string; words: number }> = [];
  for (const para of passage.paragraphs) {
    const splits = para.text.split(/(?<=[.!?])\s+/);
    for (const raw of splits) {
      const s = raw.trim();
      const words = s.split(/\s+/).filter(Boolean).length;
      if (words >= 18 && words <= 55) {
        candidates.push({ paragraphId: para.label, sentence: s, words });
      }
    }
  }
  candidates.sort((a, b) => b.words - a.words);

  return candidates.slice(0, limit).map(({ paragraphId, sentence }) => {
    const clauses: string[] = [];
    if (/\b(?:which|that|who|where|whose)\b/i.test(sentence)) {
      clauses.push('Mệnh đề quan hệ (which/that/who): bổ nghĩa danh từ đứng trước.');
    }
    if (/\b(?:although|though|while|whereas|despite|yet|however)\b/i.test(sentence)) {
      clauses.push('Mệnh đề tương phản / nhượng bộ: chú ý vế chính mang lập trường tác giả.');
    }
    if (/\b(?:because|since|as|so that|in order to|therefore)\b/i.test(sentence)) {
      clauses.push('Mệnh đề nguyên nhân – kết quả: bám đúng hướng tác động tránh bẫy đảo chiều.');
    }
    if (clauses.length === 0) {
      clauses.push('Câu học thuật nhiều cụm bổ ngữ: tách cụm giới từ để lộ rõ Chủ ngữ – Động từ chính.');
    }
    const coreSvo = sentence.split(/[,;:]/)[0]?.trim() || sentence.slice(0, 90);
    return {
      paragraphId,
      fullSentence: sentence,
      coreSvo: coreSvo.length < sentence.length ? `${coreSvo} ...` : coreSvo,
      clauseBreakdownVi: clauses,
      harvestChunks: [],
    };
  });
}

export const SyntacticCardList: React.FC<SyntacticCardListProps> = ({
  cards,
  passageId = 'reading',
  defaultExpanded = false,
  className = '',
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [savedChunks, setSavedChunks] = useState<Record<string, boolean>>({});

  if (cards.length === 0) return null;

  const handleHarvestChunk = async (chunk: SyntacticHarvestChunk, sentence: string) => {
    const key = chunk.span.toLowerCase();
    if (savedChunks[key]) return;
    const itemId = `col:syn-${slugifyChunk(`${passageId}-${chunk.span}`) || Date.now()}`;
    try {
      await userItemRepo.upsertWithCard(
        {
          id: itemId,
          kind: 'collocation',
          front: chunk.span,
          back: chunk.meaningVi || chunk.span,
          noteVi: `Trích từ câu học thuật: “${sentence.slice(0, 140)}”`,
          source: 'syntactic_card',
        },
        'col_gap',
        { cardSource: 'user' },
      );
      setSavedChunks((prev) => ({ ...prev, [key]: true }));
    } catch {
      // Ignore storage error
    }
  };

  return (
    <Card padding="md" className={`space-y-3 ${className}`} data-testid="syntactic-card-list">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        data-testid="syntactic-card-toggle"
        className="w-full min-h-[44px] flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 shrink-0" style={{ color: 'var(--color-vocab)' }} aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
              Thẻ cú pháp 3 lớp ({cards.length} câu phức)
            </h3>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Rút gọn khung S–V–O (Linearthinking) · Tách mệnh đề · Nhặt cụm C1
            </p>
          </div>
        </div>
        <span
          className="inline-flex items-center justify-center w-9 h-9 rounded-[var(--radius-sm)] border shrink-0"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-text-dim)',
          }}
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {expanded && (
        <div className="space-y-3 pt-1">
          {cards.map((card, idx) => (
            <article
              key={`${card.paragraphId ?? 'p'}-${idx}`}
              className="p-3.5 rounded-[var(--radius-md)] border space-y-2.5"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{ color: 'var(--color-vocab)' }}
                >
                  Câu #{idx + 1}
                </span>
                {card.paragraphId && <Pill tone="neutral">Đoạn {card.paragraphId}</Pill>}
              </div>

              <p
                className="text-sm leading-relaxed reading-prose"
                style={{ color: 'var(--color-text)' }}
              >
                “{card.fullSentence}”
              </p>

              {/* Lớp 1: Khung S-V-O cốt lõi */}
              <div
                className="p-2.5 rounded-[var(--radius-sm)] border-l-4 text-xs leading-relaxed"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-reading) 10%, var(--color-surface))',
                  borderColor: 'var(--color-reading)',
                  color: 'var(--color-text)',
                }}
              >
                <div className="font-bold mb-0.5" style={{ color: 'var(--color-reading)' }}>
                  Lớp 1 · Rút gọn khung S – V – O:
                </div>
                <span>{card.coreSvo}</span>
              </div>

              {/* Lớp 2: Tách mệnh đề tiếng Việt */}
              {card.clauseBreakdownVi.length > 0 && (
                <div className="space-y-1 text-xs">
                  <div className="font-bold" style={{ color: 'var(--color-info)' }}>
                    Lớp 2 · Tách mệnh đề:
                  </div>
                  <ul className="space-y-1 pl-4 list-disc" style={{ color: 'var(--color-text-dim)' }}>
                    {card.clauseBreakdownVi.map((c, cIdx) => (
                      <li key={cIdx}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Lớp 3: Nhặt cụm C1 */}
              {card.harvestChunks.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-xs font-bold" style={{ color: 'var(--color-vocab)' }}>
                    Lớp 3 · Nhặt cụm C1 vào kho ôn:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {card.harvestChunks.map((chunk, hIdx) => {
                      const saved = Boolean(savedChunks[chunk.span.toLowerCase()]);
                      return (
                        <button
                          key={`${chunk.span}-${hIdx}`}
                          type="button"
                          disabled={saved}
                          onClick={() => void handleHarvestChunk(chunk, card.fullSentence)}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-xs font-medium cursor-pointer disabled:cursor-default transition-colors"
                          style={{
                            backgroundColor: saved
                              ? 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface))'
                              : 'var(--color-surface)',
                            borderColor: saved ? 'var(--color-correct)' : 'var(--color-border)',
                            color: saved ? 'var(--color-correct)' : 'var(--color-text)',
                          }}
                          title={chunk.meaningVi}
                        >
                          {saved ? (
                            <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <BookmarkPlus className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span className="font-semibold">{chunk.span}</span>
                          {chunk.meaningVi && (
                            <span style={{ color: 'var(--color-text-dim)' }}>
                              · {chunk.meaningVi}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </Card>
  );
};
