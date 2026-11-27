import React, { useMemo, useState } from 'react';
import { Download, FileUp, Upload, X } from 'lucide-react';
import { personalVocabRepo } from '../../core/storage/repos/personalVocabRepo';
import {
  BULK_PASTE_MAX_ITEMS,
  bulkRowsToCapturePayloads,
  exportVocabToAnkiTsv,
  exportVocabToCsv,
  exportVocabToJson,
  parseBulkVocabInput,
  type BulkFormat,
} from '../../core/vocab/bulkCodec';
import type { PersonalVocabRecord } from '../../core/vocab/types';

export interface BulkImportModalProps {
  open: boolean;
  records: readonly PersonalVocabRecord[];
  onClose: () => void;
  onImported: () => void | Promise<void>;
}

type ModalTab = 'paste' | 'file' | 'export';

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Nhập / Xuất hàng loạt sổ từ: Dán tay (tối đa 30 từ/lô), CSV, Anki TSV, JSON (`V3`).
 */
export const BulkImportModal: React.FC<BulkImportModalProps> = ({
  open,
  records,
  onClose,
  onImported,
}) => {
  const [tab, setTab] = useState<ModalTab>('paste');
  const [rawText, setRawText] = useState('');
  const [format, setFormat] = useState<BulkFormat>('auto');
  const [defaultTag, setDefaultTag] = useState('');
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const parsed = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseBulkVocabInput(rawText, tab === 'paste' ? 'lines' : format);
  }, [rawText, tab, format]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawText(text);
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.json')) setFormat('json');
    else if (lower.endsWith('.tsv') || lower.endsWith('.txt')) setFormat('tsv');
    else if (lower.endsWith('.csv')) setFormat('csv');
    else setFormat('auto');
    setNotice(null);
  };

  const handleImport = async () => {
    if (!parsed || parsed.rows.length === 0 || importing) return;
    setImporting(true);
    setNotice(null);
    try {
      const payloads = bulkRowsToCapturePayloads(parsed.rows, {
        defaultTags: defaultTag.trim() ? [defaultTag.trim()] : [],
        learnImmediately: false,
      });
      let created = 0;
      let bumped = 0;
      for (const payload of payloads) {
        const res = await personalVocabRepo.upsertSenses(payload, {
          canActivateImmediately: false,
        });
        created += res.createdIds.length;
        bumped += res.bumpedIds.length;
      }
      setNotice(`Xong rồi nha · Thêm mới ${created} từ, cập nhật ${bumped} từ vào Hộp chờ.`);
      setRawText('');
      await onImported();
    } finally {
      setImporting(false);
    }
  };

  const liveCount = records.filter((r) => r.deletedAt == null).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Nhập và xuất sổ từ hàng loạt"
      data-testid="bulk-import-modal"
      className="fixed inset-0 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      style={{ backgroundColor: 'var(--color-backdrop)', zIndex: 'var(--z-modal)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-lg rounded-[var(--radius-lg)] border p-4 sm:p-5 space-y-4 my-auto"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
            Nhập / Xuất sổ từ
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ nhập xuất"
            className="w-11 h-11 rounded-[var(--radius-md)] flex items-center justify-center cursor-pointer"
            style={{ color: 'var(--color-text-dim)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3 tab */}
        <div className="grid grid-cols-3 gap-1.5" role="tablist">
          {(
            [
              { id: 'paste', label: `Dán tay (≤${BULK_PASTE_MAX_ITEMS})` },
              { id: 'file', label: 'Nhập tệp' },
              { id: 'export', label: 'Xuất sổ từ' },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`bulk-tab-${t.id}`}
                onClick={() => {
                  setTab(t.id);
                  setNotice(null);
                }}
                className="min-h-[44px] px-2 py-2 rounded-[var(--radius-md)] border text-xs sm:text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: active
                    ? 'color-mix(in srgb, var(--color-vocab) 16%, var(--color-surface))'
                    : 'var(--color-surface-2)',
                  borderColor: active ? 'var(--color-vocab)' : 'var(--color-border)',
                  color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === 'export' ? (
          <div className="space-y-3" data-testid="bulk-export-pane">
            <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
              Hiện có <strong>{liveCount}</strong> từ trong sổ. Chọn định dạng muốn tải về máy:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                disabled={liveCount === 0}
                data-testid="bulk-export-csv"
                onClick={() =>
                  triggerFileDownload(
                    'iceelse-vocab.csv',
                    exportVocabToCsv(records),
                    'text/csv;charset=utf-8',
                  )
                }
                className="min-h-[48px] px-3 py-2 rounded-[var(--radius-md)] border text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                <Download className="w-4 h-4" />
                <span>CSV (Excel)</span>
              </button>
              <button
                type="button"
                disabled={liveCount === 0}
                data-testid="bulk-export-tsv"
                onClick={() =>
                  triggerFileDownload(
                    'iceelse-vocab-anki.tsv',
                    exportVocabToAnkiTsv(records),
                    'text/tab-separated-values;charset=utf-8',
                  )
                }
                className="min-h-[48px] px-3 py-2 rounded-[var(--radius-md)] border text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                <Download className="w-4 h-4" />
                <span>Anki TSV</span>
              </button>
              <button
                type="button"
                disabled={liveCount === 0}
                data-testid="bulk-export-json"
                onClick={() =>
                  triggerFileDownload(
                    'iceelse-vocab.json',
                    exportVocabToJson(records),
                    'application/json;charset=utf-8',
                  )
                }
                className="min-h-[48px] px-3 py-2 rounded-[var(--radius-md)] border text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                <Download className="w-4 h-4" />
                <span>JSON đầy đủ</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {tab === 'file' && (
              <label
                className="flex items-center justify-center gap-2 min-h-[52px] px-4 py-3 rounded-[var(--radius-md)] border border-dashed text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-vocab)',
                  color: 'var(--color-text)',
                }}
              >
                <FileUp className="w-4 h-4" style={{ color: 'var(--color-vocab)' }} />
                <span>Chọn tệp .csv, .tsv (Anki), hoặc .json</span>
                <input
                  type="file"
                  accept=".csv,.tsv,.txt,.json"
                  onChange={(e) => void handleFileChange(e)}
                  className="sr-only"
                />
              </label>
            )}

            <textarea
              rows={6}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              data-testid="bulk-input-textarea"
              placeholder={
                tab === 'paste'
                  ? 'Mỗi dòng 1 từ (tối đa 30 từ/lô), ví dụ:\nmitigate - giảm nhẹ tác hại\nubiquitous - có mặt khắp nơi'
                  : 'Dán nội dung CSV, Anki TSV hoặc JSON vào đây...'
              }
              className="w-full px-3 py-2.5 rounded-[var(--radius-md)] border text-base resize-y"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            />

            <label className="block space-y-1">
              <span className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                Gắn nhãn chung cho lô này (tùy chọn)
              </span>
              <input
                type="text"
                value={defaultTag}
                onChange={(e) => setDefaultTag(e.target.value)}
                placeholder="Ví dụ: ielts-reading-cam18"
                className="w-full min-h-[44px] px-3 py-2 rounded-[var(--radius-sm)] border text-base"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              />
            </label>

            {parsed && (
              <div
                className="rounded-[var(--radius-sm)] border p-3 space-y-1.5 text-xs"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                }}
              >
                <p className="font-semibold" style={{ color: 'var(--color-text)' }}>
                  Nhận diện được {parsed.rows.length} từ (định dạng {parsed.formatDetected.toUpperCase()})
                </p>
                {parsed.warnings.map((w, idx) => (
                  <p key={idx} style={{ color: 'var(--color-writing)' }}>
                    {w}
                  </p>
                ))}
                {parsed.rows.slice(0, 4).map((row, idx) => (
                  <div key={idx} className="truncate" style={{ color: 'var(--color-text-dim)' }}>
                    • <strong>{row.term}</strong> — {row.meaningVi}
                  </div>
                ))}
                {parsed.rows.length > 4 && (
                  <div style={{ color: 'var(--color-text-faint)' }}>
                    …và {parsed.rows.length - 4} từ nữa
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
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
                disabled={!parsed || parsed.rows.length === 0 || importing}
                onClick={() => void handleImport()}
                data-testid="bulk-import-submit"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] text-sm font-bold cursor-pointer disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--color-vocab)',
                  color: 'var(--color-on-accent)',
                }}
              >
                <Upload className="w-4 h-4" />
                <span>{importing ? 'Đang nhập...' : `Nhập ${parsed?.rows.length ?? 0} từ vào Hộp chờ`}</span>
              </button>
            </div>
          </div>
        )}

        {notice && (
          <p
            role="status"
            data-testid="bulk-import-notice"
            className="text-xs sm:text-sm font-semibold"
            style={{ color: 'var(--color-vocab)' }}
          >
            {notice}
          </p>
        )}
      </div>
    </div>
  );
};

export default BulkImportModal;
