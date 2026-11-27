import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'wouter';
import {
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Clock,
  Dumbbell,
  Play,
  Plus,
  Search,
  Sparkles,
  Upload,
  Volume2,
} from 'lucide-react';
import { PROFILE_SUBTABS } from '../../app/profileSubtabs';
import { db, type ReviewRecord } from '../../core/storage/db';
import { cardRepo } from '../../core/storage/repos/cardRepo';
import { personalVocabRepo } from '../../core/storage/repos/personalVocabRepo';
import { loadRealValveSignals } from '../../core/vocab/gymEngines';
import {
  buildPersonalStudyQueue,
  hasRealAudioUrl,
  PERSONAL_NEW_LIMIT_DEFAULT,
  VOCAB_NEW_LIMIT_KV_KEY,
} from '../../core/vocab/queuePersonal';
import { lookupContextualTerm } from '../../core/vocab/syncClient';
import type {
  ContextualLookupResponse,
  PersonalVocabRecord,
  VocabSenseOption,
} from '../../core/vocab/types';
import type { SRSCard } from '../../core/srs/fsrsAdapter';
import { VOCAB_UPDATED_EVENT } from './QuickLookupModal';

const LazyVocabGymHub = lazy(() =>
  import('./VocabGymScreen').then((m) => ({ default: m.VocabGymHub })),
);
const LazyVocabStatsPanel = lazy(() =>
  import('./VocabStatsPanel').then((m) => ({ default: m.VocabStatsPanel })),
);
const LazyVocabDetailPanel = lazy(() =>
  import('./VocabDetailPanel').then((m) => ({ default: m.VocabDetailPanel })),
);
const LazyBulkImportModal = lazy(() =>
  import('./BulkImportModal').then((m) => ({ default: m.BulkImportModal })),
);

function startOfLocalDay(now: Date): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function playPronunciation(audioUsUrl?: string, term?: string): 'audio' | 'tts' | 'none' {
  if (hasRealAudioUrl(audioUsUrl) && audioUsUrl) {
    try {
      const audio = new Audio(audioUsUrl);
      void audio.play().catch(() => undefined);
      return 'audio';
    } catch {
      // fallback below
    }
  }
  if (
    term &&
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  ) {
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(term);
      utter.lang = 'en-US';
      window.speechSynthesis.speak(utter);
      return 'tts';
    } catch {
      return 'none';
    }
  }
  return 'none';
}

interface StudioSnapshot {
  inbox: PersonalVocabRecord[];
  active: PersonalVocabRecord[];
  snoozed: PersonalVocabRecord[];
  allRecords: PersonalVocabRecord[];
  allCards: SRSCard[];
  allReviews: ReviewRecord[];
  baseLimit: number;
  newDoneToday: number;
  retention7d: number | null;
  absenceDays: number;
}

type StudioSection = 'inbox' | 'gym' | 'stats';

export const VocabStudioScreen: React.FC = () => {
  const [, navigate] = useLocation();
  const [data, setData] = useState<StudioSnapshot | null>(null);
  const [section, setSection] = useState<StudioSection>('inbox');
  const [query, setQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState<ContextualLookupResponse | null>(null);
  const [selectedSenseIdx, setSelectedSenseIdx] = useState(0);
  const [showOtherSenses, setShowOtherSenses] = useState(false);
  const [lookupNotice, setLookupNotice] = useState<string | null>(null);
  const [ttsNotice, setTtsNotice] = useState(false);
  const [snoozedOpen, setSnoozedOpen] = useState(false);
  const [detailRecord, setDetailRecord] = useState<PersonalVocabRecord | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const loadData = useCallback(async () => {
    const now = new Date();
    await personalVocabRepo.snoozeExpiredInbox({ now: now.getTime() }).catch(() => 0);

    const dayStart = startOfLocalDay(now);
    const [
      inbox,
      active,
      snoozed,
      allRecords,
      allCards,
      allReviews,
      limitRow,
      newDoneToday,
      valveSignals,
    ] = await Promise.all([
      personalVocabRepo.listByStatus('inbox'),
      personalVocabRepo.listByStatus('active'),
      personalVocabRepo.listByStatus('snoozed'),
      personalVocabRepo.listAll(),
      cardRepo.getAll(),
      db.reviews.toArray().catch(() => [] as ReviewRecord[]),
      db.kv.get(VOCAB_NEW_LIMIT_KV_KEY),
      cardRepo.countNewCardsStartedSince(dayStart).catch(() => 0),
      loadRealValveSignals(now),
    ]);

    const baseLimit =
      typeof limitRow?.value === 'number' && Number.isFinite(limitRow.value)
        ? limitRow.value
        : PERSONAL_NEW_LIMIT_DEFAULT;

    setData({
      inbox,
      active,
      snoozed,
      allRecords,
      allCards,
      allReviews,
      baseLimit,
      newDoneToday,
      retention7d: valveSignals.retention7d,
      absenceDays: valveSignals.absenceDays,
    });
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const onUpdated = () => {
      void loadData();
    };
    window.addEventListener(VOCAB_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(VOCAB_UPDATED_EVENT, onUpdated);
  }, [loadData]);

  const queueInfo = useMemo(() => {
    if (!data) return null;
    return buildPersonalStudyQueue({
      allCards: data.allCards,
      personalVocab: data.active,
      baseLimit: data.baseLimit,
      newDoneToday: data.newDoneToday,
      retention7d: data.retention7d,
      absenceDays: data.absenceDays,
    });
  }, [data]);

  const studyCount = queueInfo?.queue.length ?? 0;
  const valve = queueInfo?.valve;
  const inbox = data?.inbox ?? [];
  const snoozed = data?.snoozed ?? [];
  const active = data?.active ?? [];
  const allRecords = data?.allRecords ?? [];
  const isAllEmpty =
    data !== null && inbox.length === 0 && active.length === 0 && snoozed.length === 0;

  useEffect(() => {
    if (isAllEmpty && section === 'inbox') {
      searchInputRef.current?.focus();
    }
  }, [isAllEmpty, section]);

  const handleQuickLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned) return;
    setLookupLoading(true);
    setLookupNotice(null);
    setTtsNotice(false);
    setShowOtherSenses(false);
    try {
      const res = await lookupContextualTerm({ term: cleaned });
      setLookupResult(res);
      setSelectedSenseIdx(res.disambiguation.matchedSenseIndex ?? 0);
    } catch {
      setLookupNotice('Mất mạng rồi, lưu tạm trước nha');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSaveLookup = async (learnImmediately: boolean) => {
    if (!lookupResult) return;
    const sense: VocabSenseOption | undefined =
      lookupResult.senses[selectedSenseIdx] ?? lookupResult.senses[0];
    if (!sense) return;

    const canActivateImmediately = learnImmediately && (valve?.remainingToday ?? 1) > 0;
    const res = await personalVocabRepo.upsertSenses(
      {
        clientId: `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        term: lookupResult.term,
        lemma: lookupResult.lemma,
        selectedSenses: [sense],
        ipaUs: lookupResult.ipaUs,
        ipaUk: lookupResult.ipaUk,
        audioUsUrl: lookupResult.audioUsUrl,
        audioUkUrl: lookupResult.audioUkUrl,
        captureOrigin: 'web_ctrl_k',
        learnImmediately: canActivateImmediately,
      },
      { canActivateImmediately },
    );

    if (res.bumpedIds.length > 0) {
      const rec = res.records[0];
      setLookupNotice(`Có trong sổ rồi · Gặp lại lần ${rec?.encounterCount ?? 2}`);
    } else if (learnImmediately && !canActivateImmediately) {
      setLookupNotice('Đã lưu vào Hộp chờ · Hôm nay hết lượt nhận thêm rồi nha');
    } else {
      setLookupNotice(`Lưu rồi nha · ${lookupResult.term}`);
    }

    setQuery('');
    setLookupResult(null);
    await loadData();
  };

  const handleApproveInbox = async (id: string) => {
    if (valve && valve.remainingToday <= 0) return;
    await personalVocabRepo.approveInbox(id);
    await loadData();
  };

  const handleSnoozeInbox = async (id: string) => {
    await personalVocabRepo.snoozeItem(id);
    await loadData();
  };

  const handleReviveSnoozed = async (id: string) => {
    await personalVocabRepo.bumpEncounter(id);
    await loadData();
  };

  const primarySense = lookupResult?.senses[selectedSenseIdx] ?? lookupResult?.senses[0];
  const otherSenseCount = lookupResult ? Math.max(0, lookupResult.senses.length - 1) : 0;

  return (
    <div className="space-y-5 pb-10" data-testid="vocab-studio-screen">
      {/* Thanh chuyển nhanh 4 phân khu Hồ sơ (BV-18) */}
      <nav
        aria-label="Phân khu hồ sơ"
        data-testid="profile-subtabs"
        className="flex flex-wrap items-center gap-2"
      >
        {PROFILE_SUBTABS.map((tab) => {
          const isActive = tab.path === '/vocab';
          return (
            <Link
              key={tab.path}
              href={tab.path}
              aria-current={isActive ? 'page' : undefined}
              className="inline-flex items-center min-h-[44px] px-3.5 py-2 rounded-[var(--radius-md)] border text-xs sm:text-sm font-semibold transition-colors"
              style={{
                backgroundColor: isActive
                  ? 'color-mix(in srgb, var(--color-vocab) 16%, var(--color-surface))'
                  : 'var(--color-surface)',
                borderColor: isActive ? 'var(--color-vocab)' : 'var(--color-border)',
                color: isActive ? 'var(--color-text)' : 'var(--color-text-dim)',
              }}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {/* Khối đầu trang: 1 CTA đặc duy nhất Ôn ngay */}
      <section
        className="rounded-[var(--radius-lg)] border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 shrink-0" style={{ color: 'var(--color-vocab)' }} />
            <h1 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
              Sổ từ của bạn
            </h1>
          </div>
          <p className="text-sm" style={{ color: 'var(--color-text-dim)' }}>
            {active.length} từ đang học · {inbox.length} từ trong Hộp chờ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="vocab-open-bulk-btn"
            onClick={() => setBulkOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-3.5 py-2 rounded-[var(--radius-md)] border text-xs sm:text-sm font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          >
            <Upload className="w-4 h-4 shrink-0" />
            <span>Nhập / Xuất</span>
          </button>

          <button
            type="button"
            data-testid="vocab-study-cta"
            onClick={() => navigate('/vocab/study')}
            disabled={studyCount === 0}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-[var(--radius-md)] text-sm sm:text-base font-bold shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
            style={{
              backgroundColor: 'var(--color-vocab)',
              color: 'var(--color-on-accent)',
            }}
          >
            <Play className="w-4 h-4 shrink-0" />
            <span>Ôn ngay · {studyCount} thẻ</span>
          </button>
        </div>
      </section>

      {/* 3 ngăn Sổ từ: Hộp chờ & Sổ từ · Phòng tập · Thống kê */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Khu vực Sổ từ">
        {(
          [
            { id: 'inbox', label: 'Hộp chờ & Sổ từ', icon: <BookOpen className="w-4 h-4" /> },
            { id: 'gym', label: 'Phòng tập', icon: <Dumbbell className="w-4 h-4" /> },
            { id: 'stats', label: 'Thống kê từ vựng', icon: <BarChart3 className="w-4 h-4" /> },
          ] as const
        ).map((tab) => {
          const isActive = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={`vocab-section-tab-${tab.id}`}
              onClick={() => setSection(tab.id)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-[var(--radius-md)] border text-xs sm:text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: isActive
                  ? 'color-mix(in srgb, var(--color-vocab) 16%, var(--color-surface))'
                  : 'var(--color-surface)',
                borderColor: isActive ? 'var(--color-vocab)' : 'var(--color-border)',
                color: isActive ? 'var(--color-text)' : 'var(--color-text-dim)',
              }}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {section === 'gym' && (
        <Suspense fallback={<div className="min-h-[240px]" aria-hidden="true" />}>
          <LazyVocabGymHub
            records={allRecords}
            cards={data?.allCards ?? []}
            reviews={data?.allReviews ?? []}
            onStartMode={(modeId) => navigate(`/vocab/gym/${modeId}`)}
          />
        </Suspense>
      )}

      {section === 'stats' && (
        <Suspense fallback={<div className="min-h-[240px]" aria-hidden="true" />}>
          <LazyVocabStatsPanel
            records={allRecords}
            cards={data?.allCards ?? []}
            reviews={data?.allReviews ?? []}
          />
        </Suspense>
      )}

      {section === 'inbox' && (
        <>
          {/* Ô tra nhanh */}
          <section
            className="rounded-[var(--radius-lg)] border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
            }}
          >
            <form onSubmit={handleQuickLookup} className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--color-text-faint)' }}
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Tra thử từ tiếng Anh (Ctrl+K)..."
                  aria-label="Tra nhanh từ tiếng Anh"
                  data-testid="vocab-quick-lookup-input"
                  className="w-full min-h-[44px] pl-10 pr-3 py-2 rounded-[var(--radius-md)] border text-base outline-none"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                />
              </div>
              <button
                type="submit"
                disabled={lookupLoading || !query.trim()}
                data-testid="vocab-quick-lookup-submit"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] border text-sm font-semibold shrink-0 cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                <Plus className="w-4 h-4" />
                <span>{lookupLoading ? 'Đang tra...' : 'Tra từ'}</span>
              </button>
            </form>

            {lookupNotice && (
              <div
                role="status"
                data-testid="vocab-lookup-notice"
                className="text-sm font-medium px-3 py-2 rounded-[var(--radius-sm)] border"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-vocab)',
                  color: 'var(--color-text)',
                }}
              >
                {lookupNotice}
              </div>
            )}

            {lookupResult && primarySense && (
              <div
                data-testid="vocab-lookup-result"
                className="rounded-[var(--radius-md)] border p-3.5 space-y-3"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  borderLeft: '3px solid var(--color-vocab)',
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span
                        className="text-lg font-bold"
                        style={{ color: 'var(--color-text)', fontFamily: 'var(--font-display)' }}
                      >
                        {lookupResult.term}
                      </span>
                      <span
                        className="text-xs px-2 py-0.5 rounded-[var(--radius-pill)] border"
                        style={{
                          borderColor: 'var(--color-border)',
                          color: 'var(--color-text-dim)',
                        }}
                      >
                        {primarySense.pos}
                      </span>
                      {lookupResult.ipaUs && (
                        <span
                          className="text-[15px]"
                          style={{ color: 'var(--color-text-dim)', fontFamily: 'var(--font-ipa)' }}
                        >
                          {lookupResult.ipaUs}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold mt-1" style={{ color: 'var(--color-text)' }}>
                      {primarySense.meaningVi}
                    </p>
                    {primarySense.definitionEn && (
                      <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
                        {primarySense.definitionEn}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-label="Nghe phát âm giọng Mỹ"
                    onClick={() => {
                      const kind = playPronunciation(lookupResult.audioUsUrl, lookupResult.term);
                      setTtsNotice(kind === 'tts');
                    }}
                    className="w-11 h-11 rounded-[var(--radius-md)] border flex items-center justify-center shrink-0 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-vocab)',
                    }}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>

                {ttsNotice && (
                  <p className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
                    Giọng máy đọc tạm
                  </p>
                )}

                {otherSenseCount > 0 && (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => setShowOtherSenses((v) => !v)}
                      className="inline-flex items-center gap-1 min-h-[44px] px-1 text-xs font-semibold cursor-pointer"
                      style={{ color: 'var(--color-text-dim)' }}
                    >
                      {showOtherSenses ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                      <span>{otherSenseCount} nghĩa khác</span>
                    </button>
                    {showOtherSenses && (
                      <div className="space-y-1.5">
                        {lookupResult.senses.map((s, idx) => (
                          <button
                            key={s.senseKey}
                            type="button"
                            onClick={() => setSelectedSenseIdx(idx)}
                            className="w-full text-left px-3 py-2 rounded-[var(--radius-sm)] border text-xs cursor-pointer"
                            style={{
                              backgroundColor:
                                idx === selectedSenseIdx ? 'var(--color-surface)' : 'transparent',
                              borderColor:
                                idx === selectedSenseIdx ? 'var(--color-vocab)' : 'var(--color-border)',
                              color: 'var(--color-text)',
                            }}
                          >
                            <span className="font-semibold">({s.pos})</span> {s.meaningVi}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="vocab-lookup-save-inbox"
                    onClick={() => void handleSaveLookup(false)}
                    className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] text-sm font-semibold border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-vocab)',
                      color: 'var(--color-text)',
                    }}
                  >
                    Lưu lại
                  </button>
                  <button
                    type="button"
                    data-testid="vocab-lookup-learn-now"
                    onClick={() => void handleSaveLookup(true)}
                    className="inline-flex items-center justify-center min-h-[44px] px-3 py-2 rounded-[var(--radius-md)] text-sm font-semibold cursor-pointer"
                    style={{ color: 'var(--color-vocab)' }}
                  >
                    Học luôn
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Hộp chờ (Inbox) + Van tải */}
          <section className="space-y-3" data-testid="vocab-inbox-section">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                Hộp chờ ({inbox.length})
              </h2>
              {valve && (
                <span
                  data-testid="vocab-valve-banner"
                  className="text-xs sm:text-sm font-medium px-3 py-1 rounded-[var(--radius-pill)] border"
                  style={{
                    backgroundColor: 'var(--color-surface)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text-dim)',
                  }}
                >
                  {valve.bannerTextVi}
                </span>
              )}
            </div>

            {isAllEmpty ? (
              <div
                data-testid="vocab-empty-state"
                className="rounded-[var(--radius-lg)] border p-6 text-center space-y-2"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                }}
              >
                <Sparkles className="w-6 h-6 mx-auto" style={{ color: 'var(--color-vocab)' }} />
                <p className="text-base font-semibold" style={{ color: 'var(--color-text)' }}>
                  Chưa có từ nào hết trơn. Tra thử một từ nha
                </p>
                <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  Gõ từ ở ô phía trên để lưu vào Hộp chờ rồi chọn học mỗi ngày nhẹ nhàng.
                </p>
                <ol
                  data-testid="vocab-empty-ext-steps"
                  className="text-left text-xs max-w-md mx-auto pt-2 space-y-1.5 list-decimal list-inside"
                  style={{ color: 'var(--color-text-dim)' }}
                >
                  <li>Mở tiện ích trình duyệt và nạp gói IceElse Clipper.</li>
                  <li>Dán địa chỉ IceElse cùng mã bí mật cá nhân rồi bấm Lưu cài đặt.</li>
                  <li>Bôi đen từ tiếng Anh trên web để gửi thẳng về Hộp chờ này.</li>
                </ol>
              </div>
            ) : inbox.length === 0 ? (
              <div
                className="rounded-[var(--radius-md)] border p-4 text-sm"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-dim)',
                }}
              >
                Hộp chờ đang gọn gàng rồi. Khi nào gặp từ hay cứ lưu vào đây nha.
              </div>
            ) : (
              <ul className="space-y-2.5" data-testid="vocab-inbox-list">
                {inbox.map((item) => (
                  <li
                    key={item.id}
                    data-testid={`vocab-inbox-row-${item.id}`}
                    className="min-h-[72px] rounded-[var(--radius-md)] border px-3.5 py-2.5 flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-border)',
                      borderLeft: '3px solid var(--color-vocab)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setDetailRecord(item)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-base font-bold truncate" style={{ color: 'var(--color-text)' }}>
                          {item.term}
                        </span>
                        {item.pos[0] && (
                          <span className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
                            ({item.pos[0]})
                          </span>
                        )}
                        {item.ipaUs && (
                          <span
                            className="text-xs"
                            style={{ color: 'var(--color-text-dim)', fontFamily: 'var(--font-ipa)' }}
                          >
                            {item.ipaUs}
                          </span>
                        )}
                        {item.encounterCount > 1 && (
                          <span
                            className="text-xs font-semibold px-2 py-0.5 rounded-[var(--radius-pill)]"
                            style={{
                              backgroundColor: 'color-mix(in srgb, var(--color-vocab) 16%, var(--color-surface-2))',
                              color: 'var(--color-vocab)',
                            }}
                          >
                            Gặp lại lần {item.encounterCount}
                          </span>
                        )}
                      </div>
                      <p className="text-sm truncate mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
                        {item.meaningVi}
                      </p>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        data-testid={`vocab-approve-${item.id}`}
                        disabled={valve ? valve.remainingToday <= 0 : false}
                        onClick={() => void handleApproveInbox(item.id)}
                        className="inline-flex items-center justify-center min-h-[44px] px-3.5 py-2 rounded-[var(--radius-md)] border text-sm font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        style={{
                          backgroundColor: 'color-mix(in srgb, var(--color-vocab) 14%, var(--color-surface))',
                          borderColor: 'var(--color-vocab)',
                          color: 'var(--color-text)',
                        }}
                      >
                        Học
                      </button>
                      <button
                        type="button"
                        data-testid={`vocab-snooze-${item.id}`}
                        onClick={() => void handleSnoozeInbox(item.id)}
                        className="inline-flex items-center justify-center min-h-[44px] px-3 py-2 rounded-[var(--radius-md)] border text-sm font-medium cursor-pointer"
                        style={{
                          backgroundColor: 'var(--color-surface-2)',
                          borderColor: 'var(--color-border)',
                          color: 'var(--color-text-dim)',
                        }}
                      >
                        Để sau
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Danh sách từ đang học (bấm để mở Hồ sơ Đa Nghĩa & Word Network) */}
          {active.length > 0 && (
            <section className="space-y-2.5" data-testid="vocab-active-section">
              <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                Đang học ({active.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {active.slice(0, 24).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`vocab-active-row-${item.id}`}
                    onClick={() => setDetailRecord(item)}
                    className="min-h-[64px] rounded-[var(--radius-md)] border px-3.5 py-2.5 text-left cursor-pointer flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-border)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-sm font-bold truncate" style={{ color: 'var(--color-text)' }}>
                          {item.term}
                        </span>
                        {item.ipaUs && (
                          <span className="text-xs truncate" style={{ fontFamily: 'var(--font-ipa)', color: 'var(--color-text-faint)' }}>
                            {item.ipaUs}
                          </span>
                        )}
                      </div>
                      <p className="text-xs truncate mt-0.5" style={{ color: 'var(--color-text-dim)' }}>
                        {item.meaningVi}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--color-text-faint)' }} />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Hàng Để sau (Snoozed) */}
          <section
            className="rounded-[var(--radius-md)] border overflow-hidden"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-border)',
            }}
            data-testid="vocab-snoozed-section"
          >
            <button
              type="button"
              onClick={() => setSnoozedOpen((v) => !v)}
              data-testid="vocab-snoozed-toggle"
              className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer"
              style={{ color: 'var(--color-text)' }}
            >
              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                <Clock className="w-4 h-4" style={{ color: 'var(--color-text-dim)' }} />
                <span>Để sau · {snoozed.length}</span>
              </span>
              {snoozedOpen ? (
                <ChevronDown className="w-4 h-4" style={{ color: 'var(--color-text-dim)' }} />
              ) : (
                <ChevronRight className="w-4 h-4" style={{ color: 'var(--color-text-dim)' }} />
              )}
            </button>

            {snoozedOpen && (
              <div
                className="border-t px-4 py-3 space-y-2"
                style={{ borderColor: 'var(--color-border-subtle, var(--color-border))' }}
              >
                {snoozed.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                    Chưa có từ nào trong mục Để sau.
                  </p>
                ) : (
                  snoozed.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-2 border-b last:border-b-0"
                      style={{ borderColor: 'var(--color-border-subtle, var(--color-border))' }}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate" style={{ color: 'var(--color-text)' }}>
                          {item.term}
                        </div>
                        <div className="text-xs truncate" style={{ color: 'var(--color-text-dim)' }}>
                          {item.meaningVi}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleReviveSnoozed(item.id)}
                        className="inline-flex items-center min-h-[44px] px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs font-semibold shrink-0 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--color-surface-2)',
                          borderColor: 'var(--color-border)',
                          color: 'var(--color-text)',
                        }}
                      >
                        Đưa lại Hộp chờ
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </section>
        </>
      )}

      {/* Hồ sơ Đa Nghĩa & Word Network */}
      {detailRecord && (
        <Suspense fallback={null}>
          <LazyVocabDetailPanel
            record={detailRecord}
            allRecords={allRecords}
            onClose={() => setDetailRecord(null)}
            onSelectRecord={(rec) => setDetailRecord(rec)}
            onUpdated={async () => {
              await loadData();
              const fresh = await personalVocabRepo.getById(detailRecord.id);
              if (fresh) setDetailRecord(fresh);
            }}
          />
        </Suspense>
      )}

      {/* Nhập / Xuất hàng loạt */}
      {bulkOpen && (
        <Suspense fallback={null}>
          <LazyBulkImportModal
            open={bulkOpen}
            records={allRecords}
            onClose={() => setBulkOpen(false)}
            onImported={loadData}
          />
        </Suspense>
      )}
    </div>
  );
};

export default VocabStudioScreen;
