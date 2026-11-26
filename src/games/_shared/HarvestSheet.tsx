import React, { useEffect, useMemo, useState } from 'react';
import { BookmarkPlus, Check, Sparkles, Sprout } from 'lucide-react';
import type { Face } from '../../core/srs/faces';
import type { UserItemKind } from '../../core/storage/db';
import { userItemRepo } from '../../core/storage/repos/userItemRepo';
import { Button, Pill, Sheet } from '../../design/components';

export const MAX_HARVEST_ITEMS = 5;

export interface HarvestCandidate {
  /** ID ổn định cho userItem; tự sinh từ kind + front/back nếu bỏ trống. */
  id?: string;
  /** Cụm từ gốc hoặc vế câu hỏi (mặt trước thẻ ôn). */
  front: string;
  /** Diễn đạt Band 8 / cụm paraphrase tương đương / nghĩa chuẩn (mặt sau thẻ ôn). */
  back: string;
  /** Ghi chú sắc thái ngắn bằng tiếng Việt. */
  noteVi: string;
  /** Nhóm dữ liệu lưu trong `userItemRepo` (mặc định `'paraphrase'`). */
  kind?: UserItemKind;
  /** Mặt thẻ mở lịch ôn thông minh (mặc định suy từ `kind`). */
  cardFace?: Face;
  /** Câu ví dụ hoặc nhãn ngữ cảnh gọn. */
  contextHint?: string;
  /** Nguồn thu hoạch (vd `'v3_radar'`, `'reading_r1'`, `'listening_l1'`). */
  source?: string;
}

export interface HarvestSheetProps {
  open: boolean;
  onClose: () => void;
  candidates: readonly HarvestCandidate[];
  defaultSource?: string;
  maxSelect?: number;
  title?: string;
  subtitle?: string;
  onHarvested?: (savedCount: number, savedIds: string[]) => void;
  /** Cho phép test hoặc caller tuỳ biến cách lưu. */
  saveCandidate?: (candidate: HarvestCandidate) => Promise<string>;
}

function slugifyHarvestKey(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
}

export function resolveHarvestItemId(candidate: HarvestCandidate): string {
  if (candidate.id && candidate.id.trim().length > 0) {
    return candidate.id.trim();
  }
  const kind = candidate.kind ?? 'paraphrase';
  const prefix =
    kind === 'paraphrase'
      ? 'para:user'
      : kind === 'collocation'
        ? 'col:user'
        : 'err:user';
  const frontSlug = slugifyHarvestKey(candidate.front) || 'item';
  const backSlug = slugifyHarvestKey(candidate.back).slice(0, 16);
  return backSlug ? `${prefix}_${frontSlug}_${backSlug}` : `${prefix}_${frontSlug}`;
}

export function resolveHarvestCardFace(candidate: HarvestCandidate): Face {
  if (candidate.cardFace) return candidate.cardFace;
  switch (candidate.kind) {
    case 'collocation':
      return 'col_gap';
    case 'paraphrase':
      return 'para_match';
    default:
      return 'err_fix';
  }
}

export async function saveHarvestCandidates(
  selected: readonly HarvestCandidate[],
  defaultSource = 'harvest_sheet',
  maxItems = MAX_HARVEST_ITEMS,
): Promise<string[]> {
  const capped = selected.slice(0, Math.max(1, maxItems));
  const savedIds: string[] = [];
  const now = new Date();

  for (const item of capped) {
    const id = resolveHarvestItemId(item);
    const kind: UserItemKind = item.kind ?? 'paraphrase';
    const face = resolveHarvestCardFace(item);
    await userItemRepo.upsertWithCard(
      {
        id,
        kind,
        front: item.front.trim(),
        back: item.back.trim(),
        noteVi: item.noteVi.trim() || 'Thu hoạch cuối bài để ôn chủ động.',
        source: item.source ?? defaultSource,
      },
      face,
      { now, cardSource: 'user', unlocked: true },
    );
    savedIds.push(id);
  }

  return savedIds;
}

const KIND_LABEL_VI: Partial<Record<UserItemKind, string>> = {
  paraphrase: 'Cặp paraphrase',
  collocation: 'Cụm từ C1',
  error: 'Lỗi cần nhớ',
  other: 'Cụm hay',
};

export const HarvestSheet: React.FC<HarvestSheetProps> = ({
  open,
  onClose,
  candidates,
  defaultSource = 'harvest_sheet',
  maxSelect = MAX_HARVEST_ITEMS,
  title = 'Thu hoạch hạt giống ngôn ngữ',
  subtitle = 'Chọn tối đa 5 cụm từ hoặc cặp paraphrase đắt giá nhất để đưa vào sổ ôn thông minh.',
  onHarvested,
  saveCandidate,
}) => {
  const effectiveMax = Math.max(1, Math.min(MAX_HARVEST_ITEMS, maxSelect));

  const normalized = useMemo(
    () =>
      candidates
        .filter((c) => c.front.trim().length > 0 && c.back.trim().length > 0)
        .map((c) => ({ ...c, resolvedId: resolveHarvestItemId(c) })),
    [candidates],
  );

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedIds(normalized.slice(0, Math.min(3, effectiveMax)).map((c) => c.resolvedId));
      setSavedNotice(null);
      setErrorMsg(null);
    }
  }, [open, normalized, effectiveMax]);

  const toggleId = (id: string) => {
    setSavedNotice(null);
    setErrorMsg(null);
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= effectiveMax) {
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleSave = async () => {
    if (saving || selectedIds.length === 0) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const chosen = normalized.filter((c) => selectedIds.includes(c.resolvedId)).slice(0, effectiveMax);
      let savedIds: string[];
      if (saveCandidate) {
        savedIds = [];
        for (const c of chosen) {
          savedIds.push(await saveCandidate({ ...c, id: c.resolvedId }));
        }
      } else {
        savedIds = await saveHarvestCandidates(
          chosen.map((c) => ({ ...c, id: c.resolvedId })),
          defaultSource,
          effectiveMax,
        );
      }
      setSavedNotice(`Đã lưu ${savedIds.length} hạt giống vào sổ ôn tập và Ao cặp!`);
      onHarvested?.(savedIds.length, savedIds);
      window.setTimeout(() => {
        onClose();
      }, 650);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không lưu được mục đã chọn.');
    } finally {
      setSaving(false);
    }
  };

  const limitReached = selectedIds.length >= effectiveMax;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      side="bottom"
      title={title}
      subtitle={subtitle}
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Pill tone={limitReached ? 'writing' : 'vocab'} icon={<Sprout className="w-3.5 h-3.5" />}>
              Đã chọn {selectedIds.length}/{effectiveMax} cụm
            </Pill>
            {limitReached && (
              <span style={{ color: 'var(--color-text-dim)' }}>
                Giữ tối đa {effectiveMax} cụm/bài để lịch ôn nhẹ nhàng.
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Để sau
            </Button>
            <Button
              variant="primary"
              skill="vocab"
              loading={saving}
              disabled={selectedIds.length === 0 || normalized.length === 0}
              leftIcon={<BookmarkPlus className="w-4 h-4" />}
              onClick={() => void handleSave()}
              data-testid="harvest-save-btn"
            >
              Lưu {selectedIds.length > 0 ? `${selectedIds.length} cụm` : 'hạt giống'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-3" data-testid="harvest-sheet-body">
        {savedNotice && (
          <div
            role="status"
            className="rounded-[var(--radius-md)] border px-3 py-2 text-xs sm:text-sm font-semibold flex items-center gap-2"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-correct) 14%, var(--color-surface-2))',
              borderColor: 'var(--color-correct)',
              color: 'var(--color-correct)',
            }}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-[var(--radius-md)] border px-3 py-2 text-xs sm:text-sm font-medium"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-wrong) 12%, var(--color-surface-2))',
              borderColor: 'var(--color-wrong)',
              color: 'var(--color-wrong)',
            }}
          >
            {errorMsg}
          </div>
        )}

        {normalized.length === 0 ? (
          <p className="text-sm py-4 text-center" style={{ color: 'var(--color-text-dim)' }}>
            Chưa có cụm từ nổi bật nào trong phiên này để thu hoạch.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2">
            {normalized.map((item) => {
              const isSelected = selectedIds.includes(item.resolvedId);
              const isDisabled = !isSelected && limitReached;
              const kindLabel = KIND_LABEL_VI[item.kind ?? 'paraphrase'] ?? 'Cụm hay';
              return (
                <button
                  key={item.resolvedId}
                  type="button"
                  disabled={isDisabled}
                  aria-pressed={isSelected}
                  data-testid={`harvest-item-${item.resolvedId}`}
                  onClick={() => toggleId(item.resolvedId)}
                  className="w-full text-left rounded-[var(--radius-md)] border p-3 min-h-[52px] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-start gap-3"
                  style={{
                    backgroundColor: isSelected
                      ? 'color-mix(in srgb, var(--color-vocab) 14%, var(--color-surface-2))'
                      : 'var(--color-surface-2)',
                    borderColor: isSelected ? 'var(--color-vocab)' : 'var(--color-border)',
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="mt-0.5 w-6 h-6 rounded-[var(--radius-sm)] border flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: isSelected ? 'var(--color-vocab)' : 'var(--color-surface)',
                      borderColor: isSelected ? 'var(--color-vocab)' : 'var(--color-border)',
                      color: isSelected ? 'var(--color-on-accent)' : 'transparent',
                    }}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-sm break-words" style={{ color: 'var(--color-text)' }}>
                        {item.front}
                      </span>
                      <span className="text-xs font-bold" style={{ color: 'var(--color-vocab)' }}>
                        ↔
                      </span>
                      <span className="font-bold text-sm break-words" style={{ color: 'var(--color-correct)' }}>
                        {item.back}
                      </span>
                      <span
                        className="ml-auto text-xs px-1.5 py-0.5 rounded shrink-0"
                        style={{
                          backgroundColor: 'var(--color-surface)',
                          color: 'var(--color-text-dim)',
                        }}
                      >
                        {kindLabel}
                      </span>
                    </div>
                    <p className="text-xs leading-snug" style={{ color: 'var(--color-text-dim)' }}>
                      {item.noteVi}
                    </p>
                    {item.contextHint && (
                      <p className="text-xs italic leading-snug" style={{ color: 'var(--color-text-faint)' }}>
                        “{item.contextHint}”
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Sheet>
  );
};

export default HarvestSheet;
