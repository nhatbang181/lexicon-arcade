import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileAudio,
  Share2,
  ShieldAlert,
} from 'lucide-react';
import type { ActiveErrorBossInput } from '../../core/grading';
import { buildExportAudioFile } from '../../core/speech';
import { Button, Card, Pill } from '../../design/components';

export interface MultimodalExportCardProps {
  /** Pre-built `s-2.0` full grading prompt (including mid-clause timestamps, Top 3 Bosses, verbatim note). */
  fullPromptMarkdown: string;
  /** Short companion text sent alongside the audio file in `navigator.share`. */
  shortShareText?: string;
  /** Primary recorded audio Blob (if recorded with mic). */
  audioBlob: Blob | null;
  /** Base filename without extension (default `'speaking-s1'`). */
  fileBaseName?: string;
  /** Active Error Bosses injected into prompt. */
  activeBosses?: readonly ActiveErrorBossInput[];
  /** Mid-clause hesitation timestamps (> 1.0s) injected into prompt. */
  midClauseTimestampsSec?: readonly number[];
  /** Optional custom copy callback for testing/override. */
  onCopied?: () => void;
  /** Optional custom share/download callback for testing/override. */
  onShared?: (method: 'share' | 'download', filename: string) => void;
}

/**
 * Pure synchronous user-gesture clipboard copy helper (Bẫy B3):
 * Invokes `navigator.clipboard.writeText(text)` on the VERY FIRST synchronous statement
 * of the click handler without any preceding `await`.
 */
export function triggerSyncCopyPrompt(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => false);
  }
  return Promise.resolve(false);
}

/**
 * Pure synchronous user-gesture audio share/download helper (Bẫy B3 · iOS Safari):
 * Calls `navigator.share({ files: [readyFile], text })` directly on the first synchronous
 * line when `navigator.canShare({ files: [readyFile] })` is true; otherwise downloads
 * the file with its exact real extension (`.m4a` for `audio/mp4`, `.webm` for `audio/webm`).
 */
export function triggerSyncShareOrDownloadAudio(
  readyFile: File,
  shortText: string,
): { method: 'share' | 'download'; promise: Promise<boolean> } {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const canUseWebShare =
    Boolean(nav) &&
    typeof nav?.share === 'function' &&
    (typeof nav.canShare !== 'function' || nav.canShare({ files: [readyFile] }));

  if (canUseWebShare && nav?.share) {
    const sharePromise = nav
      .share({
        files: [readyFile],
        text: shortText,
      })
      .then(() => true)
      .catch(() => false);
    return { method: 'share', promise: sharePromise };
  }

  // Fallback on Desktop PC / browsers without file-share support: clean synchronous download
  if (typeof document !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const url = URL.createObjectURL(readyFile);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = readyFile.name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { method: 'download', promise: Promise.resolve(true) };
  }

  return { method: 'download', promise: Promise.resolve(false) };
}

/**
 * Step 3 — 2-Tap Synchronous iOS Safari Multimodal Export Card (Bẫy B3):
 * Pre-prepares `readyFile` (`.m4a` vs `.webm` matching true MIME) and `prompt` in refs
 * BEFORE user clicks, then separates Copy Prompt and Share Audio into 2 independent buttons
 * so WebKit NEVER invalidates the user-gesture token (`NotAllowedError`).
 */
export const MultimodalExportCard: React.FC<MultimodalExportCardProps> = ({
  fullPromptMarkdown,
  shortShareText = 'Chấm IELTS Speaking đa phương thức theo phiếu chấm chi tiết mình vừa chép.',
  audioBlob,
  fileBaseName = 'speaking-s1',
  activeBosses = [],
  midClauseTimestampsSec = [],
  onCopied,
  onShared,
}) => {
  const [copied, setCopied] = useState(false);
  const [shareStatusVi, setShareStatusVi] = useState<string | null>(null);

  // Pre-build File & prompt in refs BEFORE any click (Zero async inside click gesture!)
  const readyFile = useMemo(
    () => (audioBlob && audioBlob.size > 0 ? buildExportAudioFile(audioBlob, fileBaseName) : null),
    [audioBlob, fileBaseName],
  );

  const readyFileRef = useRef<File | null>(readyFile);
  const fullPromptRef = useRef<string>(fullPromptMarkdown);
  const shortPromptRef = useRef<string>(shortShareText);

  useEffect(() => {
    readyFileRef.current = readyFile;
  }, [readyFile]);

  useEffect(() => {
    fullPromptRef.current = fullPromptMarkdown;
  }, [fullPromptMarkdown]);

  useEffect(() => {
    shortPromptRef.current = shortShareText;
  }, [shortShareText]);

  // Button 1: Synchronous user-gesture Clipboard Write (line 1 of click!)
  const handleCopyPromptClick = () => {
    const promise = triggerSyncCopyPrompt(fullPromptRef.current);
    void promise.then((ok) => {
      if (ok) {
        setCopied(true);
        onCopied?.();
        window.setTimeout(() => setCopied(false), 2500);
      } else {
        setShareStatusVi('Không sao chép tự động được — hãy dùng nút sao chép trong khung chấm bên dưới.');
      }
    });
  };

  // Button 2: Synchronous user-gesture Web Share / PC Download (line 1 of click!)
  const handleShareAudioClick = () => {
    const file = readyFileRef.current;
    if (!file) return;
    const { method, promise } = triggerSyncShareOrDownloadAudio(file, shortPromptRef.current);
    void promise.then((ok) => {
      if (ok) {
        setShareStatusVi(
          method === 'share'
            ? `Đã mở bảng chia sẻ hệ thống với file ${file.name} (${file.type}).`
            : `Đã tải file ${file.name} (${file.type}) — kéo thả file này vào Gemini hoặc Claude chat.`,
        );
        onShared?.(method, file.name);
      } else {
        setShareStatusVi('Bạn đã huỷ chia sẻ hoặc trình duyệt chặn Share — hãy thử tải xuống trực tiếp.');
      }
    });
  };

  return (
    <Card padding="md" skillAccent="speaking" className="space-y-4 min-w-0 max-w-full overflow-hidden" data-testid="s1-multimodal-export">
      <div className="flex flex-wrap items-start justify-between gap-2 min-w-0 max-w-full">
        <div className="space-y-1 min-w-0 max-w-full">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
            <Pill tone="speaking" size="sm" className="max-w-full min-w-0 shrink !whitespace-normal" style={{ whiteSpace: 'normal' }}>
              Bước 3/4 · Chấm đa phương thức 0đ
            </Pill>
            {readyFile ? (
              <Pill
                tone="correct"
                size="sm"
                icon={<FileAudio className="w-3 h-3" />}
                className="max-w-full min-w-0 shrink !whitespace-normal break-all text-left"
                style={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}
                data-testid="s1-export-file-badge"
              >
                {readyFile.name} · {readyFile.type}
              </Pill>
            ) : (
              <Pill tone="neutral" size="sm" className="max-w-full min-w-0 shrink !whitespace-normal" style={{ whiteSpace: 'normal' }}>
                Không có file âm thanh (chấm theo transcript)
              </Pill>
            )}
          </div>
          <h3 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
            Chia sẻ 2 chạm chuẩn iOS Safari sang Gemini / Claude
          </h3>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
            Tách riêng 2 nút chạm độc lập để iOS Safari &amp; WebKit luôn giữ quyền thao tác: (1) Chép Prompt chấm đã chèn sẵn mốc khựng + Boss lỗi, rồi (2) Gửi file âm thanh thật để AI nghe trực tiếp ngữ điệu &amp; âm cuối.
          </p>
        </div>
      </div>

      {/* Metadata badges showing what was auto-injected into s-2.0 prompt */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {midClauseTimestampsSec.length > 0 && (
          <span
            className="px-2.5 py-1 rounded-[var(--radius-sm)] border font-mono"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-partial)',
            }}
          >
            Đã chèn {midClauseTimestampsSec.length} mốc khựng &gt;1s
          </span>
        )}
        {activeBosses.length > 0 && (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--radius-sm)] border"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text-dim)',
            }}
            data-testid="s1-export-bosses-badge"
          >
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--color-wrong)' }} />
            Top {activeBosses.length} Boss: {activeBosses.map((b) => b.code).join(', ')}
          </span>
        )}
      </div>

      {/* 2 Separate Synchronous User-Gesture Buttons (Bẫy B3) */}
      <div className="flex flex-wrap items-center gap-3 min-w-0 max-w-full">
        <Button
          variant="primary"
          skill="speaking"
          className="max-w-full min-w-0"
          leftIcon={copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          onClick={handleCopyPromptClick}
          data-testid="s1-copy-prompt-btn"
        >
          {copied ? 'Đã chép Phiếu chấm chi tiết' : '1. Chép Phiếu chấm chi tiết'}
        </Button>

        <Button
          variant="secondary"
          disabled={!readyFile}
          className="max-w-full min-w-0 whitespace-normal break-all text-left"
          style={{ overflowWrap: 'anywhere' }}
          leftIcon={
            typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
              <Share2 className="w-4 h-4" />
            ) : (
              <Download className="w-4 h-4" />
            )
          }
          onClick={handleShareAudioClick}
          data-testid="s1-share-audio-btn"
        >
          {readyFile ? `2. Gửi file ghi âm (${readyFile.name})` : '2. Gửi file ghi âm (chưa có audio)'}
        </Button>
      </div>

      {shareStatusVi && (
        <p
          role="status"
          className="text-xs rounded-[var(--radius-sm)] border px-3 py-2 break-words"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-text-dim)',
          }}
        >
          {shareStatusVi}
        </p>
      )}
    </Card>
  );
};

export default MultimodalExportCard;
