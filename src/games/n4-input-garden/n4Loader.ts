import { db as defaultDb, type LexiconV3DB } from '../../core/storage/db';
import { shardLoader, type ShardLoader } from '../../core/storage/shardLoader';
import type { SyntacticSentenceCard } from '../_shared/SyntacticCardList';

export interface N4Paragraph {
  label: string;
  text: string;
}

export interface N4QuestionOption {
  key: string;
  text: string;
}

export interface N4EvidenceSpan {
  paragraphId: string;
  start: number;
  end: number;
  quote: string;
}

export interface N4ComprehensionQuestion {
  qid: string;
  type: string;
  prompt: string;
  options: N4QuestionOption[];
  answer: string;
  evidenceSpan?: N4EvidenceSpan;
}

export interface N4SeedChunk {
  span: string;
  meaningVi: string;
  register?: 'academic' | 'neutral';
  paragraphId?: string;
}

export interface N4CoverageByBand {
  b60: number;
  b65: number;
  b70: number;
  b75: number;
  b80: number;
}

export interface N4Article {
  id: string;
  schemaVersion?: string;
  provenanceTier?: string;
  source: string;
  title: string;
  subtitle?: string;
  topic: string;
  wordCount: number;
  estimatedReadMin: number;
  coverageByBand: N4CoverageByBand;
  paragraphs: N4Paragraph[];
  comprehensionQuestions: N4ComprehensionQuestion[];
  seedChunks: N4SeedChunk[];
  syntacticCards: SyntacticSentenceCard[];
}

export const N4_VAULT_SHARD_IDS = [
  'garden-shard-001',
  'garden-shard-002',
  'garden-shard-003',
  'garden-shard-004',
  'garden-shard-005',
  'garden-shard-006',
  'garden-shard-007',
] as const;

let cachedN4Articles: N4Article[] | null = null;

const N4_TOPIC_LABELS_VI: Record<string, string> = {
  academic_general: 'Học thuật tổng hợp',
  environment: 'Môi trường & Tự nhiên',
  science_biology: 'Khoa học & Sinh học',
  economy_society: 'Kinh tế & Xã hội',
  history_culture: 'Lịch sử & Văn hoá',
  psychology: 'Tâm lý & Hành vi',
  technology: 'Công nghệ & Đổi mới',
  food_agriculture: 'Ẩm thực & Nông nghiệp',
};

export function getN4TopicLabelVi(topic: string): string {
  return N4_TOPIC_LABELS_VI[topic] ?? 'Đọc mở rộng';
}

export const TEST_FALLBACK_N4_ARTICLES: N4Article[] = [
  {
    id: 'garden:test_flow_01',
    schemaVersion: 'garden_v2',
    provenanceTier: 'VERIFIED_OPEN',
    source: 'open_science_digest',
    title: 'How Urban Trees Cool City Streets',
    subtitle: 'Natural shade and moisture release reshape neighborhood temperatures.',
    topic: 'environment',
    wordCount: 165,
    estimatedReadMin: 2,
    coverageByBand: {
      b60: 0.96,
      b65: 0.975,
      b70: 0.99,
      b75: 0.995,
      b80: 0.998,
    },
    paragraphs: [
      {
        label: 'A',
        text: 'Rows of mature street trees do far more than soften concrete skylines. Their broad canopies intercept harsh sunlight before it warms dark asphalt, keeping sidewalks noticeably cooler during summer afternoons.',
      },
      {
        label: 'B',
        text: 'Beyond casting shade, trees cool the air through transpiration, a steady release of water vapor through tiny leaf pores. Researchers measured temperature drops of up to three degrees on tree-lined avenues compared with treeless roads nearby.',
      },
      {
        label: 'C',
        text: 'City planners now treat urban forests as essential public infrastructure. Planting diverse native species helps neighborhoods remain resilient against heatwaves while encouraging residents to walk instead of driving short distances.',
      },
    ],
    comprehensionQuestions: [
      {
        qid: 'q1',
        type: 'mcq_single',
        prompt: 'What is the main focus introduced in paragraph A?',
        options: [
          { key: 'A', text: 'Mature street trees intercept sunlight and keep urban sidewalks cooler.' },
          { key: 'B', text: 'Concrete buildings absorb less heat than asphalt highways.' },
          { key: 'C', text: 'Summer afternoons prevent trees from growing along streets.' },
        ],
        answer: 'A',
        evidenceSpan: {
          paragraphId: 'A',
          start: 68,
          end: 196,
          quote:
            'Their broad canopies intercept harsh sunlight before it warms dark asphalt, keeping sidewalks noticeably cooler during summer afternoons.',
        },
      },
      {
        qid: 'q2',
        type: 'mcq_single',
        prompt: 'Which natural cooling mechanism is described in paragraph B?',
        options: [
          { key: 'A', text: 'Underground water pipes installed beneath pavements.' },
          { key: 'B', text: 'Transpiration, which releases water vapor through tiny leaf pores.' },
          { key: 'C', text: 'Reflective paint applied across treeless avenues.' },
        ],
        answer: 'B',
        evidenceSpan: {
          paragraphId: 'B',
          start: 22,
          end: 118,
          quote:
            'trees cool the air through transpiration, a steady release of water vapor through tiny leaf pores.',
        },
      },
      {
        qid: 'q3',
        type: 'mcq_single',
        prompt: 'How do city planners view urban forests according to paragraph C?',
        options: [
          { key: 'A', text: 'As optional decoration reserved for suburban parks.' },
          { key: 'B', text: 'As an obstacle to widening short commuter roads.' },
          { key: 'C', text: 'As essential public infrastructure that strengthens heat resilience.' },
        ],
        answer: 'C',
        evidenceSpan: {
          paragraphId: 'C',
          start: 0,
          end: 75,
          quote: 'City planners now treat urban forests as essential public infrastructure.',
        },
      },
    ],
    seedChunks: [
      {
        span: 'broad canopies',
        meaningVi: 'tán cây rộng lớn',
        register: 'academic',
        paragraphId: 'A',
      },
      {
        span: 'transpiration',
        meaningVi: 'sự thoát hơi nước qua lá cây',
        register: 'academic',
        paragraphId: 'B',
      },
      {
        span: 'resilient',
        meaningVi: 'có khả năng chống chịu và phục hồi tốt',
        register: 'academic',
        paragraphId: 'C',
      },
    ],
    syntacticCards: [
      {
        paragraphId: 'C',
        fullSentence:
          'Planting diverse native species helps neighborhoods remain resilient against heatwaves while encouraging residents to walk instead of driving short distances.',
        coreSvo: 'Planting diverse native species helps neighborhoods remain resilient.',
        clauseBreakdownVi: [
          'Cụm danh động từ "Planting diverse native species" đóng vai trò chủ ngữ của cả câu.',
          'Mệnh đề rút gọn "while encouraging..." bổ sung lợi ích song song về thói quen đi bộ.',
        ],
        harvestChunks: [
          {
            span: 'remain resilient',
            meaningVi: 'giữ vững khả năng chống chịu',
            register: 'academic',
          },
        ],
      },
    ],
  },
  {
    id: 'garden:test_dig_02',
    schemaVersion: 'garden_v2',
    provenanceTier: 'VERIFIED_OPEN',
    source: 'open_science_digest',
    title: 'Chronobiology and Cellular Clocks',
    subtitle: 'Unravelling the biochemical oscillator hidden inside living tissue.',
    topic: 'science_biology',
    wordCount: 158,
    estimatedReadMin: 3,
    coverageByBand: {
      b60: 0.78,
      b65: 0.82,
      b70: 0.88,
      b75: 0.92,
      b80: 0.95,
    },
    paragraphs: [
      {
        label: 'A',
        text: 'Chronobiology investigates the endogenous circadian oscillators that govern sleep, metabolism, and cellular repair across almost all multicellular organisms.',
      },
      {
        label: 'B',
        text: 'When organisms remain deprived of solar cues, these resilient internal timekeepers maintain free-running oscillations close to twenty-four hours through interlocking feedback loops of gene transcription.',
      },
    ],
    comprehensionQuestions: [
      {
        qid: 'q1',
        type: 'mcq_single',
        prompt: 'What does chronobiology primarily study?',
        options: [
          { key: 'A', text: 'Endogenous circadian oscillators regulating biological processes.' },
          { key: 'B', text: 'Artificial lighting schedules in commercial offices.' },
          { key: 'C', text: 'Seasonal migration routes of oceanic species.' },
        ],
        answer: 'A',
        evidenceSpan: {
          paragraphId: 'A',
          start: 0,
          end: 100,
          quote:
            'Chronobiology investigates the endogenous circadian oscillators that govern sleep, metabolism, and cellular repair',
        },
      },
      {
        qid: 'q2',
        type: 'mcq_single',
        prompt: 'What happens when organisms are deprived of sunlight?',
        options: [
          { key: 'A', text: 'All cellular rhythms cease permanently.' },
          { key: 'B', text: 'Internal clocks continue free-running oscillations near 24 hours.' },
          { key: 'C', text: 'Gene transcription switches to a 12-hour pattern.' },
        ],
        answer: 'B',
        evidenceSpan: {
          paragraphId: 'B',
          start: 0,
          end: 135,
          quote:
            'When organisms remain deprived of solar cues, these resilient internal timekeepers maintain free-running oscillations close to twenty-four hours',
        },
      },
      {
        qid: 'q3',
        type: 'mcq_single',
        prompt: 'What sustains the internal clockwork at the molecular level?',
        options: [
          { key: 'A', text: 'Random temperature swings inside cells.' },
          { key: 'B', text: 'Direct exposure to moonlight.' },
          { key: 'C', text: 'Interlocking feedback loops of gene transcription.' },
        ],
        answer: 'C',
        evidenceSpan: {
          paragraphId: 'B',
          start: 136,
          end: 196,
          quote: 'through interlocking feedback loops of gene transcription.',
        },
      },
    ],
    seedChunks: [
      {
        span: 'endogenous',
        meaningVi: 'nội sinh, phát sinh từ bên trong cơ thể',
        register: 'academic',
        paragraphId: 'A',
      },
      {
        span: 'deprived',
        meaningVi: 'bị thiếu hụt, không có điều kiện tiếp nhận',
        register: 'academic',
        paragraphId: 'B',
      },
      {
        span: 'resilient',
        meaningVi: 'bền bỉ, giữ ổn định trước tác động bên ngoài',
        register: 'academic',
        paragraphId: 'B',
      },
      {
        span: 'interlocking feedback loops',
        meaningVi: 'vòng phản hồi đan xen nhau',
        register: 'academic',
        paragraphId: 'B',
      },
    ],
    syntacticCards: [
      {
        paragraphId: 'B',
        fullSentence:
          'When organisms remain deprived of solar cues, these resilient internal timekeepers maintain free-running oscillations close to twenty-four hours through interlocking feedback loops of gene transcription.',
        coreSvo: 'Internal timekeepers maintain free-running oscillations.',
        clauseBreakdownVi: [
          'Mệnh đề trạng ngữ "When organisms remain deprived of solar cues" đặt bối cảnh điều kiện thí nghiệm.',
        ],
        harvestChunks: [
          {
            span: 'deprived of solar cues',
            meaningVi: 'thiếu tín hiệu ánh sáng mặt trời',
            register: 'academic',
          },
        ],
      },
    ],
  },
];

function isValidN4Article(raw: unknown): raw is N4Article {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    typeof obj.title === 'string' &&
    Array.isArray(obj.paragraphs) &&
    obj.paragraphs.length > 0 &&
    obj.coverageByBand !== null &&
    typeof obj.coverageByBand === 'object'
  );
}

function mergeArticleLists(baseList: readonly N4Article[], extraList: readonly N4Article[]): N4Article[] {
  const map = new Map<string, N4Article>();
  for (const item of baseList) {
    map.set(item.id, item);
  }
  for (const item of extraList) {
    const existing = map.get(item.id);
    // Ưu tiên bản từ shard đầy đủ hơn (nhiều syntacticCards hơn)
    if (!existing || (item.syntacticCards?.length ?? 0) > (existing.syntacticCards?.length ?? 0)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

/**
 * Đọc thêm các `garden-shard-*` đã có sẵn trong `db.shardCache` (không chạm mạng).
 */
async function readCachedGardenShards(database: LexiconV3DB = defaultDb): Promise<N4Article[]> {
  try {
    const cachedRows = await database.shardCache
      .filter((row) => row.id.startsWith('garden-shard-') || row.domain === 'garden')
      .toArray();
    const out: N4Article[] = [];
    for (const row of cachedRows) {
      if (Array.isArray(row.payload)) {
        for (const item of row.payload) {
          if (isValidN4Article(item)) out.push(item);
        }
      }
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * Nạp bộ bài đọc N4 offline gọn (~60 bài < 600 KB) + tự hợp nhất các shard đã đệm trong `db.shardCache`.
 */
export async function loadN4Articles(
  options: { database?: LexiconV3DB } = {},
): Promise<N4Article[]> {
  const database = options.database ?? defaultDb;
  let baseArticles: N4Article[] = [];

  if (cachedN4Articles) {
    baseArticles = cachedN4Articles;
  } else {
    try {
      const base = import.meta.env.BASE_URL ?? '/';
      const url = `${base.endsWith('/') ? base : `${base}/`}data/reading/n4_input_garden.json`;
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json()) as unknown;
        if (Array.isArray(data)) {
          const valid = data.filter(isValidN4Article);
          if (valid.length > 0) {
            cachedN4Articles = valid;
            baseArticles = valid;
          }
        }
      }
    } catch {
      // Fallback handled below
    }

    if (baseArticles.length === 0) {
      baseArticles = TEST_FALLBACK_N4_ARTICLES;
    }
  }

  const cachedExtra = await readCachedGardenShards(database);
  return cachedExtra.length > 0 ? mergeArticleLists(baseArticles, cachedExtra) : baseArticles;
}

/**
 * Nạp thêm bài từ `/vault/shards/garden-shard-001..007.json.gz` (nếu có máy chủ Vault/BYOD)
 * và lưu đệm vào `db.shardCache` để dùng offline về sau.
 */
export async function loadVaultGardenShards(
  options: {
    loader?: ShardLoader;
    shardIds?: readonly string[];
    existing?: readonly N4Article[];
  } = {},
): Promise<{ articles: N4Article[]; loadedShards: number }> {
  const loader = options.loader ?? shardLoader;
  const shardIds = options.shardIds ?? N4_VAULT_SHARD_IDS;
  let merged = [...(options.existing ?? [])];
  let loadedShards = 0;

  for (const shardId of shardIds) {
    try {
      const payload = await loader.loadShard<unknown>('garden', shardId);
      if (Array.isArray(payload)) {
        const valid = payload.filter(isValidN4Article);
        if (valid.length > 0) {
          merged = mergeArticleLists(merged, valid);
          loadedShards += 1;
        }
      }
    } catch {
      // Offline hoặc chưa gắn Vault — bỏ qua êm
    }
  }

  return { articles: merged, loadedShards };
}

export function clearN4ArticleCache(): void {
  cachedN4Articles = null;
}
