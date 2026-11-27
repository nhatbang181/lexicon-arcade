import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  BookmarkCheck,
  Image as ImageIcon,
  Network,
  Save,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { personalVocabRepo } from '../../core/storage/repos/personalVocabRepo';
import { blobToDataUrl, compressImageBlob } from '../../core/vocab/imageCompress';
import { hasRealAudioUrl } from '../../core/vocab/queuePersonal';
import type { PersonalVocabRecord } from '../../core/vocab/types';

const LazyImagePickerSheet = lazy(() =>
  import('./ImagePickerSheet').then((m) => ({ default: m.ImagePickerSheet })),
);

export interface VocabDetailPanelProps {
  record: PersonalVocabRecord;
  allRecords: readonly PersonalVocabRecord[];
  onClose: () => void;
  onSelectRecord: (rec: PersonalVocabRecord) => void;
  onUpdated: () => void | Promise<void>;
}

interface NetworkNode {
  id: string;
  label: string;
  group: 'family' | 'collocation' | 'confusable' | 'same_source';
  linkedRecord?: PersonalVocabRecord;
}

const GROUP_LABEL_VI: Record<NetworkNode['group'], string> = {
  family: 'Họ từ',
  collocation: 'Cụm hay đi cùng',
  confusable: 'Từ dễ nhầm',
  same_source: 'Cùng nguồn',
};

const GROUP_COLOR_VAR: Record<NetworkNode['group'], string> = {
  family: 'var(--color-vocab)',
  collocation: 'var(--color-reading)',
  confusable: 'var(--color-writing)',
  same_source: 'var(--color-info)',
};

/**
 * Hồ sơ Đa Nghĩa + Dán ảnh 16:10 (`Ctrl+V`) + Word Network SVG/list nhẹ (`V3`).
 */
export const VocabDetailPanel: React.FC<VocabDetailPanelProps> = ({
  record,
  allRecords,
  onClose,
  onSelectRecord,
  onUpdated,
}) => {
  const [meaningVi, setMeaningVi] = useState(record.meaningVi);
  const [noteVi, setNoteVi] = useState(record.noteVi ?? '');
  const [mnemonicVi, setMnemonicVi] = useState(record.mnemonicVi ?? '');
  const [confusablesText, setConfusablesText] = useState((record.confusables ?? []).join(', '));
  const [tagsText, setTagsText] = useState((record.tags ?? []).join(', '));
  const [priorityOutput, setPriorityOutput] = useState(Boolean(record.priorityOutput));
  const [imageUrl, setImageUrl] = useState<string | undefined>(record.imageUrl);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMeaningVi(record.meaningVi);
    setNoteVi(record.noteVi ?? '');
    setMnemonicVi(record.mnemonicVi ?? '');
    setConfusablesText((record.confusables ?? []).join(', '));
    setTagsText((record.tags ?? []).join(', '));
    setPriorityOutput(Boolean(record.priorityOutput));
    setImageUrl(record.imageUrl);
    setNotice(null);
  }, [record]);

  // Tất cả các nghĩa đã lưu của cùng một lemma (Hồ sơ Đa Nghĩa)
  const siblingSenses = useMemo(() => {
    const key = record.lemma.trim().toLowerCase();
    return allRecords
      .filter((r) => r.deletedAt == null && r.lemma.trim().toLowerCase() === key)
      .sort((a, b) => a.createdAt - b.createdAt);
  }, [allRecords, record.lemma]);

  // Mạng liên kết từ nhẹ (Word Network): Họ từ · Collocations · Từ dễ nhầm · Cùng nguồn
  const networkNodes = useMemo<NetworkNode[]>(() => {
    const out: NetworkNode[] = [];
    const byLemma = new Map<string, PersonalVocabRecord>();
    for (const r of allRecords) {
      if (r.deletedAt == null && r.id !== record.id) {
        byLemma.set(r.lemma.toLowerCase(), r);
      }
    }

    for (const wf of (record.wordFamily ?? []).slice(0, 4)) {
      if (wf.form.toLowerCase() === record.lemma.toLowerCase()) continue;
      out.push({
        id: `fam:${wf.form}`,
        label: `${wf.form} (${wf.pos})`,
        group: 'family',
        linkedRecord: byLemma.get(wf.form.toLowerCase()),
      });
    }

    for (const col of (record.collocations ?? []).slice(0, 4)) {
      out.push({
        id: `col:${col}`,
        label: col,
        group: 'collocation',
      });
    }

    const confs = Array.from(
      new Set([...(record.confusables ?? []), ...(record.synonyms ?? [])]),
    ).slice(0, 4);
    for (const c of confs) {
      out.push({
        id: `conf:${c}`,
        label: c,
        group: 'confusable',
        linkedRecord: byLemma.get(c.toLowerCase()),
      });
    }

    if (record.sourceUrl || record.sourceTitle) {
      const sameSource = allRecords
        .filter(
          (r) =>
            r.deletedAt == null &&
            r.id !== record.id &&
            ((record.sourceUrl && r.sourceUrl === record.sourceUrl) ||
              (record.sourceTitle && r.sourceTitle === record.sourceTitle)),
        )
        .slice(0, 4);
      for (const sr of sameSource) {
        out.push({
          id: `src:${sr.id}`,
          label: sr.term,
          group: 'same_source',
          linkedRecord: sr,
        });
      }
    }

    return out;
  }, [allRecords, record]);

  const handlePasteImage = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.type.startsWith('image/')) {
        const file = it.getAsFile();
        if (!file) continue;
        e.preventDefault();
        try {
          const compressed = await compressImageBlob(file);
          const dataUrl = await blobToDataUrl(compressed.blob);
          setImageUrl(dataUrl);
          setNotice(`Đã dán ảnh gọn (${Math.max(1, Math.round(compressed.bytes / 1024))} KB) — bấm Lưu để giữ lại`);
        } catch {
          setNotice('Chưa nén được ảnh này, thử ảnh khác nha');
        }
        break;
      }
    }
  };

  const handlePlayAudio = () => {
    if (hasRealAudioUrl(record.audioUsUrl) && record.audioUsUrl) {
      const a = new Audio(record.audioUsUrl);
      void a.play().catch(() => undefined);
      return;
    }
    if (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    ) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(record.term);
      u.lang = 'en-US';
      window.speechSynthesis.speak(u);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const confusables = confusablesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const tags = tagsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await personalVocabRepo.updateRecord(record.id, {
        meaningVi: meaningVi.trim() || record.meaningVi,
        noteVi: noteVi.trim() || undefined,
        mnemonicVi: mnemonicVi.trim() || undefined,
        confusables: confusables.length > 0 ? confusables : undefined,
        tags,
        priorityOutput,
        imageUrl,
      });
      setNotice('Đã lưu cập nhật rồi nha');
      await onUpdated();
    } finally {
      setSaving(false);
    }
  };

  const svgNodes = networkNodes.slice(0, 8);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Hồ sơ từ ${record.term}`}
      data-testid="vocab-detail-panel"
      onPaste={(e) => void handlePasteImage(e)}
      className="fixed inset-0 flex items-center justify-end p-0 sm:p-4"
      style={{ backgroundColor: 'var(--color-backdrop)', zIndex: 'var(--z-modal)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="w-full sm:max-w-lg h-full sm:h-auto sm:max-h-[90dvh] sm:rounded-[var(--radius-lg)] border p-4 sm:p-5 overflow-y-auto space-y-4"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
        }}
      >
        {/* Đầu hồ sơ */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-2">
              <h2
                className="text-2xl font-bold break-words"
                style={{ fontFamily: 'var(--font-display)', color: 'var(--color-text)' }}
              >
                {record.term}
              </h2>
              {record.ipaUs && (
                <span
                  className="text-sm"
                  style={{ fontFamily: 'var(--font-ipa)', color: 'var(--color-text-dim)' }}
                >
                  {record.ipaUs}
                </span>
              )}
              {record.cefr && (
                <span
                  className="text-xs font-semibold px-2 py-0.5 rounded-[var(--radius-pill)] border"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--color-vocab) 16%, var(--color-surface-2))',
                    borderColor: 'var(--color-vocab)',
                    color: 'var(--color-text)',
                  }}
                >
                  {record.cefr}
                </span>
              )}
            </div>
            <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
              Gặp {record.encounterCount} lần · Tiếp xúc {record.exposures} · Đưa vào bài viết {record.usedInOutputCount}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handlePlayAudio}
              aria-label="Nghe phát âm giọng Mỹ"
              className="w-11 h-11 rounded-[var(--radius-md)] border flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-vocab)',
              }}
            >
              <Volume2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hồ sơ từ"
              data-testid="vocab-detail-close"
              className="w-11 h-11 rounded-[var(--radius-md)] flex items-center justify-center cursor-pointer"
              style={{ color: 'var(--color-text-dim)' }}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Đa Nghĩa cùng lemma */}
        {siblingSenses.length > 1 && (
          <div className="space-y-1.5" data-testid="vocab-polysemy-tabs">
            <span className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
              Hồ sơ đa nghĩa ({siblingSenses.length} nghĩa của “{record.lemma}”)
            </span>
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Các nghĩa đã lưu">
              {siblingSenses.map((s, idx) => {
                const active = s.id === record.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`polysemy-tab-${idx}`}
                    onClick={() => onSelectRecord(s)}
                    className="min-h-[44px] px-3 py-1.5 rounded-[var(--radius-md)] border text-xs font-semibold cursor-pointer text-left"
                    style={{
                      backgroundColor: active
                        ? 'color-mix(in srgb, var(--color-vocab) 16%, var(--color-surface))'
                        : 'var(--color-surface-2)',
                      borderColor: active ? 'var(--color-vocab)' : 'var(--color-border)',
                      color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
                    }}
                  >
                    Nghĩa {idx + 1}: {s.contextTagVi || s.meaningVi.slice(0, 20)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Ảnh 16:10 (dán Ctrl+V) */}
        <div
          className="rounded-[var(--radius-md)] border border-dashed p-3 space-y-2"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: 'var(--color-text-dim)' }}
            >
              <ImageIcon className="w-4 h-4" style={{ color: 'var(--color-vocab)' }} />
              <span>Ảnh gợi nhớ 16:10 (bấm Ctrl+V để dán)</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                data-testid="vocab-detail-open-image-picker"
                className="min-h-[44px] px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-vocab)',
                  color: 'var(--color-text)',
                }}
              >
                <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--color-vocab)' }} />
                <span>Tìm / vẽ ảnh</span>
              </button>
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setImageUrl(undefined)}
                  className="min-h-[44px] px-2.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                  style={{ color: 'var(--color-wrong)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Gỡ ảnh
                </button>
              )}
            </div>
          </div>
          {imageUrl ? (
            <div
              className="w-full aspect-[16/10] overflow-hidden rounded-[var(--radius-sm)] border"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <img src={imageUrl} alt={record.term} className="w-full h-full object-cover" />
            </div>
          ) : (
            <div
              className="w-full aspect-[16/10] max-h-32 rounded-[var(--radius-sm)] flex items-center justify-center text-xs"
              style={{ color: 'var(--color-text-faint)', backgroundColor: 'var(--color-surface)' }}
            >
              Chưa có ảnh · Copy ảnh rồi nhấn Ctrl+V ngay đây nha
            </div>
          )}
        </div>

        {/* Biểu mẫu chỉnh sửa nhanh */}
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
              Nghĩa tiếng Việt
            </span>
            <input
              type="text"
              value={meaningVi}
              onChange={(e) => setMeaningVi(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-[var(--radius-sm)] border text-base"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            />
          </label>

          {record.sourceSentence && (
            <div
              className="rounded-[var(--radius-sm)] border p-3 text-xs space-y-1"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
              }}
            >
              <span className="font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                Câu gốc gặp từ:
              </span>
              <p className="text-sm" style={{ color: 'var(--color-text)' }}>
                {record.sourceSentence}
              </p>
              {record.sourceSentenceVi && (
                <p className="italic" style={{ color: 'var(--color-text-dim)' }}>
                  {record.sourceSentenceVi}
                </p>
              )}
            </div>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
              Mẹo nhớ riêng
            </span>
            <input
              type="text"
              value={mnemonicVi}
              onChange={(e) => setMnemonicVi(e.target.value)}
              placeholder="Ghi ngắn mẹo liên tưởng giúp nhớ lâu..."
              className="w-full min-h-[44px] px-3 py-2 rounded-[var(--radius-sm)] border text-base"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
              Ghi chú ngữ cảnh / sắc thái
            </span>
            <textarea
              rows={2}
              value={noteVi}
              onChange={(e) => setNoteVi(e.target.value)}
              placeholder="Lưu ý cách dùng trong bài viết IELTS..."
              className="w-full px-3 py-2 rounded-[var(--radius-sm)] border text-base resize-y"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                Từ dễ nhầm (phẩy)
              </span>
              <input
                type="text"
                value={confusablesText}
                onChange={(e) => setConfusablesText(e.target.value)}
                placeholder="alleviate, aggravate"
                className="w-full min-h-[44px] px-3 py-2 rounded-[var(--radius-sm)] border text-base"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                Thẻ gắn (phẩy)
              </span>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="ielts, environment"
                className="w-full min-h-[44px] px-3 py-2 rounded-[var(--radius-sm)] border text-base"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => setPriorityOutput((v) => !v)}
            aria-pressed={priorityOutput}
            className="w-full min-h-[44px] px-3 py-2 rounded-[var(--radius-sm)] border flex items-center justify-between gap-2 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: priorityOutput
                ? 'color-mix(in srgb, var(--color-writing) 14%, var(--color-surface-2))'
                : 'var(--color-surface-2)',
              borderColor: priorityOutput ? 'var(--color-writing)' : 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          >
            <span className="inline-flex items-center gap-2">
              <BookmarkCheck className="w-4 h-4" style={{ color: 'var(--color-writing)' }} />
              Ưu tiên gợi ý khi viết bài luận W1
            </span>
            <span>{priorityOutput ? 'Đang bật' : 'Tắt'}</span>
          </button>
        </div>

        {/* Mạng liên kết từ (Word Network nhẹ bằng SVG + danh sách) */}
        <section
          className="rounded-[var(--radius-md)] border p-3.5 space-y-3"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
          }}
          data-testid="vocab-word-network"
        >
          <div className="flex items-center gap-2">
            <Network className="w-4 h-4" style={{ color: 'var(--color-vocab)' }} />
            <h3 className="text-sm font-bold" style={{ color: 'var(--color-text)' }}>
              Mạng liên kết từ
            </h3>
          </div>

          {networkNodes.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Chưa có từ liên kết. Thêm từ dễ nhầm ở trên hoặc lưu thêm từ cùng nguồn để mạng hiện lên nha.
            </p>
          ) : (
            <>
              <svg
                viewBox="0 0 320 180"
                className="w-full h-44 rounded-[var(--radius-sm)]"
                style={{ backgroundColor: 'var(--color-surface)' }}
                role="img"
                aria-label={`Sơ đồ liên kết cho từ ${record.term}`}
              >
                {svgNodes.map((node, idx) => {
                  const angle = (idx / svgNodes.length) * Math.PI * 2 - Math.PI / 2;
                  const cx = 160 + Math.cos(angle) * 108;
                  const cy = 90 + Math.sin(angle) * 62;
                  const strokeColor = GROUP_COLOR_VAR[node.group];
                  return (
                    <g key={node.id}>
                      <line
                        x1={160}
                        y1={90}
                        x2={cx}
                        y2={cy}
                        stroke={strokeColor}
                        strokeWidth={1.5}
                        strokeDasharray="3 3"
                      />
                      <circle cx={cx} cy={cy} r={5} fill={strokeColor} />
                      <text
                        x={cx}
                        y={cy + (cy >= 90 ? 15 : -9)}
                        textAnchor="middle"
                        fontSize={10}
                        fill="var(--color-text)"
                      >
                        {node.label.length > 16 ? `${node.label.slice(0, 15)}…` : node.label}
                      </text>
                    </g>
                  );
                })}
                <circle
                  cx={160}
                  cy={90}
                  r={24}
                  fill="var(--color-vocab)"
                />
                <text
                  x={160}
                  y={94}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={700}
                  fill="var(--color-on-accent)"
                >
                  {record.term.length > 10 ? `${record.term.slice(0, 9)}…` : record.term}
                </text>
              </svg>

              <div className="flex flex-wrap gap-1.5">
                {networkNodes.map((node) => {
                  const color = GROUP_COLOR_VAR[node.group];
                  if (node.linkedRecord) {
                    const target = node.linkedRecord;
                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => onSelectRecord(target)}
                        className="min-h-[44px] px-3 py-1.5 rounded-[var(--radius-pill)] border text-xs font-medium cursor-pointer"
                        style={{
                          backgroundColor: 'var(--color-surface)',
                          borderColor: color,
                          color: 'var(--color-text)',
                        }}
                      >
                        <span style={{ color }}>{GROUP_LABEL_VI[node.group]}:</span> {node.label}
                      </button>
                    );
                  }
                  return (
                    <span
                      key={node.id}
                      className="inline-flex items-center px-2.5 py-1 rounded-[var(--radius-pill)] border text-xs"
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        borderColor: 'var(--color-border)',
                        color: 'var(--color-text-dim)',
                      }}
                    >
                      <span className="font-semibold mr-1" style={{ color }}>
                        {GROUP_LABEL_VI[node.group]}:
                      </span>
                      {node.label}
                    </span>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {notice && (
          <p className="text-xs font-semibold" style={{ color: 'var(--color-vocab)' }}>
            {notice}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] border text-sm font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text-dim)',
            }}
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            data-testid="vocab-detail-save"
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] text-sm font-bold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--color-vocab)',
              color: 'var(--color-on-accent)',
            }}
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
          </button>
        </div>
      </aside>
      {pickerOpen && (
        <Suspense fallback={null}>
          <LazyImagePickerSheet
            open={pickerOpen}
            recordId={record.id}
            term={record.term}
            meaningVi={meaningVi || record.meaningVi}
            onPicked={(url, msg) => {
              setImageUrl(url);
              if (msg) setNotice(`${msg} — bấm Lưu để giữ lại`);
            }}
            onClose={() => setPickerOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
};

export default VocabDetailPanel;
