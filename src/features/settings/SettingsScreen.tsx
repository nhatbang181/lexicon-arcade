import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'wouter';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Bug,
  CalendarPlus,
  CloudDownload,
  Download,
  Flag,
  HardDrive,
  History,
  MonitorCheck,
  Moon,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Button, Card, Mascot, Modal, Pill, Toast, type ToastTone } from '../../design/components';
import { requestCardGyroPermission } from '../../design/card/feel';
import { useFxTier, useMotionPref } from '../../design/fx';
import { useAtmosphere, useAudio, useTheme, type AppTheme } from '../../app/providers';
import { ATMOSPHERE_PRESETS, clearAtmosphereCache, type BeatVisualMode } from '../../design/atmosphere';
import {
  buildDiagnosticsExport,
  buildFlaggedItemsExport,
  getBuildInfo,
  getDiagnosticErrors,
  getFlaggedItems,
  getPerfSamples,
  type DiagnosticEntry,
  type PerfSample,
} from '../../core/diagnostics/log';
import {
  downloadOfflinePack,
  estimateOfflineCacheStats,
  type AudioCacheStats,
  type OfflinePackProgress,
} from './offlinePack';
import {
  clearAllUserData,
  estimateStorageUsage,
  exportBackup,
  getPreUpgradeSnapshots,
  importBackup,
  isQuotaExceededError,
  LAST_BACKUP_KV_KEY,
  requestPersistentStorage,
  restoreLatestPreUpgradeSnapshot,
  shouldRemindBackup,
  verifyBackup,
  type BackupEnvelope,
  type BackupImportMode,
  type StorageUsageInfo,
} from '../../core/storage/backup';
import { db, type PreUpgradeSnapshot } from '../../core/storage/db';
import { profileRepo } from '../../core/storage/repos/profileRepo';
import {
  MAX_PLANNED_REST_DAYS_PER_WEEK,
  normalizePlannedRestDays,
} from '../../core/gamification/streak';
import { FSRS6_WEIGHT_COUNT, isValidFsrsWeights } from '../../core/srs/fsrsAdapter';
import { readCharmsEnabled, writeCharmsEnabled } from '../../games/_shared/charms';
import { ByodManagerCard } from '../byod/ByodManagerCard';
import { StorageTierPanel } from './StorageTierPanel';
import { downloadDailyReminderIcs } from '../today/icsReminder';

const BAND_OPTIONS = [6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0];

const WEEKDAY_OPTIONS: ReadonlyArray<{ day: number; shortVi: string; fullVi: string }> = [
  { day: 1, shortVi: 'T2', fullVi: 'Thứ Hai' },
  { day: 2, shortVi: 'T3', fullVi: 'Thứ Ba' },
  { day: 3, shortVi: 'T4', fullVi: 'Thứ Tư' },
  { day: 4, shortVi: 'T5', fullVi: 'Thứ Năm' },
  { day: 5, shortVi: 'T6', fullVi: 'Thứ Sáu' },
  { day: 6, shortVi: 'T7', fullVi: 'Thứ Bảy' },
  { day: 0, shortVi: 'CN', fullVi: 'Chủ Nhật' },
];

/** Khoá `kv` đồng bộ cả quy ước T3-C (`pref.*`) lẫn `FX_KV_KEYS` của T3-A (`pref:*`). */
const PREF_KEYS = {
  reducedMotion: ['pref.reducedMotion', 'pref:reducedMotion'] as const,
  particlesOff: ['pref.particlesOff', 'pref:disableParticles'] as const,
  hapticsOff: ['pref.hapticsOff', 'pref:disableHaptic'] as const,
  showMascot: ['pref.showMascot', 'pref:showMascot'] as const,
};

interface MotionPrefs {
  reducedMotion: boolean;
  particlesOff: boolean;
  hapticsOff: boolean;
  showMascot: boolean;
}

function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) return 'Chưa rõ';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const SettingsScreen: React.FC = () => {
  const [, navigate] = useLocation();
  const { theme, setTheme, targetBands, setTargetBands, dailyGoalMin, setDailyGoalMin } =
    useTheme();
  const {
    prefs: atmospherePrefs,
    openDrawer: openAtmosphereDrawer,
    openSkinPicker,
    updatePrefs: updateAtmospherePrefs,
  } = useAtmosphere();
  const { sfxVolume, setSfxVolume, muted, toggleMute } = useAudio();
  const motionPref = useMotionPref();
  const fx = useFxTier();
  const buildInfo = getBuildInfo();

  const [notice, setNotice] = useState<{ tone: ToastTone; title: string; desc?: string } | null>(
    null,
  );
  const [displayName, setDisplayName] = useState('');
  const [reminderTime, setReminderTime] = useState('20:00');
  const [charmsEnabled, setCharmsEnabled] = useState(true);
  const [plannedRestDays, setPlannedRestDays] = useState<number[]>([]);
  const [reviewWeightsText, setReviewWeightsText] = useState('');
  const [hasCustomWeights, setHasCustomWeights] = useState(false);
  const prefs: MotionPrefs = {
    reducedMotion: motionPref.prefReducedMotion,
    particlesOff: motionPref.disableParticles,
    hapticsOff: motionPref.disableHaptic,
    showMascot: motionPref.showMascot,
  };

  const [storageInfo, setStorageInfo] = useState<StorageUsageInfo | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(null);
  const [backupReminderDue, setBackupReminderDue] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importMode, setImportMode] = useState<BackupImportMode>('merge');
  const [pendingRestore, setPendingRestore] = useState<{
    rawText: string;
    envelope: BackupEnvelope;
  } | null>(null);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteStep, setDeleteStep] = useState<1 | 2>(1);
  const [keepRecordings, setKeepRecordings] = useState(true);
  const [deleting, setDeleting] = useState(false);

  // PB-05: Bản chụp tự động trước khi nâng cấp schema
  const [preUpgradeSnapshots, setPreUpgradeSnapshots] = useState<PreUpgradeSnapshot[]>([]);
  const [preUpgradeModalOpen, setPreUpgradeModalOpen] = useState(false);
  const [restoringPreUpgrade, setRestoringPreUpgrade] = useState(false);

  // PB-07: Gói học offline & bộ nhớ đệm âm thanh
  const [cacheStats, setCacheStats] = useState<AudioCacheStats | null>(null);
  const [offlineDownloading, setOfflineDownloading] = useState(false);
  const [offlineProgress, setOfflineProgress] = useState<OfflinePackProgress | null>(null);
  const [clearingAudioCache, setClearingAudioCache] = useState(false);

  // PB-01 / PB-04 / PB-19 / PB-23: Chẩn đoán cục bộ, LCP/INP & báo lỗi câu hỏi
  const [diagErrors, setDiagErrors] = useState<DiagnosticEntry[]>([]);
  const [perfSamples, setPerfSamples] = useState<PerfSample[]>([]);
  const [flaggedCount, setFlaggedCount] = useState(0);
  const [diagExpanded, setDiagExpanded] = useState(false);
  const [versionTapCount, setVersionTapCount] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const diagSectionRef = useRef<HTMLDivElement | null>(null);
  const baseUrl = import.meta.env.BASE_URL;
  const themeLabelVi: Record<AppTheme, string> = {
    light: 'Sáng',
    dark: 'Tối',
    exam: 'Thi máy',
  };

  const refreshMeta = async () => {
    const [
      nameRow,
      reminderRow,
      lastBackupRow,
      reminderStatus,
      storage,
      charmsFlag,
      offlineCache,
      errorsList,
      perfList,
      flaggedList,
      upgradeSnaps,
      profile,
    ] = await Promise.all([
      db.kv.get('display_name'),
      db.kv.get('study_reminder_time'),
      db.kv.get(LAST_BACKUP_KV_KEY),
      shouldRemindBackup(),
      estimateStorageUsage(),
      readCharmsEnabled(),
      estimateOfflineCacheStats(),
      getDiagnosticErrors(),
      getPerfSamples(),
      getFlaggedItems(),
      getPreUpgradeSnapshots(),
      profileRepo.getOrCreate(),
    ]);

    if (typeof nameRow?.value === 'string') setDisplayName(nameRow.value);
    if (typeof reminderRow?.value === 'string' && /^\d{1,2}:\d{2}$/.test(reminderRow.value)) {
      setReminderTime(reminderRow.value);
    }
    setPlannedRestDays(normalizePlannedRestDays(profile.streak.plannedRestDays));
    if (isValidFsrsWeights(profile.fsrsParams)) {
      setReviewWeightsText(profile.fsrsParams.join(', '));
      setHasCustomWeights(true);
    } else {
      setReviewWeightsText('');
      setHasCustomWeights(false);
    }
    setLastBackupAt(typeof lastBackupRow?.value === 'number' ? lastBackupRow.value : null);
    setBackupReminderDue(reminderStatus.due);
    setStorageInfo(storage);
    setCharmsEnabled(charmsFlag);
    setCacheStats(offlineCache);
    setDiagErrors(errorsList);
    setPerfSamples(perfList);
    setFlaggedCount(flaggedList.length);
    setPreUpgradeSnapshots(upgradeSnaps);
  };

  useEffect(() => {
    void refreshMeta();
  }, []);

  const handleSaveName = async () => {
    const clean = displayName.trim();
    if (clean) {
      await db.kv.put({ key: 'display_name', value: clean });
    } else {
      await db.kv.delete('display_name');
    }
    setNotice({
      tone: 'correct',
      title: 'Đã lưu tên hiển thị',
      desc: clean ? `Ứng dụng sẽ chào bạn là "${clean}".` : 'Đã quay về tên gọi mặc định "bạn".',
    });
  };

  const handleTogglePref = async (key: keyof MotionPrefs) => {
    const nextValue = !prefs[key];
    if (key === 'reducedMotion') motionPref.setPref({ prefReducedMotion: nextValue });
    else if (key === 'particlesOff') motionPref.setPref({ disableParticles: nextValue });
    else if (key === 'hapticsOff') motionPref.setPref({ disableHaptic: nextValue });
    else if (key === 'showMascot') motionPref.setPref({ showMascot: nextValue });
    const [k1, k2] = PREF_KEYS[key];
    await db.kv.bulkPut([
      { key: k1, value: nextValue },
      { key: k2, value: nextValue },
    ]);
  };

  const handleToggleCharms = async () => {
    const nextValue = !charmsEnabled;
    setCharmsEnabled(nextValue);
    await writeCharmsEnabled(nextValue);
  };

  const handleSaveReminderTime = async (value: string) => {
    setReminderTime(value);
    await db.kv.put({ key: 'study_reminder_time', value });
  };

  const handleTogglePlannedRestDay = async (weekday: number) => {
    const exists = plannedRestDays.includes(weekday);
    let next: number[];
    if (exists) {
      next = plannedRestDays.filter((d) => d !== weekday);
    } else {
      if (plannedRestDays.length >= MAX_PLANNED_REST_DAYS_PER_WEEK) {
        setNotice({
          tone: 'info',
          title: `Tối đa ${MAX_PLANNED_REST_DAYS_PER_WEEK} ngày nghỉ có kế hoạch mỗi tuần`,
          desc: 'Hãy bỏ chọn 1 ngày đang bật trước khi chọn ngày mới.',
        });
        return;
      }
      next = normalizePlannedRestDays([...plannedRestDays, weekday]);
    }
    setPlannedRestDays(next);
    const prof = await profileRepo.getOrCreate();
    await profileRepo.update({
      streak: {
        ...prof.streak,
        plannedRestDays: next,
      },
    });
  };

  const handleSaveReviewWeights = async () => {
    const cleaned = reviewWeightsText.trim().replace(/^\[|\]$/g, '');
    if (!cleaned) {
      await profileRepo.update({ fsrsParams: undefined });
      setHasCustomWeights(false);
      setNotice({
        tone: 'info',
        title: 'Đã đặt lại lịch ôn mặc định',
      });
      return;
    }
    const tokens = cleaned
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const nums = tokens.map((t) => Number(t));
    if (!isValidFsrsWeights(nums)) {
      setNotice({
        tone: 'wrong',
        title: `Cần nhập đúng ${FSRS6_WEIGHT_COUNT} số hợp lệ`,
        desc: `Bạn đang nhập ${tokens.length} giá trị. Hãy dán đủ ${FSRS6_WEIGHT_COUNT} số cách nhau bằng dấu phẩy.`,
      });
      return;
    }
    await profileRepo.update({ fsrsParams: nums });
    setReviewWeightsText(nums.join(', '));
    setHasCustomWeights(true);
    setNotice({
      tone: 'correct',
      title: 'Đã lưu 21 trọng số lịch ôn cá nhân',
      desc: 'Các phiên ôn thẻ tiếp theo sẽ áp dụng lịch ôn mới của bạn.',
    });
  };

  const handleResetReviewWeights = async () => {
    await profileRepo.update({ fsrsParams: undefined });
    setReviewWeightsText('');
    setHasCustomWeights(false);
    setNotice({
      tone: 'info',
      title: 'Đã đặt lại lịch ôn mặc định',
    });
  };

  const handleRequestPersist = async () => {
    const granted = await requestPersistentStorage();
    const updated = await estimateStorageUsage();
    setStorageInfo(updated);
    if (granted === true) {
      setNotice({
        tone: 'correct',
        title: 'Đã bật bảo vệ dữ liệu trên máy',
        desc: 'Trình duyệt sẽ ưu tiên giữ lại dữ liệu học khi máy ít dung lượng.',
      });
    } else if (granted === false) {
      setNotice({
        tone: 'info',
        title: 'Trình duyệt chưa cho phép khóa bộ nhớ tự động',
        desc: 'Trên Safari/iPhone, hãy thêm ứng dụng ra Màn hình chính và sao lưu định kỳ mỗi tuần.',
      });
    } else {
      setNotice({
        tone: 'info',
        title: 'Trình duyệt này chưa hỗ trợ tính năng khóa bộ nhớ',
        desc: 'Bạn nên xuất tệp sao lưu định kỳ mỗi tuần để giữ dữ liệu an toàn.',
      });
    }
  };

  const handleExportBackup = async () => {
    setExporting(true);
    try {
      const envelope = await exportBackup();
      const json = JSON.stringify(envelope, null, 2);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const dateStamp = envelope.exportedAt.slice(0, 10);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lexicon-arcade-backup-${dateStamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      await refreshMeta();
      setNotice({
        tone: 'correct',
        title: 'Đã xuất bản sao lưu JSON thành công',
        desc: `Gồm ${envelope.data.cards.length} thẻ ôn, ${envelope.data.attempts.length} phiên học, ${envelope.data.essays.length} bài viết và ${envelope.data.userItems?.length ?? 0} mục tự tạo.`,
      });
    } catch (err) {
      setNotice({
        tone: 'wrong',
        title: isQuotaExceededError(err) ? 'Bộ nhớ trình duyệt đã đầy' : 'Không thể xuất sao lưu',
        desc: err instanceof Error ? err.message : 'Lỗi không xác định.',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const check = verifyBackup(text);
      if (!check.valid || !check.envelope) {
        setNotice({
          tone: 'wrong',
          title: 'Tệp sao lưu không hợp lệ hoặc bị hỏng',
          desc: check.error ?? 'Không khớp mã kiểm tra toàn vẹn.',
        });
        return;
      }
      setImportMode('merge');
      setPendingRestore({ rawText: text, envelope: check.envelope });
    } catch (err) {
      setNotice({
        tone: 'wrong',
        title: 'Không thể đọc tệp sao lưu',
        desc: err instanceof Error ? err.message : 'Lỗi đọc tệp.',
      });
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    setImporting(true);
    try {
      const { restoredCounts, mode } = await importBackup(pendingRestore.rawText, undefined, {
        mode: importMode,
      });
      const restoredProfile = await profileRepo.get();
      if (restoredProfile) {
        setTargetBands(restoredProfile.targetBands);
        setDailyGoalMin(restoredProfile.dailyGoalMin);
      }
      setPendingRestore(null);
      await refreshMeta();
      setNotice({
        tone: 'correct',
        title:
          mode === 'merge'
            ? 'Đã gộp dữ liệu sao lưu thành công'
            : 'Đã khôi phục dữ liệu thành công',
        desc: `Đã cập nhật ${restoredCounts.cards} thẻ ôn, ${restoredCounts.attempts} phiên học, ${restoredCounts.reviews} lượt ôn và ${restoredCounts.userItems} mục tự tạo.`,
      });
    } catch (err) {
      setNotice({
        tone: 'wrong',
        title: isQuotaExceededError(err) ? 'Bộ nhớ trình duyệt đã đầy' : 'Chưa khôi phục được, thử lại nhé',
        desc: err instanceof Error ? err.message : 'Không lưu được vào bộ nhớ máy.',
      });
    } finally {
      setImporting(false);
    }
  };

  const triggerJsonDownload = (filename: string, payload: unknown) => {
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadOfflinePack = async () => {
    setOfflineDownloading(true);
    setOfflineProgress(null);
    try {
      const result = await downloadOfflinePack(baseUrl, (p) => setOfflineProgress(p));
      await refreshMeta();
      setNotice({
        tone: 'correct',
        title: 'Đã tải gói học offline thành công',
        desc: `Đã lưu ${result.cachedChunkCount} mô-đun trò chơi, ${result.cachedDataCount} tệp dữ liệu và ${result.cachedAudioCount} tệp âm thanh (~${formatBytes(result.estimatedBytes)}).`,
      });
    } catch (err) {
      setNotice({
        tone: 'wrong',
        title: isQuotaExceededError(err) ? 'Bộ nhớ trình duyệt đã đầy' : 'Không thể tải gói offline',
        desc:
          err instanceof Error
            ? err.message
            : 'Hãy kiểm tra kết nối hoặc xoá bộ nhớ đệm âm thanh cũ rồi thử lại.',
      });
    } finally {
      setOfflineDownloading(false);
    }
  };

  const handleClearAudioCache = async () => {
    setClearingAudioCache(true);
    try {
      await clearAtmosphereCache();
      setOfflineProgress(null);
      await refreshMeta();
      setNotice({
        tone: 'info',
        title: 'Đã dọn nhạc và hiệu ứng đã tải',
        desc: 'Dữ liệu học và thẻ ôn trên máy vẫn được giữ nguyên. Âm thanh sẽ tự tải lại khi cần.',
      });
    } finally {
      setClearingAudioCache(false);
    }
  };

  const handleExportDiagnostics = async () => {
    const envelope = await buildDiagnosticsExport({
      fxTier: fx.tier,
      storage: storageInfo
        ? {
            usageBytes: storageInfo.usageBytes,
            quotaBytes: storageInfo.quotaBytes,
            persisted: storageInfo.persisted,
          }
        : undefined,
    });
    triggerJsonDownload(`lexicon-diagnostics-${envelope.exportedAt.slice(0, 10)}.json`, envelope);
    setNotice({
      tone: 'correct',
      title: 'Đã xuất tệp kiểm lỗi',
      desc: `Gồm ${envelope.errorCount} mục nhật ký lỗi và ${envelope.perfCount} mẫu tốc độ trang (chỉ lưu trên máy).`,
    });
  };

  const handleExportFlaggedItems = async () => {
    const envelope = await buildFlaggedItemsExport();
    triggerJsonDownload(`lexicon-flagged-items-${envelope.exportedAt.slice(0, 10)}.json`, envelope);
    setNotice({
      tone: 'correct',
      title: 'Đã xuất danh sách báo lỗi câu hỏi',
      desc:
        envelope.total > 0
          ? `Gồm ${envelope.total} mục đã gắn cờ để đối chiếu và sửa dữ liệu.`
          : 'Hiện chưa có câu hỏi nào bị gắn cờ, vẫn xuất tệp trống để bạn kiểm tra.',
    });
  };

  const handleVersionTap = () => {
    const next = versionTapCount + 1;
    if (next >= 5) {
      setVersionTapCount(0);
      setDiagExpanded(true);
      window.setTimeout(() => {
        diagSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      setVersionTapCount(next);
    }
  };

  const handleConfirmDeleteAll = async () => {
    setDeleting(true);
    try {
      await clearAllUserData({ keepRecordings });
      setDeleteModalOpen(false);
      setDeleteStep(1);
      await refreshMeta();
      setNotice({
        tone: 'info',
        title: 'Đã xoá dữ liệu học cục bộ',
        desc: keepRecordings
          ? 'Các bản ghi âm Speaking của bạn vẫn được giữ nguyên.'
          : 'Toàn bộ dữ liệu học trên trình duyệt đã được đặt lại.',
      });
    } catch (err) {
      setNotice({
        tone: 'wrong',
        title: 'Không thể xoá dữ liệu',
        desc: err instanceof Error ? err.message : 'Không thao tác được với bộ nhớ máy.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmRestorePreUpgrade = async () => {
    setRestoringPreUpgrade(true);
    try {
      const { snapshot, restoredCounts } = await restoreLatestPreUpgradeSnapshot();
      const restoredProfile = await profileRepo.get();
      if (restoredProfile) {
        setTargetBands(restoredProfile.targetBands);
        setDailyGoalMin(restoredProfile.dailyGoalMin);
      }
      setPreUpgradeModalOpen(false);
      await refreshMeta();
      setNotice({
        tone: 'correct',
        title: 'Đã khôi phục bản trước nâng cấp thành công',
        desc: `Đã phục hồi bản chụp trước nâng cấp v${snapshot.fromVersion}→v${snapshot.toVersion}: ${restoredCounts.cards} thẻ ôn, ${restoredCounts.attempts} phiên học.`,
      });
    } catch (err) {
      setNotice({
        tone: 'wrong',
        title: 'Không thể khôi phục bản trước nâng cấp',
        desc: err instanceof Error ? err.message : 'Không thao tác được với bộ nhớ máy.',
      });
    } finally {
      setRestoringPreUpgrade(false);
    }
  };

  const themeOptions: Array<{ id: AppTheme; label: string; desc: string; icon: React.ReactNode }> =
    [
      {
        id: 'light',
        label: 'Sáng (Editorial Light)',
        desc: 'Nền giấy sáng, độ tương phản cao cho ban ngày.',
        icon: <Sun className="w-4 h-4" />,
      },
      {
        id: 'dark',
        label: 'Tối (Focus Arcade)',
        desc: 'Nền tối sâu, điểm nhấn màu kỹ năng, đỡ mỏi mắt.',
        icon: <Moon className="w-4 h-4" />,
      },
      {
        id: 'exam',
        label: 'Thi máy (Computer-delivered)',
        desc: 'Trắng – đen trung tính, tắt hiệu ứng màu như phòng thi thật.',
        icon: <MonitorCheck className="w-4 h-4" />,
      },
    ];

  const motionSwitches: Array<{
    key: keyof MotionPrefs;
    label: string;
    desc: string;
    testId: string;
  }> = [
    {
      key: 'reducedMotion',
      label: 'Giảm chuyển động',
      desc: 'Tắt hiệu ứng trượt, lật 3D và chuyển cảnh động trên toàn ứng dụng.',
      testId: 'pref-reduced-motion',
    },
    {
      key: 'particlesOff',
      label: 'Tắt hạt hiệu ứng',
      desc: 'Tắt pháo hoa và hạt bắn khi trả lời đúng hoặc đạt chuỗi.',
      testId: 'pref-particles-off',
    },
    {
      key: 'hapticsOff',
      label: 'Tắt rung phản hồi',
      desc: 'Không rung điện thoại khi bấm đáp án hay hoàn thành phiên.',
      testId: 'pref-haptics-off',
    },
    {
      key: 'showMascot',
      label: 'Hiện nhân vật đồng hành (Lexi)',
      desc: 'Hiển thị nhân vật Lexi ở các màn khung (Hôm nay, Hub, Thống kê). Luôn tự ẩn khi làm bài.',
      testId: 'pref-show-mascot',
    },
  ];

  return (
    <div className="space-y-5 pb-8 min-w-0">
      {/* Hero Cài đặt đồng bộ hệ thiết kế T3-A (Lexi + Fluent 3D) */}
      <div
        className="relative overflow-hidden rounded-[var(--radius-lg)] border p-4 sm:p-5 min-h-[155px] flex flex-col justify-between gap-3"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          backgroundImage: `linear-gradient(135deg, color-mix(in srgb, var(--color-info) 12%, transparent), color-mix(in srgb, var(--color-vocab) 8%, transparent)), url(${baseUrl}assets/illustrations/devices.svg)`,
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'right -12px bottom -12px',
          backgroundSize: 'cover',
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, var(--color-surface) 0%, color-mix(in srgb, var(--color-surface) 92%, transparent) 72%, color-mix(in srgb, var(--color-surface) 78%, transparent) 100%)',
          }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <img
                src={`${baseUrl}assets/icons/fluent/ui/check.webp`}
                alt=""
                width={32}
                height={32}
                loading="lazy"
                decoding="async"
                className="w-8 h-8 object-contain shrink-0"
              />
              <Pill tone="info" className="shrink-0 whitespace-nowrap">
                Lưu riêng trên máy
              </Pill>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
              Cài đặt hệ thống
            </h1>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--color-text-dim)' }}>
              Điều chỉnh hồ sơ, giao diện, chuyển động, giờ nhắc học, sao lưu và cài đặt an toàn trên
              iPhone.
            </p>
          </div>
          <Mascot
            state="chao"
            size={76}
            say="Tuỳ chỉnh & sao lưu nhé!"
            className="shrink-0"
          />
        </div>
      </div>

      {notice && (
        <Toast
          tone={notice.tone}
          title={notice.title}
          description={notice.desc}
          onDismiss={() => setNotice(null)}
        />
      )}

      {/* 0. Hồ sơ & Tên hiển thị */}
      <Card padding="lg" className="space-y-4">
        <div className="flex items-center gap-3">
          <img
            src={`${baseUrl}assets/icons/fluent/ui/lightbulb.webp`}
            alt=""
            width={32}
            height={32}
            loading="lazy"
            decoding="async"
            className="w-8 h-8 object-contain shrink-0"
          />
          <div>
            <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
              Hồ sơ người học
            </h2>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Đổi tên hiển thị ở màn Hôm nay (lưu riêng trên máy).
            </p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Tên hiển thị (mặc định: bạn)"
            maxLength={32}
            aria-label="Tên hiển thị của bạn"
            data-testid="settings-display-name"
            className="flex-1 min-h-[44px] px-3.5 rounded-[var(--radius-md)] border text-base font-medium"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          />
          <Button
            variant="secondary"
            onClick={() => void handleSaveName()}
            data-testid="settings-save-name"
          >
            Lưu tên
          </Button>
        </div>
      </Card>

      {/* 1. Giao diện */}
      <Card padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={`${baseUrl}assets/icons/fluent/ui/compass.webp`}
              alt=""
              width={32}
              height={32}
              loading="lazy"
              decoding="async"
              className="w-8 h-8 object-contain shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                Giao diện hiển thị
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
                Chuyển đổi tức thì giữa Sáng, Tối và chế độ Thi máy.
              </p>
            </div>
          </div>
          <Pill tone="info" className="shrink-0 whitespace-nowrap">
            Đang dùng: {themeLabelVi[theme]}
          </Pill>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {themeOptions.map((opt) => {
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                className="p-4 min-h-[44px] rounded-[var(--radius-md)] border text-left transition-colors cursor-pointer flex flex-col justify-between gap-2"
                style={{
                  backgroundColor: active
                    ? 'color-mix(in srgb, var(--color-info) 12%, var(--color-surface-2))'
                    : 'var(--color-surface-2)',
                  borderColor: active ? 'var(--color-info)' : 'var(--color-border)',
                }}
              >
                <div
                  className="flex items-center gap-2 font-semibold text-sm"
                  style={{ color: 'var(--color-text)' }}
                >
                  <span style={{ color: active ? 'var(--color-info)' : 'var(--color-text-dim)' }}>
                    {opt.icon}
                  </span>
                  <span>{opt.label}</span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                  {opt.desc}
                </p>
              </button>
            );
          })}
        </div>
        <div
          className="pt-3 border-t flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <div className="min-w-0">
            <div className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
              Không gian học ({ATMOSPHERE_PRESETS[atmospherePrefs.atmosphere].name})
            </div>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              {ATMOSPHERE_PRESETS[atmospherePrefs.atmosphere].tagline}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              skill="info"
              leftIcon={<Sparkles className="w-4 h-4" />}
              onClick={openSkinPicker}
              data-testid="settings-open-skin-picker"
            >
              Chọn không gian học
            </Button>
            <Button
              variant="secondary"
              onClick={openAtmosphereDrawer}
              data-testid="settings-open-atmosphere"
            >
              Tuỳ chỉnh âm thanh & nền
            </Button>
          </div>
        </div>
      </Card>

      {/* 1b. Chuyển động, Hiệu ứng & Nhân vật (khớp T3-A useMotionPref + Skin Studio) */}
      <Card padding="lg" className="space-y-4">
        <div className="flex items-center gap-3">
          <img
            src={`${baseUrl}assets/icons/fluent/ui/rocket.webp`}
            alt=""
            width={32}
            height={32}
            loading="lazy"
            decoding="async"
            className="w-8 h-8 object-contain shrink-0"
          />
          <div>
            <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
              Chuyển động, hiệu ứng & nhân vật
            </h2>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Tôn trọng cài đặt giảm chuyển động của hệ điều hành và cho phép tinh chỉnh riêng từng nhóm hiệu
              ứng.
            </p>
          </div>
        </div>

        {/* Hiệu ứng: Đầy / Nhẹ / Tắt */}
        <div
          className="p-3 sm:p-3.5 rounded-[var(--radius-md)] border space-y-2.5 min-w-0"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <div className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                Hiệu ứng
              </div>
              <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                Chọn mức phản hồi hình ảnh khi trả lời và đạt chuỗi.
              </p>
            </div>
            <div className="inline-flex flex-wrap items-center gap-1.5" role="group" aria-label="Mức hiệu ứng">
              {(
                [
                  { id: 'full', label: 'Đầy' },
                  { id: 'light', label: 'Nhẹ' },
                  { id: 'off', label: 'Tắt' },
                ] as const
              ).map((opt) => {
                const active = atmospherePrefs.juiceLevel === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    data-testid={`settings-juice-${opt.id}`}
                    onClick={() => updateAtmospherePrefs({ juiceLevel: opt.id })}
                    className="min-w-[56px] min-h-[44px] px-3 rounded-[var(--radius-sm)] border text-xs font-bold cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--color-info)' : 'var(--color-surface)',
                      borderColor: active ? 'var(--color-info)' : 'var(--color-border)',
                      color: active ? 'var(--color-on-accent)' : 'var(--color-text)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nhịp hình ảnh + thanh bù trễ */}
          <div
            className="pt-3 border-t space-y-2.5 min-w-0"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <div className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                  Nhịp hình ảnh
                </div>
                <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  Đồng bộ nhịp nhảy và tem khen theo điệu nhạc đang phát.
                </p>
              </div>
              <div className="inline-flex flex-wrap items-center gap-1.5" role="group" aria-label="Nhịp hình ảnh">
                {(
                  [
                    { id: 'auto', label: 'Tự động' },
                    { id: 'off', label: 'Tắt' },
                  ] as ReadonlyArray<{ id: BeatVisualMode; label: string }>
                ).map((opt) => {
                  const active =
                    opt.id === 'off'
                      ? atmospherePrefs.beatVisualMode === 'off'
                      : atmospherePrefs.beatVisualMode !== 'off';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`settings-beat-visual-${opt.id}`}
                      onClick={() => updateAtmospherePrefs({ beatVisualMode: opt.id })}
                      className="min-w-[76px] min-h-[44px] px-3 rounded-[var(--radius-sm)] border text-xs font-bold cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--color-info)' : 'var(--color-surface)',
                        borderColor: active ? 'var(--color-info)' : 'var(--color-border)',
                        color: active ? 'var(--color-on-accent)' : 'var(--color-text)',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {atmospherePrefs.beatVisualMode !== 'off' && (
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3 pt-1 min-w-0">
                <label
                  htmlFor="settings-beat-offset-slider"
                  className="text-xs font-medium shrink-0"
                  style={{ color: 'var(--color-text-dim)' }}
                >
                  Bù trễ nhịp hình ảnh
                </label>
                <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 w-full sm:w-auto">
                  <input
                    id="settings-beat-offset-slider"
                    type="range"
                    min={-300}
                    max={100}
                    step={10}
                    value={atmospherePrefs.beatOffsetMs}
                    onChange={(e) =>
                      updateAtmospherePrefs({
                        beatVisualMode: 'offset',
                        beatOffsetMs: Number(e.target.value),
                      })
                    }
                    aria-label="Bù trễ nhịp hình ảnh"
                    data-testid="settings-beat-offset"
                    className="flex-1 min-w-0 w-full min-h-[44px] cursor-pointer"
                  />
                  <span
                    className="w-16 text-right text-xs font-bold tabular-nums shrink-0"
                    style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}
                  >
                    {atmospherePrefs.beatOffsetMs > 0
                      ? `+${atmospherePrefs.beatOffsetMs} ms`
                      : `${atmospherePrefs.beatOffsetMs} ms`}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
          {/* Nghiêng thẻ theo máy (tắt mặc định) */}
          <div className="py-3 flex items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <div className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                Nghiêng thẻ theo máy
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                Nghiêng nhẹ các thẻ khi xoay điện thoại (tắt mặc định để tiết kiệm pin).
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={atmospherePrefs.gyroTilt}
              aria-label="Nghiêng thẻ theo máy"
              data-testid="settings-gyro-tilt"
              onClick={() => {
                if (!atmospherePrefs.gyroTilt) {
                  void requestCardGyroPermission().then((granted) => {
                    updateAtmospherePrefs({ gyroTilt: granted });
                  });
                } else {
                  updateAtmospherePrefs({ gyroTilt: false });
                }
              }}
              className="inline-flex items-center justify-center min-w-[68px] min-h-[44px] px-3 rounded-[var(--radius-md)] border text-xs font-bold cursor-pointer shrink-0 transition-colors"
              style={{
                backgroundColor: atmospherePrefs.gyroTilt
                  ? 'var(--color-info)'
                  : 'var(--color-surface-2)',
                borderColor: atmospherePrefs.gyroTilt ? 'var(--color-info)' : 'var(--color-border)',
                color: atmospherePrefs.gyroTilt ? 'var(--color-on-accent)' : 'var(--color-text-dim)',
              }}
            >
              {atmospherePrefs.gyroTilt ? 'Bật' : 'Tắt'}
            </button>
          </div>

          {/* Tiếng ồn tập trung (dùng chung ở mọi sân chơi) */}
          <div className="py-3 flex items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <div className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                Tiếng ồn tập trung
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                Phát âm nền êm đều giúp giảm xao nhãng, dùng được ở mọi sân chơi.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={atmospherePrefs.focusNoise}
              aria-label="Tiếng ồn tập trung"
              data-testid="settings-focus-noise"
              onClick={() => updateAtmospherePrefs({ focusNoise: !atmospherePrefs.focusNoise })}
              className="inline-flex items-center justify-center min-w-[68px] min-h-[44px] px-3 rounded-[var(--radius-md)] border text-xs font-bold cursor-pointer shrink-0 transition-colors"
              style={{
                backgroundColor: atmospherePrefs.focusNoise
                  ? 'var(--color-info)'
                  : 'var(--color-surface-2)',
                borderColor: atmospherePrefs.focusNoise ? 'var(--color-info)' : 'var(--color-border)',
                color: atmospherePrefs.focusNoise
                  ? 'var(--color-on-accent)'
                  : 'var(--color-text-dim)',
              }}
            >
              {atmospherePrefs.focusNoise ? 'Bật' : 'Tắt'}
            </button>
          </div>
          {motionSwitches.map((sw) => {
            const checked = prefs[sw.key];
            return (
              <div
                key={sw.key}
                className="py-3 flex items-center justify-between gap-4"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                    {sw.label}
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                    {sw.desc}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  aria-label={sw.label}
                  data-testid={sw.testId}
                  onClick={() => void handleTogglePref(sw.key)}
                  className="inline-flex items-center justify-center min-w-[68px] min-h-[44px] px-3 rounded-[var(--radius-md)] border text-xs font-bold cursor-pointer shrink-0 transition-colors"
                  style={{
                    backgroundColor: checked
                      ? 'var(--color-info)'
                      : 'var(--color-surface-2)',
                    borderColor: checked ? 'var(--color-info)' : 'var(--color-border)',
                    color: checked
                      ? 'var(--color-on-accent, var(--color-bg))'
                      : 'var(--color-text-dim)',
                  }}
                >
                  {checked ? 'Bật' : 'Tắt'}
                </button>
              </div>
            );
          })}

          {/* PB-16: Cờ tính năng cục bộ kv['flags'].charmsEnabled */}
          <div className="py-3 flex items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <div className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                Bật hệ Bùa thưởng XP
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
                Cho phép đeo tối đa 3 Bùa để nhận thêm XP khi học chuẩn. Bùa không cho đáp án và tự
                tắt 100% ở chế độ Thi thử.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={charmsEnabled}
              aria-label="Bật hệ Bùa thưởng XP"
              data-testid="pref-charms-enabled"
              onClick={() => void handleToggleCharms()}
              className="inline-flex items-center justify-center min-w-[68px] min-h-[44px] px-3 rounded-[var(--radius-md)] border text-xs font-bold cursor-pointer shrink-0 transition-colors"
              style={{
                backgroundColor: charmsEnabled ? 'var(--color-info)' : 'var(--color-surface-2)',
                borderColor: charmsEnabled ? 'var(--color-info)' : 'var(--color-border)',
                color: charmsEnabled ? 'var(--color-on-accent)' : 'var(--color-text-dim)',
              }}
            >
              {charmsEnabled ? 'Bật' : 'Tắt'}
            </button>
          </div>
        </div>
      </Card>

      {/* 2. Mục tiêu Band & Thời lượng & Giờ nhắc học */}
      <Card padding="lg" className="space-y-4">
        <div className="flex items-center gap-3">
          <img
            src={`${baseUrl}assets/icons/fluent/ui/goal.webp`}
            alt=""
            width={32}
            height={32}
            loading="lazy"
            decoding="async"
            className="w-8 h-8 object-contain shrink-0"
          />
          <div>
            <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
              Mục tiêu Band & lịch nhắc học
            </h2>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Mặc định lộ trình 8.0 Overall: Listening 8.5 · Reading 8.5 · Writing 7.5 · Speaking 7.5
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(
            [
              { key: 'L', label: 'Listening', color: 'var(--color-listening)' },
              { key: 'R', label: 'Reading', color: 'var(--color-reading)' },
              { key: 'W', label: 'Writing', color: 'var(--color-writing)' },
              { key: 'S', label: 'Speaking', color: 'var(--color-speaking)' },
            ] as const
          ).map((sk) => (
            <div
              key={sk.key}
              className="p-3.5 rounded-[var(--radius-md)] border space-y-2"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
              }}
            >
              <label
                htmlFor={`target-band-${sk.key}`}
                className="flex items-center gap-1.5 text-xs font-semibold"
                style={{ color: 'var(--color-text)' }}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: sk.color }}
                  aria-hidden="true"
                />
                <span>{sk.label} ({sk.key})</span>
              </label>
              <select
                id={`target-band-${sk.key}`}
                value={targetBands[sk.key]}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setTargetBands((prev) => {
                    const next = { ...prev, [sk.key]: val };
                    void profileRepo.update({ targetBands: next });
                    return next;
                  });
                }}
                className="w-full min-h-[44px] px-2.5 py-1.5 rounded border text-base font-bold tabular-nums appearance-none"
                style={{
                  fontFamily: 'var(--font-mono)',
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                {BAND_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    Band {b.toFixed(1)}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>

        <div
          className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <span className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>
            Thời lượng mục tiêu mỗi ngày:
          </span>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Thời lượng mục tiêu mỗi ngày">
            {[15, 30, 45, 60, 90].map((min) => {
              const active = dailyGoalMin === min;
              return (
                <button
                  key={min}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setDailyGoalMin(min);
                    void profileRepo.update({ dailyGoalMin: min });
                  }}
                  className="inline-flex items-center justify-center min-h-[44px] px-3.5 py-2 rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active
                      ? 'color-mix(in srgb, var(--color-info) 18%, var(--color-surface-2))'
                      : 'var(--color-surface-2)',
                    borderColor: active ? 'var(--color-info)' : 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  {min} phút
                </button>
              );
            })}
          </div>
        </div>

        <div
          className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4" style={{ color: 'var(--color-info)' }} />
            <label
              htmlFor="settings-reminder-time"
              className="text-sm font-medium"
              style={{ color: 'var(--color-text)' }}
            >
              Giờ nhắc học hằng ngày (tối đa 1 nhắc/ngày):
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="settings-reminder-time"
              type="time"
              value={reminderTime}
              onChange={(e) => void handleSaveReminderTime(e.target.value)}
              data-testid="settings-reminder-time"
              className="min-h-[44px] px-3 rounded-[var(--radius-md)] border text-base font-semibold tabular-nums appearance-none"
              style={{
                fontFamily: 'var(--font-mono)',
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            />
            <Button
              variant="secondary"
              leftIcon={<CalendarPlus className="w-4 h-4" />}
              onClick={() => downloadDailyReminderIcs(reminderTime, dailyGoalMin)}
              data-testid="settings-export-ics"
            >
              Xuất lịch (.ics)
            </Button>
          </div>
        </div>

        {/* 2b. 2 ngày nghỉ có kế hoạch / tuần (bảo vệ chuỗi không tốn đóng băng) */}
        <div
          className="pt-3 space-y-2.5 border-t"
          style={{ borderColor: 'var(--color-border)' }}
          data-testid="settings-planned-rest-days"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                Ngày nghỉ có kế hoạch trong tuần (tối đa {MAX_PLANNED_REST_DAYS_PER_WEEK} ngày)
              </div>
              <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                Nghỉ vào các ngày đã đặt trước sẽ tự bảo vệ chuỗi học mà không tốn lượt đóng băng.
              </p>
            </div>
            <Pill tone={plannedRestDays.length > 0 ? 'info' : 'neutral'}>
              {plannedRestDays.length}/{MAX_PLANNED_REST_DAYS_PER_WEEK} ngày đã chọn
            </Pill>
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Chọn tối đa 2 ngày nghỉ kế hoạch trong tuần">
            {WEEKDAY_OPTIONS.map((w) => {
              const active = plannedRestDays.includes(w.day);
              return (
                <button
                  key={w.day}
                  type="button"
                  aria-pressed={active}
                  aria-label={`${w.shortVi} · ${w.fullVi}`}
                  data-testid={`settings-rest-day-${w.day}`}
                  onClick={() => void handleTogglePlannedRestDay(w.day)}
                  className="inline-flex items-center justify-center min-w-[48px] min-h-[44px] px-3 rounded-[var(--radius-md)] border text-xs font-bold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active
                      ? 'color-mix(in srgb, var(--color-info) 18%, var(--color-surface-2))'
                      : 'var(--color-surface-2)',
                    borderColor: active ? 'var(--color-info)' : 'var(--color-border)',
                    color: active ? 'var(--color-text)' : 'var(--color-text-dim)',
                  }}
                >
                  {w.shortVi}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2c. Tham số lịch ôn cá nhân (21 trọng số) — không dùng thuật ngữ nội bộ */}
        <div
          className="pt-3 space-y-2.5 border-t"
          style={{ borderColor: 'var(--color-border)' }}
          data-testid="settings-review-weights"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <label
                htmlFor="settings-review-weights-input"
                className="text-sm font-semibold block"
                style={{ color: 'var(--color-text)' }}
              >
                Tham số lịch ôn cá nhân (21 trọng số)
              </label>
              <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                Dán 21 trọng số tối ưu hoá từ lịch sử ôn thẻ của bạn (cách nhau bằng dấu phẩy) để
                lịch nhắc bám sát trí nhớ thật.
              </p>
            </div>
            <Pill tone={hasCustomWeights ? 'correct' : 'neutral'}>
              {hasCustomWeights ? 'Đang dùng tham số cá nhân' : 'Đang dùng mặc định'}
            </Pill>
          </div>
          <textarea
            id="settings-review-weights-input"
            rows={2}
            value={reviewWeightsText}
            onChange={(e) => setReviewWeightsText(e.target.value)}
            placeholder="Ví dụ: 0.212, 1.293, 2.306, ... (đủ 21 số)"
            data-testid="settings-review-weights-input"
            className="w-full p-3 rounded-[var(--radius-md)] border text-xs font-mono"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="md"
              variant="secondary"
              skill="info"
              onClick={() => void handleSaveReviewWeights()}
              data-testid="settings-save-review-weights"
            >
              Lưu 21 trọng số
            </Button>
            {hasCustomWeights && (
              <Button
                size="md"
                variant="ghost"
                onClick={() => void handleResetReviewWeights()}
                data-testid="settings-reset-review-weights"
              >
                Đặt về mặc định
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* 2d. Kho Đề Cá Nhân (.lexpack BYOD + Đồng bộ R2) */}
      <ByodManagerCard />

      {/* 3. Âm thanh SFX */}
      <Card padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={`${baseUrl}assets/icons/fluent/ui/party.webp`}
              alt=""
              width={32}
              height={32}
              loading="lazy"
              decoding="async"
              className="w-8 h-8 object-contain shrink-0"
            />
            {muted || sfxVolume === 0 ? (
              <VolumeX className="w-4 h-4 hidden" style={{ color: 'var(--color-wrong)' }} />
            ) : (
              <Volume2 className="w-4 h-4 hidden" style={{ color: 'var(--color-listening)' }} />
            )}
            <div className="min-w-0">
              <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                Âm thanh & hiệu ứng
              </h2>
              <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                Tự động tắt trong chế độ Thi máy hoặc khi đang phát bài nghe / thu âm.
              </p>
            </div>
          </div>

          <Button variant="secondary" size="md" onClick={toggleMute} className="shrink-0">
            {muted ? 'Đang tắt tiếng' : 'Tắt tiếng'}
          </Button>
        </div>

        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <input
            type="range"
            min={0}
            max={100}
            value={muted ? 0 : sfxVolume}
            onChange={(e) => setSfxVolume(Number(e.target.value))}
            aria-label="Âm lượng SFX"
            className="flex-1 min-w-0 w-full min-h-[44px] appearance-none rounded-full h-2 cursor-pointer"
            style={{ backgroundColor: 'var(--color-surface-2)' }}
          />
          <span
            className="w-12 text-right text-sm font-bold tabular-nums shrink-0"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}
          >
            {muted ? 0 : sfxVolume}%
          </span>
        </div>
      </Card>

      {/* 4. P0 An toàn iPhone PWA & Dung lượng bộ nhớ (PB-09, L-12, TU-01, F18) */}
      <Card skillAccent="info" padding="lg" className="space-y-4" data-testid="settings-iphone-pwa">
        <div className="flex items-start gap-3">
          <img
            src={`${baseUrl}assets/icons/fluent/ui/shield.webp`}
            alt=""
            width={32}
            height={32}
            loading="lazy"
            decoding="async"
            className="w-8 h-8 object-contain shrink-0 mt-0.5"
          />
          <div>
            <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
              Cài trên iPhone & bảo vệ bộ nhớ
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
              Thêm vào Màn hình chính để học toàn màn hình, hạn chế iOS tự dọn bộ nhớ trình duyệt.
            </p>
          </div>
        </div>

        {/* Cảnh báo P0 trước khi cài trên iPhone */}
        <div
          className="p-3.5 rounded-[var(--radius-md)] border space-y-2.5"
          style={{
            backgroundColor:
              'color-mix(in srgb, var(--color-partial) 12%, var(--color-surface-2))',
            borderColor: 'var(--color-partial)',
          }}
        >
          <div className="flex items-start gap-2.5 text-xs" style={{ color: 'var(--color-text)' }}>
            <AlertTriangle
              className="w-4 h-4 shrink-0 mt-0.5"
              style={{ color: 'var(--color-partial)' }}
            />
            <div className="space-y-1 leading-relaxed">
              <strong>Lưu ý quan trọng trước khi cài trên iPhone (Safari):</strong> dữ liệu học
              trong tab Safari <strong>không tự chuyển</strong> sang ứng dụng mới trên Màn hình
              chính. Hãy bấm <strong>Sao lưu trước khi cài</strong> ngay bên dưới, cài ra Màn hình
              chính xong rồi vào Cài đặt → Khôi phục (chế độ Gộp).
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              skill="info"
              leftIcon={<Download className="w-4 h-4" />}
              onClick={() => void handleExportBackup()}
              disabled={exporting}
              data-testid="settings-backup-before-pwa"
            >
              Sao lưu trước khi cài
            </Button>
          </div>
        </div>

        <ol className="space-y-1.5 text-xs list-decimal list-inside" style={{ color: 'var(--color-text-dim)' }}>
          <li>Mở trang này bằng trình duyệt <strong>Safari</strong> trên iPhone.</li>
          <li>Bấm nút <strong>Chia sẻ (ô vuông có mũi tên lên)</strong> ở thanh dưới cùng.</li>
          <li>Chọn <strong>Thêm vào MH chính (Add to Home Screen)</strong> rồi mở ứng dụng từ biểu tượng mới.</li>
        </ol>

        {/* Dung lượng lưu trữ + persist() */}
        <div
          className="p-3.5 rounded-[var(--radius-md)] border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
          }}
        >
          <div className="flex items-center gap-2.5 text-xs">
            <HardDrive className="w-4 h-4 shrink-0" style={{ color: 'var(--color-listening)' }} />
            <div className="space-y-0.5">
              <div className="font-semibold" style={{ color: 'var(--color-text)' }}>
                Dung lượng ước tính: {formatBytes(storageInfo?.usageBytes ?? null)}
                {storageInfo?.quotaBytes ? ` / ${formatBytes(storageInfo.quotaBytes)}` : ''}
              </div>
              <div style={{ color: 'var(--color-text-dim)' }}>
                Trạng thái giữ dữ liệu:{' '}
                <strong>
                  {storageInfo?.persisted === true
                    ? 'Đã khóa bảo vệ'
                    : storageInfo?.persisted === false
                      ? 'Mặc định (nên bật khóa bảo vệ)'
                      : 'Chưa xác định'}
                </strong>
              </div>
            </div>
          </div>
          <Button
            variant="secondary"
            size="md"
            onClick={() => void handleRequestPersist()}
            data-testid="settings-request-persist"
          >
            Giữ dữ liệu trên máy
          </Button>
        </div>
        <StorageTierPanel usageBytes={storageInfo?.usageBytes ?? null} />
      </Card>

      {/* 4b. Gói học offline & Bộ nhớ đệm âm thanh (PB-07, PB-17, SR-44) */}
      <Card padding="lg" className="space-y-4" data-testid="settings-offline-pack">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <img
              src={`${baseUrl}assets/icons/fluent/ui/brain.webp`}
              alt=""
              width={32}
              height={32}
              loading="lazy"
              decoding="async"
              className="w-8 h-8 object-contain shrink-0"
            />
            <div>
              <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                Tải để học offline
              </h2>
              <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                Tải sẵn 18 chế độ, toàn bộ dữ liệu bài tập đang học và âm thanh của các thẻ đến hạn
                7 ngày tới vào bộ nhớ đệm trình duyệt.
              </p>
            </div>
          </div>
          <Pill tone="neutral">
            {cacheStats
              ? `${cacheStats.audioCount} audio · ~${formatBytes(cacheStats.estimatedAudioBytes)}`
              : 'Chưa đo'}
          </Pill>
        </div>

        {offlineProgress && offlineProgress.total > 0 && (
          <div className="space-y-1.5" data-testid="settings-offline-progress">
            <div className="flex items-center justify-between text-xs" style={{ color: 'var(--color-text-dim)' }}>
              <span>
                Đang lưu ngoại tuyến: {offlineProgress.completed}/{offlineProgress.total} tệp
              </span>
              <span className="tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                ~{formatBytes(offlineProgress.estimatedBytes)}
              </span>
            </div>
            <div
              className="h-2 w-full rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--color-surface-2)' }}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={offlineProgress.total}
              aria-valuenow={offlineProgress.completed}
              aria-label="Tiến độ tải gói học offline"
            >
              <div
                className="h-full w-full rounded-full transition-transform duration-150"
                style={{
                  backgroundColor: 'var(--color-info)',
                  transformOrigin: 'left center',
                  transform: `scaleX(${Math.min(1, offlineProgress.completed / Math.max(1, offlineProgress.total))})`,
                }}
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            leftIcon={<CloudDownload className="w-4 h-4" />}
            onClick={() => void handleDownloadOfflinePack()}
            disabled={offlineDownloading}
            data-testid="settings-offline-download"
          >
            {offlineDownloading ? 'Đang tải gói offline...' : 'Tải để học offline'}
          </Button>
          <Button
            variant="ghost"
            leftIcon={<Trash2 className="w-4 h-4" />}
            onClick={() => void handleClearAudioCache()}
            disabled={clearingAudioCache || offlineDownloading}
            data-testid="settings-clear-audio-cache"
          >
            {clearingAudioCache ? 'Đang dọn...' : 'Dọn nhạc và hiệu ứng đã tải'}
          </Button>
        </div>
      </Card>

      {/* 5. P0 Sao lưu & Khôi phục (Gộp / Thay thế) + Xoá dữ liệu (PB-05, X12, PB-12) */}
      <Card padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <img
              src={`${baseUrl}assets/icons/fluent/ui/cloud.webp`}
              alt=""
              width={32}
              height={32}
              loading="lazy"
              decoding="async"
              className="w-8 h-8 object-contain shrink-0"
            />
            <div>
              <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                Sao lưu & khôi phục dữ liệu
              </h2>
              <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                Toàn bộ thẻ ôn, mục tự tạo, bài viết và bản thu nằm ngay trên máy của bạn, không gửi
                lên máy chủ.
              </p>
            </div>
          </div>
          <Pill tone={backupReminderDue ? 'partial' : 'neutral'}>
            {lastBackupAt
              ? `Sao lưu cuối: ${new Date(lastBackupAt).toLocaleDateString('vi-VN')}`
              : 'Chưa sao lưu lần nào'}
          </Pill>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            leftIcon={<Download className="w-4 h-4" />}
            onClick={() => void handleExportBackup()}
            disabled={exporting}
            data-testid="settings-export-backup"
          >
            {exporting ? 'Đang xuất...' : 'Xuất bản sao lưu'}
          </Button>
          <Button
            variant="secondary"
            leftIcon={<Upload className="w-4 h-4" />}
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
            data-testid="settings-import-backup"
          >
            {importing ? 'Đang khôi phục...' : 'Khôi phục từ tệp'}
          </Button>
          {preUpgradeSnapshots.length > 0 && (
            <Button
              variant="secondary"
              leftIcon={<History className="w-4 h-4" />}
              onClick={() => setPreUpgradeModalOpen(true)}
              disabled={restoringPreUpgrade || importing}
              data-testid="settings-restore-pre-upgrade"
            >
              {restoringPreUpgrade ? 'Đang khôi phục...' : 'Khôi phục bản trước nâng cấp'}
            </Button>
          )}
          <Button
            variant="ghost"
            leftIcon={<Trash2 className="w-4 h-4" />}
            onClick={() => {
              setDeleteStep(1);
              setKeepRecordings(true);
              setDeleteModalOpen(true);
            }}
            data-testid="settings-delete-data"
          >
            Xoá dữ liệu học
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => void handleFileSelected(e)}
            aria-label="Chọn tệp sao lưu JSON"
            data-testid="settings-import-input"
          />
        </div>

        {/* Modal xác nhận khôi phục: hỗ trợ cả Gộp (mặc định) và Thay thế */}
        <Modal
          open={pendingRestore !== null}
          onClose={() => !importing && setPendingRestore(null)}
          title="Xác nhận nhập bản sao lưu"
          subtitle="Chọn Gộp để giữ dữ liệu hiện có (khuyên dùng) hoặc Thay thế toàn bộ."
          footer={
            <>
              <Button
                variant="secondary"
                onClick={() => setPendingRestore(null)}
                disabled={importing}
              >
                Huỷ
              </Button>
              <Button
                variant="primary"
                skill="info"
                onClick={() => void handleConfirmRestore()}
                disabled={importing}
                data-testid="settings-confirm-restore"
              >
                {importing
                  ? 'Đang xử lý...'
                  : importMode === 'merge'
                    ? 'Xác nhận gộp dữ liệu'
                    : 'Xác nhận thay thế toàn bộ'}
              </Button>
            </>
          }
        >
          {pendingRestore && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label="Chế độ nhập sao lưu">
                <button
                  type="button"
                  role="radio"
                  aria-checked={importMode === 'merge'}
                  onClick={() => setImportMode('merge')}
                  data-testid="settings-import-mode-merge"
                  className="p-3 min-h-[44px] rounded-[var(--radius-md)] border text-left cursor-pointer space-y-1"
                  style={{
                    backgroundColor:
                      importMode === 'merge'
                        ? 'color-mix(in srgb, var(--color-info) 14%, var(--color-surface-2))'
                        : 'var(--color-surface-2)',
                    borderColor: importMode === 'merge' ? 'var(--color-info)' : 'var(--color-border)',
                  }}
                >
                  <div className="text-xs font-bold" style={{ color: 'var(--color-text)' }}>
                    Gộp dữ liệu (Khuyên dùng)
                  </div>
                  <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                    Giữ tiến độ mới hơn, thêm thẻ & bài còn thiếu, không làm mất bản ghi âm trên máy.
                  </p>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={importMode === 'replace'}
                  onClick={() => setImportMode('replace')}
                  data-testid="settings-import-mode-replace"
                  className="p-3 min-h-[44px] rounded-[var(--radius-md)] border text-left cursor-pointer space-y-1"
                  style={{
                    backgroundColor:
                      importMode === 'replace'
                        ? 'color-mix(in srgb, var(--color-partial) 14%, var(--color-surface-2))'
                        : 'var(--color-surface-2)',
                    borderColor:
                      importMode === 'replace' ? 'var(--color-partial)' : 'var(--color-border)',
                  }}
                >
                  <div className="text-xs font-bold" style={{ color: 'var(--color-text)' }}>
                    Thay thế toàn bộ
                  </div>
                  <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                    Ghi đè sạch dữ liệu hiện tại bằng đúng nội dung trong tệp sao lưu.
                  </p>
                </button>
              </div>

              <div
                className="p-3 rounded-[var(--radius-md)] border space-y-1 text-xs"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-dim)',
                }}
              >
                <div>
                  Thời điểm xuất:{' '}
                  <strong style={{ color: 'var(--color-text)' }}>
                    {new Date(pendingRestore.envelope.exportedAt).toLocaleString('vi-VN')}
                  </strong>
                </div>
                <div>
                  Số thẻ ôn:{' '}
                  <strong style={{ color: 'var(--color-text)' }}>
                    {pendingRestore.envelope.data.cards.length}
                  </strong>{' '}
                  · Mục tự tạo:{' '}
                  <strong style={{ color: 'var(--color-text)' }}>
                    {pendingRestore.envelope.data.userItems?.length ?? 0}
                  </strong>
                </div>
                <div>
                  Số phiên học:{' '}
                  <strong style={{ color: 'var(--color-text)' }}>
                    {pendingRestore.envelope.data.attempts.length}
                  </strong>{' '}
                  · Bài viết:{' '}
                  <strong style={{ color: 'var(--color-text)' }}>
                    {pendingRestore.envelope.data.essays.length}
                  </strong>
                </div>
              </div>
            </div>
          )}
        </Modal>

        {/* Modal PB-12: Xoá dữ liệu 2 bước có gợi ý sao lưu trước */}
        <Modal
          open={deleteModalOpen}
          onClose={() => !deleting && setDeleteModalOpen(false)}
          title={deleteStep === 1 ? 'Xoá dữ liệu học trên máy?' : 'Xác nhận lần cuối'}
          subtitle={
            deleteStep === 1
              ? 'Nên xuất một bản sao lưu .json trước khi xoá để có thể khôi phục khi cần.'
              : 'Hành động này không thể hoàn tác nếu bạn chưa xuất bản sao lưu.'
          }
          footer={
            deleteStep === 1 ? (
              <>
                <Button variant="secondary" onClick={() => void handleExportBackup()}>
                  Sao lưu trước
                </Button>
                <Button variant="primary" skill="writing" onClick={() => setDeleteStep(2)}>
                  Tiếp tục xoá
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="secondary"
                  onClick={() => setDeleteModalOpen(false)}
                  disabled={deleting}
                >
                  Huỷ
                </Button>
                <Button
                  variant="primary"
                  skill="writing"
                  onClick={() => void handleConfirmDeleteAll()}
                  disabled={deleting}
                  data-testid="settings-confirm-delete"
                >
                  {deleting ? 'Đang xoá...' : 'Xoá dữ liệu ngay'}
                </Button>
              </>
            )
          }
        >
          <div className="space-y-3 text-xs" style={{ color: 'var(--color-text-dim)' }}>
            <p>
              Toàn bộ tiến độ ôn thẻ, lịch sử phiên học, bài viết và cài đặt trên trình duyệt này sẽ
              được đặt lại.
            </p>
            <label className="flex items-center gap-2.5 min-h-[44px] cursor-pointer text-sm" style={{ color: 'var(--color-text)' }}>
              <input
                type="checkbox"
                checked={keepRecordings}
                onChange={(e) => setKeepRecordings(e.target.checked)}
                className="w-5 h-5 appearance-none rounded border checked:bg-[var(--color-info)]"
                style={{ borderColor: 'var(--color-border)' }}
              />
              <span>Giữ lại các bản ghi âm Speaking trên máy</span>
            </label>
          </div>
        </Modal>

        {/* Modal PB-05: Xác nhận khôi phục bản chụp tự động trước khi nâng cấp schema */}
        {(() => {
          const latestSnap =
            preUpgradeSnapshots.length > 0
              ? preUpgradeSnapshots[preUpgradeSnapshots.length - 1]
              : null;
          return (
            <Modal
              open={preUpgradeModalOpen && latestSnap !== null}
              onClose={() => !restoringPreUpgrade && setPreUpgradeModalOpen(false)}
              title="Khôi phục bản trước nâng cấp?"
              subtitle="Phục hồi hồ sơ, thẻ ôn và lịch sử phiên học về đúng thời điểm trước khi nâng cấp dữ liệu."
              footer={
                <>
                  <Button
                    variant="secondary"
                    onClick={() => setPreUpgradeModalOpen(false)}
                    disabled={restoringPreUpgrade}
                  >
                    Huỷ
                  </Button>
                  <Button
                    variant="primary"
                    skill="info"
                    onClick={() => void handleConfirmRestorePreUpgrade()}
                    disabled={restoringPreUpgrade}
                    data-testid="settings-confirm-pre-upgrade"
                  >
                    {restoringPreUpgrade ? 'Đang khôi phục...' : 'Xác nhận khôi phục'}
                  </Button>
                </>
              }
            >
              {latestSnap && (
                <div
                  className="p-3 rounded-[var(--radius-md)] border space-y-1 text-xs"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text-dim)',
                  }}
                >
                  <div>
                    Phiên bản nâng cấp:{' '}
                    <strong style={{ color: 'var(--color-text)' }}>
                      v{latestSnap.fromVersion} → v{latestSnap.toVersion}
                    </strong>
                  </div>
                  <div>
                    Thời điểm chụp:{' '}
                    <strong style={{ color: 'var(--color-text)' }}>
                      {new Date(latestSnap.createdAt).toLocaleString('vi-VN')}
                    </strong>
                  </div>
                  <div>
                    Nội dung:{' '}
                    <strong style={{ color: 'var(--color-text)' }}>
                      {latestSnap.counts.cards} thẻ ôn · {latestSnap.counts.attempts} phiên học
                    </strong>
                  </div>
                </div>
              )}
            </Modal>
          );
        })()}
      </Card>

      {/* 5b. Chẩn đoán cục bộ & Báo lỗi câu hỏi (PB-04, PB-19, PB-23, SR-72) */}
      <div ref={diagSectionRef} data-testid="settings-diagnostics-section">
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
              <img
                src={`${baseUrl}assets/icons/fluent/ui/chart.webp`}
                alt=""
                width={32}
                height={32}
                loading="lazy"
                decoding="async"
                className="w-8 h-8 object-contain shrink-0"
              />
              <div>
                <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                  Kiểm lỗi & báo lỗi câu hỏi
                </h2>
                <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  Lưu tối đa 200 lỗi gần nhất và 20 mẫu tốc độ ngay trên máy, không gửi ra ngoài.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Pill tone="neutral">{diagErrors.length}/200 lỗi</Pill>
              <Pill tone="neutral">{perfSamples.length}/20 mẫu tốc độ</Pill>
              <Pill tone="neutral">{flaggedCount} câu báo lỗi</Pill>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              leftIcon={<Bug className="w-4 h-4" />}
              onClick={() => void handleExportDiagnostics()}
              data-testid="settings-export-diagnostics"
            >
              Xuất tệp kiểm lỗi
            </Button>
            <Button
              variant="secondary"
              leftIcon={<Flag className="w-4 h-4" />}
              onClick={() => void handleExportFlaggedItems()}
              data-testid="settings-export-flagged"
            >
              Xuất danh sách báo lỗi câu hỏi
            </Button>
            <Button
              variant="ghost"
              onClick={() => setDiagExpanded((prev) => !prev)}
              data-testid="settings-toggle-diag-details"
            >
              {diagExpanded ? 'Thu gọn chi tiết' : 'Xem chi tiết'}
            </Button>
          </div>

          {diagExpanded && (
            <div
              className="p-3.5 rounded-[var(--radius-md)] border space-y-2.5 text-xs"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-dim)',
              }}
              data-testid="settings-diagnostics-panel"
            >
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  Bậc hiệu ứng: <strong style={{ color: 'var(--color-text)' }}>{fx.tier}</strong>
                </span>
                <span>
                  Phiên bản:{' '}
                  <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}>
                    {buildInfo.version} ({buildInfo.gitSha})
                  </strong>
                </span>
              </div>
              {perfSamples.length > 0 && (
                <div>
                  <strong style={{ color: 'var(--color-text)' }}>Mẫu hiệu năng gần nhất:</strong>{' '}
                  {perfSamples
                    .slice(-5)
                    .map((s) => `${s.metric} ${s.valueMs}ms`)
                    .join(' · ')}
                </div>
              )}
              {diagErrors.length === 0 ? (
                <div>Chưa ghi nhận lỗi nào.</div>
              ) : (
                <ul className="space-y-1 max-h-40 overflow-y-auto" tabIndex={0}>
                  {diagErrors
                    .slice(-8)
                    .reverse()
                    .map((e, idx) => (
                      <li key={`${e.ts}-${idx}`} className="truncate">
                        <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}>
                          [{e.kind}]
                        </span>{' '}
                        {e.message} ({e.route})
                      </li>
                    ))}
                </ul>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* 6. Quyền riêng tư & Ghi công (PB-12, PB-13) */}
      <Card padding="lg" className="space-y-3" data-testid="settings-credits">
        <div className="flex items-center gap-3">
          <img
            src={`${baseUrl}assets/icons/fluent/ui/bookmark.webp`}
            alt=""
            width={32}
            height={32}
            loading="lazy"
            decoding="async"
            className="w-8 h-8 object-contain shrink-0"
          />
          <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
            Quyền riêng tư & ghi công
          </h2>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
          <strong>Quyền riêng tư:</strong> Lexicon Arcade lưu toàn bộ dữ liệu học ngay trên máy của
          bạn, không theo dõi và không tốn phí chấm tự động. Phần chấm Writing/Speaking hoạt động
          bằng cách bạn tự dán bài vào Claude chat.
        </p>
        <div
          className="p-3 rounded-[var(--radius-md)] border text-xs space-y-1.5"
          style={{
            backgroundColor: 'var(--color-surface-2)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-text-dim)',
          }}
        >
          <div>
            <strong style={{ color: 'var(--color-text)' }}>Nội dung & nguồn mở:</strong> Đề luyện tập
            gốc (không phải đề thi thật); nhãn CEFR tham chiếu CEFR-J (Tono Lab, TUFS) & Octanove
            (CC BY-SA 4.0); bộ từ tần suất NGSL/AWL.
          </div>
          <div>
            <strong style={{ color: 'var(--color-text)' }}>Đồ hoạ, âm thanh & phông chữ:</strong>{' '}
            Kenney Asset Packs (CC0), Fluent Emoji (MIT), Be Vietnam Pro & Source Serif 4 (OFL).
          </div>
          <div>
            <strong style={{ color: 'var(--color-text)' }}>Thư viện lõi:</strong> React, Vite, Dexie,
            ts-fsrs, Motion, Lucide, Zod, Wouter.
          </div>
        </div>
        <div className="pt-1">
          <Link
            href="/credits"
            data-testid="settings-open-credits-link"
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] border text-sm font-semibold"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          >
            <span>Xem trang Ghi công & Giấy phép đầy đủ</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </Card>

      {/* 7. Kho lưu trữ V1/V2 (Legacy) */}
      <Card skillAccent="vocab" padding="lg" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
              <img
                src={`${baseUrl}assets/icons/fluent/ui/calendar.webp`}
                alt=""
                width={32}
                height={32}
                loading="lazy"
                decoding="async"
                className="w-8 h-8 object-contain shrink-0"
              />
              <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                Kho lưu trữ V1/V2 (Legacy)
              </h2>
              <Pill tone="vocab">Đóng băng</Pill>
            </div>
            <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
              Mở lại phiên bản Arcade Zone, Đấu trường IOE, Cẩm nang 8.0 và Soul Knight RPG cũ với
              nguyên trạng dữ liệu.
            </p>
          </div>

          <Button
            variant="secondary"
            skill="vocab"
            rightIcon={<ArrowUpRight className="w-4 h-4" />}
            onClick={() => navigate('/legacy')}
          >
            Mở Kho lưu trữ V1/V2
          </Button>
        </div>
      </Card>

      {/* PB-01: Dòng phiên bản ở cuối trang — bấm 5 lần mở nhanh khu Chẩn đoán cục bộ */}
      <div className="flex items-center justify-center pt-1">
        <button
          type="button"
          onClick={handleVersionTap}
          data-testid="settings-version-line"
          className="min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] text-xs font-medium cursor-pointer"
          style={{
            fontFamily: 'var(--font-mono)',
            color: 'var(--color-text-dim)',
          }}
        >
          Phiên bản {buildInfo.version} ({buildInfo.gitSha} · {buildInfo.buildDate})
        </button>
      </div>
    </div>
  );
};
