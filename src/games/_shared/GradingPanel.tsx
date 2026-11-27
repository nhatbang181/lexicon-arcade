import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Info,
  Plus,
  RotateCcw,
  Sparkles,
  Star,
  Wand2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  buildGradingPacket,
  computeCalibratedBandRange,
  createInitialTwoStageState,
  isSpeakingResult,
  isSprintResult,
  isWritingResult,
  isWritingResultV2,
  parseGradingResponse,
  postcheckGradingResult,
  shouldAwardRewriteXp,
  stage1View,
  type CriterionFeedback,
  type GradingPacketInput,
  type ParseGradingFailure,
  type ParseGradingSuccess,
  type PostcheckReport,
  type SrsFeedbackItem,
  type Stage1IssueView,
  type TwoStageUnlockState,
} from '../../core/grading';
import { Button, Card, Pill, Toast } from '../../design/components';
import type { SkillColor } from '../../design/components/Button';
import { useFxTier } from '../../design/fx';
import { dur, ease, spring } from '../../design/motion';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface GradingPanelGradedPayload {
  parsed: ParseGradingSuccess;
  postcheck: PostcheckReport;
  rawResponse: string;
}

export interface GradingPanelProps {
  /** Dữ liệu bài làm dùng để tạo gói chấm Markdown. */
  packetInput: GradingPacketInput;
  /** Văn bản gốc của người học để hậu kiểm trích dẫn & đếm từ. */
  sourceText?: string;
  /** Câu trả lời mẫu ở bản DEV để bật nút "Dán kết quả mẫu (DEV)". */
  sampleResponse?: string;
  /** Màu nhấn kỹ năng (mặc định tự suy từ packetInput.kind). */
  skill?: Extract<SkillColor, 'writing' | 'speaking'>;
  /** Danh sách ref kỳ vọng cho bài chấm gộp Sprint. */
  expectedSprintRefs?: string[];
  /** Gọi khi kết quả dán vào vượt qua kiểm tra lược đồ & hậu kiểm. */
  onGraded?: (payload: GradingPanelGradedPayload) => void;
  /** Gọi khi người học mở khóa Giai đoạn 2 của kết quả w-2.0 (tự sửa Draft 2 hoặc mở vội). */
  onTwoStageUnlocked?: (state: TwoStageUnlockState) => void;
  /** Lưu một mục gợi ý vào sổ ôn tập. */
  onAddSrsItem?: (item: SrsFeedbackItem) => void;
  /** Kết quả đã chấm sẵn để hiển thị ngay. */
  initialGraded?: GradingPanelGradedPayload | null;
  /** Chế độ thi thử (tắt hiệu ứng chuyển động & ăn mừng theo B7/SR-24). */
  examMode?: boolean;
  /** Band nền để hiển thị mức chênh trượt số cũ → số mới (W1-10). */
  baselineBand?: number | null;
  /** Nhãn ngắn cho band nền, vd "Bản trước" hoặc "Mốc gần nhất". */
  baselineLabelVi?: string;
  /** Khi nhúng vào màn đã có 1 nút primary riêng (như Kho bài viết), giữ nút ở variant secondary (D6). */
  hidePrimaryVariant?: boolean;
  className?: string;
}

// ---------------------------------------------------------------------------
// Helpers & Pure Vietnamese Mappings (D7)
// ---------------------------------------------------------------------------

const WRITING_CRITERIA_META: ReadonlyArray<{
  key: 'TR_TA' | 'CC' | 'LR' | 'GRA';
  short: string;
  task1Label: string;
  task2Label: string;
}> = [
  {
    key: 'TR_TA',
    short: 'TR/TA',
    task1Label: 'Hoàn thành yêu cầu (TA)',
    task2Label: 'Trả lời đề bài (TR)',
  },
  {
    key: 'CC',
    short: 'CC',
    task1Label: 'Mạch lạc & Liên kết (CC)',
    task2Label: 'Mạch lạc & Liên kết (CC)',
  },
  {
    key: 'LR',
    short: 'LR',
    task1Label: 'Từ vựng học thuật (LR)',
    task2Label: 'Từ vựng học thuật (LR)',
  },
  {
    key: 'GRA',
    short: 'GRA',
    task1Label: 'Ngữ pháp & Độ chính xác (GRA)',
    task2Label: 'Ngữ pháp & Độ chính xác (GRA)',
  },
];

const SPEAKING_CRITERIA_META: ReadonlyArray<{
  key: 'FC' | 'LR' | 'GRA' | 'P';
  short: string;
  label: string;
}> = [
  { key: 'FC', short: 'FC', label: 'Trôi chảy & Mạch lạc (FC)' },
  { key: 'LR', short: 'LR', label: 'Từ vựng học thuật (LR)' },
  { key: 'GRA', short: 'GRA', label: 'Ngữ pháp & Độ chính xác (GRA)' },
  { key: 'P', short: 'P', label: 'Phát âm · ước tính gián tiếp (P)' },
];

const ERROR_TAG_VI: Record<string, string> = {
  l1_collocation: 'Cụm từ dịch sát',
  collocation: 'Kết hợp từ',
  article: 'Mạo từ',
  cohesion: 'Liên kết câu',
  register: 'Văn phong học thuật',
  overgeneralisation: 'Khái quát quá mức',
  repetition: 'Lặp từ',
  development: 'Phát triển ý',
  grammar: 'Ngữ pháp',
  spelling: 'Chính tả',
  word_choice: 'Chọn từ',
  tense: 'Thì động từ',
  preposition: 'Giới từ',
  punctuation: 'Dấu câu',
  clarity: 'Độ rõ nghĩa',
  task_response: 'Bám sát đề',
};

const SRS_KIND_VI: Record<string, string> = {
  collocation: 'Cụm từ hay',
  error: 'Lỗi cần tránh',
  vocab: 'Từ học thuật',
  grammar: 'Cấu trúc câu',
};

const SPRINT_CHECK_VI: Record<string, string> = {
  overallTrend: 'Xu hướng chung',
  keyComparison: 'So sánh nổi bật',
  noDetail: 'Không nhồi số liệu',
  accurate: 'Đúng dữ liệu',
  clearStance: 'Lập trường rõ',
  allParts: 'Đủ vế đề bài',
  relevantIdeas: 'Ý bám trọng tâm',
  developed: 'Có giải thích',
  specificExample: 'Ví dụ cụ thể',
};

function formatErrorTagVi(tag: string): string {
  return ERROR_TAG_VI[tag] ?? tag.replace(/_/g, ' ');
}

function severityLabelVi(sev: 'high' | 'medium' | 'low'): string {
  if (sev === 'high') return 'Ưu tiên sửa';
  if (sev === 'medium') return 'Cần lưu ý';
  return 'Gợi ý nhẹ';
}

function deriveSourceText(input: GradingPacketInput): string {
  switch (input.kind) {
    case 'task1':
    case 'task2':
      return input.essayText;
    case 'speaking':
      return input.turns.map((t) => t.transcript).join('\n');
    case 'w2_overview':
    case 'w2_idea':
    case 's2':
      return input.items.map((i) => i.response).join('\n');
  }
}

function deriveExpectedSprintRefs(input: GradingPacketInput): string[] | undefined {
  switch (input.kind) {
    case 'w2_overview':
    case 'w2_idea':
    case 's2':
      return input.items.map((i) => i.ref);
    default:
      return undefined;
  }
}

function getBandColorVar(band: number): string {
  if (band >= 7.5) return 'var(--color-correct)';
  if (band >= 6.5) return 'var(--color-info)';
  if (band >= 5.5) return 'var(--color-partial)';
  return 'var(--color-wrong)';
}

function confidenceLabelVi(conf: 'low' | 'medium' | 'high'): string {
  if (conf === 'high') return 'Độ tin cậy: cao';
  if (conf === 'medium') return 'Độ tin cậy: vừa';
  return 'Độ tin cậy: thấp';
}

function severityTone(sev: 'high' | 'medium' | 'low'): 'wrong' | 'partial' | 'neutral' {
  if (sev === 'high') return 'wrong';
  if (sev === 'medium') return 'partial';
  return 'neutral';
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

function downloadMarkdownFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Sub-component: Criterion Card with Score Bar & Quotes
// ---------------------------------------------------------------------------

interface CriterionRowProps {
  code: string;
  label: string;
  feedback: CriterionFeedback;
  v2Issues?: Stage1IssueView[];
  defaultOpen?: boolean;
}

const CriterionRow: React.FC<CriterionRowProps> = ({
  code,
  label,
  feedback,
  v2Issues,
  defaultOpen = false,
}) => {
  const [expanded, setExpanded] = useState(defaultOpen);
  const pct = Math.min(100, Math.max(0, (feedback.band / 9) * 100));
  const barColor = getBandColorVar(feedback.band);
  const hasDetails = feedback.strengths.length > 0 || feedback.issues.length > 0;

  return (
    <div
      className="rounded-[var(--radius-md)] border p-4 space-y-3"
      style={{
        backgroundColor: 'var(--color-surface-2)',
        borderColor: 'var(--color-border)',
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="font-mono text-xs font-bold px-2 py-0.5 rounded-[var(--radius-sm)] shrink-0"
              style={{
                backgroundColor: 'var(--color-surface)',
                color: 'var(--color-text)',
                border: '1px solid var(--color-border)',
              }}
            >
              {code}
            </span>
            <span className="text-sm font-semibold truncate" style={{ color: 'var(--color-text)' }}>
              {label}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className="font-mono text-lg font-bold tabular-nums"
            style={{ color: 'var(--color-text)' }}
          >
            {feedback.band.toFixed(1)}
          </span>
          <span className="text-xs font-mono" style={{ color: 'var(--color-text-dim)' }}>
            /9.0
          </span>
        </div>
      </div>

      {/* Thanh điểm tiêu chí */}
      <div
        className="w-full h-2 rounded-full overflow-hidden"
        style={{ backgroundColor: 'var(--color-surface)' }}
        role="progressbar"
        aria-valuenow={feedback.band}
        aria-valuemin={0}
        aria-valuemax={9}
        aria-label={`${label}: ${feedback.band.toFixed(1)}`}
      >
        <div
          className="h-full rounded-full origin-left"
          style={{
            transform: `scaleX(${pct / 100})`,
            backgroundColor: barColor,
          }}
        />
      </div>

      <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
        {feedback.summaryVi}
      </p>

      {hasDetails && (
        <div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1.5 min-h-[44px] py-2 text-xs font-semibold cursor-pointer underline decoration-dotted underline-offset-4"
            style={{ color: 'var(--color-text)' }}
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            <span>
              {expanded ? 'Thu gọn trích dẫn' : 'Xem trích dẫn'} ({feedback.strengths.length} điểm mạnh ·{' '}
              {feedback.issues.length} lỗi)
            </span>
          </button>

          {expanded && (
            <div className="mt-2 space-y-2.5">
              {feedback.strengths.map((s, idx) => (
                <div
                  key={`str-${idx}`}
                  className="rounded-[var(--radius-sm)] border p-3 space-y-1"
                  style={{
                    backgroundColor: 'var(--color-surface)',
                    borderTopColor: 'var(--color-border)',
                    borderRightColor: 'var(--color-border)',
                    borderBottomColor: 'var(--color-border)',
                    borderLeftWidth: '3px',
                    borderLeftColor: 'var(--color-correct)',
                  }}
                >
                  <p className="text-xs font-mono italic" style={{ color: 'var(--color-correct)' }}>
                    &ldquo;{s.quote}&rdquo;
                  </p>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                    {s.whyVi}
                  </p>
                </div>
              ))}

              {(v2Issues ?? feedback.issues).map((iss, idx) => {
                const isV2 = 'symbol' in iss;
                const fixText = isV2 ? iss.suggestedFix : iss.fix;
                return (
                  <div
                    key={`iss-${idx}`}
                    className="rounded-[var(--radius-sm)] border p-3 space-y-1.5"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderTopColor: 'var(--color-border)',
                      borderRightColor: 'var(--color-border)',
                      borderBottomColor: 'var(--color-border)',
                      borderLeftWidth: '3px',
                      borderLeftColor:
                        iss.severity === 'high' ? 'var(--color-wrong)' : 'var(--color-partial)',
                    }}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isV2 && (
                        <span
                          className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-[var(--radius-sm)] border"
                          style={{
                            backgroundColor: 'color-mix(in srgb, var(--color-writing) 14%, var(--color-surface-2))',
                            borderColor: 'var(--color-writing)',
                            color: 'var(--color-text)',
                          }}
                          title="Ký hiệu gợi mở Cambridge Write & Improve"
                        >
                          {iss.symbol} {iss.sentenceRef ? `[${iss.sentenceRef}]` : ''}
                        </span>
                      )}
                      <Pill tone={severityTone(iss.severity)} size="sm">
                        {severityLabelVi(iss.severity)}
                      </Pill>
                      <Pill tone="neutral" size="sm">
                        {isV2 ? iss.errorCode : formatErrorTagVi(iss.errorTag)}
                      </Pill>
                    </div>
                    <p className="text-xs font-mono" style={{ color: 'var(--color-text)' }}>
                      &ldquo;{iss.quote}&rdquo;
                    </p>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                      {isV2 ? iss.metalinguisticHintVi : iss.problemVi}
                    </p>
                    {fixText ? (
                      <p className="text-xs font-medium" style={{ color: 'var(--color-correct)' }}>
                        → Gợi ý sửa: <span className="font-mono">{fixText}</span>
                      </p>
                    ) : isV2 ? (
                      <p className="text-[11px] italic" style={{ color: 'var(--color-text-faint)' }}>
                        🔒 Câu sửa mẫu sẽ mở sau khi bạn tự sửa nhanh Draft 2 bên dưới.
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Main Component: GradingPanel
// ---------------------------------------------------------------------------

export const GradingPanel: React.FC<GradingPanelProps> = ({
  packetInput,
  sourceText,
  sampleResponse,
  skill,
  expectedSprintRefs,
  onGraded,
  onTwoStageUnlocked,
  onAddSrsItem,
  initialGraded = null,
  examMode = false,
  baselineBand = null,
  baselineLabelVi = 'Mốc trước',
  hidePrimaryVariant = false,
  className = '',
}) => {
  const fx = useFxTier({ examMode });
  const accentSkill: Extract<SkillColor, 'writing' | 'speaking'> =
    skill ??
    (packetInput.kind === 'speaking' || packetInput.kind === 's2' ? 'speaking' : 'writing');

  const packet = useMemo(() => buildGradingPacket(packetInput), [packetInput]);
  const effectiveSourceText = useMemo(
    () => sourceText ?? deriveSourceText(packetInput),
    [sourceText, packetInput],
  );
  const effectiveSprintRefs = useMemo(
    () => expectedSprintRefs ?? deriveExpectedSprintRefs(packetInput),
    [expectedSprintRefs, packetInput],
  );

  const [showPreview, setShowPreview] = useState(false);
  const [clipboardFallback, setClipboardFallback] = useState(false);
  const [copiedPacket, setCopiedPacket] = useState(false);
  const [copiedRepair, setCopiedRepair] = useState(false);
  const [toastMsg, setToastMsg] = useState<{
    title: string;
    description?: string;
    tone: 'correct' | 'partial' | 'info';
  } | null>(null);

  const [pastedText, setPastedText] = useState('');
  const [parseFailure, setParseFailure] = useState<ParseGradingFailure | null>(null);
  const [graded, setGraded] = useState<GradingPanelGradedPayload | null>(initialGraded);
  const [pendingMismatch, setPendingMismatch] = useState<GradingPanelGradedPayload | null>(null);
  const [addedSrsKeys, setAddedSrsKeys] = useState<Record<string, boolean>>({});
  const [lastSavedRaw, setLastSavedRaw] = useState<string | null>(
    initialGraded?.rawResponse.trim() ?? null,
  );
  // 2-Stage Progressive Reveal state for w-2.0 (`INV-PED-03` · twoStage.ts)
  const [twoStageState, setTwoStageState] = useState<TwoStageUnlockState>(() =>
    createInitialTwoStageState(),
  );
  const [draft2Inputs, setDraft2Inputs] = useState<Record<number, string>>({});

  const pasteInputRef = useRef<HTMLTextAreaElement | null>(null);
  const previewInputRef = useRef<HTMLTextAreaElement | null>(null);
  const copiedRecentlyRef = useRef(false);

  // Đặt lại trạng thái khi đổi bài làm
  useEffect(() => {
    setGraded(initialGraded);
    setPendingMismatch(null);
    setParseFailure(null);
    setPastedText('');
    setAddedSrsKeys({});
    setLastSavedRaw(initialGraded?.rawResponse.trim() ?? null);
    setTwoStageState(createInitialTwoStageState());
    setDraft2Inputs({});
  }, [packetInput.attemptId, initialGraded]);

  // Tự focus ô dán khi quay lại từ tab Claude (docs/games/W1 §10)
  useEffect(() => {
    const onVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        copiedRecentlyRef.current &&
        !pastedText.trim() &&
        !graded
      ) {
        pasteInputRef.current?.focus();
        copiedRecentlyRef.current = false;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [pastedText, graded]);

  const handleCopyPacket = async (): Promise<boolean> => {
    const ok = await copyTextToClipboard(packet.markdown);
    if (ok) {
      setCopiedPacket(true);
      setClipboardFallback(false);
      copiedRecentlyRef.current = true;
      setToastMsg({
        tone: 'correct',
        title: 'Đã sao chép gói chấm!',
        description: 'Dán vào Claude rồi bấm sao chép câu trả lời quay lại Bước 2.',
      });
      window.setTimeout(() => setCopiedPacket(false), 2000);
      return true;
    }
    setShowPreview(true);
    setClipboardFallback(true);
    setToastMsg({
      tone: 'partial',
      title: 'Trình duyệt chặn tự động sao chép',
      description: 'Nội dung đã mở sẵn bên dưới — nhấn Ctrl+C để sao chép thủ công.',
    });
    window.setTimeout(() => {
      previewInputRef.current?.focus();
      previewInputRef.current?.select();
    }, 50);
    return false;
  };

  /** Gộp Sao chép gói + Mở Claude.ai trong 1 chạm (§4.5). */
  const handleCopyAndOpenClaude = async () => {
    const ok = await handleCopyPacket();
    if (ok && typeof window !== 'undefined') {
      window.open('https://claude.ai/new', '_blank', 'noopener,noreferrer');
    }
  };

  const handleDownloadPacket = () => {
    downloadMarkdownFile(packet.filename, packet.markdown);
    setToastMsg({
      tone: 'info',
      title: `Đã tải ${packet.filename}`,
      description: 'Bạn có thể tải tệp này lên Claude.ai hoặc dán nội dung vào khung chat.',
    });
  };

  const analyzeResponse = (rawInput: string) => {
    const trimmed = rawInput.trim();
    if (!trimmed) return;
    const parsed = parseGradingResponse(rawInput, {
      expectedKind: packetInput.kind,
      expectedAttemptId: packetInput.attemptId,
    });

    if (!parsed.ok) {
      setParseFailure(parsed);
      setGraded(null);
      setPendingMismatch(null);
      return;
    }

    const postcheck = postcheckGradingResult(parsed.data, {
      sourceText: effectiveSourceText,
      rawObject: parsed.rawObject,
      expectedAttemptId: packetInput.attemptId,
      expectedSprintRefs: effectiveSprintRefs,
    });

    const payload: GradingPanelGradedPayload = {
      parsed,
      postcheck,
      rawResponse: rawInput,
    };
    setParseFailure(null);
    setGraded(payload);

    // G-01: Chặn tự động lưu khi lệch mã bài, yêu cầu người học xác nhận
    if (postcheck.attemptIdMismatch) {
      setPendingMismatch(payload);
      return;
    }

    setPendingMismatch(null);
    // W1-05: Chấm idempotent — không gọi lại onGraded nếu cùng nội dung đã lưu
    if (lastSavedRaw !== trimmed) {
      setLastSavedRaw(trimmed);
      onGraded?.(payload);
    }
  };

  const handlePasteSample = () => {
    if (!import.meta.env.DEV || !sampleResponse) return;
    setPastedText(sampleResponse);
    setParseFailure(null);
    analyzeResponse(sampleResponse);
  };

  const handleAnalyze = () => {
    analyzeResponse(pastedText);
  };

  const handlePasteFromClipboard = async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      pasteInputRef.current?.focus();
      setToastMsg({
        tone: 'partial',
        title: 'Trình duyệt chưa hỗ trợ đọc bộ nhớ tạm',
        description: 'Hãy nhấn Ctrl+V (hoặc giữ để dán) vào ô bên dưới.',
      });
      return;
    }
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setToastMsg({
          tone: 'partial',
          title: 'Bộ nhớ tạm đang trống',
          description: 'Hãy bấm sao chép ở cuối câu trả lời của Claude trước.',
        });
        return;
      }
      setPastedText(clip);
      analyzeResponse(clip);
    } catch {
      pasteInputRef.current?.focus();
      setToastMsg({
        tone: 'partial',
        title: 'Trình duyệt chặn đọc bộ nhớ tạm',
        description: 'Hãy nhấn Ctrl+V trực tiếp vào ô dán — app tự phân tích ngay.',
      });
    }
  };

  const handleConfirmMismatch = () => {
    if (!pendingMismatch) return;
    const trimmed = pendingMismatch.rawResponse.trim();
    setPendingMismatch(null);
    if (lastSavedRaw !== trimmed) {
      setLastSavedRaw(trimmed);
      onGraded?.(pendingMismatch);
    }
  };

  const handleCopyRepairPrompt = async () => {
    if (!parseFailure) return;
    const ok = await copyTextToClipboard(parseFailure.repairPrompt);
    if (ok) {
      setCopiedRepair(true);
      setToastMsg({
        tone: 'info',
        title: 'Đã sao chép lời nhắc sửa định dạng',
        description: 'Gửi lại câu này cho Claude rồi dán kết quả mới vào Bước 2.',
      });
      window.setTimeout(() => setCopiedRepair(false), 2000);
    }
  };

  const activeStep: 1 | 2 | 3 = graded || parseFailure ? 3 : pastedText.trim() ? 2 : 1;
  const computedBand = graded?.postcheck.computedOverallBand ?? null;
  const calibratedBandRange = useMemo(() => {
    if (!graded || computedBand === null) return null;
    const res = graded.postcheck.cleanedResult;
    if (isSprintResult(res)) return null;
    let bands: number[] = [];
    let confidence: 'low' | 'medium' | 'high' = 'medium';
    if (isWritingResult(res)) {
      bands = [
        res.criteria.TR_TA.band,
        res.criteria.CC.band,
        res.criteria.LR.band,
        res.criteria.GRA.band,
      ];
      confidence = res.confidence;
    } else if (isSpeakingResult(res)) {
      bands = [
        res.criteria.FC.band,
        res.criteria.LR.band,
        res.criteria.GRA.band,
        res.criteria.P.band,
      ];
      confidence = res.pronunciationConfidence === 'low' ? 'low' : res.confidence;
    }
    const spread = bands.length > 0 ? Math.max(...bands) - Math.min(...bands) : 0;
    const rawScore = graded.postcheck.rawAverageBand ?? computedBand;
    return computeCalibratedBandRange(rawScore, {
      confidence,
      criterionSpread: spread,
    });
  }, [graded, computedBand]);
  const bandDelta =
    computedBand !== null && typeof baselineBand === 'number' && Number.isFinite(baselineBand)
      ? Number((computedBand - baselineBand).toFixed(1))
      : null;

  const writingV2View = useMemo(() => {
    if (!graded) return null;
    const res = graded.postcheck.cleanedResult;
    if (!isWritingResultV2(res)) return null;
    return stage1View(res, twoStageState, 3);
  }, [graded, twoStageState]);

  const handleSubmitDraft2 = () => {
    if (!writingV2View) return;
    const revisedSentences = writingV2View.draft2Targets.map((target, idx) => ({
      sentenceRef: target.sentenceRef,
      originalQuote: target.quote,
      draft2Text: (draft2Inputs[idx] ?? '').trim(),
    }));
    const nextState: TwoStageUnlockState = {
      draft2Submitted: true,
      emergencyUnlocked: false,
      draft2CompletedAt: Date.now(),
      revisedSentences,
    };
    setTwoStageState(nextState);
    onTwoStageUnlocked?.(nextState);
  };

  const handleEmergencyUnlockStage2 = () => {
    const nextState: TwoStageUnlockState = {
      draft2Submitted: false,
      emergencyUnlocked: true,
      emergencyUnlockedAt: Date.now(),
    };
    setTwoStageState(nextState);
    onTwoStageUnlocked?.(nextState);
  };

  return (
    <div className={`space-y-4 ${className}`} data-testid="grading-panel">
      {/* Thanh tiêu đề & tiến trình 3 bước */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone={accentSkill} icon={<Sparkles className="w-3.5 h-3.5" />}>
            Chấm bài cùng Claude · Miễn phí
          </Pill>
          <Pill tone="neutral">{packet.wordCount} từ</Pill>
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5 text-xs"
          role="group"
          aria-label="Tiến trình chấm 3 bước"
        >
          {([
            [1, '1. Sao chép'],
            [2, '2. Dán kết quả'],
            [3, '3. Nhận xét'],
          ] as const).map(([stepNum, label]) => {
            const reached = activeStep >= stepNum;
            return (
              <span
                key={stepNum}
                className="px-2.5 py-1 rounded-full font-medium border"
                style={{
                  backgroundColor: reached
                    ? 'color-mix(in srgb, var(--color-info) 15%, var(--color-surface))'
                    : 'var(--color-surface-2)',
                  borderColor: reached ? 'var(--color-info)' : 'var(--color-border)',
                  color: reached ? 'var(--color-text)' : 'var(--color-text-faint)',
                }}
              >
                {label}
              </span>
            );
          })}
        </div>
      </div>

      {/* Thông báo nhanh */}
      <AnimatePresence>
        {toastMsg && (
          <Toast
            tone={toastMsg.tone}
            title={toastMsg.title}
            description={toastMsg.description}
            onDismiss={() => setToastMsg(null)}
          />
        )}
      </AnimatePresence>

      {/* BƯỚC 1: Sao chép / Tải gói chấm */}
      <Card padding="md" skillAccent={accentSkill} className="space-y-4">
        <div className="space-y-1">
          <h3 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
            Bước 1 · Lấy gói chấm gửi Claude
          </h3>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
            Gói chấm đã gắn sẵn thang điểm 4 tiêu chí chuẩn, đề bài và bài làm của bạn. Không cần cài đặt, không tốn phí.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant={hidePrimaryVariant ? 'secondary' : 'primary'}
            skill={accentSkill}
            leftIcon={copiedPacket ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            onClick={() => void handleCopyAndOpenClaude()}
            data-testid="grading-copy-open-btn"
          >
            {copiedPacket ? '✓ Đã sao chép & mở Claude' : 'Copy gói & Mở Claude'}
          </Button>

          <Button
            variant="secondary"
            leftIcon={copiedPacket ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            onClick={() => void handleCopyPacket()}
            data-testid="grading-copy-packet-btn"
          >
            Copy gói chấm
          </Button>

          <Button
            variant="secondary"
            leftIcon={<Download className="w-4 h-4" />}
            onClick={handleDownloadPacket}
            data-testid="grading-download-md-btn"
          >
            Tải tệp .md
          </Button>

          <a
            href="https://claude.ai/new"
            target="_blank"
            rel="noopener noreferrer"
            data-testid="grading-open-claude-link"
            className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 text-sm font-medium gap-2 rounded-[var(--radius-md)] border transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              color: 'var(--color-text)',
              borderColor: 'var(--color-border)',
            }}
          >
            <span>Mở Claude.ai</span>
            <ExternalLink className="w-4 h-4" />
          </a>

          <Button
            variant="ghost"
            size="sm"
            leftIcon={<FileText className="w-4 h-4" />}
            onClick={() => setShowPreview((v) => !v)}
            data-testid="grading-toggle-preview-btn"
          >
            {showPreview ? 'Ẩn xem trước' : 'Xem trước gói chấm'}
          </Button>
        </div>

        {showPreview && (
          <div className="space-y-1.5">
            {clipboardFallback && (
              <p className="text-xs font-medium" style={{ color: 'var(--color-partial)' }}>
                Chọn tất cả (Ctrl+A) rồi nhấn Ctrl+C để sao chép gói chấm bên dưới:
              </p>
            )}
            <textarea
              ref={previewInputRef}
              readOnly
              value={packet.markdown}
              rows={9}
              aria-label="Nội dung gói chấm"
              className="w-full rounded-[var(--radius-md)] border p-3 font-mono text-xs leading-relaxed resize-y"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-dim)',
              }}
            />
          </div>
        )}
      </Card>

      {/* BƯỚC 2: Dán câu trả lời của Claude */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
              Bước 2 · Dán câu trả lời của Claude
            </h3>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
              Bấm nút <strong>Copy</strong> ở cuối câu trả lời của Claude rồi dán vào ô dưới — app tự tách điểm, kiểm trích dẫn và lưu ngay.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<ClipboardPaste className="w-4 h-4" />}
              onClick={() => void handlePasteFromClipboard()}
              data-testid="grading-paste-clipboard-btn"
            >
              Dán từ bộ nhớ tạm
            </Button>
            {import.meta.env.DEV && sampleResponse && (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Wand2 className="w-4 h-4" />}
                onClick={handlePasteSample}
                data-testid="grading-paste-sample-btn"
              >
                Dán kết quả mẫu (DEV)
              </Button>
            )}
          </div>
        </div>

        <textarea
          ref={pasteInputRef}
          value={pastedText}
          onChange={(e) => setPastedText(e.target.value)}
          onPaste={(e) => {
            const pasted = e.clipboardData?.getData('text') ?? '';
            if (pasted.length > 200 && pasted.includes('{')) {
              e.preventDefault();
              setPastedText(pasted);
              analyzeResponse(pasted);
            }
          }}
          rows={6}
          placeholder="Dán toàn bộ câu trả lời của Claude vào đây (app tự phân tích ngay khi dán)..."
          aria-label="Ô dán câu trả lời từ Claude"
          data-testid="grading-paste-input"
          className="w-full rounded-[var(--radius-md)] border p-3.5 text-base sm:text-sm leading-relaxed font-mono resize-y"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-text)',
          }}
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            skill={accentSkill}
            leftIcon={<ClipboardCheck className="w-4 h-4" />}
            onClick={handleAnalyze}
            disabled={
              !pastedText.trim() ||
              (Boolean(graded) && lastSavedRaw === pastedText.trim() && !pendingMismatch)
            }
            data-testid="grading-parse-btn"
          >
            {graded && lastSavedRaw === pastedText.trim() && !pendingMismatch
              ? '✓ Đã phân tích & lưu'
              : 'Phân tích & Lưu kết quả'}
          </Button>

          {pastedText.trim() && (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              onClick={() => {
                setPastedText('');
                setParseFailure(null);
                setPendingMismatch(null);
              }}
            >
              Xoá ô dán
            </Button>
          )}
        </div>
      </Card>

      {/* BƯỚC 3A: Lỗi định dạng + Lời nhắc sửa 1 chạm */}
      <AnimatePresence mode="wait">
        {parseFailure && (
          <motion.div
            key="grading-error"
            initial={fx.allowE1Slide ? { opacity: 0, y: 12 } : { opacity: 0 }}
            animate={fx.allowE1Slide ? { opacity: 1, y: 0 } : { opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: dur.base, ease: ease.out }}
          >
            <div
              className="rounded-[var(--radius-lg)] border p-5 space-y-4"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderTopColor: 'var(--color-border)',
                borderRightColor: 'var(--color-border)',
                borderBottomColor: 'var(--color-border)',
                borderLeftWidth: '4px',
                borderLeftColor: 'var(--color-wrong)',
              }}
              data-testid="grading-error-box"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle
                  className="w-5 h-5 shrink-0 mt-0.5"
                  style={{ color: 'var(--color-wrong)' }}
                />
                <div className="space-y-1">
                  <h4 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                    Kết quả dán vào chưa đúng mẫu chuẩn
                  </h4>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                    {parseFailure.messageVi}
                  </p>
                </div>
              </div>

              {parseFailure.issues.length > 0 && (
                <ul
                  className="rounded-[var(--radius-sm)] border p-3 space-y-1 text-xs font-mono"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-wrong)',
                  }}
                >
                  {parseFailure.issues.slice(0, 8).map((iss, idx) => (
                    <li key={idx}>
                      • {iss.path ? `${iss.path}: ` : ''}
                      {iss.message}
                    </li>
                  ))}
                </ul>
              )}

              <div
                className="rounded-[var(--radius-sm)] border p-3 text-xs space-y-2"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                }}
              >
                <p className="font-semibold" style={{ color: 'var(--color-text)' }}>
                  Lời nhắc sửa sẵn (gửi lại cho Claude):
                </p>
                <p className="font-mono leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                  {parseFailure.repairPrompt}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={copiedRepair ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  onClick={handleCopyRepairPrompt}
                  data-testid="grading-copy-repair-btn"
                >
                  {copiedRepair ? '✓ Đã sao chép lời nhắc sửa' : 'Sao chép lời nhắc gửi lại Claude'}
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {/* BƯỚC 3B: Báo cáo kết quả đã hậu kiểm */}
        {graded && (
          <motion.div
            key="grading-report"
            initial={fx.allowE1Slide ? { opacity: 0, y: 12 } : { opacity: 0 }}
            animate={fx.allowE1Slide ? { opacity: 1, y: 0 } : { opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: dur.base, ease: ease.out }}
            className="space-y-4"
            data-testid="grading-report"
          >
            {/* Tổng quan Band ước lượng + Tăng Band động (W1-10) */}
            <Card padding="lg" skillAccent={accentSkill} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Pill tone="correct" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
                      Đã kiểm trích dẫn
                    </Pill>
                    {!isSprintResult(graded.postcheck.cleanedResult) && (
                      <>
                        <Pill tone="neutral">
                          {confidenceLabelVi(graded.postcheck.cleanedResult.confidence)}
                        </Pill>
                        <Pill
                          tone={graded.postcheck.specificFeedbackCount >= 3 ? 'info' : 'partial'}
                          data-testid="grading-specific-count"
                        >
                          {graded.postcheck.specificFeedbackCount} nhận xét cụ thể
                        </Pill>
                      </>
                    )}
                    <Pill tone="neutral">{graded.postcheck.appWordCount} từ (app đếm)</Pill>
                  </div>
                  <h3 className="text-lg font-bold pt-1" style={{ color: 'var(--color-text)' }}>
                    Bước 3 · Nhận xét chi tiết 4 tiêu chí
                  </h3>
                </div>

                {computedBand !== null && (
                  <div
                    className="rounded-[var(--radius-md)] border px-4 py-2.5 text-center min-w-[148px] max-w-full"
                    style={{
                      backgroundColor: 'var(--color-surface-2)',
                      borderColor:
                        bandDelta !== null && bandDelta >= 0.5 && !examMode
                          ? 'var(--color-correct)'
                          : 'var(--color-border)',
                    }}
                  >
                    <p
                      className="text-xs font-medium"
                      style={{ color: 'var(--color-text-dim)' }}
                      data-testid="grading-band-estimate-label"
                    >
                      Khoảng Band ước lượng
                    </p>
                    <div className="flex flex-wrap items-baseline justify-center gap-2 mt-0.5">
                      {bandDelta !== null && baselineBand !== null && (
                        <>
                          <span
                            className="font-mono text-sm font-semibold tabular-nums line-through"
                            style={{ color: 'var(--color-text-faint)' }}
                          >
                            {baselineBand.toFixed(1)}
                          </span>
                          <span
                            aria-hidden="true"
                            className="text-sm font-bold"
                            style={{
                              color:
                                bandDelta > 0
                                  ? 'var(--color-correct)'
                                  : bandDelta < 0
                                    ? 'var(--color-wrong)'
                                    : 'var(--color-text-dim)',
                            }}
                          >
                            →
                          </span>
                        </>
                      )}
                      <motion.span
                        key={`${computedBand}-${bandDelta ?? 'none'}`}
                        initial={
                          fx.allowE1Slide && !examMode ? { opacity: 0, x: -12 } : false
                        }
                        animate={{ opacity: 1, x: 0 }}
                        transition={fx.allowE1Slide && !examMode ? spring.bouncy : { duration: dur.instant }}
                        className="font-display text-xl sm:text-2xl font-extrabold tabular-nums inline-block"
                        style={{ color: getBandColorVar(computedBand) }}
                        data-testid="grading-overall-band"
                      >
                        {calibratedBandRange ? calibratedBandRange.displayVi : computedBand.toFixed(1)}
                      </motion.span>
                    </div>
                    {bandDelta !== null && (
                      <div
                        data-testid="grading-band-delta"
                        className="mt-1 inline-flex items-center gap-1 text-xs font-bold tabular-nums"
                        style={{
                          color:
                            bandDelta > 0
                              ? 'var(--color-correct)'
                              : bandDelta < 0
                                ? 'var(--color-wrong)'
                                : 'var(--color-text-dim)',
                        }}
                      >
                        {bandDelta > 0 ? (
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : bandDelta < 0 ? (
                          <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : null}
                        <span>
                          {bandDelta > 0
                            ? `+${bandDelta.toFixed(1)} so với ${baselineLabelVi.toLowerCase()}`
                            : bandDelta < 0
                              ? `${bandDelta.toFixed(1)} so với ${baselineLabelVi.toLowerCase()}`
                              : `Giữ mức ${baselineLabelVi.toLowerCase()}`}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* G-01: Xác nhận khi mã bài không khớp */}
              {pendingMismatch && (
                <div
                  className="rounded-[var(--radius-md)] border p-3.5 space-y-2.5"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--color-wrong) 10%, var(--color-surface))',
                    borderColor: 'var(--color-wrong)',
                  }}
                  data-testid="grading-mismatch-gate"
                >
                  <p className="text-xs font-semibold leading-relaxed" style={{ color: 'var(--color-text)' }}>
                    Kết quả chưa được lưu vì mã bài không khớp. Nếu bạn chắc chắn đây là bài đang mở, bấm xác nhận bên dưới:
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleConfirmMismatch}
                    data-testid="grading-confirm-mismatch-btn"
                  >
                    Xác nhận đúng bài này & Lưu
                  </Button>
                </div>
              )}

              {/* Cảnh báo hậu kiểm */}
              {graded.postcheck.warnings.length > 0 && (
                <div className="space-y-2" data-testid="grading-postcheck-warnings">
                  {graded.postcheck.warnings.map((w, idx) => {
                    const color =
                      w.severity === 'error'
                        ? 'var(--color-wrong)'
                        : w.severity === 'warning'
                          ? 'var(--color-partial)'
                          : 'var(--color-info)';
                    const Icon = w.severity === 'info' ? Info : AlertTriangle;
                    return (
                      <div
                        key={`${w.code}-${idx}`}
                        className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border p-3 text-xs leading-relaxed"
                        style={{
                          backgroundColor: 'var(--color-surface-2)',
                          borderTopColor: 'var(--color-border)',
                          borderRightColor: 'var(--color-border)',
                          borderBottomColor: 'var(--color-border)',
                          borderLeftWidth: '3px',
                          borderLeftColor: color,
                          color: 'var(--color-text)',
                        }}
                      >
                        <Icon className="w-4 h-4 shrink-0 mt-0.5" style={{ color }} />
                        <span>{w.messageVi}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Chấm w-2.0: % câu sạch lỗi nổi bật & Trạng thái Boss tái phát */}
              {writingV2View && (
                <div
                  className="rounded-[var(--radius-md)] border p-4 flex flex-wrap items-center justify-between gap-4"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                  }}
                  data-testid="grading-v2-stage1-summary"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Pill tone={writingV2View.locked ? 'writing' : 'correct'} size="sm">
                        {writingV2View.locked
                          ? 'Giai đoạn 1 · Gợi mở ký hiệu (! ~ ↔ ?)'
                          : 'Giai đoạn 2 · Đã mở khóa giải chi tiết'}
                      </Pill>
                      {writingV2View.bossRecurrence.length > 0 && (
                        <Pill
                          tone={
                            writingV2View.bossRecurrence.some((b) => b.recurred)
                              ? 'wrong'
                              : 'correct'
                          }
                          size="sm"
                        >
                          {writingV2View.bossRecurrence.some((b) => b.recurred)
                            ? `Boss tái phát: ${writingV2View.bossRecurrence
                                .filter((b) => b.recurred)
                                .map((b) => b.code)
                                .join(', ')}`
                            : '✓ Không tái phát Boss đang sống'}
                        </Pill>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                      Ký hiệu gợi mở: <strong>!</strong> ngữ pháp · <strong>~</strong> diễn đạt chưa tự nhiên ·{' '}
                      <strong>↔</strong> liên kết · <strong>?</strong> ý chung chung cần ví dụ.
                    </p>
                  </div>

                  {writingV2View.errorFreeSentenceRate !== null && (
                    <div
                      className="rounded-[var(--radius-md)] border px-4 py-2 text-center shrink-0"
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        borderColor:
                          writingV2View.errorFreeSentenceRate >= 0.7
                            ? 'var(--color-correct)'
                            : 'var(--color-writing)',
                      }}
                      data-testid="grading-v2-error-free-rate"
                    >
                      <p className="text-[11px] font-medium" style={{ color: 'var(--color-text-dim)' }}>
                        Câu hoàn toàn sạch lỗi
                      </p>
                      <p
                        className="font-display text-2xl font-extrabold tabular-nums"
                        style={{
                          color:
                            writingV2View.errorFreeSentenceRate >= 0.7
                              ? 'var(--color-correct)'
                              : 'var(--color-writing)',
                        }}
                      >
                        {Math.round(writingV2View.errorFreeSentenceRate * 100)}%
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* 4 tiêu chí Writing */}
              {isWritingResult(graded.postcheck.cleanedResult) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {WRITING_CRITERIA_META.map((meta) => {
                    const result = graded.postcheck.cleanedResult;
                    if (!isWritingResult(result)) return null;
                    const label = result.kind === 'task1' ? meta.task1Label : meta.task2Label;
                    return (
                      <CriterionRow
                        key={meta.key}
                        code={meta.short}
                        label={label}
                        feedback={result.criteria[meta.key]}
                        v2Issues={writingV2View?.criteria[meta.key].issues}
                        defaultOpen={result.criteria[meta.key].issues.some(
                          (i) => i.severity === 'high',
                        )}
                      />
                    );
                  })}
                </div>
              )}

              {/* 4 tiêu chí Speaking */}
              {isSpeakingResult(graded.postcheck.cleanedResult) && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {SPEAKING_CRITERIA_META.map((meta) => {
                      const result = graded.postcheck.cleanedResult;
                      if (!isSpeakingResult(result)) return null;
                      return (
                        <CriterionRow
                          key={meta.key}
                          code={meta.short}
                          label={meta.label}
                          feedback={result.criteria[meta.key]}
                          defaultOpen={result.criteria[meta.key].issues.some(
                            (i) => i.severity === 'high',
                          )}
                        />
                      );
                    })}
                  </div>

                  {graded.postcheck.cleanedResult.partNotes.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      {graded.postcheck.cleanedResult.partNotes.map((pn) => (
                        <div
                          key={pn.part}
                          className="rounded-[var(--radius-sm)] border p-3 text-xs space-y-1"
                          style={{
                            backgroundColor: 'var(--color-surface-2)',
                            borderColor: 'var(--color-border)',
                          }}
                        >
                          <span className="font-bold" style={{ color: 'var(--color-speaking)' }}>
                            Phần {pn.part}
                          </span>
                          <p style={{ color: 'var(--color-text-dim)' }}>{pn.noteVi}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Kết quả chấm gộp Sprint */}
              {isSprintResult(graded.postcheck.cleanedResult) && (
                <div className="space-y-3">
                  {graded.postcheck.cleanedResult.items.map((item, idx) => (
                    <div
                      key={item.ref}
                      className="rounded-[var(--radius-md)] border p-4 space-y-2.5"
                      style={{
                        backgroundColor: 'var(--color-surface-2)',
                        borderColor: 'var(--color-border)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className="text-xs font-bold"
                          style={{ color: 'var(--color-text)' }}
                        >
                          Lượt {idx + 1}
                        </span>
                        <div
                          className="flex items-center gap-0.5"
                          role="img"
                          aria-label={`${item.stars} trên 3 sao`}
                        >
                          {[1, 2, 3].map((n) => (
                            <Star
                              key={n}
                              className="w-4 h-4"
                              style={{
                                color:
                                  n <= item.stars
                                    ? 'var(--color-writing)'
                                    : 'var(--color-text-faint)',
                                fill: n <= item.stars ? 'var(--color-writing)' : 'transparent',
                              }}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(item.checks).map(([k, ok]) => (
                          <Pill key={k} tone={ok ? 'correct' : 'wrong'} size="sm">
                            {ok ? '✓' : '✗'} {SPRINT_CHECK_VI[k] ?? k}
                          </Pill>
                        ))}
                      </div>

                      <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                        {item.tipVi}
                      </p>

                      {item.betterChunk && (
                        <div
                          className="rounded-[var(--radius-sm)] border p-2.5 text-xs space-y-1"
                          style={{
                            backgroundColor: 'var(--color-surface)',
                            borderColor: 'var(--color-border)',
                          }}
                        >
                          <p className="font-mono" style={{ color: 'var(--color-text-faint)' }}>
                            Gốc: &ldquo;{item.betterChunk.original}&rdquo;
                          </p>
                          <p className="font-mono font-medium" style={{ color: 'var(--color-correct)' }}>
                            Nâng cấp: &ldquo;{item.betterChunk.better}&rdquo;
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* w-2.0 Giai đoạn 1 -> Cổng Tự sửa nhanh Draft 2 (INV-PED-03) */}
            {writingV2View && writingV2View.locked && (
              <Card
                padding="md"
                skillAccent="writing"
                className="space-y-4"
                data-testid="grading-v2-draft2-gate"
              >
                <div className="space-y-1">
                  <h4 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                    Cổng mở khóa Giai đoạn 2 · Tự sửa nhanh Draft 2 ({writingV2View.draft2Targets.length} câu gắn cờ)
                  </h4>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                    Tự sửa {writingV2View.draft2Targets.length} câu ưu tiên nhất bên dưới để mở khóa câu sửa mẫu chuẩn Band 8 và toàn văn bài mẫu Band +1.0 giữ nguyên ý của bạn.
                  </p>
                </div>

                <div className="space-y-3">
                  {writingV2View.draft2Targets.map((target, idx) => (
                    <div
                      key={`${target.errorCode}-${idx}`}
                      className="rounded-[var(--radius-md)] border p-3.5 space-y-2"
                      style={{
                        backgroundColor: 'var(--color-surface-2)',
                        borderColor: 'var(--color-border)',
                      }}
                    >
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <Pill tone="writing" size="sm">
                          {target.symbol} {target.sentenceRef ?? `Câu ${idx + 1}`}
                        </Pill>
                        <Pill tone="neutral" size="sm">{target.errorCode}</Pill>
                      </div>
                      <p className="text-xs font-mono" style={{ color: 'var(--color-text)' }}>
                        Câu gốc: &ldquo;{target.quote}&rdquo;
                      </p>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--color-info)' }}>
                        Gợi mở: {target.metalinguisticHintVi}
                      </p>
                      <textarea
                        rows={2}
                        value={draft2Inputs[idx] ?? ''}
                        onChange={(e) =>
                          setDraft2Inputs((prev) => ({ ...prev, [idx]: e.target.value }))
                        }
                        placeholder="Viết lại câu đã sửa của bạn ở đây..."
                        data-testid={`grading-v2-draft2-input-${idx}`}
                        className="w-full rounded-[var(--radius-sm)] border p-2.5 text-base sm:text-sm"
                        style={{
                          backgroundColor: 'var(--color-surface)',
                          borderColor: 'var(--color-border)',
                          color: 'var(--color-text)',
                        }}
                      />
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <Button
                    variant="primary"
                    skill="writing"
                    disabled={writingV2View.draft2Targets.some(
                      (_, idx) => (draft2Inputs[idx] ?? '').trim().length < 8,
                    )}
                    onClick={handleSubmitDraft2}
                    data-testid="grading-v2-submit-draft2-btn"
                  >
                    Nộp Draft 2 & Mở khóa bài mẫu Band +1
                  </Button>

                  <button
                    type="button"
                    onClick={handleEmergencyUnlockStage2}
                    data-testid="grading-v2-emergency-unlock-btn"
                    className="text-xs underline underline-offset-4 cursor-pointer min-h-[44px] px-2"
                    style={{ color: 'var(--color-text-dim)' }}
                  >
                    Hôm nay đang vội · Mở xem giải chi tiết luôn (0 XP sửa bài)
                  </button>
                </div>
              </Card>
            )}

            {/* w-2.0 Giai đoạn 2: Đối chiếu 3 cột + Bài mẫu Band+1 giữ nguyên ý */}
            {writingV2View && !writingV2View.locked && (
              <div className="space-y-4" data-testid="grading-v2-stage2-unlocked">
                {writingV2View.comparisonRows.length > 0 && (
                  <Card padding="md" className="space-y-3" data-testid="grading-v2-comparison">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                        Đối chiếu 3 cột · Câu gốc ↔ Draft 2 của bạn ↔ Gợi ý Band 8
                      </h4>
                      <Pill tone={shouldAwardRewriteXp(twoStageState) ? 'correct' : 'neutral'} size="sm">
                        {shouldAwardRewriteXp(twoStageState)
                          ? 'Đã hoàn thành Draft 2'
                          : 'Mở xem nhanh (0 XP sửa bài)'}
                      </Pill>
                    </div>
                    <div className="space-y-2.5">
                      {writingV2View.comparisonRows.map((row, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-1 md:grid-cols-3 gap-2 rounded-[var(--radius-sm)] border p-3 text-xs"
                          style={{
                            backgroundColor: 'var(--color-surface-2)',
                            borderColor: 'var(--color-border)',
                          }}
                        >
                          <div>
                            <p className="font-bold mb-1" style={{ color: 'var(--color-wrong)' }}>
                              Câu gốc ({row.errorCode})
                            </p>
                            <p className="font-mono leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                              {row.originalQuote}
                            </p>
                          </div>
                          <div>
                            <p className="font-bold mb-1" style={{ color: 'var(--color-info)' }}>
                              Draft 2 bạn tự sửa
                            </p>
                            <p className="font-mono leading-relaxed" style={{ color: 'var(--color-text)' }}>
                              {row.draft2Text || '(Chưa nhập Draft 2)'}
                            </p>
                          </div>
                          <div>
                            <p className="font-bold mb-1" style={{ color: 'var(--color-correct)' }}>
                              Gợi ý chuẩn Band 8
                            </p>
                            <p className="font-mono leading-relaxed" style={{ color: 'var(--color-correct)' }}>
                              {row.suggestedFix}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                )}

                {writingV2View.ideaPreservingExemplar && (
                  <Card padding="md" skillAccent="writing" className="space-y-3" data-testid="grading-v2-exemplar">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                        Bài mẫu nâng cấp giữ nguyên ý của bạn (Band {writingV2View.ideaPreservingExemplar.targetBand.toFixed(1)})
                      </h4>
                      <Pill tone="writing" size="sm">Bài mẫu nâng cấp giữ nguyên ý</Pill>
                    </div>
                    <p
                      className="text-sm leading-relaxed whitespace-pre-line font-reading"
                      style={{ color: 'var(--color-text)' }}
                    >
                      {writingV2View.ideaPreservingExemplar.text}
                    </p>
                    {writingV2View.ideaPreservingExemplar.keyUpgradesVi.length > 0 && (
                      <ul className="space-y-1 text-xs pt-1" style={{ color: 'var(--color-text-dim)' }}>
                        {writingV2View.ideaPreservingExemplar.keyUpgradesVi.map((u, i) => (
                          <li key={i}>• {u}</li>
                        ))}
                      </ul>
                    )}
                  </Card>
                )}
              </div>
            )}

            {/* 3 Ưu tiên tăng band + Nâng cấp câu & Thẻ ôn tập */}
            {!isSprintResult(graded.postcheck.cleanedResult) && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card padding="md" className="space-y-3">
                  <h4 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                    3 ưu tiên tăng band nhanh nhất
                  </h4>
                  <ol className="space-y-2.5">
                    {graded.postcheck.cleanedResult.topPriorities.map((p, idx) => (
                      <li
                        key={idx}
                        className="rounded-[var(--radius-sm)] border p-3 space-y-1"
                        style={{
                          backgroundColor: 'var(--color-surface-2)',
                          borderColor: 'var(--color-border)',
                        }}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <Pill tone={accentSkill} size="sm">
                            #{idx + 1} · {p.criterion}
                          </Pill>
                          <span className="text-xs font-semibold" style={{ color: 'var(--color-text)' }}>
                            {p.titleVi}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                          {p.actionVi}
                        </p>
                      </li>
                    ))}
                  </ol>
                </Card>

                <Card padding="md" className="space-y-3">
                  <h4 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                    Nâng cấp câu & Thẻ ôn tập (
                    {(writingV2View ? writingV2View.upgrades : graded.postcheck.cleanedResult.upgrades).length} câu ·{' '}
                    {graded.postcheck.cleanedResult.srsItems.length} thẻ)
                  </h4>

                  <div className="space-y-2.5">
                    {writingV2View && writingV2View.locked && (
                      <p className="text-xs italic" style={{ color: 'var(--color-text-dim)' }}>
                        🔒 Các câu nâng cấp Band 8 đang tạm khóa ở Giai đoạn 1 — hoàn thành Draft 2 phía trên để mở toàn bộ.
                      </p>
                    )}
                    {(writingV2View ? writingV2View.upgrades : graded.postcheck.cleanedResult.upgrades).map((u, idx) => (
                      <div
                        key={idx}
                        className="rounded-[var(--radius-sm)] border p-3 text-xs space-y-1"
                        style={{
                          backgroundColor: 'var(--color-surface-2)',
                          borderColor: 'var(--color-border)',
                        }}
                      >
                        <Pill tone="neutral" size="sm">
                          {u.criterion}
                        </Pill>
                        <p className="font-mono" style={{ color: 'var(--color-text-faint)' }}>
                          Gốc: {u.original}
                        </p>
                        <p className="font-mono font-medium" style={{ color: 'var(--color-correct)' }}>
                          Band 8: {u.upgraded}
                        </p>
                        <p className="leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                          {u.noteVi}
                        </p>
                      </div>
                    ))}

                    {graded.postcheck.cleanedResult.srsItems.map((item, idx) => {
                      const itemKey = `${item.kind}:${item.front}`;
                      const added = Boolean(addedSrsKeys[itemKey]);
                      return (
                        <div
                          key={itemKey + idx}
                          className="flex items-start justify-between gap-3 rounded-[var(--radius-sm)] border p-2.5 text-xs"
                          style={{
                            backgroundColor: 'var(--color-surface-2)',
                            borderColor: 'var(--color-border)',
                          }}
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Pill tone="vocab" size="sm">
                                {SRS_KIND_VI[item.kind] ?? item.kind}
                              </Pill>
                              <span className="font-mono font-semibold" style={{ color: 'var(--color-text)' }}>
                                {item.back}
                              </span>
                            </div>
                            <p className="leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                              {item.noteVi}
                            </p>
                          </div>

                          {onAddSrsItem && (
                            <Button
                              size="sm"
                              variant={added ? 'ghost' : 'secondary'}
                              disabled={added}
                              leftIcon={added ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                              onClick={() => {
                                onAddSrsItem(item);
                                setAddedSrsKeys((prev) => ({ ...prev, [itemKey]: true }));
                              }}
                            >
                              {added ? 'Đã lưu' : 'Lưu ôn'}
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </Card>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
