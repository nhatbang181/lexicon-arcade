import { describe, expect, it } from 'vitest';
import {
  buildBusyDayPlan,
  buildTodayPlan,
  parseWeeklyFocusRecommendation,
  PHASE_BONUS,
  pickWeightedTopic,
  PLANNER_SCORE_WEIGHTS,
  planToday,
  scoreTodayCandidates,
  swapPlanTask,
  type PlannerProfileInput,
  type TopicTrendsWeights,
} from './today';

describe('src/core/planner/today', () => {
  const baseProfile: PlannerProfileInput = {
    targetBands: { L: 8.5, R: 8.5, W: 7.5, S: 7.5 },
    estimatedBands: { L: 6.5, R: 7.5, W: 6.5, S: 7.0 },
    skillLevels: { l1: 2, l2: 1, r1: 3, r2: 2, w1: 1, w2: 2, s1: 1, s2: 1 },
    dailyGoalMin: 50,
  };

  it('puts V1 Daily Run first when cards are due, targets weakest skill, and produces 3-4 unique tasks', () => {
    const plan = buildTodayPlan({
      profile: baseProfile,
      dueCardsCount: 30,
      now: new Date('2026-06-03T08:00:00Z'), // Wednesday
      recentAttempts: [],
    });

    expect(plan.tasks[0].gameId).toBe('v1');
    expect(plan.weakestSkill).toBe('L'); // gap 2.0 (8.5 - 6.5) > W gap 1.0
    expect(plan.tasks.length).toBeGreaterThanOrEqual(3);
    expect(plan.tasks.length).toBeLessThanOrEqual(4);
    expect(plan.tasks.some((t) => t.gameId === 'l2' || t.gameId === 'l1')).toBe(true);

    // No duplicate gameIds
    const ids = new Set(plan.tasks.map((t) => t.gameId));
    expect(ids.size).toBe(plan.tasks.length);
  });

  it('respects 15-minute busy day mode (Daily Run + 1 short game)', () => {
    const plan = buildTodayPlan({
      profile: { ...baseProfile, dailyGoalMin: 15 },
      dueCardsCount: 10,
      now: new Date('2026-06-03T08:00:00Z'),
    });
    expect(plan.tasks.length).toBe(2);
    expect(plan.tasks[0].gameId).toBe('v1');
    expect(plan.totalMinutes).toBeLessThanOrEqual(20);
  });

  it('schedules weekly X1 Exam Room on weekends when >= 7 days since last exam', () => {
    const plan = buildTodayPlan({
      profile: baseProfile,
      dueCardsCount: 0,
      now: new Date('2026-06-06T08:00:00Z'), // Saturday
      recentAttempts: [
        { gameId: 'x1', startedAt: new Date('2026-05-25T08:00:00Z').getTime() },
      ],
    });
    expect(plan.tasks.some((t) => t.gameId === 'x1' && t.mode === 'exam')).toBe(true);
  });

  it('rotates productive skills W/S so non-weakest W is skipped if played yesterday', () => {
    const now = new Date('2026-06-03T08:00:00Z');
    const yesterday = new Date('2026-06-02T10:00:00Z').getTime();
    const plan = buildTodayPlan({
      profile: baseProfile, // L gap = 2.0 (weakest), W gap = 1.0, R gap = 1.0
      dueCardsCount: 20,
      now,
      recentAttempts: [{ gameId: 'w1', startedAt: yesterday }],
    });
    expect(plan.tasks.some((t) => t.gameId === 'w1' || t.gameId === 'w2')).toBe(false);
  });

  it('swaps a planned task cleanly when user clicks "Đổi"', () => {
    const plan = buildTodayPlan({
      profile: baseProfile,
      dueCardsCount: 15,
      now: new Date('2026-06-03T08:00:00Z'),
    });
    const targetId = plan.tasks[1].id;
    const swapped = swapPlanTask(plan, targetId, 'v3');
    expect(swapped.tasks[1].gameId).toBe('v3');
    expect(swapped.tasks[1].title).toBe('Paraphrase Radar');
  });

  it('applies §4.2 scoring weights and PHASE_BONUS across G-A..G-D', () => {
    const weightSum =
      PLANNER_SCORE_WEIGHTS.crit +
      PLANNER_SCORE_WEIGHTS.strand +
      PLANNER_SCORE_WEIGHTS.boss +
      PLANNER_SCORE_WEIGHTS.vn +
      PLANNER_SCORE_WEIGHTS.stale +
      PLANNER_SCORE_WEIGHTS.exam;
    expect(weightSum).toBeCloseTo(1.0, 5);
    expect(PHASE_BONUS['G-B'].n1).toBe(0.15);
    expect(PHASE_BONUS['G-C'].n3).toBe(0.15);
    expect(PHASE_BONUS['G-D'].x1).toBe(0.15);

    const balancedProfile: PlannerProfileInput = {
      targetBands: { L: 8.0, R: 8.0, W: 8.0, S: 8.0 },
      estimatedBands: { L: 7.0, R: 7.0, W: 7.0, S: 7.0 },
      dailyGoalMin: 45,
    };
    const zeroStrands = {
      windowDays: 7,
      totalMinutes: 0,
      underrepresented: [],
      strands: {
        input: { id: 'input' as const, labelVi: '', minutes: 0, pct: 0, underrepresented: false },
        output: { id: 'output' as const, labelVi: '', minutes: 0, pct: 0, underrepresented: false },
        language: { id: 'language' as const, labelVi: '', minutes: 0, pct: 0, underrepresented: false },
        fluency: { id: 'fluency' as const, labelVi: '', minutes: 0, pct: 0, underrepresented: false },
      },
    };
    const scoredGB = scoreTodayCandidates({
      profile: balancedProfile,
      recentAttempts: [],
      dateKey: '2026-06-03',
      now: new Date('2026-06-03T08:00:00Z'),
      phase: 'G-B',
      strands: zeroStrands,
      weakestSkill: 'W',
      plannedSkills: new Set(),
      usedGames: new Set(['v1']),
      playedWYesterday: false,
      playedSYesterday: false,
      examDueScore: 0,
    });
    const scoredGC = scoreTodayCandidates({
      profile: balancedProfile,
      recentAttempts: [],
      dateKey: '2026-06-03',
      now: new Date('2026-06-03T08:00:00Z'),
      phase: 'G-C',
      strands: zeroStrands,
      weakestSkill: 'W',
      plannedSkills: new Set(),
      usedGames: new Set(['v1']),
      playedWYesterday: false,
      playedSYesterday: false,
      examDueScore: 0,
    });

    const n2ScoreGB = scoredGB.find((c) => c.gameId === 'n2')!;
    const n2ScoreGC = scoredGC.find((c) => c.gameId === 'n2')!;
    expect(n2ScoreGB.phaseBonus).toBe(0.15);
    expect(n2ScoreGC.phaseBonus).toBe(0);
    expect(n2ScoreGB.score).toBeGreaterThan(n2ScoreGC.score);
  });

  it('reads x1_weekly_focus_recommendation and prioritizes the recommended focus mode', () => {
    const now = new Date('2026-06-03T08:00:00Z');
    const parsed = parseWeeklyFocusRecommendation(
      {
        skill: 'R',
        gameId: 'r3',
        qtype: 'summary_completion',
        labelVi: 'Điền từ Summary Completion',
        share: 0.48,
        expiresAt: now.getTime() + 5 * 86_400_000,
      },
      now.getTime(),
    );
    expect(parsed?.gameId).toBe('r3');

    const plan = planToday({
      profile: baseProfile,
      dueCardsCount: 15,
      now,
      weeklyFocus: parsed,
    });

    expect(plan.weeklyFocusApplied).toBe('Điền từ Summary Completion');
    const r3Task = plan.tasks.find((t) => t.gameId === 'r3');
    expect(r3Task).toBeDefined();
    expect(r3Task?.reasonVi).toContain('48%');
  });

  it('surfaces active N1 Error Boss with real HP% in normal & busy-day 10-min plans', () => {
    const now = new Date('2026-06-03T08:00:00Z');
    const bosses = [
      {
        code: 'ART-MISSING-SG',
        titleVi: 'Mạo từ trước danh từ số ít',
        mascotNameVi: 'Mèo Mạo Từ',
        hp: 85,
        status: 'active' as const,
        occurrenceCount: 4,
      },
    ];

    const normalPlan = planToday({
      profile: baseProfile,
      dueCardsCount: 20,
      now,
      activeBosses: bosses,
    });
    expect(normalPlan.activeBossBanner?.reasonVi).toContain('85% máu');
    expect(normalPlan.deepFork?.normal).toBeDefined();
    expect(normalPlan.deepFork?.elite).toBeDefined();
    expect(normalPlan.deepFork!.normal.estMinutes).toBeLessThanOrEqual(15);
    expect(normalPlan.deepFork!.elite.estMinutes).toBeGreaterThanOrEqual(25);
    expect(normalPlan.dailyPuzzle?.path).toContain('/play/v3?daily=1');

    const busyPlan = buildBusyDayPlan({
      profile: baseProfile,
      dueCardsCount: 25,
      now,
      activeBosses: bosses,
    });
    expect(busyPlan.goalMinutes).toBe(10);
    expect(busyPlan.totalMinutes).toBe(10);
    expect(busyPlan.tasks.map((t) => t.gameId)).toEqual(['v1', 'n1', 'v3']);
    expect(busyPlan.tasks[1].reasonVi).toContain('85% máu');
    expect(busyPlan.tasks[2].queryExtra).toBe('daily=1');
  });

  it('picks weighted emerging topics from topic_trends_weights.json and avoids recent duplicates', () => {
    const weights: TopicTrendsWeights = {
      emergingTopics2026: [
        { slug: 'generative_ai_education', labelVi: 'AI tạo sinh', weight: 1.5, skills: ['W1', 'W2'] },
        { slug: 'hybrid_work_housing', labelVi: 'Làm việc kết hợp', weight: 1.35, skills: ['W1', 'W2'] },
      ],
    };

    const first = pickWeightedTopic(weights, 'w1', []);
    expect(first?.slug).toBe('generative_ai_education');

    const rotated = pickWeightedTopic(weights, 'w1', ['generative_ai_education']);
    expect(rotated?.slug).toBe('hybrid_work_housing');
  });
});
