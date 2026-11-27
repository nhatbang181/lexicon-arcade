import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Stethoscope } from 'lucide-react';
import { db as defaultDb, type LexiconV3DB } from '../../core/storage/db';
import { Button, Card, Pill, formatSeconds } from '../../design/components';

export type PostMortemReason = 'understood' | 'lucky' | 'trapped' | 'skimmed' | 'vocab_gap';

export interface PostMortemReasonMeta {
  id: PostMortemReason;
  labelVi: string;
  shortDescVi: string;
  adviceVi: string;
}

export const POST_MORTEM_REASONS: readonly PostMortemReasonMeta[] = [
  {
    id: 'understood',
    labelVi: 'Hiểu rồi',
    shortDescVi: 'Xem giải là hiểu ngay, lỗi sơ suất nhỏ',
    adviceVi: 'Duy trì bước kiểm chứng 5 giây trước khi chốt đáp án.',
  },
  {
    id: 'lucky',
    labelVi: 'Ăn may',
    shortDescVi: 'Đúng kết luận nhưng đoán mò hoặc sai vật chứng',
    adviceVi: 'Luyện Đọc ngược để ép não bám đúng câu bằng chứng thay vì cảm tính.',
  },
  {
    id: 'trapped',
    labelVi: 'Dính bẫy',
    shortDescVi: 'Bị lừa bởi từ khóa lặp, lượng từ hoặc phương án nhiễu',
    adviceVi: 'Đọc kỹ lượng từ (all/only/most) và phân biệt ý chính với chi tiết bẫy.',
  },
  {
    id: 'skimmed',
    labelVi: 'Đọc lướt',
    shortDescVi: 'Đọc quá nhanh, bỏ sót vế câu hoặc giới hạn từ',
    adviceVi: 'Chậm lại ở câu chứa bằng chứng và kiểm số từ trước khi nộp.',
  },
  {
    id: 'vocab_gap',
    labelVi: 'Thiếu từ',
    shortDescVi: 'Không nhận ra từ đồng nghĩa / paraphrase trong bài',
    adviceVi: 'Lưu ngay cặp paraphrase vào V3 Ao cặp để lịch ôn thông minh nhắc lại tuần này.',
  },
];

export interface PostMortemItem {
  id: string;
  label: string;
  status: 'wrong' | 'lucky';
  userAnswer: string;
  correctAnswer: string;
}

export interface PostMortemLogEntry {
  ts: number;
  gameId: string;
  passageId: string;
  tags: Record<string, PostMortemReason>;
}

export const POST_MORTEM_KV_KEY = 'post_mortem_log_v1';
const POST_MORTEM_TARGET_SEC = 90;

export function summarizePostMortem(tags: Readonly<Record<string, PostMortemReason>>): {
  totalTagged: number;
  counts: Record<PostMortemReason, number>;
  topReason: PostMortemReason | null;
} {
  const counts: Record<PostMortemReason, number> = {
    understood: 0,
    lucky: 0,
    trapped: 0,
    skimmed: 0,
    vocab_gap: 0,
  };
  let totalTagged = 0;
  for (const reason of Object.values(tags)) {
    counts[reason] = (counts[reason] ?? 0) + 1;
    totalTagged += 1;
  }
  let topReason: PostMortemReason | null = null;
  let topCount = 0;
  for (const meta of POST_MORTEM_REASONS) {
    if (counts[meta.id] > topCount) {
      topCount = counts[meta.id];
      topReason = meta.id;
    }
  }
  return { totalTagged, counts, topReason };
}

export async function savePostMortemLog(
  entry: PostMortemLogEntry,
  database: LexiconV3DB = defaultDb,
): Promise<void> {
  try {
    const row = await database.kv.get(POST_MORTEM_KV_KEY);
    const prev = Array.isArray(row?.value) ? (row.value as PostMortemLogEntry[]) : [];
    const next = [...prev.slice(-99), entry];
    await database.kv.put({ key: POST_MORTEM_KV_KEY, value: next });
  } catch {
    // Ignore storage error
  }
}

export async function readPostMortemLogs(
  database: LexiconV3DB = defaultDb,
): Promise<PostMortemLogEntry[]> {
  try {
    const row = await database.kv.get(POST_MORTEM_KV_KEY);
    return Array.isArray(row?.value) ? (row.value as PostMortemLogEntry[]) : [];
  } catch {
    return [];
  }
}

export interface PostMortemProps {
  gameId: string;
  passageId: string;
  items: readonly PostMortemItem[];
  onComplete?: (tags: Record<string, PostMortemReason>) => void;
  className?: string;
}

export const PostMortem: React.FC<PostMortemProps> = ({
  gameId,
  passageId,
  items,
  onComplete,
  className = '',
}) => {
  const [tags, setTags] = useState<Record<string, PostMortemReason>>({});
  const [saved, setSaved] = useState(false);
  const [remainingSec, setRemainingSec] = useState(POST_MORTEM_TARGET_SEC);

  useEffect(() => {
    if (saved || items.length === 0) return;
    const id = window.setInterval(() => {
      setRemainingSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [saved, items.length]);

  const summary = useMemo(() => summarizePostMortem(tags), [tags]);
  const allTagged = items.length > 0 && summary.totalTagged >= items.length;
  const topMeta = summary.topReason
    ? POST_MORTEM_REASONS.find((r) => r.id === summary.topReason)
    : undefined;

  if (items.length === 0) return null;

  const handleSave = async () => {
    await savePostMortemLog({
      ts: Date.now(),
      gameId,
      passageId,
      tags,
    });
    setSaved(true);
    onComplete?.(tags);
  };

  return (
    <Card padding="md" className={`space-y-3.5 ${className}`} data-testid="post-mortem-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Stethoscope className="w-4 h-4 shrink-0" style={{ color: 'var(--color-partial)' }} aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
              Mổ đề 90 giây ({summary.totalTagged}/{items.length} câu)
            </h3>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Gắn nhanh nguyên nhân cho từng câu sai / câu ăn may để Hôm nay lên lịch bù đúng chỗ.
            </p>
          </div>
        </div>

        <Pill tone={saved ? 'correct' : remainingSec === 0 ? 'partial' : 'neutral'} icon={<Clock className="w-3.5 h-3.5" />}>
          {saved ? 'Đã lưu sổ mổ đề' : formatSeconds(remainingSec)}
        </Pill>
      </div>

      {saved ? (
        <div
          className="p-3 rounded-[var(--radius-md)] border space-y-1.5 text-xs"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-correct) 10%, var(--color-surface-2))',
            borderColor: 'color-mix(in srgb, var(--color-correct) 40%, var(--color-border))',
            color: 'var(--color-text)',
          }}
          data-testid="post-mortem-saved-summary"
        >
          <div className="flex items-center gap-1.5 font-bold" style={{ color: 'var(--color-correct)' }}>
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Đã ghi nhận phân tích mổ đề ({summary.totalTagged} câu)</span>
          </div>
          {topMeta && (
            <p style={{ color: 'var(--color-text-dim)' }}>
              Nguyên nhân nổi bật nhất: <strong style={{ color: 'var(--color-text)' }}>{topMeta.labelVi}</strong> — {topMeta.adviceVi}
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="space-y-2.5">
            {items.map((item) => {
              const selectedReason = tags[item.id];
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-[var(--radius-md)] border space-y-2"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: selectedReason ? 'var(--color-reading)' : 'var(--color-border)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold" style={{ color: 'var(--color-text)' }}>
                      {item.label}
                    </span>
                    <Pill tone={item.status === 'lucky' ? 'partial' : 'wrong'}>
                      {item.status === 'lucky' ? 'Đúng ăn may' : `Bạn: ${item.userAnswer} → ${item.correctAnswer}`}
                    </Pill>
                  </div>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Nguyên nhân cho ${item.label}`}>
                    {POST_MORTEM_REASONS.map((meta) => {
                      const active = selectedReason === meta.id;
                      return (
                        <button
                          key={meta.id}
                          type="button"
                          aria-pressed={active}
                          data-testid={`post-mortem-${item.id}-${meta.id}`}
                          onClick={() =>
                            setTags((prev) => ({
                              ...prev,
                              [item.id]: meta.id,
                            }))
                          }
                          className="min-h-[44px] px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer transition-colors"
                          style={{
                            backgroundColor: active
                              ? 'color-mix(in srgb, var(--color-reading) 18%, var(--color-surface))'
                              : 'var(--color-surface)',
                            borderColor: active ? 'var(--color-reading)' : 'var(--color-border)',
                            color: active ? 'var(--color-reading)' : 'var(--color-text-dim)',
                          }}
                          title={meta.shortDescVi}
                        >
                          {meta.labelVi}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button
              variant="primary"
              skill="reading"
              disabled={!allTagged}
              onClick={() => void handleSave()}
              data-testid="post-mortem-save-btn"
            >
              {allTagged ? 'Lưu mổ đề 90s' : `Gắn đủ ${items.length - summary.totalTagged} câu còn lại`}
            </Button>
          </div>
        </>
      )}
    </Card>
  );
};
