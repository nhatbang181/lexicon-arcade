export interface N3HighlightChunk {
  chunk: string;
  meaningVi: string;
  functionVi: string;
}

export interface N3Passage {
  id: string;
  taskType: 'task1' | 'task2';
  topic: string;
  band: number;
  wordCount: number;
  source: string;
  englishModel: string;
  keywordsSuggest: string[];
  viReference: string;
  highlightChunks: N3HighlightChunk[];
}

let cachedN3Passages: N3Passage[] | null = null;

const TOPIC_LABELS_VI: Record<string, string> = {
  education: 'Giáo dục & Đào tạo',
  health_lifestyle: 'Sức khoẻ & Lối sống',
  health: 'Sức khoẻ',
  work_economy: 'Công việc & Kinh tế',
  work: 'Công việc',
  economy: 'Kinh tế',
  technology_ai: 'Công nghệ & AI',
  technology: 'Công nghệ',
  environment_climate: 'Môi trường & Khí hậu',
  environment: 'Môi trường',
  transport_mobility: 'Giao thông & Di chuyển',
  transport: 'Giao thông',
  urbanization_housing: 'Đô thị hoá & Nhà ở',
  urban: 'Đô thị',
  government_policy: 'Chính sách công',
  government: 'Chính phủ',
  media_information: 'Truyền thông & Thông tin',
  media: 'Truyền thông',
  energy: 'Năng lượng',
  food: 'Ẩm thực & Thực phẩm',
  tourism: 'Du lịch',
  science: 'Khoa học',
  family_aging_society: 'Gia đình & Xã hội',
};

export function getN3TopicLabelVi(topic: string): string {
  return TOPIC_LABELS_VI[topic] ?? 'Học thuật tổng hợp';
}

export const TEST_FALLBACK_N3_PASSAGES: N3Passage[] = [
  {
    id: 'n3:test_001',
    taskType: 'task2',
    topic: 'education',
    band: 8,
    wordCount: 114,
    source: 'public_task2_band8',
    englishModel:
      "The primary justification for prohibition lies in the cognitive cost of constant distraction. Even when switched to silent mode, a phone resting on a desk competes for a teenager's attention through vibrating alerts and the habit of checking social feeds. Interruptions lasting only seconds disrupt working memory, making it markedly harder for pupils to follow multi-step proofs or sustained textual analysis. Equally concerning is the social friction phones introduce: covert filming of classmates or staff erodes mutual trust and complicates teachers' efforts to maintain discipline. Removing devices to secure lockers at the start of lessons restores a calm, focused environment that supports stronger educational outcomes.",
    keywordsSuggest: [
      'primary justification',
      'cognitive cost',
      'constant distraction',
      'working memory',
      'mutual trust',
      'maintain discipline',
    ],
    viReference:
      'Lý do chính để cấm điện thoại nằm ở tổn thất nhận thức do sao nhãng liên tục. Ngay cả khi để chế độ im lặng, điện thoại trên bàn vẫn tranh giành sự chú ý của học sinh qua thông báo rung và thói quen lướt mạng. Những ngắt quãng vài giây làm gián đoạn trí nhớ làm việc, khiến học sinh khó theo kịp bài giảng nhiều bước. Đáng lo không kém là xung đột xã hội làm xói mòn niềm tin lẫn nhau và gây khó cho việc giữ kỷ luật lớp học.',
    highlightChunks: [
      {
        chunk: 'primary justification',
        meaningVi: 'lý do chính đáng hàng đầu',
        functionVi: 'Collocation mở luận điểm chuẩn Band 8',
      },
      {
        chunk: 'cognitive cost',
        meaningVi: 'cái giá phải trả về mặt nhận thức',
        functionVi: 'Danh ngữ học thuật sắc nét',
      },
      {
        chunk: 'constant distraction',
        meaningVi: 'sự sao nhãng liên tục',
        functionVi: 'Collocation tính từ + danh từ tự nhiên',
      },
      {
        chunk: 'working memory',
        meaningVi: 'trí nhớ làm việc ngắn hạn',
        functionVi: 'Thuật ngữ tâm lý học nhận thức',
      },
      {
        chunk: 'erodes mutual trust',
        meaningVi: 'làm xói mòn niềm tin lẫn nhau',
        functionVi: 'Động từ giàu hình ảnh thay cho breaks trust',
      },
      {
        chunk: 'maintain discipline',
        meaningVi: 'duy trì kỷ luật',
        functionVi: 'Collocation động từ + danh từ học thuật',
      },
    ],
  },
  {
    id: 'n3:test_002',
    taskType: 'task1',
    topic: 'energy',
    band: 8.5,
    wordCount: 92,
    source: 'public_task1_band85',
    englishModel:
      'Between 2010 and 2022, renewable electricity generation experienced a marked upward trajectory, overtaking coal as the dominant power source by the end of the period. Solar output surged nearly fourfold following sustained policy incentives, whereas wind capacity expanded at a steadier pace. By contrast, reliance on fossil fuels declined steadily, although natural gas retained a substantial share throughout the decade to buffer seasonal fluctuations in output.',
    keywordsSuggest: [
      'marked upward trajectory',
      'dominant power source',
      'surged nearly fourfold',
      'sustained policy incentives',
      'seasonal fluctuations',
    ],
    viReference:
      'Từ 2010 đến 2022, sản lượng điện tái tạo tăng mạnh rõ rệt và vượt than đá để trở thành nguồn điện chủ đạo vào cuối giai đoạn. Điện mặt trời tăng gần gấp bốn nhờ các chính sách ưu đãi bền bỉ, còn điện gió tăng đều đặn hơn. Ngược lại, sự phụ thuộc vào nhiên liệu hoá thạch giảm dần dù khí tự nhiên vẫn giữ tỷ trọng lớn để bù đắp biến động theo mùa.',
    highlightChunks: [
      {
        chunk: 'marked upward trajectory',
        meaningVi: 'quỹ đạo đi lên rõ rệt',
        functionVi: 'Cụm mô tả xu hướng Task 1 Band 8.5',
      },
      {
        chunk: 'dominant power source',
        meaningVi: 'nguồn năng lượng chủ đạo',
        functionVi: 'Danh ngữ học thuật chính xác',
      },
      {
        chunk: 'surged nearly fourfold',
        meaningVi: 'tăng vọt gần gấp bốn lần',
        functionVi: 'Động từ mạnh + trạng từ định lượng',
      },
      {
        chunk: 'sustained policy incentives',
        meaningVi: 'ưu đãi chính sách duy trì lâu dài',
        functionVi: 'Cụm danh từ học thuật súc tích',
      },
      {
        chunk: 'seasonal fluctuations',
        meaningVi: 'biến động theo mùa',
        functionVi: 'Collocation phân tích số liệu tự nhiên',
      },
    ],
  },
];

function isValidN3Passage(raw: unknown): raw is N3Passage {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    typeof obj.englishModel === 'string' &&
    obj.englishModel.trim().length > 0 &&
    Array.isArray(obj.keywordsSuggest) &&
    Array.isArray(obj.highlightChunks)
  );
}

export async function loadN3Passages(): Promise<N3Passage[]> {
  if (cachedN3Passages) return cachedN3Passages;

  try {
    const base = import.meta.env.BASE_URL ?? '/';
    const url = `${base.endsWith('/') ? base : `${base}/`}data/writing/n3_reconstruction.json`;
    const res = await fetch(url);
    if (res.ok) {
      const data = (await res.json()) as unknown;
      if (Array.isArray(data)) {
        const valid = data.filter(isValidN3Passage);
        if (valid.length > 0) {
          cachedN3Passages = valid;
          return valid;
        }
      }
    }
  } catch {
    // Fallback handled below
  }

  if (import.meta.env.MODE === 'test') {
    return TEST_FALLBACK_N3_PASSAGES;
  }

  return TEST_FALLBACK_N3_PASSAGES;
}

export function clearN3PassageCache(): void {
  cachedN3Passages = null;
}
