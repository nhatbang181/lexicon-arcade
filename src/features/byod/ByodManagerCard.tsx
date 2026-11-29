import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { CloudDownload, FileArchive, Play, Trash2, Upload } from 'lucide-react';
import { Button, Card, Pill } from '../../design/components';
import {
  importLexpackFile,
  listPendingImportJobs,
  rollbackImportJob,
  type ImportJob,
} from './lexpackStream';
import {
  listByodPacks,
  removeByodPack,
  syncFromPrivateVault,
  type ByodPackIndexEntry,
  type ByodProvenanceTier,
} from './lexpackImporter';

const TIER_LABEL_VI: Record<ByodProvenanceTier, string> = {
  GOLD_CAMBRIDGE: 'Chuẩn Vàng Cambridge',
  VERIFIED_OPEN: 'Kho Mở Đã Kiểm Định',
  BYOD: 'Gói Cá Nhân',
};

const TIER_TONE: Record<ByodProvenanceTier, 'correct' | 'info' | 'neutral'> = {
  GOLD_CAMBRIDGE: 'correct',
  VERIFIED_OPEN: 'info',
  BYOD: 'neutral',
};

export interface ByodManagerCardProps {
  compact?: boolean;
}

export const ByodManagerCard: React.FC<ByodManagerCardProps> = ({ compact = false }) => {
  const [, navigate] = useLocation();
  const [packs, setPacks] = useState<ByodPackIndexEntry[]>([]);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    tone: 'correct' | 'info' | 'wrong';
    text: string;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const baseUrl = import.meta.env.BASE_URL;

  const [pendingJobs, setPendingJobs] = useState<ImportJob[]>([]);
  const reloadPacks = useCallback(async () => {
    const [list, jobs] = await Promise.all([listByodPacks(), listPendingImportJobs().catch(() => [])]);
    setPacks(list);
    setPendingJobs(jobs);
  }, []);

  const handleCancelJob = async (job: ImportJob) => {
    const removed = await rollbackImportJob(job.fileKey);
    await reloadPacks();
    setStatusMsg({ tone: 'info', text: `Đã huỷ lần nhập dở "${job.fileName}" và dọn ${removed} mục đã ghi.` });
  };

  useEffect(() => {
    void reloadPacks();
  }, [reloadPacks]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImporting(true);
    setStatusMsg(null);
    try {
      // OPT-1: nhập theo luồng (lô 500 dòng, tiếp tục được nếu bị ngắt giữa chừng).
      const res = await importLexpackFile(file, {
        yieldMs: 0,
        onProgress: (rows) => setImportProgress(rows),
      });
      await reloadPacks();
      const parts: string[] = [];
      if (res.resumedFromRow > 0) parts.push(`tiếp tục từ dòng ${res.resumedFromRow}`);
      if (res.examSetsImported > 0) parts.push(`${res.examSetsImported} bộ đề thi X1`);
      if (res.shardsImported > 0) parts.push(`${res.shardsImported} mảnh dữ liệu`);
      if (res.indexCount > 0) parts.push(`${res.indexCount} mục từ chỉ mục`);
      setStatusMsg({
        tone: 'correct',
        text: `Đã nhập gói "${res.entry.name}" thành công (${parts.join(' · ') || 'đã lưu bộ nhớ cục bộ'}).`,
      });
    } catch (err) {
      setStatusMsg({
        tone: 'wrong',
        text: err instanceof Error ? err.message : 'Không thể nhập gói .lexpack này.',
      });
    } finally {
      setImporting(false);
      setImportProgress(0);
      void reloadPacks();
    }
  };

  const handleVaultSync = async () => {
    setSyncing(true);
    setStatusMsg(null);
    try {
      const res = await syncFromPrivateVault();
      if (res.ok && res.packsSynced > 0) {
        await reloadPacks();
      }
      setStatusMsg({
        tone: res.ok ? 'correct' : 'info',
        text: res.messageVi,
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleRemove = async (pack: ByodPackIndexEntry) => {
    await removeByodPack(pack.packId);
    await reloadPacks();
    setStatusMsg({
      tone: 'info',
      text: `Đã xoá gói "${pack.name}" khỏi bộ nhớ trình duyệt.`,
    });
  };

  return (
    <Card
      padding={compact ? 'md' : 'lg'}
      className="space-y-4"
      data-testid="byod-manager-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={`${baseUrl}assets/icons/fluent/ui/bookmark.webp`}
            alt=""
            width={32}
            height={32}
            loading="lazy"
            decoding="async"
            className="w-8 h-8 object-contain shrink-0"
          />
          <div className="min-w-0">
            <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
              Kho Đề Cá Nhân (.lexpack) & Đồng bộ riêng
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
              Nhập trực tiếp gói đề thi Chuẩn Vàng hoặc kho từ nén (.lexpack, .json, .json.gz) vào
              máy — sẵn sàng mở ngay trong Phòng thi X1.
            </p>
          </div>
        </div>
        <Pill tone={packs.length > 0 ? 'info' : 'neutral'}>
          {packs.length} gói đã nạp
        </Pill>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          variant="secondary"
          skill="info"
          leftIcon={<Upload className="w-4 h-4" />}
          onClick={() => inputRef.current?.click()}
          disabled={importing || syncing}
          data-testid="byod-import-btn"
        >
          {importing
            ? importProgress > 0
              ? `Đang nhập... ${importProgress.toLocaleString('vi-VN')} dòng`
              : 'Đang giải nén & kiểm tra...'
            : 'Nhập gói .lexpack từ máy'}
        </Button>
        <Button
          variant="secondary"
          leftIcon={<CloudDownload className="w-4 h-4" />}
          onClick={() => void handleVaultSync()}
          disabled={syncing || importing}
          data-testid="byod-vault-sync-btn"
        >
          {syncing ? 'Đang kiểm tra Kho riêng...' : 'Đồng bộ từ Kho Đám Mây Riêng'}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept=".lexpack,.ndjson,.json,.gz,application/json,application/gzip"
          className="hidden"
          onChange={(e) => void handleFileChange(e)}
          aria-label="Chọn tệp gói .lexpack hoặc .json.gz"
          data-testid="byod-file-input"
        />
      </div>

      {statusMsg && (
        <div
          role="status"
          aria-live="polite"
          data-testid="byod-status-banner"
          className="p-3 rounded-[var(--radius-md)] border text-xs leading-relaxed"
          style={{
            backgroundColor:
              statusMsg.tone === 'correct'
                ? 'color-mix(in srgb, var(--color-correct) 12%, var(--color-surface-2))'
                : statusMsg.tone === 'wrong'
                  ? 'color-mix(in srgb, var(--color-wrong) 12%, var(--color-surface-2))'
                  : 'color-mix(in srgb, var(--color-info) 12%, var(--color-surface-2))',
            borderColor:
              statusMsg.tone === 'correct'
                ? 'var(--color-correct)'
                : statusMsg.tone === 'wrong'
                  ? 'var(--color-wrong)'
                  : 'var(--color-info)',
            color: 'var(--color-text)',
          }}
        >
          {statusMsg.text}
        </div>
      )}

      {pendingJobs.length > 0 && (
        <ul className="space-y-2" data-testid="byod-pending-jobs">
          {pendingJobs.map((job) => (
            <li
              key={job.fileKey}
              className="p-3 rounded-[var(--radius-md)] border text-xs flex flex-wrap items-center justify-between gap-2"
              style={{ borderColor: 'var(--color-info)', backgroundColor: 'var(--color-surface-2)', color: 'var(--color-text)' }}
            >
              <span>
                Nhập dở <strong>{job.fileName}</strong>: đã ghi {job.rowsDone.toLocaleString('vi-VN')} dòng. Chọn lại đúng
                tệp này để nhập tiếp.
              </span>
              <Button variant="secondary" size="md" onClick={() => void handleCancelJob(job)}>
                Huỷ
              </Button>
            </li>
          ))}
        </ul>
      )}

      {packs.length === 0 ? (
        <div
          className="p-4 rounded-[var(--radius-md)] border flex items-start gap-3 text-xs"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-text-dim)',
          }}
        >
          <FileArchive className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-info)' }} />
          <div className="space-y-1">
            <div className="font-semibold" style={{ color: 'var(--color-text)' }}>
              Chưa có gói .lexpack cá nhân nào
            </div>
            <p className="leading-relaxed">
              Xuất gói đề từ kho dữ liệu cục bộ của bạn thành tệp .lexpack hoặc .json.gz rồi nạp
              vào đây. Mọi dữ liệu chỉ lưu ngay trong IndexedDB của trình duyệt.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5" data-testid="byod-pack-list">
          {packs.map((pack) => (
            <div
              key={pack.packId}
              className="p-3.5 rounded-[var(--radius-md)] border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
              }}
              data-testid={`byod-pack-item-${pack.packId}`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-bold truncate" style={{ color: 'var(--color-text)' }}>
                    {pack.name}
                  </span>
                  <Pill tone={TIER_TONE[pack.provenanceTier]}>
                    {TIER_LABEL_VI[pack.provenanceTier]}
                  </Pill>
                </div>
                <div className="text-xs flex flex-wrap items-center gap-2" style={{ color: 'var(--color-text-dim)' }}>
                  {pack.examSetIds.length > 0 && <span>{pack.examSetIds.length} bộ đề X1</span>}
                  {pack.shardIds.length > 0 && <span>· {pack.shardIds.length} mảnh dữ liệu</span>}
                  {pack.indexCount > 0 && <span>· {pack.indexCount.toLocaleString('vi-VN')} mục từ</span>}
                  <span>· {new Date(pack.importedAt).toLocaleDateString('vi-VN')}</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {pack.examSetIds.length > 0 && (
                  <Button
                    size="md"
                    variant="secondary"
                    skill="exam"
                    rightIcon={<Play className="w-3.5 h-3.5" />}
                    onClick={() => navigate('/exam')}
                    data-testid={`byod-open-x1-${pack.packId}`}
                  >
                    Thi ngay trong Phòng thi X1
                  </Button>
                )}
                <Button
                  size="md"
                  variant="ghost"
                  leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                  onClick={() => void handleRemove(pack)}
                  data-testid={`byod-remove-${pack.packId}`}
                >
                  Xoá gói
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
};
