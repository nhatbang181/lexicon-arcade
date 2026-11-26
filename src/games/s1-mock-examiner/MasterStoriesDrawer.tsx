import React, { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  Check,
  Compass,
  Save,
  Sparkles,
} from 'lucide-react';
import type { SpeakingCueCard } from '../../core/content/schemas';
import { Button, Pill, Sheet } from '../../design/components';
import {
  findRecommendedMasterStories,
  saveMasterStoryPersonalization,
  type MasterStoryPersonalizationMap,
} from './engine';
import type { MasterStory } from './speakingLoader';

export interface MasterStoriesDrawerProps {
  open: boolean;
  onClose: () => void;
  stories: readonly MasterStory[];
  activeCueCard?: SpeakingCueCard | null;
  personalization: MasterStoryPersonalizationMap;
  onPersonalizationChange: (next: MasterStoryPersonalizationMap) => void;
  /** Optional quick button during Part 2 Prep to insert personalized bullets into notes. */
  onInsertNotes?: (notesText: string) => void;
}

/**
 * 15 Master Stories Drawer (`story_chaining_map_15.json`):
 * - Recommends best matching Master Story + 4-Step Pivot for the active Part 2 Cue Card
 * - Lets Bang personalize `personalizationSlotsVi` with real life details (persisted in `db.kv['s1_master_stories_user']`)
 * - Displays `universalC1Chunks` and `universalGrammar`
 */
export const MasterStoriesDrawer: React.FC<MasterStoriesDrawerProps> = ({
  open,
  onClose,
  stories,
  activeCueCard,
  personalization,
  onPersonalizationChange,
  onInsertNotes,
}) => {
  const recommended = useMemo(
    () => findRecommendedMasterStories(stories, activeCueCard),
    [stories, activeCueCard],
  );

  const [selectedId, setSelectedId] = useState<string>(recommended[0]?.story.id ?? '');
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (open && recommended.length > 0) {
      const stillExists = recommended.some((r) => r.story.id === selectedId);
      if (!stillExists || recommended[0].isExactMatch) {
        setSelectedId(recommended[0].story.id);
      }
      setSavedToast(false);
    }
  }, [open, recommended, selectedId]);

  const activeRec = useMemo(
    () => recommended.find((r) => r.story.id === selectedId) ?? recommended[0] ?? null,
    [recommended, selectedId],
  );

  const activeSlots = activeRec ? personalization[activeRec.story.id] ?? {} : {};

  const handleSlotChange = (storyId: string, slotLabel: string, value: string) => {
    setSavedToast(false);
    const next: MasterStoryPersonalizationMap = {
      ...personalization,
      [storyId]: {
        ...(personalization[storyId] ?? {}),
        [slotLabel]: value,
      },
    };
    onPersonalizationChange(next);
  };

  const handleSavePersonalization = async () => {
    setSaving(true);
    try {
      await saveMasterStoryPersonalization(personalization);
      setSavedToast(true);
      window.setTimeout(() => setSavedToast(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  const handleInsertIntoPart2Notes = () => {
    if (!activeRec || !onInsertNotes) return;
    const filled = activeRec.story.personalizationSlotsVi
      .map((slot) => {
        const val = activeSlots[slot]?.trim();
        return val ? `- ${val}` : `- ${slot}`;
      })
      .slice(0, 5);
    const chunkLine = activeRec.story.universalC1Chunks[0]
      ? `\nC1: ${activeRec.story.universalC1Chunks[0]}`
      : '';
    onInsertNotes(`${filled.join('\n')}${chunkLine}`);
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      side="right"
      title="Kho 15 Master Stories cá nhân hóa"
      subtitle="Điền chi tiết thật của bạn để bẻ góc linh hoạt sang 64+ Cue Card Part 2 mà không học thuộc vẹt."
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          {onInsertNotes && activeRec && (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleInsertIntoPart2Notes}
              data-testid="s1-story-insert-notes-btn"
            >
              Chèn từ khóa vào ghi chú Part 2
            </Button>
          )}
          <div className="flex items-center gap-2 ml-auto">
            <Button
              variant="primary"
              skill="speaking"
              size="sm"
              loading={saving}
              leftIcon={savedToast ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              onClick={() => void handleSavePersonalization()}
              data-testid="s1-story-save-btn"
            >
              {savedToast ? 'Đã lưu bền' : 'Lưu chi tiết thật'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4 min-w-0" data-testid="s1-master-stories-drawer">
        {/* Selector list */}
        <div className="space-y-1.5">
          <label
            htmlFor="s1-story-select"
            className="text-xs font-bold block"
            style={{ color: 'var(--color-text-dim)' }}
          >
            Chọn khung chuyện ({stories.length} Master Stories)
          </label>
          <select
            id="s1-story-select"
            value={activeRec?.story.id ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
            data-testid="s1-story-select"
            className="w-full rounded-[var(--radius-sm)] border px-3 py-2 text-sm"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          >
            {recommended.map((rec) => (
              <option key={rec.story.id} value={rec.story.id}>
                {rec.isExactMatch ? '★ Khớp đề · ' : ''}
                {rec.story.id} — {rec.story.titleVi}
              </option>
            ))}
          </select>
        </div>

        {activeRec && (
          <div className="space-y-4">
            {/* Story Header */}
            <div
              className="rounded-[var(--radius-md)] border p-3 space-y-1.5"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: activeRec.isExactMatch ? 'var(--color-speaking)' : 'var(--color-border)',
              }}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <Pill tone="speaking" size="sm" icon={<BookMarked className="w-3 h-3" />}>
                  {activeRec.story.id}
                </Pill>
                {activeRec.isExactMatch && (
                  <Pill tone="correct" size="sm">
                    Khớp thẳng Cue Card đang thi
                  </Pill>
                )}
                {activeRec.story.primaryCategories.map((cat) => (
                  <Pill key={cat} tone="neutral" size="sm">
                    {cat}
                  </Pill>
                ))}
              </div>
              <p className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                {activeRec.story.titleVi}
              </p>
              <p className="text-xs italic" style={{ color: 'var(--color-text-dim)' }}>
                {activeRec.story.titleEn} · Phủ {activeRec.story.mappedCueCardCount} Cue Card
              </p>
            </div>

            {/* 4-Step Pivot Guide for current Cue Card */}
            {activeRec.matchedCueCard && (
              <div
                className="rounded-[var(--radius-md)] border p-3 space-y-2 text-xs"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-info) 10%, var(--color-surface-2))',
                  borderColor: 'color-mix(in srgb, var(--color-info) 40%, var(--color-border))',
                }}
                data-testid="s1-story-pivot-4steps"
              >
                <div className="flex items-center gap-1.5 font-bold" style={{ color: 'var(--color-info)' }}>
                  <Compass className="w-4 h-4 shrink-0" />
                  <span>Gợi ý bẻ góc 4 bước cho Cue Card</span>
                </div>
                <ol className="space-y-1.5 list-decimal pl-4 leading-relaxed" style={{ color: 'var(--color-text)' }}>
                  <li>{activeRec.matchedCueCard.pivot4Steps.step1Hook}</li>
                  <li>{activeRec.matchedCueCard.pivot4Steps.step2Bridge}</li>
                  <li>{activeRec.matchedCueCard.pivot4Steps.step3FocusShift}</li>
                  <li>{activeRec.matchedCueCard.pivot4Steps.step4Reflection}</li>
                </ol>
              </div>
            )}

            {/* Personalization Slots (Real details of Bang) */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-dim)' }}>
                Chi tiết thật của bạn (chỉ gõ từ khóa ngắn)
              </h4>
              {activeRec.story.personalizationSlotsVi.map((slot, idx) => (
                <label key={slot} className="block space-y-1 text-xs">
                  <span className="font-medium block" style={{ color: 'var(--color-text)' }}>
                    {idx + 1}. {slot}
                  </span>
                  <input
                    type="text"
                    value={activeSlots[slot] ?? ''}
                    onChange={(e) => handleSlotChange(activeRec.story.id, slot, e.target.value)}
                    placeholder="Điền chi tiết thật ngắn gọn của bạn..."
                    data-testid={`s1-story-slot-${idx}`}
                    className="w-full rounded-[var(--radius-sm)] border px-3 py-2 text-sm"
                    style={{
                      backgroundColor: 'var(--color-surface-2)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-text)',
                    }}
                  />
                </label>
              ))}
            </div>

            {/* Universal C1 Chunks & Grammar */}
            <div
              className="rounded-[var(--radius-md)] border p-3 space-y-2 text-xs"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
              }}
            >
              <div className="flex items-center gap-1.5 font-bold" style={{ color: 'var(--color-speaking)' }}>
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Cụm C1 &amp; Cấu trúc đa năng</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeRec.story.universalC1Chunks.map((chunk, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-1 rounded-[var(--radius-sm)] border font-medium break-words"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-text)',
                    }}
                  >
                    {chunk}
                  </span>
                ))}
              </div>
              <ul className="space-y-1 pt-1 list-disc pl-4" style={{ color: 'var(--color-text-dim)' }}>
                {activeRec.story.universalGrammar.map((g, idx) => (
                  <li key={idx}>{g}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
};

export default MasterStoriesDrawer;
