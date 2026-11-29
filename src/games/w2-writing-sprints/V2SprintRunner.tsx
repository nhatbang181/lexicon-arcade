import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Clock,
  Flame,
  Sparkles,
  Star,
} from 'lucide-react';
import { countIeltsWords } from '../../core/text/tokenize';
import { Button, Card, EmptyState, Pill, Skeleton } from '../../design/components';
import { ConnectorDiet } from '../_shared/ConnectorDiet';
import { formatSprintClock } from './engine';
import {
  buildSpecificityLadder4Rungs,
  evaluateFreewriteSession,
  loadW2SprintsV2Bank,
  scoreExaminerRating,
  scoreNoLinkerResponse,
  scoreSpecificityOrder,
  scoreUpgrade5Response,
  type ExaminerCriterion,
  type ExaminerScoreResult,
  type FreewriteSummary,
  type NoLinkerScoreResult,
  type Upgrade5ScoreResult,
  type V2SprintType,
  type W2SprintsV2Bank,
} from './v2Sprints';
import { juice, reportAnswer } from '../../design/juice';

export interface V2SprintRunnerProps {
  sprintType: V2SprintType;
  onBackToSelect: () => void;
  onExit: () => void;
}

const BAND_CHOICES = [5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5] as const;

export const V2SprintRunner: React.FC<V2SprintRunnerProps> = ({
  sprintType,
  onBackToSelect,
  onExit,
}) => {
  const [bank, setBank] = useState<W2SprintsV2Bank | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [roundIdx, setRoundIdx] = useState(0);
  const [totalStars, setTotalStars] = useState(0);
  const [done, setDone] = useState(false);

  // upgrade5 state
  const [upInput, setUpInput] = useState('');
  const [upResult, setUpResult] = useState<Upgrade5ScoreResult | null>(null);

  // specificity state (4 rungs)
  const [specOrder, setSpecOrder] = useState<number[]>([3, 1, 4, 2]);
  const [specRewrite, setSpecRewrite] = useState('');
  const [specResult, setSpecResult] = useState<{
    stars: number;
    orderCorrectCount: number;
    feedbackVi: string;
  } | null>(null);

  // no_linker state
  const [nlInput, setNlInput] = useState('');
  const [nlResult, setNlResult] = useState<NoLinkerScoreResult | null>(null);

  // examiner state
  const [exTR, setExTR] = useState(6.5);
  const [exCC, setExCC] = useState(6.5);
  const [exLR, setExLR] = useState(6.5);
  const [exGRA, setExGRA] = useState(6.5);
  const [exCap, setExCap] = useState<ExaminerCriterion>('LR');
  const [exResult, setExResult] = useState<ExaminerScoreResult | null>(null);

  // freewrite state (5 min = 300s)
  const [fwText, setFwText] = useState('');
  const [fwElapsed, setFwElapsed] = useState(0);
  const [fwRunning, setFwRunning] = useState(false);
  const [fwSummary, setFwSummary] = useState<FreewriteSummary | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadW2SprintsV2Bank()
      .then((loaded) => {
        if (!cancelled) setBank(loaded);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Không tải được gói Sprint v2.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Reset per-sprint state when sprintType changes
  useEffect(() => {
    setRoundIdx(0);
    setTotalStars(0);
    setDone(false);
    setUpInput('');
    setUpResult(null);
    setSpecOrder([3, 1, 4, 2]);
    setSpecRewrite('');
    setSpecResult(null);
    setNlInput('');
    setNlResult(null);
    setExTR(6.5);
    setExCC(6.5);
    setExLR(6.5);
    setExGRA(6.5);
    setExCap('LR');
    setExResult(null);
    setFwText('');
    setFwElapsed(0);
    setFwRunning(sprintType === 'freewrite');
    setFwSummary(null);
  }, [sprintType]);

  // Freewrite 5-minute gentle timer
  useEffect(() => {
    if (sprintType !== 'freewrite' || !fwRunning || fwSummary) return;
    const id = window.setInterval(() => {
      setFwElapsed((sec) => {
        if (sec + 1 >= 300) {
          setFwRunning(false);
          return 300;
        }
        return sec + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [sprintType, fwRunning, fwSummary]);

  const totalRounds =
    sprintType === 'upgrade5'
      ? 5
      : sprintType === 'specificity'
        ? 4
        : sprintType === 'no_linker'
          ? 5
          : sprintType === 'examiner'
            ? 2
            : 1;

  const currentUpgrade5 = useMemo(() => {
    if (!bank) return null;
    // Spread across the 5 techniques (every 24th item is a different technique)
    const idx = (roundIdx * 24) % bank.upgrade5Techniques.length;
    return bank.upgrade5Techniques[idx];
  }, [bank, roundIdx]);

  const currentSpec = bank?.specificityLadder[roundIdx % Math.max(1, bank.specificityLadder.length)] ?? null;
  const specRungs = useMemo(
    () => (currentSpec ? buildSpecificityLadder4Rungs(currentSpec) : []),
    [currentSpec],
  );

  const currentNoLinker =
    bank?.linkWithoutLinkers[roundIdx % Math.max(1, bank.linkWithoutLinkers.length)] ?? null;
  const currentAnchor =
    bank?.examinerAnchors[(roundIdx * 4) % Math.max(1, bank.examinerAnchors.length)] ?? null;
  const currentFreewrite =
    bank?.freewritePrompts[roundIdx % Math.max(1, bank.freewritePrompts.length)] ?? null;

  const advanceRound = () => {
    if (roundIdx + 1 >= totalRounds) {
      setDone(true);
      juice('level.up');
      return;
    }
    setRoundIdx((i) => i + 1);
    setUpInput('');
    setUpResult(null);
    setSpecOrder([3, 1, 4, 2]);
    setSpecRewrite('');
    setSpecResult(null);
    setNlInput('');
    setNlResult(null);
    setExResult(null);
  };

  if (loadError) {
    return (
      <div className="max-w-2xl mx-auto p-4">
        <EmptyState
          title="Không tải được bài luyện W2 v2"
          description={loadError}
          action={
            <Button variant="secondary" onClick={onBackToSelect}>
              Quay lại
            </Button>
          }
        />
      </div>
    );
  }

  if (!bank) {
    return (
      <div className="max-w-3xl mx-auto p-4 space-y-4">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-60 w-full" />
      </div>
    );
  }

  if (done) {
    const maxStars = totalRounds * 3;
    return (
      <div className="max-w-2xl mx-auto p-4 space-y-4" data-testid="w2-v2-recap">
        <Card padding="lg" skillAccent="writing" className="space-y-4 text-center">
          <div className="flex justify-center">
            <Flame className="w-10 h-10" style={{ color: 'var(--color-writing)' }} />
          </div>
          <h2 className="text-xl font-bold" style={{ color: 'var(--color-text)' }}>
            Hoàn tất phiên Sprint!
          </h2>
          <p className="text-sm font-mono" style={{ color: 'var(--color-writing)' }}>
            Tổng sao đạt được: {totalStars}/{maxStars} ★
          </p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-2">
            <Button variant="primary" skill="writing" onClick={onBackToSelect}>
              Chọn Sprint khác
            </Button>
            <Button variant="secondary" onClick={onExit}>
              Thoát
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-4 space-y-4" data-testid={`w2-v2-runner-${sprintType}`}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<ArrowLeft className="w-4 h-4" />}
          onClick={onBackToSelect}
        >
          Chọn kỹ năng khác
        </Button>
        <div className="flex items-center gap-2">
          <Pill tone="writing" size="sm" data-testid="w2-v2-progress">
            Lượt {roundIdx + 1}/{totalRounds}
          </Pill>
          <Pill tone="neutral" size="sm">
            {totalStars} ★
          </Pill>
        </div>
      </div>

      {/* 1. NÂNG CÂU 5 KỸ THUẬT */}
      {sprintType === 'upgrade5' && currentUpgrade5 && (
        <Card padding="lg" skillAccent="writing" className="space-y-4">
          <div className="space-y-1">
            <Pill tone="info" size="sm">Kỹ thuật bắt buộc: {currentUpgrade5.techniqueVi}</Pill>
            <h2 className="text-base font-bold pt-1" style={{ color: 'var(--color-text)' }}>
              Nâng câu Band 6 sau lên chuẩn Band 8:
            </h2>
            <p
              className="rounded-[var(--radius-sm)] border p-3 text-base font-medium leading-relaxed"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            >
              {currentUpgrade5.sentence}
            </p>
          </div>

          <textarea
            rows={3}
            value={upInput}
            onChange={(e) => setUpInput(e.target.value)}
            disabled={Boolean(upResult)}
            placeholder="Viết lại câu theo kỹ thuật được chỉ định..."
            data-testid="w2-up5-input"
            className="w-full rounded-[var(--radius-md)] border p-3 text-base sm:text-sm"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          />

          {!upResult ? (
            <Button
              variant="primary"
              skill="writing"
              disabled={upInput.trim().length < 12}
              onClick={() => {
                const res = scoreUpgrade5Response(upInput, currentUpgrade5);
                setUpResult(res);
                setTotalStars((s) => s + res.stars);
                reportAnswer({
                  correct: res.stars >= 2,
                  partial: res.stars === 1 ? 0.5 : 0,
                  skill: 'writing',
                });
              }}
              data-testid="w2-up5-submit-btn"
            >
              Chấm câu nâng cấp
            </Button>
          ) : (
            <div className="space-y-3 rounded-[var(--radius-md)] border p-3.5 text-xs" style={{ backgroundColor: 'var(--color-surface-2)', borderColor: upResult.stars >= 2 ? 'var(--color-correct)' : 'var(--color-partial)' }}>
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm" style={{ color: 'var(--color-text)' }}>
                  {upResult.feedbackVi}
                </span>
                <span className="font-mono font-bold" style={{ color: 'var(--color-writing)' }}>
                  {upResult.stars}/3 ★
                </span>
              </div>
              <p style={{ color: 'var(--color-text-dim)' }}>{currentUpgrade5.whyVi}</p>
              <div className="space-y-1">
                <p className="font-semibold" style={{ color: 'var(--color-correct)' }}>Tham khảo Band 8:</p>
                {currentUpgrade5.upgradedRefs.map((ref, i) => (
                  <p key={i} className="font-mono" style={{ color: 'var(--color-text)' }}>• {ref}</p>
                ))}
              </div>
              <Button variant="primary" skill="writing" rightIcon={<ArrowRight className="w-4 h-4" />} onClick={advanceRound} data-testid="w2-v2-next-btn">
                {roundIdx + 1 < totalRounds ? 'Lượt tiếp theo' : 'Xem tổng kết'}
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* 2. SPECIFICITY LADDER (4 NẤC) */}
      {sprintType === 'specificity' && currentSpec && (
        <Card padding="lg" skillAccent="writing" className="space-y-4">
          <div>
            <Pill tone="info" size="sm">Specificity Ladder · 4 nấc cụ thể hoá</Pill>
            <h2 className="text-base font-bold mt-1.5" style={{ color: 'var(--color-text)' }}>
              1. Xếp 4 câu sau từ Chung chung (Nấc 1) → Cụ thể sắc nét nhất (Nấc 4):
            </h2>
          </div>

          <div className="space-y-2">
            {specOrder.map((lvl, pos) => {
              const rung = specRungs.find((r) => r.level === lvl);
              if (!rung) return null;
              const isPosRight = specResult && lvl === pos + 1;
              return (
                <div
                  key={lvl}
                  className="flex items-center gap-2 rounded-[var(--radius-sm)] border p-3 text-xs"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: specResult
                      ? isPosRight
                        ? 'var(--color-correct)'
                        : 'var(--color-partial)'
                      : 'var(--color-border)',
                  }}
                >
                  <span className="font-mono font-bold shrink-0 px-2 py-0.5 rounded bg-[var(--color-surface)]" style={{ color: 'var(--color-writing)' }}>
                    #{pos + 1}
                  </span>
                  <p className="flex-1 leading-relaxed" style={{ color: 'var(--color-text)' }}>
                    {rung.textEn}
                    {specResult && (
                      <span className="block text-xs mt-0.5" style={{ color: 'var(--color-info)' }}>
                        → {rung.labelVi}
                      </span>
                    )}
                  </p>
                  {!specResult && (
                    <div className="flex flex-col gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={pos === 0}
                        onClick={() => {
                          const next = [...specOrder];
                          [next[pos - 1], next[pos]] = [next[pos], next[pos - 1]];
                          setSpecOrder(next);
                        }}
                        aria-label="Đẩy lên"
                        className="p-1.5 rounded border cursor-pointer disabled:opacity-40"
                        style={{ borderColor: 'var(--color-border)', color: 'var(--color-text)' }}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={pos === specOrder.length - 1}
                        onClick={() => {
                          const next = [...specOrder];
                          [next[pos + 1], next[pos]] = [next[pos], next[pos + 1]];
                          setSpecOrder(next);
                        }}
                        aria-label="Đẩy xuống"
                        className="p-1.5 rounded border cursor-pointer disabled:opacity-40"
                        style={{ borderColor: 'var(--color-border)', color: 'var(--color-text)' }}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold block" style={{ color: 'var(--color-text-dim)' }}>
              2. Viết lại câu Nấc 1 bằng ví dụ cụ thể của riêng bạn (≥ 10 từ):
            </label>
            <textarea
              rows={2}
              value={specRewrite}
              onChange={(e) => setSpecRewrite(e.target.value)}
              disabled={Boolean(specResult)}
              placeholder="Thêm cơ chế rõ ràng + một ví dụ cụ thể có tên chương trình/quốc gia..."
              data-testid="w2-spec-input"
              className="w-full rounded-[var(--radius-sm)] border p-3 text-base sm:text-sm"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            />
          </div>

          {!specResult ? (
            <Button
              variant="primary"
              skill="writing"
              onClick={() => {
                const res = scoreSpecificityOrder(specOrder, specRewrite);
                setSpecResult(res);
                setTotalStars((s) => s + res.stars);
                reportAnswer({
                  correct: res.stars >= 2,
                  partial: res.stars === 1 ? 0.5 : 0,
                  skill: 'writing',
                });
              }}
              data-testid="w2-spec-submit-btn"
            >
              Kiểm tra 4 nấc thang
            </Button>
          ) : (
            <div className="space-y-2.5 rounded-[var(--radius-md)] border p-3.5 text-xs" style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-correct)' }}>
              <p className="font-bold text-sm" style={{ color: 'var(--color-text)' }}>
                {specResult.feedbackVi} ({specResult.stars}/3 ★)
              </p>
              <p style={{ color: 'var(--color-text-dim)' }}>{currentSpec.shiftNoteVi}</p>
              <Button variant="primary" skill="writing" rightIcon={<ArrowRight className="w-4 h-4" />} onClick={advanceRound} data-testid="w2-v2-next-btn">
                {roundIdx + 1 < totalRounds ? 'Lượt tiếp theo' : 'Xem tổng kết'}
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* 3. NỐI KHÔNG TỪ NỐI */}
      {sprintType === 'no_linker' && currentNoLinker && (
        <Card padding="lg" skillAccent="writing" className="space-y-4">
          <div className="space-y-2">
            <Pill tone="info" size="sm">Nối không từ nối · Cắt bỏ &ldquo;{currentNoLinker.clunkyLinker}&rdquo;</Pill>
            <div className="rounded-[var(--radius-sm)] border p-3 space-y-1.5 text-sm" style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}>
              <p style={{ color: 'var(--color-text)' }}>
                <strong>Câu A:</strong> {currentNoLinker.sentenceA}
              </p>
              <p style={{ color: 'var(--color-wrong)' }}>
                <strong>Câu B (đang dùng từ nối cơ học):</strong> {currentNoLinker.clunkySentenceB}
              </p>
            </div>
            <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
              Viết lại Câu B sao cho nối mượt với Câu A bằng <em>This/Such + danh từ tóm ý</em> hoặc đại từ thay thế — tuyệt đối không dùng lại <strong>{currentNoLinker.clunkyLinker}</strong>.
            </p>
          </div>

          <textarea
            rows={3}
            value={nlInput}
            onChange={(e) => setNlInput(e.target.value)}
            disabled={Boolean(nlResult)}
            placeholder="Vd: This chronic shortage directly..."
            data-testid="w2-nolink-input"
            className="w-full rounded-[var(--radius-md)] border p-3 text-base sm:text-sm"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          />

          {!nlResult ? (
            <Button
              variant="primary"
              skill="writing"
              disabled={nlInput.trim().length < 10}
              onClick={() => {
                const res = scoreNoLinkerResponse(nlInput, currentNoLinker);
                setNlResult(res);
                setTotalStars((s) => s + res.stars);
                reportAnswer({
                  correct: res.stars >= 2,
                  partial: res.stars === 1 ? 0.5 : 0,
                  skill: 'writing',
                });
              }}
              data-testid="w2-nolink-submit-btn"
            >
              Kiểm tra mạch nối
            </Button>
          ) : (
            <div className="space-y-2.5 rounded-[var(--radius-md)] border p-3.5 text-xs" style={{ backgroundColor: 'var(--color-surface-2)', borderColor: nlResult.stars >= 2 ? 'var(--color-correct)' : 'var(--color-partial)' }}>
              <p className="font-bold text-sm" style={{ color: 'var(--color-text)' }}>
                {nlResult.feedbackVi} ({nlResult.stars}/3 ★)
              </p>
              <p className="font-mono" style={{ color: 'var(--color-correct)' }}>
                Mẫu Band 8: {currentNoLinker.cohesiveSentenceB}
              </p>
              <p style={{ color: 'var(--color-text-dim)' }}>{currentNoLinker.explainVi}</p>
              <Button variant="primary" skill="writing" rightIcon={<ArrowRight className="w-4 h-4" />} onClick={advanceRound} data-testid="w2-v2-next-btn">
                {roundIdx + 1 < totalRounds ? 'Lượt tiếp theo' : 'Xem tổng kết'}
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* 4. TẬP LÀM GIÁM KHẢO */}
      {sprintType === 'examiner' && currentAnchor && (
        <Card padding="lg" skillAccent="writing" className="space-y-4">
          <div className="space-y-1">
            <Pill tone="info" size="sm">Tập làm Giám khảo · So điểm với khóa thật</Pill>
            <p className="text-xs font-semibold pt-1" style={{ color: 'var(--color-writing)' }}>
              Đề bài: {currentAnchor.prompt}
            </p>
          </div>

          <div
            data-ui="passage"
            className="rounded-[var(--radius-md)] border p-4 max-h-64 overflow-y-auto text-sm leading-relaxed whitespace-pre-line font-reading"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          >
            {currentAnchor.essay}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {(
              [
                ['TR', exTR, setExTR],
                ['CC', exCC, setExCC],
                ['LR', exLR, setExLR],
                ['GRA', exGRA, setExGRA],
              ] as const
            ).map(([label, val, setter]) => (
              <label key={label} className="space-y-1 block">
                <span className="text-xs font-bold block" style={{ color: 'var(--color-text-dim)' }}>
                  {label}
                </span>
                <select
                  value={val}
                  disabled={Boolean(exResult)}
                  onChange={(e) => setter(Number(e.target.value))}
                  data-testid={`w2-examiner-${label.toLowerCase()}`}
                  className="w-full min-h-[44px] rounded-[var(--radius-sm)] border px-2.5 text-sm font-mono"
                  style={{
                    backgroundColor: 'var(--color-surface-2)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  {BAND_CHOICES.map((b) => (
                    <option key={b} value={b}>
                      {b.toFixed(1)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-bold" style={{ color: 'var(--color-text-dim)' }}>
              Tiêu chí nào đang chặn trần bài viết này nhiều nhất?
            </p>
            <div className="flex flex-wrap gap-2">
              {(['TR', 'CC', 'LR', 'GRA'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  disabled={Boolean(exResult)}
                  onClick={() => setExCap(c)}
                  data-testid={`w2-examiner-cap-${c.toLowerCase()}`}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-full border text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor:
                      exCap === c
                        ? 'color-mix(in srgb, var(--color-writing) 18%, var(--color-surface))'
                        : 'var(--color-surface-2)',
                    borderColor: exCap === c ? 'var(--color-writing)' : 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {!exResult ? (
            <Button
              variant="primary"
              skill="writing"
              onClick={() => {
                const res = scoreExaminerRating(
                  { TR: exTR, CC: exCC, LR: exLR, GRA: exGRA, capCriterion: exCap },
                  currentAnchor,
                );
                setExResult(res);
                setTotalStars((s) => s + res.stars);
                reportAnswer({
                  correct: res.stars >= 2,
                  partial: res.stars === 1 ? 0.5 : 0,
                  skill: 'writing',
                });
              }}
              data-testid="w2-examiner-submit-btn"
            >
              Chốt điểm & Đối chiếu khóa giám khảo
            </Button>
          ) : (
            <div className="space-y-3 rounded-[var(--radius-md)] border p-3.5 text-xs" style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-border)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-sm" style={{ color: 'var(--color-text)' }}>
                  Band thật: {currentAnchor.overallBand.toFixed(1)} · MAE = {exResult.mae.toFixed(2)}
                </span>
                <Pill tone={exResult.stars >= 2 ? 'correct' : 'partial'} size="sm">
                  {exResult.stars}/3 ★
                </Pill>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {exResult.deltas.map((d) => (
                  <div
                    key={d.criterion}
                    className="rounded-[var(--radius-sm)] border p-2 text-center font-mono"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor:
                        d.tone === 'correct'
                          ? 'var(--color-correct)'
                          : d.tone === 'partial'
                            ? 'var(--color-partial)'
                            : 'var(--color-wrong)',
                    }}
                  >
                    <div className="font-bold" style={{ color: 'var(--color-text)' }}>{d.criterion}</div>
                    <div style={{ color: 'var(--color-text-dim)' }}>
                      Bạn {d.userBand.toFixed(1)} · Khóa {d.trueBand.toFixed(1)}
                    </div>
                  </div>
                ))}
              </div>
              <p style={{ color: 'var(--color-text)' }}>{exResult.feedbackVi}</p>
              {currentAnchor.evidenceQuotes.length > 0 && (
                <div className="space-y-1">
                  <p className="font-semibold" style={{ color: 'var(--color-writing)' }}>Câu bằng chứng chặn trần:</p>
                  {currentAnchor.evidenceQuotes.slice(0, 2).map((q, i) => (
                    <p key={i} className="font-mono" style={{ color: 'var(--color-text-dim)' }}>
                      • &ldquo;{q}&rdquo;
                    </p>
                  ))}
                </div>
              )}
              <Button variant="primary" skill="writing" rightIcon={<ArrowRight className="w-4 h-4" />} onClick={advanceRound} data-testid="w2-v2-next-btn">
                {roundIdx + 1 < totalRounds ? 'Chấm bài mẫu tiếp theo' : 'Xem tổng kết'}
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* 5. VIẾT TRÔI 5 PHÚT */}
      {sprintType === 'freewrite' && currentFreewrite && (
        <Card padding="lg" skillAccent="writing" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Pill tone="correct" size="sm">
                <Sparkles className="w-3.5 h-3.5 inline mr-1" />
                Viết trôi 5 phút · Không chấm lỗi đỏ
              </Pill>
              <h2 className="text-base font-bold mt-1.5" style={{ color: 'var(--color-text)' }}>
                {currentFreewrite.titleVi}
              </h2>
            </div>
            <div className="flex items-center gap-2 font-mono text-sm font-bold tabular-nums">
              <Clock className="w-4 h-4" style={{ color: 'var(--color-writing)' }} />
              <span style={{ color: 'var(--color-text)' }}>
                {formatSprintClock(Math.max(0, 300 - fwElapsed))}
              </span>
              <Pill tone="neutral" size="sm">
                {countIeltsWords(fwText)} từ
              </Pill>
            </div>
          </div>

          <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
            {currentFreewrite.promptEn}
          </p>

          <textarea
            rows={8}
            value={fwText}
            onChange={(e) => {
              if (!fwRunning && !fwSummary) setFwRunning(true);
              setFwText(e.target.value);
            }}
            disabled={Boolean(fwSummary)}
            placeholder={`Gợi ý mở đầu: ${currentFreewrite.starterEn}`}
            data-testid="w2-freewrite-input"
            className="w-full rounded-[var(--radius-md)] border p-3.5 text-base leading-relaxed"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text)',
            }}
          />

          <ConnectorDiet text={fwText} compact />

          {!fwSummary ? (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                skill="writing"
                disabled={countIeltsWords(fwText) < 15}
                onClick={() => {
                  setFwRunning(false);
                  const summary = evaluateFreewriteSession(fwText, Math.max(30, fwElapsed));
                  setFwSummary(summary);
                  setTotalStars(summary.stars);
                  reportAnswer({ correct: true, skill: 'writing' });
                }}
                data-testid="w2-freewrite-finish-btn"
              >
                Kết thúc phiên viết trôi
              </Button>
            </div>
          ) : (
            <div className="space-y-3 rounded-[var(--radius-md)] border p-4 text-sm" style={{ backgroundColor: 'var(--color-surface-2)', borderColor: 'var(--color-correct)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold flex items-center gap-1.5" style={{ color: 'var(--color-correct)' }}>
                  <CheckCircle2 className="w-4 h-4" />
                  {fwSummary.flowLabelVi}
                </span>
                <span className="font-mono font-bold flex items-center gap-1" style={{ color: 'var(--color-writing)' }}>
                  <Star className="w-4 h-4" /> {fwSummary.stars}/3 ★
                </span>
              </div>
              <p className="font-mono text-xs" style={{ color: 'var(--color-text)' }}>
                Tổng số từ: <strong>{fwSummary.wordCount} từ</strong> · Nhịp trung bình:{' '}
                <strong>{fwSummary.wpm} từ/phút</strong>
              </p>
              <Button variant="primary" skill="writing" onClick={() => setDone(true)} data-testid="w2-v2-next-btn">
                Hoàn tất phiên
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
};

export default V2SprintRunner;
