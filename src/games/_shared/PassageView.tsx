import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, HelpCircle, Minus, Plus } from 'lucide-react';
import type { ReadingPassage, Span } from '../../core/content/schemas';
import {
  Highlighter,
  Pill,
  type TextSpan,
} from '../../design/components';

export type PassageMobileTab = 'passage' | 'question';

export type ReadingPaperMode = 'default' | 'atelier' | 'sepia' | 'exam_white';

const PAPER_MODE_STORAGE_KEY = 'lexicon_reading_paper_mode_v1';

interface PaperThemeSpec {
  id: ReadingPaperMode;
  labelVi: string;
  shortLabelVi: string;
  swatchStyle: React.CSSProperties;
  surfaceStyle?: React.CSSProperties;
}

/**
 * 4 Chế độ Giấy Đọc (02-CO-CHE §3.1) dùng CSS custom properties & oklch() (0 màu hex/rgb cứng).
 */
export const READING_PAPER_MODES: readonly PaperThemeSpec[] = [
  {
    id: 'default',
    labelVi: 'Mặc định theo giao diện',
    shortLabelVi: 'Mặc định',
    swatchStyle: {
      backgroundColor: 'var(--color-surface-2)',
      borderColor: 'var(--color-border)',
    },
  },
  {
    id: 'atelier',
    labelVi: 'Kem ấm Atelier',
    shortLabelVi: 'Kem ấm',
    swatchStyle: {
      backgroundColor: 'oklch(0.976 0.009 80)',
      borderColor: 'oklch(0.78 0.02 80)',
    },
    surfaceStyle: {
      ['--color-surface' as string]: 'oklch(0.976 0.009 80)',
      ['--color-surface-2' as string]: 'oklch(0.948 0.012 80)',
      ['--color-text' as string]: 'oklch(0.255 0.015 245)',
      ['--color-text-dim' as string]: 'oklch(0.45 0.015 245)',
      ['--color-text-faint' as string]: 'oklch(0.42 0.015 245)',
      ['--color-border' as string]: 'oklch(0.84 0.018 80)',
      ['--color-reading' as string]: 'oklch(0.42 0.11 163)',
      ['--color-on-accent' as string]: 'oklch(1 0 0)',
    },
  },
  {
    id: 'sepia',
    labelVi: 'Sepia dịu mắt',
    shortLabelVi: 'Sepia',
    swatchStyle: {
      backgroundColor: 'oklch(0.942 0.028 84)',
      borderColor: 'oklch(0.76 0.038 80)',
    },
    surfaceStyle: {
      ['--color-surface' as string]: 'oklch(0.942 0.028 84)',
      ['--color-surface-2' as string]: 'oklch(0.905 0.032 82)',
      ['--color-text' as string]: 'oklch(0.27 0.025 65)',
      ['--color-text-dim' as string]: 'oklch(0.43 0.025 65)',
      ['--color-text-faint' as string]: 'oklch(0.42 0.025 65)',
      ['--color-border' as string]: 'oklch(0.81 0.035 80)',
      ['--color-reading' as string]: 'oklch(0.42 0.11 163)',
      ['--color-on-accent' as string]: 'oklch(1 0 0)',
    },
  },
  {
    id: 'exam_white',
    labelVi: 'Trắng chuẩn thi máy',
    shortLabelVi: 'Thi máy',
    swatchStyle: {
      backgroundColor: 'oklch(1 0 0)',
      borderColor: 'oklch(0.76 0 0)',
    },
    surfaceStyle: {
      ['--color-surface' as string]: 'oklch(1 0 0)',
      ['--color-surface-2' as string]: 'oklch(0.96 0 0)',
      ['--color-text' as string]: 'oklch(0.178 0 0)',
      ['--color-text-dim' as string]: 'oklch(0.42 0 0)',
      ['--color-text-faint' as string]: 'oklch(0.42 0 0)',
      ['--color-border' as string]: 'oklch(0.82 0 0)',
      ['--color-reading' as string]: 'oklch(0.42 0.11 163)',
      ['--color-on-accent' as string]: 'oklch(1 0 0)',
    },
  },
];

export function toCanonicalDataPaper(mode: ReadingPaperMode): 'cream' | 'white' | 'sepia' | 'night' {
  switch (mode) {
    case 'atelier':
      return 'cream';
    case 'sepia':
      return 'sepia';
    case 'exam_white':
      return 'white';
    case 'default':
    default:
      return 'night';
  }
}

export function readInitialPaperMode(): ReadingPaperMode {
  if (typeof window === 'undefined') return 'default';
  try {
    const raw = window.localStorage.getItem(PAPER_MODE_STORAGE_KEY);
    if (raw === 'default' || raw === 'atelier' || raw === 'sepia' || raw === 'exam_white') {
      return raw;
    }
    if (raw === 'cream' || raw === 'warm_cream') return 'atelier';
    if (raw === 'white') return 'exam_white';
    if (raw === 'night' || raw === 'warm_night') return 'default';
  } catch {
    // Ignore storage errors in restricted environments
  }
  return 'default';
}

export function persistReadingPaperMode(mode: ReadingPaperMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PAPER_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage restriction
  }
}

export interface PassageViewProps {
  passage: Pick<
    ReadingPassage,
    'title' | 'subtitle' | 'level' | 'paragraphs' | 'glossary' | 'wordCount'
  >;
  highlighterMode?: 'evidence' | 'exam' | 'readonly';
  /** User-selected evidence spans across paragraphs (light blue) */
  userEvidence?: readonly Span[];
  /** Gold/correct evidence spans revealed after grading (yellow, auto-scrolls) */
  answerEvidence?: readonly Span[];
  /** Exam mode highlights keyed by paragraph label */
  examHighlightsByPara?: Readonly<Record<string, readonly TextSpan[]>>;
  /** Called when learner selects an evidence span */
  onSelectEvidence?: (span: Span) => void;
  /** Exam mode highlight callbacks */
  onAddExamHighlight?: (paragraph: string, span: TextSpan) => void;
  onUpdateExamNote?: (paragraph: string, spanId: string, note: string) => void;
  onRemoveExamHighlight?: (paragraph: string, spanId: string) => void;
  /** Show glossary toggle button (training low levels only, never in exam) */
  allowGlossary?: boolean;
  defaultShowGlossary?: boolean;
  /** Highlight a specific paragraph label as a hint (Level 1-4) */
  hintedParagraph?: string | null;
  /** Optional paragraph label to scroll into view (e.g. jump from ExplanationV2Card) */
  jumpToParagraph?: { label: string; nonce: number } | null;
  /** Optional controlled paper mode */
  paperMode?: ReadingPaperMode;
  onPaperModeChange?: (mode: ReadingPaperMode) => void;
  /** Controlled or uncontrolled "click a sentence to select it" helper */
  clickSelectsSentence?: boolean;
  onToggleClickSelectsSentence?: (next: boolean) => void;
  /** Optional controlled mobile tab (< 900px) */
  activeMobileTab?: PassageMobileTab;
  onMobileTabChange?: (tab: PassageMobileTab) => void;
  /** Header label for passage pane */
  passageHeading?: string;
  /** Label for question tab on < 900px */
  questionTabLabel?: string;
  /** Optional indicator count on question tab */
  questionTabBadge?: string;
  /** Right column content (question card / controls). If omitted, renders single column. */
  children?: React.ReactNode;
  className?: string;
}

const MIN_FONT_SIZE = 16;
const MAX_FONT_SIZE = 22;

const PassageViewBase: React.FC<PassageViewProps> = ({
  passage,
  highlighterMode = 'evidence',
  userEvidence = [],
  answerEvidence = [],
  examHighlightsByPara = {},
  onSelectEvidence,
  onAddExamHighlight,
  onUpdateExamNote,
  onRemoveExamHighlight,
  allowGlossary = false,
  defaultShowGlossary = false,
  hintedParagraph = null,
  jumpToParagraph = null,
  paperMode: controlledPaperMode,
  onPaperModeChange,
  clickSelectsSentence,
  onToggleClickSelectsSentence,
  activeMobileTab,
  onMobileTabChange,
  passageHeading,
  questionTabLabel = 'Câu hỏi',
  questionTabBadge,
  children,
  className = '',
}) => {
  const [internalTab, setInternalTab] = useState<PassageMobileTab>('passage');
  const [internalSentenceClick, setInternalSentenceClick] = useState(false);
  const [internalPaperMode, setInternalPaperMode] = useState<ReadingPaperMode>(readInitialPaperMode);
  const paraRefs = useRef<Record<string, HTMLDivElement | null>>({});
  // Mặc định đóng gọn Glossary trên mobile < 768px để tiêu đề & đoạn A hiện ngay khung đầu (SR-42)
  const [showGlossary, setShowGlossary] = useState(
    () => defaultShowGlossary && (typeof window === 'undefined' ? true : window.innerWidth >= 768),
  );
  const [fontSizePx, setFontSizePx] = useState(18);

  const isExamPaperLocked = highlighterMode === 'exam';
  const activePaperMode: ReadingPaperMode = isExamPaperLocked
    ? 'exam_white'
    : (controlledPaperMode ?? internalPaperMode);

  const handleSelectPaperMode = (nextMode: ReadingPaperMode) => {
    if (isExamPaperLocked) return;
    if (onPaperModeChange) onPaperModeChange(nextMode);
    else setInternalPaperMode(nextMode);
    try {
      window.localStorage.setItem(PAPER_MODE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore storage errors
    }
  };

  const activePaperSpec =
    READING_PAPER_MODES.find((m) => m.id === activePaperMode) ?? READING_PAPER_MODES[0];

  useEffect(() => {
    if (!jumpToParagraph) return;
    const el = paraRefs.current[jumpToParagraph.label];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [jumpToParagraph]);

  const currentTab = activeMobileTab ?? internalTab;
  const setTab = (tab: PassageMobileTab) => {
    if (onMobileTabChange) onMobileTabChange(tab);
    else setInternalTab(tab);
  };

  const isSentenceClick = clickSelectsSentence ?? internalSentenceClick;
  const toggleSentenceClick = () => {
    const next = !isSentenceClick;
    if (onToggleClickSelectsSentence) onToggleClickSelectsSentence(next);
    else setInternalSentenceClick(next);
  };

  const userSpansByPara = useMemo(() => {
    const map: Record<string, TextSpan[]> = {};
    for (const sp of userEvidence) {
      if (!map[sp.paragraph]) map[sp.paragraph] = [];
      map[sp.paragraph].push({ start: sp.start, end: sp.end, quote: sp.quote });
    }
    return map;
  }, [userEvidence]);

  const answerSpansByPara = useMemo(() => {
    const map: Record<string, TextSpan[]> = {};
    for (const sp of answerEvidence) {
      if (!map[sp.paragraph]) map[sp.paragraph] = [];
      map[sp.paragraph].push({ start: sp.start, end: sp.end, quote: sp.quote });
    }
    return map;
  }, [answerEvidence]);

  const hasGlossary = allowGlossary && Boolean(passage.glossary && passage.glossary.length > 0);
  const activeGlossaryTerms = useMemo(
    () => (hasGlossary && showGlossary ? passage.glossary ?? [] : []),
    [hasGlossary, showGlossary, passage.glossary],
  );

  const passagePane = useMemo(
    () => (
    <section
      aria-label="Bài đọc"
      className="rounded-[var(--radius-lg)] border flex flex-col min-h-0 overflow-hidden"
      style={{
        backgroundColor: 'var(--color-surface)',
        borderColor: 'var(--color-border)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      {/* Passage toolbar */}
      <div
        className="px-3 sm:px-4 py-1.5 sm:py-2.5 border-b flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 shrink-0"
        style={{
          borderColor: 'var(--color-border)',
          background:
            'linear-gradient(90deg, color-mix(in srgb, var(--color-reading) 8%, var(--color-surface)), var(--color-surface))',
        }}
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <img
            src={`${import.meta.env.BASE_URL}assets/icons/fluent/ui/bookmark.webp`}
            alt=""
            aria-hidden="true"
            loading="eager"
            width={28}
            height={28}
            className="w-6 h-6 sm:w-8 sm:h-8 shrink-0 object-contain"
          />
          <span
            className="text-xs font-semibold uppercase tracking-wider truncate"
            style={{ color: 'var(--color-text-dim)' }}
          >
            {passageHeading ?? `${passage.level} · ${passage.wordCount} từ`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {highlighterMode === 'evidence' && (
            <button
              type="button"
              onClick={toggleSentenceClick}
              aria-pressed={isSentenceClick}
              data-testid="toggle-sentence-select"
              className="inline-flex items-center gap-1 min-h-[44px] px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-xs font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: isSentenceClick
                  ? 'color-mix(in srgb, var(--color-info) 16%, var(--color-surface))'
                  : 'var(--color-surface-2)',
                borderColor: isSentenceClick ? 'var(--color-info)' : 'var(--color-border)',
                color: isSentenceClick ? 'var(--color-text)' : 'var(--color-text-dim)',
              }}
              title="Chạm/click một câu bất kỳ để bôi cả câu làm vật chứng"
            >
              <img
                src={`${import.meta.env.BASE_URL}assets/icons/fluent/ui/goal.webp`}
                alt=""
                aria-hidden="true"
                loading="eager"
                width={32}
                height={32}
                className="w-8 h-8 -my-1.5 shrink-0 object-contain"
              />
              <span>Chọn câu</span>
            </button>
          )}

          {hasGlossary && (
            <button
              type="button"
              onClick={() => setShowGlossary((v) => !v)}
              aria-pressed={showGlossary}
              data-testid="toggle-glossary"
              className="inline-flex items-center gap-1 min-h-[44px] px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-xs font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: showGlossary
                  ? 'color-mix(in srgb, var(--color-reading) 16%, var(--color-surface))'
                  : 'var(--color-surface-2)',
                borderColor: showGlossary ? 'var(--color-reading)' : 'var(--color-border)',
                color: showGlossary ? 'var(--color-text)' : 'var(--color-text-dim)',
              }}
            >
              <img
                src={`${import.meta.env.BASE_URL}assets/icons/fluent/ui/lightbulb.webp`}
                alt=""
                aria-hidden="true"
                loading="eager"
                width={32}
                height={32}
                className="w-8 h-8 -my-1.5 shrink-0 object-contain"
              />
              <span>Từ vựng ({passage.glossary?.length ?? 0})</span>
            </button>
          )}

          {/* 4 Chế độ Giấy Đọc (khóa cứng về trắng chuẩn thi máy khi highlighterMode === 'exam') */}
          {!isExamPaperLocked && (
            <div
              className="inline-flex items-center gap-1 p-0.5 rounded-[var(--radius-sm)] border"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
              }}
              role="group"
              aria-label="Chế độ giấy đọc"
              data-testid="passage-paper-mode-group"
            >
              {READING_PAPER_MODES.map((pm) => {
                const active = activePaperMode === pm.id;
                return (
                  <button
                    key={pm.id}
                    type="button"
                    aria-pressed={active}
                    aria-label={`Giấy đọc: ${pm.labelVi}`}
                    title={pm.labelVi}
                    data-testid={`paper-mode-${pm.id}`}
                    onClick={() => handleSelectPaperMode(pm.id)}
                    className="inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] sm:min-w-0 px-2 py-1 rounded-[var(--radius-sm)] text-xs font-medium cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active
                        ? 'color-mix(in srgb, var(--color-reading) 16%, var(--color-surface))'
                        : 'transparent',
                      color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="w-3.5 h-3.5 rounded-full border shrink-0"
                      style={pm.swatchStyle}
                    />
                    <span className="hidden md:inline whitespace-nowrap">{pm.shortLabelVi}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Font size adjuster 16..22px — never shifts char offsets (ẩn trên mobile < 640px để tiêu đề hiện cao, luôn có trên sm+) */}
          <div
            className="hidden sm:inline-flex items-center rounded-[var(--radius-sm)] border overflow-hidden"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
            }}
          >
            <button
              type="button"
              onClick={() => setFontSizePx((s) => Math.max(MIN_FONT_SIZE, s - 1))}
              disabled={fontSizePx <= MIN_FONT_SIZE}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-xs cursor-pointer disabled:opacity-40"
              style={{ color: 'var(--color-text-dim)' }}
              aria-label="Giảm cỡ chữ bài đọc"
              title="Giảm cỡ chữ"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span
              className="px-1.5 text-xs font-semibold tabular-nums"
              style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
            >
              {fontSizePx}
            </span>
            <button
              type="button"
              onClick={() => setFontSizePx((s) => Math.min(MAX_FONT_SIZE, s + 1))}
              disabled={fontSizePx >= MAX_FONT_SIZE}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-xs cursor-pointer disabled:opacity-40"
              style={{ color: 'var(--color-text-dim)' }}
              aria-label="Tăng cỡ chữ bài đọc"
              title="Tăng cỡ chữ"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible glossary panel */}
      {hasGlossary && showGlossary && passage.glossary && (
        <div
          className="px-5 py-3 border-b space-y-1.5"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-reading) 6%, var(--color-surface-2))',
            borderColor: 'var(--color-border)',
          }}
          data-testid="passage-glossary-panel"
        >
          <div className="text-xs font-semibold" style={{ color: 'var(--color-reading)' }}>
            Từ vựng hỗ trợ
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {passage.glossary.map((g) => (
              <span key={g.term} style={{ color: 'var(--color-text)' }}>
                <strong>{g.term}:</strong>{' '}
                <span style={{ color: 'var(--color-text-dim)' }}>{g.meaningVi}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Scrollable passage body */}
      <div
        tabIndex={0}
        aria-label="Nội dung bài đọc"
        data-ui="passage"
        data-paper-mode={activePaperMode}
        data-paper={toCanonicalDataPaper(activePaperMode)}
        className="p-3.5 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto min-[900px]:max-h-[calc(100vh-190px)] focus:outline-none focus-visible:ring-2 transition-colors"
        style={{
          ...activePaperSpec.surfaceStyle,
          backgroundColor: 'var(--color-surface)',
          color: 'var(--color-text)',
        }}
      >
        <header className="space-y-1.5 pb-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
          <h2
            className="text-xl sm:text-2xl font-bold leading-snug"
            style={{ color: 'var(--color-text)' }}
          >
            {passage.title}
          </h2>
          {passage.subtitle && (
            <p className="text-sm italic" style={{ color: 'var(--color-text-dim)' }}>
              {passage.subtitle}
            </p>
          )}
        </header>

        <div className="space-y-5">
          {passage.paragraphs.map((para) => {
            const isHinted = hintedParagraph === para.label;
            return (
              <div
                key={para.label}
                ref={(el) => {
                  paraRefs.current[para.label] = el;
                }}
                className="flex items-start gap-3 sm:gap-4"
              >
                <div className="sticky top-2 shrink-0 pt-1">
                  <span
                    className="inline-flex items-center justify-center w-7 h-7 rounded-[var(--radius-sm)] border text-xs font-bold"
                    style={{
                      fontFamily: 'var(--font-mono)',
                      backgroundColor: isHinted
                        ? 'color-mix(in srgb, var(--color-reading) 18%, var(--color-surface))'
                        : 'var(--color-surface-2)',
                      borderColor: isHinted ? 'var(--color-reading)' : 'var(--color-border)',
                      color: isHinted ? 'var(--color-reading)' : 'var(--color-text-dim)',
                    }}
                  >
                    {para.label}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <Highlighter
                    paragraphLabel={para.label}
                    text={para.text}
                    mode={highlighterMode}
                    clickSelectsSentence={isSentenceClick}
                    userSpans={userSpansByPara[para.label]}
                    answerSpans={answerSpansByPara[para.label]}
                    examHighlights={examHighlightsByPara[para.label]}
                    glossaryTerms={activeGlossaryTerms}
                    fontSizePx={fontSizePx}
                    hinted={isHinted}
                    onSelectSpan={(sp) =>
                      onSelectEvidence?.({
                        paragraph: para.label,
                        start: sp.start,
                        end: sp.end,
                        quote: sp.quote ?? para.text.slice(sp.start, sp.end),
                      })
                    }
                    onAddExamHighlight={(sp) => onAddExamHighlight?.(para.label, sp)}
                    onUpdateExamNote={(id, note) => onUpdateExamNote?.(para.label, id, note)}
                    onRemoveExamHighlight={(id) => onRemoveExamHighlight?.(para.label, id)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
    ),
    // Memoize passage pane so right-column interactions (e.g. R3 POS chips) don't re-render every Highlighter
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      passage,
      passageHeading,
      highlighterMode,
      isSentenceClick,
      hasGlossary,
      showGlossary,
      isExamPaperLocked,
      activePaperMode,
      activePaperSpec,
      fontSizePx,
      hintedParagraph,
      userSpansByPara,
      answerSpansByPara,
      examHighlightsByPara,
      activeGlossaryTerms,
      onSelectEvidence,
      onAddExamHighlight,
      onUpdateExamNote,
      onRemoveExamHighlight,
    ],
  );

  if (!children) {
    return <div className={className}>{passagePane}</div>;
  }

  return (
    <div className={`space-y-1.5 sm:space-y-3 ${className}`}>
      {/* Mobile / Narrow (< 900px) tab bar: "Bài đọc | Câu hỏi" */}
      <div
        className="min-[900px]:hidden flex items-center gap-1 p-1 rounded-[var(--radius-md)] border"
        style={{
          backgroundColor: 'var(--color-surface-2)',
          borderColor: 'var(--color-border)',
        }}
        role="tablist"
        aria-label="Chuyển giữa Bài đọc và Câu hỏi"
      >
        <button
          type="button"
          role="tab"
          aria-selected={currentTab === 'passage'}
          onClick={() => setTab('passage')}
          data-testid="mobile-tab-passage"
          className="flex-1 min-h-[44px] px-3 py-2 rounded-[var(--radius-sm)] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          style={{
            backgroundColor: currentTab === 'passage' ? 'var(--color-surface)' : 'transparent',
            color: currentTab === 'passage' ? 'var(--color-text)' : 'var(--color-text-dim)',
          }}
        >
          <FileText className="w-4 h-4" />
          <span>Bài đọc</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={currentTab === 'question'}
          onClick={() => setTab('question')}
          data-testid="mobile-tab-question"
          className="flex-1 min-h-[44px] px-3 py-2 rounded-[var(--radius-sm)] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          style={{
            backgroundColor: currentTab === 'question' ? 'var(--color-surface)' : 'transparent',
            color: currentTab === 'question' ? 'var(--color-text)' : 'var(--color-text-dim)',
          }}
        >
          <HelpCircle className="w-4 h-4" />
          <span>{questionTabLabel}</span>
          {questionTabBadge && <Pill tone="neutral">{questionTabBadge}</Pill>}
        </button>
      </div>

      {/* Responsive 2-column split on >= 900px (and 7/5 on >= 1024px) */}
      <div className="min-[900px]:grid min-[900px]:grid-cols-12 min-[900px]:gap-5 items-start">
        <div
          className={`min-[900px]:col-span-6 lg:col-span-7 ${
            currentTab === 'passage' ? 'block' : 'hidden min-[900px]:block'
          }`}
        >
          {passagePane}
        </div>
        <div
          className={`min-[900px]:col-span-6 lg:col-span-5 min-[900px]:max-h-[calc(100vh-190px)] min-[900px]:overflow-y-auto ${
            currentTab === 'question' ? 'block' : 'hidden min-[900px]:block'
          }`}
        >
          {children}
        </div>
      </div>
    </div>
  );
};

export const PassageView = React.memo(PassageViewBase);
PassageView.displayName = 'PassageView';
