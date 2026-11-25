import { describe, expect, it } from 'vitest';
import { createNewCard, Rating, type SRSCard } from '../../core/srs/fsrsAdapter';
import type { DictationItem } from '../../core/content/schemas';
import { L2_FIXTURES } from '../../test/fixtures/l2_fixtures';
import { loadDictationPool } from './dictationLoader';
import {
  advanceToNextSentence,
  buildL2ProgressPayload,
  buildL2SessionSavePayload,
  buildL2UserItems,
  canPlayNormal,
  canPlaySlow,
  charLevenshtein,
  classifyDictationError,
  createL2RetrySession,
  createL2Session,
  getMaxPlaysForLevel,
  gradeDictationSentence,
  L2_BASE_CORRECT_XP,
  L2_COMBO_MAX_MULTIPLIER,
  L2_PERFECT_BONUS_XP,
  L2_RETRY_MAX_ITEMS,
  L2_SPEED_TIERS,
  computeL2ComboMultiplier,
  normalizeDictationText,
  rateDictationScore,
  recordNormalPlay,
  recordSlowPlay,
  resolveFocusTips,
  selectL2SessionItems,
  setDictationInput,
  setL2SpeedTier,
  startL2Session,
  submitCurrentSentence,
  summarizeL2Session,
} from './engine';

const makeItem = (overrides: Partial<DictationItem> = {}): DictationItem => ({
  ...L2_FIXTURES[0],
  ...overrides,
});

describe('L2 Dictation Ladder engine', () => {
  describe('normalization rules', () => {
    it('ignores punctuation and casing differences', () => {
      const item = makeItem({ text: 'The library opens at nine every morning.' });
      const graded = gradeDictationSentence(item, 'the library opens at nine every morning', {
        level: 1,
        playsUsed: 1,
        slowPlayUsed: false,
      });
      expect(graded.rawAccuracy).toBe(1);
      expect(graded.isPerfect).toBe(true);
    });

    it('treats contractions as equivalent to full forms (don\'t = do not, didn\'t = did not)', () => {
      expect(normalizeDictationText("They didn't expect it")).toBe('they did not expect it');
      expect(normalizeDictationText("Don't forget")).toBe('do not forget');
      const item = L2_FIXTURES[4]; // "They didn't expect the weather to change so quickly."
      const graded = gradeDictationSentence(
        item,
        'They did not expect the weather to change so quickly',
        { level: 3, playsUsed: 1, slowPlayUsed: false },
      );
      expect(graded.rawAccuracy).toBe(1);
      expect(graded.isPerfect).toBe(true);
    });

    it('treats number words and digits as equivalent (fifteen = 15, twenty-five = 25, second = 2nd)', () => {
      expect(normalizeDictationText('fifteen galleries on the second floor')).toBe(
        '15 galleries on the 2nd floor',
      );
      expect(normalizeDictationText('twenty-five coastal sites')).toBe('25 coastal sites');
      expect(normalizeDictationText('thirty percent')).toBe('30 percent');
      expect(normalizeDictationText('30%')).toBe('30 percent');

      const item = L2_FIXTURES[3]; // "The museum has fifteen galleries on the second floor."
      const graded = gradeDictationSentence(
        item,
        'The museum has 15 galleries on the 2nd floor.',
        { level: 2, playsUsed: 1, slowPlayUsed: false },
      );
      expect(graded.rawAccuracy).toBe(1);
      expect(graded.isPerfect).toBe(true);
    });

    it('treats hyphenated compounds with or without hyphens as equal (well-known = well known)', () => {
      const item = L2_FIXTURES[5]; // "This is a well-known example of renewable energy."
      const graded = gradeDictationSentence(
        item,
        'This is a well known example of renewable energy',
        { level: 3, playsUsed: 1, slowPlayUsed: false },
      );
      expect(graded.rawAccuracy).toBe(1);
      expect(graded.isPerfect).toBe(true);
    });

    it('accepts UK/US spelling variants via canonicalizeSpelling', () => {
      const item = makeItem({
        text: 'The organisation analysed the harbour data.',
      });
      const graded = gradeDictationSentence(
        item,
        'The organization analyzed the harbor data.',
        { level: 4, playsUsed: 1, slowPlayUsed: false },
      );
      expect(graded.rawAccuracy).toBe(1);
      expect(graded.isPerfect).toBe(true);
    });

    it('accepts acceptedVariants when provided on the item', () => {
      const item = L2_FIXTURES[11]; // has acceptedVariants without possessive 's
      const graded = gradeDictationSentence(
        item,
        'The committee recommendations were implemented across 12 regional hospitals',
        { level: 6, playsUsed: 1, slowPlayUsed: false },
      );
      expect(graded.rawAccuracy).toBe(1);
      expect(graded.isPerfect).toBe(true);
    });
  });

  describe('5-type error classification', () => {
    it('classifies missing -s / -ed / -t / -d as final_consonant', () => {
      const item = makeItem({
        text: 'Students applied for the past reports.',
      });
      const graded = gradeDictationSentence(
        item,
        'Student apply for the pas report',
        { level: 4, playsUsed: 1, slowPlayUsed: false },
      );
      expect(graded.errorCounts.final_consonant).toBe(4);
      expect(graded.tokens.filter((t) => t.errorType === 'final_consonant')).toHaveLength(4);
    });

    it('classifies irregular final -d/-t pairs (spend/spent) as final_consonant', () => {
      const err = classifyDictationError({
        status: 'substitution',
        expected: 'spent',
        actual: 'spend',
      });
      expect(err).toBe('final_consonant');
    });

    it('classifies missing or wrong function words as weak_form', () => {
      const item = makeItem({
        text: 'The number of students applied for the course.',
      });
      const graded = gradeDictationSentence(
        item,
        'number students applied course',
        { level: 4, playsUsed: 1, slowPlayUsed: false },
      );
      // Missing: the, of, for, the -> all 4 weak_form
      expect(graded.errorCounts.weak_form).toBe(4);
    });

    it('classifies near-miss words (edit distance <= 2, len >= 5) as spelling', () => {
      expect(charLevenshtein('methodology', 'methodolgy')).toBe(1);
      expect(charLevenshtein('sustainability', 'sustainabilty')).toBe(1);

      const item = makeItem({
        text: 'The team refined its methodology.',
      });
      const graded = gradeDictationSentence(
        item,
        'The team refined its methodolgy.',
        { level: 5, playsUsed: 1, slowPlayUsed: false },
      );
      expect(graded.errorCounts.spelling).toBe(1);
      expect(graded.spellingWrongWords).toEqual(['methodology']);
    });

    it('classifies numeric mismatches as number', () => {
      const item = makeItem({
        text: 'The museum has fifteen galleries.',
      });
      const graded = gradeDictationSentence(
        item,
        'The museum has fifty galleries.',
        { level: 2, playsUsed: 1, slowPlayUsed: false },
      );
      expect(graded.errorCounts.number).toBe(1);
    });

    it('classifies unrelated substitutions, missing content words, and extra words as wrong_word', () => {
      const item = makeItem({
        text: 'Urban planners balance costs.',
      });
      const graded = gradeDictationSentence(
        item,
        'Rural planners really balance',
        { level: 5, playsUsed: 1, slowPlayUsed: false },
      );
      // Rural vs Urban (sub), really (extra), costs (missing) -> 3 wrong_word
      expect(graded.errorCounts.wrong_word).toBe(3);
    });
  });

  describe('Ladder play limits K, slow 0.75x penalty, and XP', () => {
    it('enforces max plays K by level: 1-3 => 3, 4-6 => 2, 7-10 => 1', () => {
      expect(getMaxPlaysForLevel(1)).toBe(3);
      expect(getMaxPlaysForLevel(3)).toBe(3);
      expect(getMaxPlaysForLevel(4)).toBe(2);
      expect(getMaxPlaysForLevel(6)).toBe(2);
      expect(getMaxPlaysForLevel(7)).toBe(1);
      expect(getMaxPlaysForLevel(10)).toBe(1);
    });

    it('tracks normal play consumption and stops at maxPlays', () => {
      let s = startL2Session(createL2Session(L2_FIXTURES.slice(0, 10), 7));
      expect(s.maxPlays).toBe(1);
      expect(canPlayNormal(s)).toBe(true);
      s = recordNormalPlay(s);
      expect(s.playsUsed).toBe(1);
      expect(canPlayNormal(s)).toBe(false);
      // Further recordNormalPlay is a no-op
      s = recordNormalPlay(s);
      expect(s.playsUsed).toBe(1);
    });

    it('allows 1 slow 0.75x play and deducts 30% from the sentence score', () => {
      const item = makeItem({ text: 'The library opens at nine every morning.' });
      const normalGraded = gradeDictationSentence(item, item.text, {
        level: 5,
        playsUsed: 1,
        slowPlayUsed: false,
      });
      const slowGraded = gradeDictationSentence(item, item.text, {
        level: 5,
        playsUsed: 2,
        slowPlayUsed: true,
      });

      expect(normalGraded.rawAccuracy).toBe(1);
      expect(normalGraded.effectiveScore).toBe(1);
      expect(normalGraded.isPerfect).toBe(true);
      expect(normalGraded.xpEarned).toBe(10 + L2_PERFECT_BONUS_XP);

      expect(slowGraded.rawAccuracy).toBe(1);
      expect(slowGraded.effectiveScore).toBeCloseTo(0.7, 5);
      expect(slowGraded.isPerfect).toBe(false);
      expect(slowGraded.xpEarned).toBe(7);
    });

    it('allows only one slow play per sentence in session state', () => {
      let s = startL2Session(createL2Session(L2_FIXTURES.slice(0, 10), 4));
      expect(canPlaySlow(s)).toBe(true);
      s = recordSlowPlay(s);
      expect(s.slowPlayUsed).toBe(true);
      expect(canPlaySlow(s)).toBe(false);
    });
  });

  describe('10-question session & Ladder promotion rule', () => {
    it('selects 10 items prioritized around target level', () => {
      const selected = selectL2SessionItems(L2_FIXTURES, 5, 10);
      expect(selected).toHaveLength(10);
      expect(selected[0].level).toBe(5);
      expect(selected[1].level).toBe(5);
    });

    it('recommends leveling up when >= 8/10 sentences score >= 90%', () => {
      const items = L2_FIXTURES.slice(0, 10);
      let s = startL2Session(createL2Session(items, 4, 1000), 1000);

      for (let i = 0; i < 10; i++) {
        const answer = i < 8 ? items[i].text : '';
        s = setDictationInput(s, answer);
        s = submitCurrentSentence(s, 2000 + i * 1000);
        s = advanceToNextSentence(s, 2500 + i * 1000);
      }

      expect(s.phase).toBe('recap');
      const summary = summarizeL2Session(s);
      expect(summary.completedCount).toBe(10);
      expect(summary.highScoreCount).toBe(8);
      expect(summary.shouldRecommendLevelUp).toBe(true);
      expect(summary.nextRecommendedLevel).toBe(5);
    });

    it('does NOT recommend leveling up when only 7/10 sentences reach >= 90%', () => {
      const items = L2_FIXTURES.slice(0, 10);
      let s = startL2Session(createL2Session(items, 4, 1000), 1000);

      for (let i = 0; i < 10; i++) {
        const answer = i < 7 ? items[i].text : '';
        s = setDictationInput(s, answer);
        s = submitCurrentSentence(s, 2000 + i * 1000);
        s = advanceToNextSentence(s, 2500 + i * 1000);
      }

      const summary = summarizeL2Session(s);
      expect(summary.highScoreCount).toBe(7);
      expect(summary.shouldRecommendLevelUp).toBe(false);
      expect(summary.nextRecommendedLevel).toBe(4);
    });

    it('caps ladder promotion at level 10', () => {
      const items = L2_FIXTURES.slice(0, 10);
      let s = startL2Session(createL2Session(items, 10, 1000), 1000);

      for (let i = 0; i < 10; i++) {
        s = setDictationInput(s, items[i].text);
        s = submitCurrentSentence(s, 2000 + i * 1000);
        s = advanceToNextSentence(s, 2500 + i * 1000);
      }

      const summary = summarizeL2Session(s);
      expect(summary.shouldRecommendLevelUp).toBe(false);
      expect(summary.nextRecommendedLevel).toBe(10);
    });
  });

  describe('SRS card creation & rating rules', () => {
    it('maps score to FSRS ratings: >=95% Good, 80-95% Hard, <80% Again', () => {
      expect(rateDictationScore(1)).toBe(Rating.Good);
      expect(rateDictationScore(0.95)).toBe(Rating.Good);
      expect(rateDictationScore(0.94)).toBe(Rating.Hard);
      expect(rateDictationScore(0.8)).toBe(Rating.Hard);
      expect(rateDictationScore(0.79)).toBe(Rating.Again);
      expect(rateDictationScore(0)).toBe(Rating.Again);
    });

    it('creates dict:*#dict_full card when sentence score < 70% and updates existing cards', () => {
      const items = [L2_FIXTURES[0], L2_FIXTURES[1], L2_FIXTURES[2]];
      let s = startL2Session(createL2Session(items, 1, 1000), 1000);

      // Q1: < 70% -> creates new dict:0001#dict_full (Again)
      s = setDictationInput(s, 'The library');
      s = submitCurrentSentence(s, 2000);
      s = advanceToNextSentence(s, 2500);

      // Q2: 100% -> already exists in existingCards -> updated with Good
      s = setDictationInput(s, items[1].text);
      s = submitCurrentSentence(s, 3000);
      s = advanceToNextSentence(s, 3500);

      // Q3: 100% -> not in existingCards, >= 70% -> no card created
      s = setDictationInput(s, items[2].text);
      s = submitCurrentSentence(s, 4000);
      s = advanceToNextSentence(s, 4500);

      const existing = new Map([
        [
          `${items[1].id}#dict_full`,
          createNewCard(items[1].id, 'dict_full', { source: 'dictation' }),
        ],
      ]);

      const payload = buildL2SessionSavePayload(s, existing, new Date(5000));
      expect(payload.updatedCards).toHaveLength(2);
      const ids = payload.updatedCards?.map((c) => c.id) ?? [];
      expect(ids).toContain(`${items[0].id}#dict_full`);
      expect(ids).toContain(`${items[1].id}#dict_full`);
      expect(ids).not.toContain(`${items[2].id}#dict_full`);

      const r0 = payload.reviews?.find((r) => r.cardId === `${items[0].id}#dict_full`);
      const r1 = payload.reviews?.find((r) => r.cardId === `${items[1].id}#dict_full`);
      expect(r0?.rating).toBe(Rating.Again);
      expect(r1?.rating).toBe(Rating.Good);
    });

    it('creates vocab:<word>#listen_spell card when a word has >= 2 spelling errors', () => {
      const itemA = makeItem({
        id: 'dict:sp_a',
        text: 'The methodology was clear.',
      });
      const itemB = makeItem({
        id: 'dict:sp_b',
        text: 'Our methodology improved results.',
      });
      let s = startL2Session(createL2Session([itemA, itemB], 5, 1000), 1000);

      s = setDictationInput(s, 'The methodolgy was clear.');
      s = submitCurrentSentence(s, 2000);
      s = advanceToNextSentence(s, 2500);

      s = setDictationInput(s, 'Our metodology improved results.');
      s = submitCurrentSentence(s, 3000);
      s = advanceToNextSentence(s, 3500);

      const summary = summarizeL2Session(s);
      expect(summary.listenSpellCandidates).toEqual(['methodology']);

      const payload = buildL2SessionSavePayload(s, new Map(), new Date(4000));
      const listenSpellCard = payload.updatedCards?.find(
        (c) => c.id === 'vocab:methodology#listen_spell',
      );
      expect(listenSpellCard).toBeDefined();
      expect(listenSpellCard?.face).toBe('listen_spell');
      expect(listenSpellCard?.source).toBe('dictation');
    });
  });

  describe('focus tips fallback', () => {
    it('returns data focus tips and adds generic final_consonant / weak_form tips when missing', () => {
      const item = makeItem({
        text: 'Students applied for the course.',
        focus: [
          {
            tokenIndex: 4,
            feature: 'academic',
            tipVi: 'Từ khóa học thuật "course".',
          },
        ],
      });
      const graded = gradeDictationSentence(item, 'Student apply course', {
        level: 4,
        playsUsed: 1,
        slowPlayUsed: false,
      });

      const tips = resolveFocusTips(item, graded.tokens);
      expect(tips.some((t) => t.source === 'data' && t.feature === 'academic')).toBe(true);
      expect(tips.some((t) => t.source === 'generic' && t.feature === 'final_consonant')).toBe(true);
      expect(tips.some((t) => t.source === 'generic' && t.feature === 'weak_form')).toBe(true);
    });
  });

  describe('T2-B · L2-01, L2-02, L2-04, L2-08, L2-12, B6 producer & saveProgress', () => {
    it('L2-01: loadDictationPool chỉ giữ câu có file MP3 tồn tại thật (bỏ 404 và text/html)', async () => {
      const dataset = [
        { ...L2_FIXTURES[0], id: 'dict:0001', audio: 'audio/dictation/dict_0001.mp3' },
        { ...L2_FIXTURES[1], id: 'dict:0002', audio: 'audio/dictation/dict_0002.mp3' },
        { ...L2_FIXTURES[2], id: 'dict:0003', audio: 'audio/dictation/dict_0003.mp3' },
      ];
      const fetchImpl = (async (url: RequestInfo | URL, init?: RequestInit) => {
        const s = String(url);
        if (init?.method === 'HEAD') {
          if (s.includes('dict_0001.mp3')) {
            return { ok: true, headers: { get: () => 'audio/mpeg' } } as unknown as Response;
          }
          if (s.includes('dict_0003.mp3')) {
            return { ok: true, headers: { get: () => 'text/html' } } as unknown as Response;
          }
          return { ok: false, headers: { get: () => '' } } as unknown as Response;
        }
        if (s.includes('manifest.json')) {
          return {
            ok: true,
            json: async () => ({ files: { 'listening/dictation.json': {} } }),
          } as unknown as Response;
        }
        return { ok: true, json: async () => dataset } as unknown as Response;
      }) as typeof fetch;

      const loaded = await loadDictationPool({ fetchImpl, baseUrl: '/', bypassCache: true });
      expect(loaded.totalInDataset).toBe(3);
      expect(loaded.items.map((it) => it.id)).toEqual(['dict:0001']);
    });

    it('L2-02: selectL2SessionItems dùng seed + loại câu đã làm 7 ngày + ưu tiên thẻ dict_full đến hạn', () => {
      const bigPool: DictationItem[] = Array.from({ length: 40 }, (_, i) => ({
        ...L2_FIXTURES[0],
        id: `dict:${String(i + 1).padStart(4, '0')}`,
        level: 3,
      }));
      const s1 = selectL2SessionItems(bigPool, 3, 10, { seed: '2026-11-25|1' });
      const s2 = selectL2SessionItems(bigPool, 3, 10, {
        seed: '2026-11-25|2',
        recentItemIds: s1.map((x) => x.id),
      });
      const ids1 = new Set(s1.map((x) => x.id));
      const overlap = s2.filter((x) => ids1.has(x.id)).length;
      expect(overlap).toBe(0);

      // Thẻ đến hạn luôn được ưu tiên lên đầu
      const withDue = selectL2SessionItems(bigPool, 3, 10, {
        seed: '2026-11-25|3',
        dueItemIds: ['dict:0039', 'dict:0040'],
      });
      expect(withDue.slice(0, 2).map((x) => x.id).sort()).toEqual(['dict:0039', 'dict:0040']);
    });

    it('L2-04: chuẩn hoá 10,000-word = ten-thousand-word và 9 a.m. = 9 am đạt 100%', () => {
      const itemNum = makeItem({ text: 'She submitted a ten-thousand-word dissertation.' });
      const resNum = gradeDictationSentence(itemNum, 'She submitted a 10,000-word dissertation.', {
        level: 5,
        playsUsed: 1,
        slowPlayUsed: false,
      });
      expect(resNum.rawAccuracy).toBe(1);
      expect(resNum.isPerfect).toBe(true);

      const itemTime = makeItem({ text: 'The seminar starts at 9 a.m. sharp.' });
      const resTime = gradeDictationSentence(itemTime, 'The seminar starts at 9 am sharp', {
        level: 2,
        playsUsed: 1,
        slowPlayUsed: false,
      });
      expect(resTime.rawAccuracy).toBe(1);
      expect(resTime.isPerfect).toBe(true);
    });

    it('L2-08: tích luỹ lỗi chính tả qua 2 phiên khác nhau (initialSpellingCounts) tạo thẻ listen_spell', () => {
      const item = makeItem({ id: 'dict:sp_cross', text: 'The accommodation was modern.' });
      let s = startL2Session(
        createL2Session([item], 4, 1000, {
          initialSpellingCounts: { accommodation: 1 },
        }),
        1000,
      );
      s = setDictationInput(s, 'The accomodation was modern.');
      s = submitCurrentSentence(s, 2000);
      s = advanceToNextSentence(s, 2500);

      const summary = summarizeL2Session(s);
      expect(summary.listenSpellCandidates).toContain('accommodation');
      const payload = buildL2SessionSavePayload(s, new Map(), new Date(3000));
      expect(payload.updatedCards?.some((c) => c.id === 'vocab:accommodation#listen_spell')).toBe(true);
    });

    it('G4 / L2-12: createL2RetrySession cắt tối đa 5 câu sai, thưởng 0 XP và không tạo/cập nhật thẻ FSRS', () => {
      const items = L2_FIXTURES.slice(0, 8);
      let s = startL2Session(createL2Session(items, 1, 1000), 1000);
      for (let i = 0; i < 8; i++) {
        s = setDictationInput(s, '');
        s = submitCurrentSentence(s, 2000 + i * 500);
        s = advanceToNextSentence(s, 2200 + i * 500);
      }

      const retry = createL2RetrySession(s, 9000);
      expect(retry.isRetry).toBe(true);
      expect(retry.items.length).toBe(L2_RETRY_MAX_ITEMS);
      expect(retry.items.length).toBe(5);

      let r = setDictationInput(retry, 'The library');
      r = submitCurrentSentence(r, 9500);
      expect(r.lastGraded?.xpEarned).toBe(0);
      expect(r.totalXp).toBe(0);
      r = advanceToNextSentence(r, 9800);

      expect(buildL2UserItems(r)).toEqual([]);
      const payload = buildL2SessionSavePayload(r, new Map(), new Date(10_000));
      expect(payload.attempt.xp).toBe(0);
      expect(payload.updatedCards).toEqual([]);
      expect(payload.reviews).toEqual([]);
    });

    it('SR-22 & B6: audioMissing phát ra 0 thẻ/review; buildL2UserItems tạo dict:* kèm audioClip và buildL2ProgressPayload hoạt động', () => {
      const item = L2_FIXTURES[0];
      let s = startL2Session(createL2Session([item], 1, 1000), 1000);
      s = setDictationInput(s, 'The library');
      s = submitCurrentSentence(s, 2000);

      const missingPayload = buildL2SessionSavePayload(s, new Map(), new Date(2500), {
        audioMissing: true,
      });
      expect(missingPayload.updatedCards).toEqual([]);
      expect(missingPayload.reviews).toEqual([]);

      const drafts = buildL2UserItems(s);
      expect(drafts).toHaveLength(1);
      expect(drafts[0].item.id).toBe(item.id);
      expect(drafts[0].item.kind).toBe('dict');
      expect(drafts[0].item.audioClip?.src).toBe(item.audio);
      expect(drafts[0].cardFace).toBe('dict_full');

      const progress = buildL2ProgressPayload(s, new Map(), new Date(2500));
      expect(progress.attempt.gameId).toBe('l2');
      expect(progress.attempt.items).toHaveLength(1);
    });
  });

  describe('T4-B · Thang leo tốc độ trong phiên (3 câu đúng liền lên tầng) & Kinh tế XP trần ×2', () => {
    it('mở tầng tốc độ kế tiếp ngay trong phiên sau 3 câu đúng liền không dùng 0.75×', () => {
      const items = L2_FIXTURES.slice(0, 7);
      let s = startL2Session(createL2Session(items, 1, 1000), 1000);
      // Lv 1 bắt đầu ở Tầng 1: 0.85×
      expect(s.speedTierIndex).toBe(0);
      expect(L2_SPEED_TIERS[s.speedTierIndex]).toBe(0.85);

      // Câu 1 & 2 đúng -> streak 1, 2 (chưa lên tầng)
      for (let i = 0; i < 2; i++) {
        s = setDictationInput(s, items[i].text);
        s = submitCurrentSentence(s, 2000 + i * 1000);
        expect(s.justLeveledUpTier).toBe(false);
        expect(s.speedTierIndex).toBe(0);
        expect(s.speedTierStreak).toBe(i + 1);
        s = advanceToNextSentence(s, 2500 + i * 1000);
      }

      // Câu 3 đúng liền -> tự động lên Tầng 2 (1.0×), streak reset về 0, justLeveledUpTier = true
      s = setDictationInput(s, items[2].text);
      s = submitCurrentSentence(s, 5000);
      expect(s.justLeveledUpTier).toBe(true);
      expect(s.speedTierIndex).toBe(1);
      expect(L2_SPEED_TIERS[s.speedTierIndex]).toBe(1);
      expect(s.speedTierStreak).toBe(0);
      expect(s.tierUpsCount).toBe(1);

      // Chuyển câu sau reset cờ justLeveledUpTier
      s = advanceToNextSentence(s, 5500);
      expect(s.justLeveledUpTier).toBe(false);

      // Nếu người học chỉnh tốc độ thủ công thì không bị tự động đổi tầng nữa
      s = setL2SpeedTier(s, 0);
      expect(s.manualSpeedOverride).toBe(true);
      for (let i = 3; i < 6; i++) {
        s = setDictationInput(s, items[i].text);
        s = submitCurrentSentence(s, 6000 + i * 1000);
        expect(s.justLeveledUpTier).toBe(false);
        expect(s.speedTierIndex).toBe(0);
        s = advanceToNextSentence(s, 6500 + i * 1000);
      }
    });

    it('kinh tế XP thống nhất: 15 XP × combo với trần ×2 (tối đa 30 XP/câu), ×1.5 tại combo 5 và ×2.0 tại combo 10', () => {
      expect(computeL2ComboMultiplier(1)).toBe(1);
      expect(computeL2ComboMultiplier(5)).toBeCloseTo(1.5, 2);
      expect(computeL2ComboMultiplier(10)).toBe(L2_COMBO_MAX_MULTIPLIER);
      expect(computeL2ComboMultiplier(12)).toBe(L2_COMBO_MAX_MULTIPLIER);

      const items = L2_FIXTURES.slice(0, 8);
      let s = startL2Session(createL2Session(items, 3, 1000), 1000);

      for (let i = 0; i < 7; i++) {
        s = setDictationInput(s, items[i].text);
        s = submitCurrentSentence(s, 2000 + i * 1000);
        const expectedMult = computeL2ComboMultiplier(i + 1);
        expect(s.lastGraded?.xpEarned).toBe(Math.round(L2_BASE_CORRECT_XP * expectedMult));
        expect(s.lastGraded!.xpEarned).toBeLessThanOrEqual(L2_BASE_CORRECT_XP * 2);
        s = advanceToNextSentence(s, 2500 + i * 1000);
      }
      // Câu thứ 7 (combo 7): ×1.7 = round(15 × 1.7) = 26 XP
      expect(s.results[6].xpEarned).toBe(Math.round(L2_BASE_CORRECT_XP * computeL2ComboMultiplier(7)));
      expect(s.maxCombo).toBe(7);
      expect(s.comboBonusXp).toBeGreaterThan(0);

      // Câu thứ 8 sai -> vỡ chuỗi combo 7, ghi nhận prevComboBeforeBreak = 7, 0 XP (PP-C2)
      s = setDictationInput(s, '');
      s = submitCurrentSentence(s, 10000);
      expect(s.combo).toBe(0);
      expect(s.prevComboBeforeBreak).toBe(7);
      expect(s.lastGraded?.xpEarned).toBe(0);
    });

    it('SR-24/B7 & J10: Exam mode 0 XP / 0 combo / không tự lên tầng; mascotSay ≤ 12 từ', () => {
      const items = L2_FIXTURES.slice(0, 4);
      let s = startL2Session(createL2Session(items, 2, 1000, { examMode: true }), 1000);
      for (let i = 0; i < 4; i++) {
        s = setDictationInput(s, items[i].text);
        s = submitCurrentSentence(s, 2000 + i * 1000);
        expect(s.totalXp).toBe(0);
        expect(s.combo).toBe(0);
        expect(s.justLeveledUpTier).toBe(false);
        s = advanceToNextSentence(s, 2500 + i * 1000);
      }
      const summary = summarizeL2Session(s);
      expect(summary.totalXp).toBe(0);
      expect(summary.mascotSay.trim().split(/\s+/).length).toBeLessThanOrEqual(12);
      const payload = buildL2SessionSavePayload(s, new Map(), new Date(6000));
      expect(payload.attempt.mode).toBe('exam');
      expect(payload.attempt.xp).toBe(0);
    });

    it('UX-04 & J10: công thức Recap L2 khớp 100% totalXp (correctBase + comboBonus + partial) và mascotSay < 50% ≤ 12 từ', () => {
      const items = L2_FIXTURES.slice(0, 4);
      let s = startL2Session(createL2Session(items, 2, 1000), 1000);
      // 2 câu đúng liên tiếp (15 + 18 = 33 XP: base 30 + comboBonus 3)
      s = setDictationInput(s, items[0].text);
      s = submitCurrentSentence(s, 2000);
      s = advanceToNextSentence(s, 2200);
      s = setDictationInput(s, items[1].text);
      s = submitCurrentSentence(s, 3000);
      s = advanceToNextSentence(s, 3200);
      // 1 câu gần đúng (~80%)
      const words = items[2].text.replace(/[.,!?]/g, '').split(/\s+/);
      s = setDictationInput(s, words.slice(0, Math.round(words.length * 0.8)).join(' '));
      s = submitCurrentSentence(s, 4000);
      s = advanceToNextSentence(s, 4200);
      // 1 câu sai
      s = setDictationInput(s, '');
      s = submitCurrentSentence(s, 5000);
      s = advanceToNextSentence(s, 5200);

      const summary = summarizeL2Session(s);
      expect(summary.correctBaseXpTotal + summary.comboBonusXp + summary.partialXpTotal).toBe(
        summary.totalXp,
      );

      // Kiểm tra nhánh < 50% có mascotSay <= 12 từ
      let low = startL2Session(createL2Session([items[0]], 2, 1000), 1000);
      low = setDictationInput(low, '');
      low = submitCurrentSentence(low, 2000);
      low = advanceToNextSentence(low, 2200);
      const lowSummary = summarizeL2Session(low);
      expect(lowSummary.mascotSay.trim().split(/\s+/).length).toBeLessThanOrEqual(12);
    });

    it('L2-02: chọn câu cho bậc tiếp theo sau thăng bậc luôn lấy câu đúng bậc mới và tránh lặp câu đã làm', () => {
      const lv1Items = Array.from({ length: 12 }, (_, i) =>
        makeItem({ id: `dict:lv1_${i}`, level: 1 }),
      );
      const lv2Items = Array.from({ length: 12 }, (_, i) =>
        makeItem({ id: `dict:lv2_${i}`, level: 2 }),
      );
      const fullPool = [...lv1Items, ...lv2Items];
      const session1 = selectL2SessionItems(fullPool, 1, 10, { seed: '2026-11-25|1' });
      expect(session1.every((it) => it.level === 1)).toBe(true);

      const session2Promoted = selectL2SessionItems(fullPool, 2, 10, {
        seed: '2026-11-25|2',
        recentItemIds: session1.map((it) => it.id),
      });
      expect(session2Promoted).toHaveLength(10);
      expect(session2Promoted.every((it) => it.level === 2)).toBe(true);
      const s1Set = new Set(session1.map((it) => it.id));
      expect(session2Promoted.some((it) => s1Set.has(it.id))).toBe(false);
    });

    it('SR-22/B3: saveProgress nối tiếp qua 10 câu + finalize dùng snapshot đầu phiên giữ reps = prev + 1 và reviews append-only', () => {
      // Tạo 10 câu (câu 1 & 3 lặp từ "accommodation" để kích hoạt cả thẻ dict_full lẫn vocab:accommodation#listen_spell)
      const items = Array.from({ length: 10 }, (_, idx) =>
        makeItem({
          id: `dict:seq_${idx + 1}`,
          text:
            idx === 0 || idx === 2
              ? 'The accommodation was modern.'
              : `The library branch number ${idx + 1} opens early.`,
        }),
      );

      // Snapshot bất biến đầu phiên: câu 2 đã có thẻ FSRS cũ (reps = 4, state = 2/Review), câu 1 & 3 chưa có thẻ
      const existingQ2: SRSCard = {
        ...createNewCard('dict:seq_2', 'dict_full', { now: new Date(500), unlocked: true, source: 'dictation' }),
        state: 2,
        reps: 4,
        stability: 10.5,
        difficulty: 5,
        last_review: 500,
      };
      const initialSnapshot = new Map<string, SRSCard>([[existingQ2.id, structuredClone(existingQ2)]]);

      // Giả lập kho IndexedDB + quy tắc append-only của attemptRepo.writeProgress
      const dbCards = new Map<string, SRSCard>([[existingQ2.id, structuredClone(existingQ2)]]);
      const dbReviews: Array<{ cardId: string }> = [];
      let reviewsSaved = 0;

      const applyWriteProgress = (payload: ReturnType<typeof buildL2ProgressPayload>) => {
        for (const c of payload.updatedCards ?? []) {
          dbCards.set(c.id, c);
        }
        const reviews = payload.reviews ?? [];
        const fresh = reviews.slice(Math.min(reviewsSaved, reviews.length));
        for (const rev of fresh) dbReviews.push({ cardId: rev.cardId });
        reviewsSaved = reviews.length;
      };

      let s = startL2Session(createL2Session(items, 1, 1000), 1000);
      for (let i = 0; i < 10; i++) {
        if (i === 0 || i === 2) {
          // Câu 1 và câu 3: sai chính tả "accomodation" (Levenshtein 1 -> spelling) + sai 2 từ sau (< 70%) -> tạo cả dict_full và listen_spell
          s = setDictationInput(s, 'The accomodation is old.');
        } else if (i === 1) {
          // Câu 2: đúng, nhưng đã có thẻ FSRS cũ reps=4 -> phải tăng đúng 1 lên reps=5
          s = setDictationInput(s, items[i].text);
        } else if (i === 5) {
          // Câu 6: sai hoàn toàn -> thẻ dict_full mới reps=1
          s = setDictationInput(s, '');
        } else {
          // Các câu còn lại đúng hoàn toàn -> không tạo thẻ mới
          s = setDictationInput(s, items[i].text);
        }
        s = submitCurrentSentence(s, 2000 + i * 1000);
        // Lưu giữa phiên bằng chính snapshot bất biến đầu phiên
        const progPayload = buildL2ProgressPayload(s, initialSnapshot, new Date(2000 + i * 1000));
        applyWriteProgress(progPayload);
        s = advanceToNextSentence(s, 2500 + i * 1000);
      }

      // Chốt phiên ở Recap bằng cùng snapshot đầu phiên
      const finalPayload = buildL2SessionSavePayload(s, initialSnapshot, new Date(20000));
      applyWriteProgress(finalPayload);

      // Câu 1 sai 1 lần trong phiên 10 câu -> reps PHẢI === 1 (không bao giờ thành 10!)
      expect(dbCards.get('dict:seq_1#dict_full')?.reps).toBe(1);
      // Câu 2 có sẵn reps=4 -> tăng đúng 1 thành 5 (không thành 13!)
      expect(dbCards.get('dict:seq_2#dict_full')?.reps).toBe(5);
      // Câu 3 & 6 sai 1 lần -> reps === 1
      expect(dbCards.get('dict:seq_3#dict_full')?.reps).toBe(1);
      expect(dbCards.get('dict:seq_6#dict_full')?.reps).toBe(1);
      // Từ "accommodation" sai 2 lần (ở câu 1 và câu 3) -> 1 thẻ vocab:accommodation#listen_spell với reps === 1
      expect(dbCards.get('vocab:accommodation#listen_spell')?.reps).toBe(1);

      // Mỗi thẻ đúng 1 review duy nhất trong toàn bộ phiên và reviewsSaved khớp 100%
      const reviewCardIds = dbReviews.map((r) => r.cardId);
      expect(reviewCardIds).toEqual([
        'dict:seq_1#dict_full',
        'dict:seq_2#dict_full',
        'dict:seq_3#dict_full',
        'vocab:accommodation#listen_spell',
        'dict:seq_6#dict_full',
      ]);
      expect(reviewsSaved).toBe(5);
      expect(finalPayload.reviews?.length).toBe(5);
    });
  });
});
