import type { R3PassageV2 } from './types';

let cachedPassages: R3PassageV2[] | null = null;

const TEST_FALLBACK_PASSAGES: R3PassageV2[] = [
  {
    id: 'rp:test_r3_01',
    level: 'P1',
    title: 'Coastal Marshland Farming',
    topic: 'environment',
    wordCount: 120,
    paragraphs: [
      {
        label: 'A',
        text: 'Farmers along reclaimed coastal marshlands cultivate salt-tolerant crops by pumping excess sodium into surface sacs on their leaves. In 2024, pilot farms increased yields by 18 percent.',
      },
    ],
    questionGroups: [
      {
        groupId: 'g1',
        type: 'summary_completion',
        instructions: 'Write ONE WORD ONLY from the passage for each answer.',
        wordLimit: { words: 1, allowNumber: false },
        templateText: 'Marsh plants pump excess [Q1] into surface sacs.',
        questions: [
          {
            qid: 'test_q1',
            number: 1,
            prompt: 'Marsh plants pump excess ______ into tiny surface sacs.',
            r3InputMode: 'free_text',
            preScanPosHint: 'noun',
            answer: { key: 'sodium', acceptedAnswers: ['sodium'] },
            evidenceSpan: {
              paragraphId: 'A',
              start: 68,
              end: 136,
              quote: 'by pumping excess sodium into surface sacs on their leaves.',
            },
            explanationV2: {
              preScanHintVi: 'Cần 1 danh từ chỉ chất bị đẩy ra ngoài lá.',
              evidenceSpan: {
                paragraphId: 'A',
                start: 68,
                end: 136,
                quote: 'by pumping excess sodium into surface sacs on their leaves.',
              },
              paraphrasePair: {
                questionPhrase: 'tiny surface sacs',
                passagePhrase: 'surface sacs on their leaves',
                noteVi: 'Cụm vị trí túi bề mặt trên lá trùng khớp trực tiếp.',
              },
              distractorNotes: [],
            },
          },
        ],
      },
      {
        groupId: 'g2',
        type: 'summary_wordlist',
        instructions: 'Complete the summary using the list of words, A–D, below.',
        options: [
          { key: 'A', text: 'increased' },
          { key: 'B', text: 'collapsed' },
          { key: 'C', text: 'delayed' },
          { key: 'D', text: 'halted' },
        ],
        questions: [
          {
            qid: 'test_q2',
            number: 2,
            prompt: 'Pilot farms [2] their harvests in 2024.',
            r3InputMode: 'word_bank_letter',
            preScanPosHint: 'verb',
            answer: { key: 'A', acceptedAnswers: ['A'] },
            evidenceSpan: {
              paragraphId: 'A',
              start: 137,
              end: 185,
              quote: 'In 2024, pilot farms increased yields by 18 percent.',
            },
            explanationV2: {
              preScanHintVi: 'Cần chữ cái đại diện cho động từ mang nghĩa tăng lên.',
              evidenceSpan: {
                paragraphId: 'A',
                start: 137,
                end: 185,
                quote: 'In 2024, pilot farms increased yields by 18 percent.',
              },
              distractorNotes: [
                { optionKey: 'B', trapCode: 'opposite', whyWrongVi: 'Ngược nghĩa tăng sản lượng.' },
              ],
            },
          },
        ],
      },
    ],
    syntacticCards: [
      {
        paragraphId: 'A',
        fullSentence:
          'Farmers along reclaimed coastal marshlands cultivate salt-tolerant crops by pumping excess sodium into surface sacs on their leaves.',
        coreSvo: 'Farmers cultivate salt-tolerant crops.',
        clauseBreakdownVi: ['Cụm giới từ "by pumping..." chỉ cơ chế thích nghi của cây trồng.'],
        harvestChunks: [
          { span: 'salt-tolerant crops', meaningVi: 'cây trồng chịu mặn', register: 'academic' },
        ],
      },
    ],
  },
];

export async function loadR3Passages(): Promise<R3PassageV2[]> {
  if (cachedPassages) return cachedPassages;
  try {
    const base = import.meta.env.BASE_URL ?? '/';
    const url = `${base.endsWith('/') ? base : `${base}/`}data/reading/r3_passages_v2.json`;
    const res = await fetch(url);
    if (res.ok) {
      const data = (await res.json()) as R3PassageV2[];
      if (Array.isArray(data) && data.length > 0) {
        cachedPassages = data;
        return data;
      }
    }
  } catch {
    // Fallback below in test environments
  }
  if (import.meta.env.MODE === 'test') {
    return TEST_FALLBACK_PASSAGES;
  }
  return [];
}

export function clearR3PassageCache(): void {
  cachedPassages = null;
}
