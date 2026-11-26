import { z } from 'zod';
import { loadContentArray, type LoadContentOptions } from '../../core/content/loaders';
import {
  SpeakingPart1TopicSchema,
  SpeakingPart3SetSchema,
} from '../../core/content/schemas';

export const S2MonologueItemSchema = z.object({
  id: z.string().min(1),
  mode: z.enum(['432', 'commute', 'both']),
  topic: z.string().min(1),
  category: z.string().min(1),
  promptEn: z.string().min(1),
  promptVi: z.string().min(1),
  starterFrameEn: z.string().min(1),
  targetSeconds: z.array(z.number().positive()).min(1),
  keywords: z.array(z.string()).default([]),
  stretchPromptEn: z.string().default(''),
});

export type S2MonologueItem = z.infer<typeof S2MonologueItemSchema>;

export interface S2PromptCard {
  id: string;
  source: 'part1' | 'part3' | 'monologue';
  modeHint: 'continuous' | '432' | 'commute' | 'both';
  topic: string;
  promptEn: string;
  promptVi: string;
  starterFrameEn: string;
  keywords: string[];
  stretchPromptEn: string;
}

export interface S2ContentBundle {
  monologues: S2MonologueItem[];
  continuousPool: S2PromptCard[];
  replay432Pool: S2PromptCard[];
  commutePool: S2PromptCard[];
}

export const TEST_FALLBACK_S2_MONOLOGUES: S2MonologueItem[] = [
  {
    id: 'mono:001',
    mode: '432',
    topic: 'person',
    category: 'person',
    promptEn: 'Describe a teacher or mentor who had a lasting positive influence on you.',
    promptVi: 'Kể về một người thầy hoặc người hướng dẫn có ảnh hưởng tích cực lâu dài tới bạn.',
    starterFrameEn: 'Right, the first thing that comes to mind is...',
    targetSeconds: [240, 180, 120],
    keywords: ['mentor', 'curiosity', 'practical', 'guidance', 'lasting impact'],
    stretchPromptEn: 'Now retell the exact story in 60 seconds, tightening fillers and keeping clear transitions.',
  },
  {
    id: 'mono:002',
    mode: 'both',
    topic: 'education',
    category: 'abstract_opinion',
    promptEn: 'Do you think schools should prioritise practical life skills alongside academic subjects?',
    promptVi: 'Bạn có nghĩ trường học nên ưu tiên kỹ năng sống thực tế song song với môn học thuật?',
    starterFrameEn: 'Honestly, I lean towards the view that...',
    targetSeconds: [180, 120, 90],
    keywords: ['balanced curriculum', 'financial literacy', 'transferable habits', 'real-world readiness'],
    stretchPromptEn: 'Add a brief counter-perspective in your final 20 seconds.',
  },
  {
    id: 'mono:003',
    mode: 'commute',
    topic: 'cities',
    category: 'daily_reflection',
    promptEn: 'Talk about how public transport in your city could be improved over the next decade.',
    promptVi: 'Nói tự do về cách giao thông công cộng ở thành phố bạn có thể cải thiện trong 10 năm tới.',
    starterFrameEn: 'If I could redesign commuting in my city, I would start with...',
    targetSeconds: [180, 120, 90],
    keywords: ['congestion', 'reliability', 'last-mile access', 'affordability'],
    stretchPromptEn: 'Wrap up by linking transport quality to daily quality of life.',
  },
  {
    id: 'mono:004',
    mode: 'both',
    topic: 'technology',
    category: 'abstract_opinion',
    promptEn: 'Has remote work made people more productive or simply blurred the line between work and rest?',
    promptVi: 'Làm việc từ xa giúp con người hiệu quả hơn hay chỉ làm mờ ranh giới giữa công việc và nghỉ ngơi?',
    starterFrameEn: 'From what I have observed, it really cuts both ways because...',
    targetSeconds: [180, 120, 90],
    keywords: ['autonomy', 'deep focus', 'burnout', 'boundaries'],
    stretchPromptEn: 'Give one concrete example from your own week.',
  },
  {
    id: 'mono:005',
    mode: '432',
    topic: 'experience',
    category: 'experience',
    promptEn: 'Describe a difficult skill you learned recently and what helped you stick with it.',
    promptVi: 'Kể về một kỹ năng khó bạn học gần đây và điều gì giúp bạn kiên trì theo đuổi.',
    starterFrameEn: 'One skill that genuinely pushed me out of my comfort zone was...',
    targetSeconds: [240, 180, 120],
    keywords: ['deliberate practice', 'feedback loop', 'consistency', 'breakthrough'],
    stretchPromptEn: 'Highlight the exact turning point where it started feeling natural.',
  },
  {
    id: 'mono:006',
    mode: 'commute',
    topic: 'health',
    category: 'daily_reflection',
    promptEn: 'What small daily habits make the biggest difference to your energy and concentration?',
    promptVi: 'Thói quen nhỏ hằng ngày nào tạo ra khác biệt lớn nhất cho năng lượng và sự tập trung của bạn?',
    starterFrameEn: 'Surprisingly, the habit that helps me most is quite simple...',
    targetSeconds: [180, 120, 90],
    keywords: ['sleep rhythm', 'short walks', 'hydration', 'mental clarity'],
    stretchPromptEn: 'Compare a busy weekday when you keep the habit versus when you skip it.',
  },
  {
    id: 'mono:007',
    mode: 'both',
    topic: 'environment',
    category: 'abstract_opinion',
    promptEn: 'Should individuals or governments carry the primary responsibility for reducing plastic waste?',
    promptVi: 'Cá nhân hay chính phủ nên chịu trách nhiệm chính trong việc giảm rác thải nhựa?',
    starterFrameEn: 'While individual choices matter, I would argue that systemic policy...',
    targetSeconds: [180, 120, 90],
    keywords: ['regulation', 'incentives', 'packaging', 'collective impact'],
    stretchPromptEn: 'End with one policy you would introduce tomorrow.',
  },
  {
    id: 'mono:008',
    mode: '432',
    topic: 'culture',
    category: 'place',
    promptEn: 'Describe a neighbourhood or café where you feel comfortable spending an entire afternoon.',
    promptVi: 'Miêu tả một khu phố hoặc quán cà phê nơi bạn thấy thoải mái ngồi cả buổi chiều.',
    starterFrameEn: 'There is a quiet corner not far from where I live that...',
    targetSeconds: [240, 180, 120],
    keywords: ['atmosphere', 'natural light', 'background hum', 'unwind'],
    stretchPromptEn: 'Focus on sensory details and why it beats busier spots.',
  },
];

let cachedS2Bundle: S2ContentBundle | null = null;

export function clearS2Cache(): void {
  cachedS2Bundle = null;
}

function monologueToCard(item: S2MonologueItem): S2PromptCard {
  return {
    id: item.id,
    source: 'monologue',
    modeHint: item.mode,
    topic: item.topic,
    promptEn: item.promptEn,
    promptVi: item.promptVi,
    starterFrameEn: item.starterFrameEn,
    keywords: item.keywords,
    stretchPromptEn: item.stretchPromptEn,
  };
}

export async function loadS2Monologues(
  options?: LoadContentOptions,
): Promise<S2MonologueItem[]> {
  try {
    const items = await loadContentArray(
      'data/speaking/s2_monologue_120.json',
      S2MonologueItemSchema,
      options,
    );
    if (items.length > 0) return items;
  } catch {
    // Graceful fallback when running in isolated unit test environments
  }
  return TEST_FALLBACK_S2_MONOLOGUES;
}

export async function loadS2ContentBundle(
  options?: LoadContentOptions,
): Promise<S2ContentBundle> {
  if (!options?.bypassCache && cachedS2Bundle) {
    return cachedS2Bundle;
  }

  const monologues = await loadS2Monologues(options);
  const monologueCards = monologues.map(monologueToCard);

  const p1Cards: S2PromptCard[] = [];
  const p3Cards: S2PromptCard[] = [];

  try {
    const p1Topics = await loadContentArray(
      'data/speaking/part1.json',
      SpeakingPart1TopicSchema,
      options,
    );
    for (const topic of p1Topics) {
      for (const q of topic.questions.slice(0, 2)) {
        p1Cards.push({
          id: `p1:${q.qid}`,
          source: 'part1',
          modeHint: 'continuous',
          topic: topic.topic,
          promptEn: q.text,
          promptVi: `Part 1 · ${topic.topic}: Trả lời ngay trong ≤ 3 giây theo khung Answer → Reason → Example.`,
          starterFrameEn: 'Honestly, the first thing I would say is...',
          keywords: q.ideaHintsEn ?? [],
          stretchPromptEn: 'Mở rộng thêm một ví dụ cụ thể gần đây để giữ mạch nói không đứt quãng.',
        });
      }
    }
  } catch {
    // Part 1 optional when offline/test
  }

  try {
    const p3Sets = await loadContentArray(
      'data/speaking/part3.json',
      SpeakingPart3SetSchema,
      options,
    );
    for (const set of p3Sets.slice(0, 12)) {
      const q = set.questions[0];
      if (!q) continue;
      p3Cards.push({
        id: `p3:${q.qid}`,
        source: 'part3',
        modeHint: 'continuous',
        topic: 'Part 3 · Thảo luận sâu',
        promptEn: q.text,
        promptVi: 'Part 3 · Phân tích đa chiều: Bắt đầu nói trong ≤ 3 giây và giữ mạch ổn định.',
        starterFrameEn: 'That is an interesting question; broadly speaking, I think...',
        keywords: ['perspective', 'long-term effect', 'trade-off', 'for instance'],
        stretchPromptEn: 'Nêu thêm một góc nhìn đối lập để câu trả lời đạt độ sâu Band 8.',
      });
    }
  } catch {
    // Part 3 optional when offline/test
  }

  const continuousPool = [...p1Cards, ...p3Cards, ...monologueCards];
  const replay432Pool = monologueCards.filter((m) => m.modeHint === '432' || m.modeHint === 'both');
  const commutePool = monologueCards.filter(
    (m) => m.modeHint === 'commute' || m.modeHint === 'both',
  );

  const bundle: S2ContentBundle = {
    monologues,
    continuousPool: continuousPool.length > 0 ? continuousPool : monologueCards,
    replay432Pool: replay432Pool.length > 0 ? replay432Pool : monologueCards,
    commutePool: commutePool.length > 0 ? commutePool : monologueCards,
  };

  if (!options?.bypassCache) {
    cachedS2Bundle = bundle;
  }
  return bundle;
}
