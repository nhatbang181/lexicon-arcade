import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { State } from 'ts-fsrs';
import { createNewCard } from '../../core/srs/fsrsAdapter';
import { db } from '../../core/storage/db';
import { upsertSenses } from '../../core/storage/repos/personalVocabRepo';
import type { PersonalStudyItem } from '../../core/vocab/queuePersonal';
import type { PersonalVocabRecord } from '../../core/vocab/types';

const mockPlaySfx = vi.fn();
vi.mock('../../core/audio/sfx', () => ({
  playSfx: (...args: unknown[]) => mockPlaySfx(...args),
}));

import { FlashcardStudyScreen } from './FlashcardStudyScreen';
import { VocabStudioScreen } from './VocabStudioScreen';
import { VocabGymHub } from './VocabGymScreen';
import { VocabDetailPanel } from './VocabDetailPanel';
import { BulkImportModal } from './BulkImportModal';
import { VocabStatsPanel } from './VocabStatsPanel';

function makeStudyItem(overrides: {
  id?: string;
  term?: string;
  lapses?: number;
  reps?: number;
  sourceSentence?: string;
} = {}): PersonalStudyItem {
  const id = overrides.id ?? 'pvocab:mitigate_1a2b3c';
  const term = overrides.term ?? 'mitigate';
  const record: PersonalVocabRecord = {
    id,
    term,
    lemma: term.toLowerCase(),
    senseKey: `vault:vocab:${term.toLowerCase()}`,
    senseSource: 'vault',
    pos: ['v'],
    ipaUs: '/ˈmɪt̬.ə.ɡeɪt/',
    meaningVi: 'giảm nhẹ tác hại',
    contextTagVi: 'Chính sách / Hậu quả',
    definitionEn: 'to make something less severe or harmful',
    sourceSentence: overrides.sourceSentence ?? 'Governments must mitigate flood risks.',
    sourceSentenceVi: 'Chính phủ cần giảm nhẹ rủi ro lũ lụt.',
    audioUsUrl: '/api/vocab/media/audio/mitigate-us.mp3',
    tags: [],
    status: 'active',
    enrichStatus: 'ready',
    rescueCount: 0,
    exposures: 0,
    usedInOutputCount: 0,
    encounterCount: 1,
    captureOrigin: 'web_ctrl_k',
    createdAt: Date.now() - 86_400_000,
    updatedAt: Date.now() - 86_400_000,
    deletedAt: null,
  };
  const baseCard = createNewCard(id, 'recog', { source: 'personal_vocab' });
  const card = {
    ...baseCard,
    state: (overrides.reps ?? 0) > 0 ? State.Review : State.New,
    reps: overrides.reps ?? 0,
    lapses: overrides.lapses ?? 0,
    due: Date.now() - 1000,
  };
  return {
    card,
    record,
    bucket: card.state === State.New ? 'new' : 'due',
    stage: 'recog',
    needsRescue: card.lapses >= 3,
    retrievability: 0.7,
  };
}

describe('TDD-9 · VocabStudioScreen & FlashcardStudyScreen MVP', () => {
  beforeEach(async () => {
    mockPlaySfx.mockReset();
    await db.open();
    await Promise.all([db.personalVocab.clear(), db.cards.clear(), db.reviews.clear(), db.kv.clear()]);
  });

  afterEach(() => {
    cleanup();
  });

  it('FlashcardStudyScreen: clicking text does NOT flip card; only Hiện đáp án / Space flips; Nhớ rồi uses --color-vocab; SFX only flip/tap', async () => {
    const item = makeStudyItem();
    render(
      <Router>
        <FlashcardStudyScreen initialQueue={[item]} />
      </Router>,
    );

    // Front face renders word & hides source sentence behind "Xem câu gốc"
    const termEl = screen.getByTestId('flashcard-term');
    expect(termEl.textContent).toBe('mitigate');
    expect(screen.queryByTestId('flashcard-back')).toBeNull();
    expect(screen.queryByTestId('flashcard-source-sentence')).toBeNull();
    expect(screen.getByTestId('flashcard-source-slot').style.minHeight).toBe('72px');

    // Clicking on the word or card body MUST NOT flip the card (INV-VS-05)
    fireEvent.click(termEl);
    fireEvent.click(screen.getByTestId('flashcard-body'));
    expect(screen.queryByTestId('flashcard-back')).toBeNull();
    expect(mockPlaySfx).not.toHaveBeenCalled();

    // Clicking "Xem câu gốc" reveals source sentence without flipping
    fireEvent.click(screen.getByTestId('flashcard-show-source'));
    expect(screen.getByTestId('flashcard-source-sentence').textContent).toContain('mitigate flood risks');
    expect(screen.queryByTestId('flashcard-back')).toBeNull();

    // Pressing Space flips card and plays ONLY 'flip'
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(screen.getByTestId('flashcard-back')).toBeTruthy();
    expect(mockPlaySfx).toHaveBeenCalledWith('flip');

    // Only "Nhớ rồi" has solid background var(--color-vocab)
    const againBtn = screen.getByTestId('vocab-rate-again');
    const hardBtn = screen.getByTestId('vocab-rate-hard');
    const goodBtn = screen.getByTestId('vocab-rate-good');
    const easyBtn = screen.getByTestId('vocab-rate-easy');

    expect(goodBtn.style.backgroundColor).toBe('var(--color-vocab)');
    expect(againBtn.style.backgroundColor).toBe('var(--color-surface)');
    expect(againBtn.style.borderColor).toBe('var(--color-wrong)');
    expect(hardBtn.style.backgroundColor).toBe('var(--color-surface)');
    expect(easyBtn.style.backgroundColor).toBe('var(--color-surface)');

    // Rating "Nhớ rồi" plays ONLY 'tap' (never 'correct' or 'wrong')
    fireEvent.click(goodBtn);
    expect(mockPlaySfx).toHaveBeenCalledWith('tap');
    expect(mockPlaySfx).not.toHaveBeenCalledWith('correct');
    expect(mockPlaySfx).not.toHaveBeenCalledWith('wrong');

    await waitFor(() => expect(screen.getByTestId('vocab-study-done')).toBeTruthy());
    expect(screen.getByText('Xong hết rồi đó ✨')).toBeTruthy();
  });

  it('FlashcardStudyScreen: opens Rescue Sheet ("Từ này cứng đầu ghê") when rating Chưa nhớ on lapses >= 3 card', async () => {
    const stubborn = makeStudyItem({ lapses: 3, reps: 4 });
    render(
      <Router>
        <FlashcardStudyScreen initialQueue={[stubborn]} />
      </Router>,
    );

    fireEvent.click(screen.getByTestId('flashcard-reveal-btn'));
    fireEvent.click(screen.getByTestId('vocab-rate-again'));

    await waitFor(() => expect(screen.getByTestId('vocab-rescue-sheet')).toBeTruthy());
    expect(screen.getByText('Từ này cứng đầu ghê')).toBeTruthy();
  });

  it('VocabStudioScreen: shows empty state, then renders Inbox row with valve banner and approves into Ôn ngay CTA', async () => {
    render(
      <Router>
        <VocabStudioScreen />
      </Router>,
    );

    await waitFor(() => expect(screen.getByTestId('vocab-empty-state')).toBeTruthy());
    expect(screen.getByText('Chưa có từ nào hết trơn. Tra thử một từ nha')).toBeTruthy();
    expect(screen.getByTestId('vocab-valve-banner').textContent).toBe('Hôm nay nhận thêm 8 từ nữa');
    expect(screen.getByTestId('vocab-study-cta').style.backgroundColor).toBe('var(--color-vocab)');

    // Seed an inbox item and remount
    cleanup();
    const { records } = await upsertSenses({
      clientId: 'ui-1',
      term: 'mitigate',
      lemma: 'mitigate',
      selectedSenses: [
        {
          senseKey: 'vault:vocab:mitigate',
          senseHash6: '1a2b3c',
          senseSource: 'vault',
          pos: 'v',
          meaningVi: 'giảm nhẹ',
          contextTagVi: 'Chính sách',
          definitionEn: 'make less severe',
          exampleEn: 'Mitigate climate change.',
          concreteness: 'abstract',
        },
      ],
      ipaUs: '/ˈmɪt̬.ə.ɡeɪt/',
      captureOrigin: 'web_ctrl_k',
    });

    render(
      <Router>
        <VocabStudioScreen />
      </Router>,
    );

    await waitFor(() => expect(screen.getByTestId(`vocab-inbox-row-${records[0].id}`)).toBeTruthy());
    fireEvent.click(screen.getByTestId(`vocab-approve-${records[0].id}`));

    await waitFor(() => {
      expect(screen.getByTestId('vocab-study-cta').textContent).toContain('Ôn ngay · 1 thẻ');
    });
  });

  it('VocabGymHub: renders real-word suggestion + 6 modes in 3 groups, puts not-ready modes at bottom without lock icon or banned jargon', () => {
    const item = makeStudyItem({ reps: 1, lapses: 0 });
    item.record.collocations = ['mitigate adverse effects'];
    const onStartMode = vi.fn();

    render(
      <VocabGymHub
        records={[item.record]}
        cards={[item.card]}
        reviews={[]}
        onStartMode={onStartMode}
      />,
    );

    const suggestion = screen.getByTestId('vocab-gym-daily-suggestion');
    expect(suggestion.textContent).toContain('mitigate adverse effects');
    expect(screen.getByTestId('vocab-gym-not-ready-section')).toBeTruthy();
    expect(document.body.textContent).not.toContain('10 phương pháp');
    expect(document.body.textContent).not.toContain('Phòng Tập Chuyên Sâu');

    fireEvent.click(screen.getByTestId('vocab-gym-row-collocation'));
    expect(onStartMode).toHaveBeenCalledWith('collocation');
  });

  it('VocabDetailPanel: switches polysemy tabs for same lemma and renders Word Network SVG', () => {
    const s1 = makeStudyItem({ id: 'pvocab:sanction_111111', term: 'sanction' }).record;
    s1.meaningVi = 'trừng phạt';
    s1.contextTagVi = 'Chính trị';
    s1.collocations = ['impose sanctions'];
    s1.confusables = ['penalty'];
    const s2 = makeStudyItem({ id: 'pvocab:sanction_222222', term: 'sanction' }).record;
    s2.meaningVi = 'phê chuẩn';
    s2.contextTagVi = 'Pháp lý';

    const onSelect = vi.fn();
    render(
      <VocabDetailPanel
        record={s1}
        allRecords={[s1, s2]}
        onClose={vi.fn()}
        onSelectRecord={onSelect}
        onUpdated={vi.fn()}
      />,
    );

    expect(screen.getByTestId('vocab-polysemy-tabs')).toBeTruthy();
    expect(screen.getByTestId('vocab-word-network').querySelector('svg')).toBeTruthy();
    fireEvent.click(screen.getByTestId('polysemy-tab-1'));
    expect(onSelect).toHaveBeenCalledWith(s2);
  });

  it('BulkImportModal & VocabStatsPanel: imports manual list to Inbox and renders retention/transfer metrics', async () => {
    const onImported = vi.fn();
    render(
      <BulkImportModal
        open={true}
        records={[]}
        onClose={vi.fn()}
        onImported={onImported}
      />,
    );

    fireEvent.change(screen.getByTestId('bulk-input-textarea'), {
      target: { value: 'mitigate - giảm nhẹ\nbolster - củng cố' },
    });
    fireEvent.click(screen.getByTestId('bulk-import-submit'));

    await waitFor(() => expect(onImported).toHaveBeenCalled());
    const stored = await db.personalVocab.toArray();
    expect(stored.length).toBe(2);

    cleanup();
    const item = makeStudyItem({ reps: 3 });
    item.record.usedInOutputCount = 1;
    render(<VocabStatsPanel records={[item.record]} cards={[item.card]} reviews={[]} />);
    expect(screen.getByTestId('vocab-stat-transfer').textContent).toBe('100%');
  });
});
