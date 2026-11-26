// ---------------------------------------------------------------------------
// N1 Error Boss Taxonomy — 48 canonical Vietnamese-IELTS error codes in 5 families
// Synced with D:\English-vault\03_canonical_db\error_boss_taxonomy_45.json
// ---------------------------------------------------------------------------

export type BossFamilyId = 'ART' | 'TENSE_SVA' | 'PREP_COL' | 'MORPH' | 'SYN_AWK';
export type BossSeverity = 'high' | 'medium' | 'low';

export interface BossFamilyMeta {
  id: BossFamilyId;
  mascotNameVi: string;
  shortLabelVi: string;
  codePrefixes: readonly string[];
}

export const BOSS_FAMILIES: Record<BossFamilyId, BossFamilyMeta> = {
  ART: {
    id: 'ART',
    mascotNameVi: 'Mèo Mạo Từ',
    shortLabelVi: 'Mạo từ (a/an/the)',
    codePrefixes: ['ART-'],
  },
  TENSE_SVA: {
    id: 'TENSE_SVA',
    mascotNameVi: 'Cáo Thì Động Từ',
    shortLabelVi: 'Thì & Hòa hợp chủ–vị',
    codePrefixes: ['TENSE-', 'SVA-'],
  },
  PREP_COL: {
    id: 'PREP_COL',
    mascotNameVi: 'Cú Giới Từ',
    shortLabelVi: 'Giới từ & Collocation',
    codePrefixes: ['PREP-', 'COL-'],
  },
  MORPH: {
    id: 'MORPH',
    mascotNameVi: 'Nhím Số Nhiều',
    shortLabelVi: 'Số nhiều & Hình thái từ',
    codePrefixes: ['MORPH-'],
  },
  SYN_AWK: {
    id: 'SYN_AWK',
    mascotNameVi: 'Rùa Mệnh Đề',
    shortLabelVi: 'Cú pháp & Diễn đạt tự nhiên',
    codePrefixes: ['SYN-', 'AWK-'],
  },
};

export interface ErrorBossTaxonomyItem {
  code: string;
  bossFamily: BossFamilyId;
  titleVi: string;
  ruleVi: string;
  confusableWith: readonly string[];
  severity: BossSeverity;
  l1TransferNoteVi: string;
}

export const ERROR_BOSS_TAXONOMY: readonly ErrorBossTaxonomyItem[] = [
  // ---- ART (Mèo Mạo Từ · 8 codes) ----
  {
    code: 'ART-ZERO-UNCOUNT',
    bossFamily: 'ART',
    titleVi: 'Thừa a/an trước danh từ không đếm được',
    ruleVi: 'Không dùng a/an trước danh từ không đếm được như advice, information, equipment, research.',
    confusableWith: ['MORPH-UNCOUNT-S', 'ART-MISSING-SG'],
    severity: 'high',
    l1TransferNoteVi: "Tiếng Việt dùng lượng từ 'một lời khuyên / một thông tin' nên dễ thêm 'a'.",
  },
  {
    code: 'ART-MISSING-SG',
    bossFamily: 'ART',
    titleVi: 'Thiếu mạo từ trước danh từ đếm được số ít',
    ruleVi: 'Danh từ đếm được số ít luôn cần a/an, the hoặc từ hạn định đứng trước.',
    confusableWith: ['ART-ZERO-UNCOUNT', 'ART-FIRST-MENTION'],
    severity: 'high',
    l1TransferNoteVi: "Tiếng Việt không bắt buộc mạo từ trước danh từ đơn lẻ như 'student', 'solution'.",
  },
  {
    code: 'ART-THE-GENERIC',
    bossFamily: 'ART',
    titleVi: "Thừa 'the' trước danh từ số nhiều nói chung",
    ruleVi: "Bỏ 'the' trước danh từ số nhiều hoặc trừu tượng mang nghĩa khái quát toàn thể.",
    confusableWith: ['ART-ABSTRACT-OF', 'ART-ZERO-UNCOUNT'],
    severity: 'high',
    l1TransferNoteVi: "Dịch 'xã hội / thiên nhiên / trẻ em' hay bị nhầm thêm 'the' đầu câu.",
  },
  {
    code: 'ART-SUPERLATIVE',
    bossFamily: 'ART',
    titleVi: "Thiếu 'the' trước so sánh nhất và thứ tự",
    ruleVi: "Luôn đặt 'the' trước so sánh nhất, số thứ tự và các từ same, only, main.",
    confusableWith: ['ART-MISSING-SG', 'MORPH-COMPARATIVE-DOUBLE'],
    severity: 'medium',
    l1TransferNoteVi: "Hay quên 'the' trước 'most effective', 'same way', 'second stage'.",
  },
  {
    code: 'ART-FIRST-MENTION',
    bossFamily: 'ART',
    titleVi: "Nhầm 'a/an' và 'the' khi nhắc lần đầu vs đã xác định",
    ruleVi: 'Dùng a/an khi nêu đối tượng lần đầu chưa xác định; dùng the khi nhắc lại rõ.',
    confusableWith: ['ART-MISSING-SG', 'ART-THE-GENERIC'],
    severity: 'medium',
    l1TransferNoteVi: 'Không phân biệt đối tượng mới giới thiệu với đối tượng người đọc đã biết.',
  },
  {
    code: 'ART-PROPER-GEO',
    bossFamily: 'ART',
    titleVi: 'Sai mạo từ với tên quốc gia, vùng địa lý',
    ruleVi: "Dùng 'the' trước quốc gia số nhiều hoặc có Republic/Kingdom/States; bỏ trước nước đơn.",
    confusableWith: ['ART-THE-GENERIC', 'PREP-IN-TIME-PERIOD'],
    severity: 'medium',
    l1TransferNoteVi: "Nhầm viết 'in UK' / 'in the Vietnam' trong Writing Task 1.",
  },
  {
    code: 'ART-ABSTRACT-OF',
    bossFamily: 'ART',
    titleVi: "Thiếu 'the' trong cụm 'the + N + of + N'",
    ruleVi: "Danh từ trừu tượng đã xác định bằng cụm 'of...' thường cần mạo từ 'the' phía trước.",
    confusableWith: ['ART-THE-GENERIC', 'ART-MISSING-SG'],
    severity: 'medium',
    l1TransferNoteVi: "Quên 'the' trong các cụm Task 1/2 như 'the percentage of', 'the rise of'.",
  },
  {
    code: 'ART-A-VS-AN',
    bossFamily: 'ART',
    titleVi: "Nhầm 'a' và 'an' theo âm đọc đầu tiên",
    ruleVi: 'Chọn a/an theo âm phát âm đầu tiên, không theo chữ cái viết (an hour, a university).',
    confusableWith: ['ART-MISSING-SG', 'MORPH-PREFIX-NEG'],
    severity: 'low',
    l1TransferNoteVi: 'Nhìn chữ u/h để chọn a/an thay vì nghe âm nguyên âm / phụ âm.',
  },

  // ---- TENSE_SVA (Cáo Thì Động Từ · 10 codes) ----
  {
    code: 'TENSE-PAST-NARRATIVE',
    bossFamily: 'TENSE_SVA',
    titleVi: 'Quên lùi thì quá khứ khi kể mốc đã qua',
    ruleVi: 'Mọi sự kiện có mốc thời gian đã chấm dứt trong quá khứ phải dùng Quá khứ đơn.',
    confusableWith: ['TENSE-TASK1-PAST', 'TENSE-PRES-PERF-SINCE'],
    severity: 'high',
    l1TransferNoteVi: "Tiếng Việt chỉ dùng từ 'đã' nên hay giữ động từ nguyên mẫu ở Speaking/Writing.",
  },
  {
    code: 'TENSE-PRES-PERF-SINCE',
    bossFamily: 'TENSE_SVA',
    titleVi: 'Nhầm Hiện tại đơn thay Hiện tại hoàn thành với since/recently',
    ruleVi: 'Hành động bắt đầu trong quá khứ kéo dài tới hiện tại phải dùng Hiện tại hoàn thành.',
    confusableWith: ['TENSE-PAST-NARRATIVE', 'PREP-IN-TIME-PERIOD'],
    severity: 'high',
    l1TransferNoteVi: "Viết 'since 2010, emissions increase' thay vì 'have increased'.",
  },
  {
    code: 'TENSE-TASK1-PAST',
    bossFamily: 'TENSE_SVA',
    titleVi: 'Trộn lẫn thì hiện tại và quá khứ trong biểu đồ Task 1',
    ruleVi: 'Biểu đồ có mốc năm quá khứ (1990–2020) phải chia nhất quán Quá khứ đơn toàn bài.',
    confusableWith: ['TENSE-PAST-NARRATIVE', 'SVA-NUMBER-OF'],
    severity: 'high',
    l1TransferNoteVi: 'Đoạn mở dùng quá khứ nhưng thân bài Task 1 lại nhảy về hiện tại.',
  },
  {
    code: 'TENSE-COND-2',
    bossFamily: 'TENSE_SVA',
    titleVi: 'Sai cặp thì câu điều kiện giả định loại 2',
    ruleVi: "Câu điều kiện giả định hiện tại dùng 'If + V2/were, S + would + V nguyên mẫu'.",
    confusableWith: ['TENSE-PAST-NARRATIVE', 'TENSE-PASSIVE-PART'],
    severity: 'medium',
    l1TransferNoteVi: "Hay viết 'If governments will invest...' trong Task 2 và Speaking Part 3.",
  },
  {
    code: 'TENSE-PASSIVE-PART',
    bossFamily: 'TENSE_SVA',
    titleVi: "Quên 'be' hoặc chia sai V3 trong câu bị động",
    ruleVi: "Câu bị động bắt buộc đủ 'be + V3/ed'; không dùng chủ động cho vật chịu tác động.",
    confusableWith: ['MORPH-ED-ING-ADJ', 'TENSE-PAST-NARRATIVE'],
    severity: 'high',
    l1TransferNoteVi: "Viết 'Plastic bottles collect and recycle' trong Task 1 Process.",
  },
  {
    code: 'SVA-NUMBER-OF',
    bossFamily: 'TENSE_SVA',
    titleVi: "Nhầm hòa hợp 'The number of' vs 'A number of'",
    ruleVi: "'The number of + N số nhiều' đi động từ số ít; 'A number of' đi số nhiều.",
    confusableWith: ['SVA-PREPOSITION-TRAP', 'SVA-THERE-ARE'],
    severity: 'high',
    l1TransferNoteVi: 'Thấy danh từ số nhiều ngay trước động từ nên chia số nhiều sai.',
  },
  {
    code: 'SVA-GERUND-SUBJ',
    bossFamily: 'TENSE_SVA',
    titleVi: 'Chia sai động từ sau chủ ngữ danh động từ V-ing',
    ruleVi: 'Cụm danh động từ làm chủ ngữ (Studying abroad...) luôn đi với động từ số ít.',
    confusableWith: ['SVA-PREPOSITION-TRAP', 'SYN-FRAGMENT-SUBORD'],
    severity: 'high',
    l1TransferNoteVi: 'Nhìn danh từ số nhiều nằm trong cụm V-ing rồi chia động từ số nhiều.',
  },
  {
    code: 'SVA-PREPOSITION-TRAP',
    bossFamily: 'TENSE_SVA',
    titleVi: 'Chia động từ theo danh từ sau giới từ thay vì chủ ngữ chính',
    ruleVi: 'Tìm danh từ chủ ngữ chính trước cụm giới từ (of/in/with) để chia động từ chuẩn.',
    confusableWith: ['SVA-NUMBER-OF', 'SVA-GERUND-SUBJ'],
    severity: 'high',
    l1TransferNoteVi: 'Bẫy phổ biến nhất ở câu học thuật dài có nhiều cụm giới từ nối nhau.',
  },
  {
    code: 'SVA-EACH-EVERY',
    bossFamily: 'TENSE_SVA',
    titleVi: 'Chia số nhiều sau each / every / neither / one of',
    ruleVi: "Each, every, neither và 'one of the + Ns' luôn đi cùng động từ chia số ít.",
    confusableWith: ['SVA-NUMBER-OF', 'MORPH-PLURAL-IRREG'],
    severity: 'medium',
    l1TransferNoteVi: 'Nghĩa bao hàm nhiều đối tượng khiến người viết chia động từ số nhiều.',
  },
  {
    code: 'SVA-THERE-ARE',
    bossFamily: 'TENSE_SVA',
    titleVi: "Chia sai 'There is / There are' theo danh từ phía sau",
    ruleVi: "Chia động từ sau 'There' theo danh từ thật đứng ngay sau nó (số ít hay nhiều).",
    confusableWith: ['SYN-EXISTENTIAL-HAVE', 'SVA-NUMBER-OF'],
    severity: 'medium',
    l1TransferNoteVi: "Thói quen nói nhanh 'There is many reasons' ở Speaking và Writing.",
  },

  // ---- PREP_COL (Cú Giới Từ · 10 codes) ----
  {
    code: 'PREP-DISCUSS-TRANS',
    bossFamily: 'PREP_COL',
    titleVi: 'Thừa giới từ sau ngoại động từ (discuss/emphasise/enter)',
    ruleVi: 'Ngoại động từ discuss, emphasise, address, affect, reach đi thẳng tân ngữ, không thêm giới từ.',
    confusableWith: ['PREP-IMPACT-ON', 'PREP-DEPEND-ON'],
    severity: 'high',
    l1TransferNoteVi: "Dịch từng chữ từ tiếng Việt 'thảo luận về' -> 'discuss about'.",
  },
  {
    code: 'PREP-DEPEND-ON',
    bossFamily: 'PREP_COL',
    titleVi: 'Thiếu hoặc sai giới từ cố định sau động từ',
    ruleVi: 'Nhớ giới từ bắt buộc: depend on, rely on, consist of, contribute to, suffer from.',
    confusableWith: ['PREP-DISCUSS-TRANS', 'PREP-DEMAND-FOR'],
    severity: 'high',
    l1TransferNoteVi: "Dùng sai giới từ kiểu 'depend in', 'contribute for', 'suffer with'.",
  },
  {
    code: 'PREP-IMPACT-ON',
    bossFamily: 'PREP_COL',
    titleVi: 'Nhầm giới từ giữa động từ và danh từ (affect vs effect on)',
    ruleVi: "Động từ affect/influence không cần giới từ; danh từ impact/effect/influence đi với 'on'.",
    confusableWith: ['PREP-DISCUSS-TRANS', 'MORPH-NOUN-VERB-CONF'],
    severity: 'high',
    l1TransferNoteVi: "Dễ lẫn 'affect on' hoặc quên 'on' sau 'have a major impact'.",
  },
  {
    code: 'PREP-INCREASE-BY-TO',
    bossFamily: 'PREP_COL',
    titleVi: 'Nhầm giới từ số liệu Task 1 (by / to / of / at)',
    ruleVi: "Dùng 'by' cho mức chênh lệch, 'to' cho mốc đích, 'of' sau danh từ tăng/giảm.",
    confusableWith: ['TENSE-TASK1-PAST', 'PREP-IN-TIME-PERIOD'],
    severity: 'high',
    l1TransferNoteVi: "Viết 'increased to 20%' khi ý là tăng thêm 20 điểm phần trăm.",
  },
  {
    code: 'PREP-DEMAND-FOR',
    bossFamily: 'PREP_COL',
    titleVi: 'Sai giới từ đi sau danh từ học thuật',
    ruleVi: 'Danh từ học thuật đi cặp cố định: demand for, solution to, access to, reason for.',
    confusableWith: ['PREP-DEPEND-ON', 'PREP-IMPACT-ON'],
    severity: 'medium',
    l1TransferNoteVi: "Dịch 'giải pháp cho' -> 'solution of' thay vì 'solution to'.",
  },
  {
    code: 'PREP-IN-TIME-PERIOD',
    bossFamily: 'PREP_COL',
    titleVi: 'Sai giới từ thời gian (in/on/at/during/over/between)',
    ruleVi: "Dùng 'between X and Y', 'from X to Y', 'over the period', 'in + năm/tháng'.",
    confusableWith: ['PREP-INCREASE-BY-TO', 'TENSE-PRES-PERF-SINCE'],
    severity: 'medium',
    l1TransferNoteVi: "Hay ghép nhầm 'between 2000 to 2020' thay vì 'between 2000 and 2020'.",
  },
  {
    code: 'COL-MAKE-DO',
    bossFamily: 'PREP_COL',
    titleVi: 'Nhầm collocation cơ bản make / do / take / pay',
    ruleVi: 'Nhớ cặp chuẩn: do research, make progress, take measures, pay attention, pose a threat.',
    confusableWith: ['COL-SOLVE-ADDRESS', 'COL-BIG-HEAVY'],
    severity: 'high',
    l1TransferNoteVi: "Dịch 'làm nghiên cứu / tạo ra biện pháp' gây sai động từ gốc.",
  },
  {
    code: 'COL-BIG-HEAVY',
    bossFamily: 'PREP_COL',
    titleVi: 'Dùng tính từ phổ thông sai sắc thái collocation',
    ruleVi: 'Thay big/strong/high sai cặp bằng heavy traffic, acute shortage, strong evidence, steep rise.',
    confusableWith: ['AWK-VERY-CLICHE', 'COL-MAKE-DO'],
    severity: 'medium',
    l1TransferNoteVi: "Dịch 'giao thông lớn / mưa to' -> 'big traffic', 'big rain'.",
  },
  {
    code: 'COL-SOLVE-ADDRESS',
    bossFamily: 'PREP_COL',
    titleVi: 'Ghép sai động từ với danh từ vấn đề/tri thức',
    ruleVi: 'Dùng acquire/gain knowledge, tackle/address problems, bridge the gap, curb emissions.',
    confusableWith: ['COL-MAKE-DO', 'COL-RAISE-ARISE'],
    severity: 'medium',
    l1TransferNoteVi: "Dịch 'học kiến thức' -> 'learn knowledge' hoặc 'open horizon'.",
  },
  {
    code: 'COL-RAISE-ARISE',
    bossFamily: 'PREP_COL',
    titleVi: 'Nhầm cặp động từ gần dạng (raise/rise, lie/lay, economic/economical)',
    ruleVi: 'Phân biệt ngoại động từ raise (tăng cái gì) với nội động từ rise (tự tăng lên).',
    confusableWith: ['MORPH-NOUN-VERB-CONF', 'COL-SOLVE-ADDRESS'],
    severity: 'high',
    l1TransferNoteVi: "Viết 'prices raised sharply' hoặc 'emissions were risen' trong Task 1.",
  },

  // ---- MORPH (Nhím Số Nhiều · 10 codes) ----
  {
    code: 'MORPH-ED-ING-ADJ',
    bossFamily: 'MORPH',
    titleVi: 'Nhầm tính từ đuôi -ed và -ing',
    ruleVi: 'Tính từ -ed mô tả cảm xúc người trải nghiệm; -ing mô tả bản chất gây cảm xúc.',
    confusableWith: ['TENSE-PASSIVE-PART', 'MORPH-SUFFIX-DERIV'],
    severity: 'high',
    l1TransferNoteVi: "Viết 'students feel boring' hoặc 'an interested policy'.",
  },
  {
    code: 'MORPH-NOUN-VERB-CONF',
    bossFamily: 'MORPH',
    titleVi: 'Nhầm từ loại Danh từ – Động từ – Tính từ',
    ruleVi: 'Kiểm tra đúng vị trí cú pháp: sau to/modal cần động từ; sau mạo từ cần danh từ.',
    confusableWith: ['MORPH-ADV-MOD-VERB', 'PREP-IMPACT-ON'],
    severity: 'high',
    l1TransferNoteVi: "Lẫn 'success/succeed', 'economy/economic', 'benefit/beneficial', 'different/difference'.",
  },
  {
    code: 'MORPH-ADV-MOD-VERB',
    bossFamily: 'MORPH',
    titleVi: 'Dùng tính từ thay trạng từ để bổ nghĩa động từ',
    ruleVi: 'Dùng trạng từ (-ly) để bổ nghĩa động từ hành động hoặc tính từ (rose sharply).',
    confusableWith: ['MORPH-NOUN-VERB-CONF', 'MORPH-SUFFIX-DERIV'],
    severity: 'high',
    l1TransferNoteVi: "Viết 'grew rapid', 'perform good', 'increased significant' trong Task 1/2.",
  },
  {
    code: 'MORPH-PLURAL-IRREG',
    bossFamily: 'MORPH',
    titleVi: 'Quên số nhiều hoặc chia sai danh từ bất quy tắc',
    ruleVi: 'Sau many/several/these dùng danh từ số nhiều; nhớ dạng bất quy tắc children, people, data.',
    confusableWith: ['MORPH-UNCOUNT-S', 'SVA-EACH-EVERY'],
    severity: 'high',
    l1TransferNoteVi: "Tiếng Việt không biến đổi hình thái danh từ nên hay quên '-s'.",
  },
  {
    code: 'MORPH-UNCOUNT-S',
    bossFamily: 'MORPH',
    titleVi: 'Thêm -s sai vào danh từ không đếm được',
    ruleVi: 'Không thêm -s vào information, advice, equipment, research, traffic, pollution, knowledge, furniture.',
    confusableWith: ['ART-ZERO-UNCOUNT', 'MORPH-PLURAL-IRREG'],
    severity: 'high',
    l1TransferNoteVi: "Viết 'researches', 'informations', 'equipments', 'advices' trong Task 2.",
  },
  {
    code: 'MORPH-PARALLEL-FORM',
    bossFamily: 'MORPH',
    titleVi: 'Gãy cấu trúc song song trong chuỗi liệt kê',
    ruleVi: 'Các vế nối bằng and/or/both...and phải đồng nhất từ loại hoặc dạng động từ.',
    confusableWith: ['MORPH-NOUN-VERB-CONF', 'SYN-FRAGMENT-SUBORD'],
    severity: 'medium',
    l1TransferNoteVi: "Viết 'improves health, saving time and lower costs' lệch dạng.",
  },
  {
    code: 'MORPH-HYPHEN-COMPOUND',
    bossFamily: 'MORPH',
    titleVi: 'Sai dạng tính từ ghép có số đứng trước danh từ',
    ruleVi: 'Tính từ ghép trước danh từ luôn giữ số ít và có gạch nối (a five-year plan).',
    confusableWith: ['MORPH-PLURAL-IRREG', 'MORPH-COMPARATIVE-DOUBLE'],
    severity: 'low',
    l1TransferNoteVi: "Viết 'a ten-years-old child' hoặc 'a 20-minutes walk'.",
  },
  {
    code: 'MORPH-COMPARATIVE-DOUBLE',
    bossFamily: 'MORPH',
    titleVi: 'So sánh kép sai chuẩn (more better / most easiest)',
    ruleVi: 'Không ghép more/most với tính từ đã có đuôi -er/-est (viết much better, far easier).',
    confusableWith: ['ART-SUPERLATIVE', 'MORPH-SUFFIX-DERIV'],
    severity: 'medium',
    l1TransferNoteVi: "Hay dùng 'more easier', 'more cheaper' khi nói nhanh.",
  },
  {
    code: 'MORPH-PREFIX-NEG',
    bossFamily: 'MORPH',
    titleVi: 'Sai tiền tố phủ định học thuật (un-/in-/im-/ir-/il-)',
    ruleVi: 'Dùng đúng tiền tố phủ định: illegal, irresponsible, impractical, inefficient, unacceptable.',
    confusableWith: ['MORPH-SUFFIX-DERIV', 'ART-A-VS-AN'],
    severity: 'low',
    l1TransferNoteVi: "Viết 'unpossible', 'inresponsible', 'unlegal'.",
  },
  {
    code: 'MORPH-SUFFIX-DERIV',
    bossFamily: 'MORPH',
    titleVi: 'Sai hậu tố phái sinh học thuật (-tion/-ment/-ity/-al)',
    ruleVi: 'Chọn đúng dạng từ phái sinh chuẩn từ điển thay vì tự ghép hậu tố theo cảm tính.',
    confusableWith: ['MORPH-NOUN-VERB-CONF', 'MORPH-PREFIX-NEG'],
    severity: 'medium',
    l1TransferNoteVi: "Tự tạo từ sai kiểu 'modernisate', 'pollutement', 'affordabilityness'.",
  },

  // ---- SYN_AWK (Rùa Mệnh Đề · 10 codes) ----
  {
    code: 'SYN-COMMA-SPLICE',
    bossFamily: 'SYN_AWK',
    titleVi: 'Lỗi nối hai mệnh đề độc lập bằng dấu phẩy (Comma Splice)',
    ruleVi: 'Không nối hai câu hoàn chỉnh chỉ bằng dấu phẩy; hãy dùng chấm, chấm phẩy hoặc liên từ.',
    confusableWith: ['SYN-FRAGMENT-SUBORD', 'SYN-ALTHOUGH-BUT'],
    severity: 'high',
    l1TransferNoteVi: 'Tiếng Việt cho phép nối nhiều mệnh đề bằng dấu phẩy liên tiếp.',
  },
  {
    code: 'SYN-ALTHOUGH-BUT',
    bossFamily: 'SYN_AWK',
    titleVi: "Dùng thừa cả 'Although/Despite' lẫn 'but'",
    ruleVi: 'Một câu chỉ dùng Although/Though HOẶC but, tuyệt đối không dùng cả hai cùng lúc.',
    confusableWith: ['SYN-BECAUSE-SO', 'SYN-COMMA-SPLICE'],
    severity: 'high',
    l1TransferNoteVi: "Dịch thẳng cấu trúc 'Tuy... nhưng...' của tiếng Việt.",
  },
  {
    code: 'SYN-BECAUSE-SO',
    bossFamily: 'SYN_AWK',
    titleVi: "Dùng thừa cả 'Because/Since' lẫn 'so'",
    ruleVi: 'Một câu chỉ dùng Because/Since HOẶC so, không lặp cả hai liên từ nhân quả.',
    confusableWith: ['SYN-ALTHOUGH-BUT', 'SYN-COMMA-SPLICE'],
    severity: 'high',
    l1TransferNoteVi: "Dịch thẳng cấu trúc 'Bởi vì... cho nên...' của tiếng Việt.",
  },
  {
    code: 'SYN-FRAGMENT-SUBORD',
    bossFamily: 'SYN_AWK',
    titleVi: 'Câu cụt thiếu mệnh đề chính hoặc thiếu động từ chia thì',
    ruleVi: 'Mệnh đề bắt đầu bằng Because/Which/Although phải gắn với một mệnh đề chính có động từ chia.',
    confusableWith: ['SYN-COMMA-SPLICE', 'SYN-DANGLING-PART'],
    severity: 'high',
    l1TransferNoteVi: "Tách mệnh đề 'Which causes...' thành câu độc lập sau dấu chấm.",
  },
  {
    code: 'SYN-DANGLING-PART',
    bossFamily: 'SYN_AWK',
    titleVi: 'Mệnh đề phân từ treo lệch chủ ngữ',
    ruleVi: 'Chủ ngữ đứng ngay sau dấu phẩy phải là đối tượng thật sự thực hiện hành động V-ing/V-ed.',
    confusableWith: ['SYN-FRAGMENT-SUBORD', 'TENSE-PASSIVE-PART'],
    severity: 'medium',
    l1TransferNoteVi: "Viết 'Walking to school, the rain started' sai chủ thể hành động.",
  },
  {
    code: 'SYN-REL-CLAUSE-REPEAT',
    bossFamily: 'SYN_AWK',
    titleVi: 'Lặp đại từ tân ngữ thừa trong mệnh đề quan hệ',
    ruleVi: 'Đã dùng which/that/who thay thế tân ngữ thì bỏ it/them thừa ở cuối mệnh đề quan hệ.',
    confusableWith: ['SYN-FRAGMENT-SUBORD', 'SYN-INDIRECT-Q-ORDER'],
    severity: 'medium',
    l1TransferNoteVi: "Viết 'the policy that governments introduced it' theo tư duy tiếng Việt.",
  },
  {
    code: 'SYN-INDIRECT-Q-ORDER',
    bossFamily: 'SYN_AWK',
    titleVi: 'Đảo trợ động từ sai trong câu hỏi gián tiếp',
    ruleVi: 'Mệnh đề câu hỏi gián tiếp (what/how/why nằm trong câu) giữ trật tự S + V bình thường.',
    confusableWith: ['SYN-REL-CLAUSE-REPEAT', 'SYN-FRAGMENT-SUBORD'],
    severity: 'medium',
    l1TransferNoteVi: "Viết 'I wonder how can cities solve this' thay vì 'how cities can solve'.",
  },
  {
    code: 'SYN-EXISTENTIAL-HAVE',
    bossFamily: 'SYN_AWK',
    titleVi: "Dùng 'Have/Has' thay cho 'There is/There are'",
    ruleVi: "Diễn tả sự tồn tại phải dùng 'There is / There are', không viết 'In cities have...'.",
    confusableWith: ['SVA-THERE-ARE', 'SYN-COMMA-SPLICE'],
    severity: 'high',
    l1TransferNoteVi: "Dịch nguyên văn 'Ở thành phố có nhiều xe' -> 'In the city has many cars'.",
  },
  {
    code: 'AWK-VERY-CLICHE',
    bossFamily: 'SYN_AWK',
    titleVi: 'Sáo rỗng văn mẫu hoặc thân mật quá mức trong Writing',
    ruleVi: "Loại bỏ 'nowadays/in this day and age/every coin has two sides/a lot of' khỏi Task 2.",
    confusableWith: ['COL-BIG-HEAVY', 'AWK-REDUNDANT-PAIR'],
    severity: 'medium',
    l1TransferNoteVi: 'Học thuộc cụm mở bài sáo rỗng làm tụt điểm Lexical Resource.',
  },
  {
    code: 'AWK-REDUNDANT-PAIR',
    bossFamily: 'SYN_AWK',
    titleVi: 'Diễn đạt lặp nghĩa thừa từ (return back, more superior)',
    ruleVi: 'Cắt từ lặp nghĩa thừa: return (bỏ back), reason is that (bỏ because), discuss (bỏ about).',
    confusableWith: ['AWK-VERY-CLICHE', 'PREP-DISCUSS-TRANS'],
    severity: 'medium',
    l1TransferNoteVi: 'Lặp từ thừa làm câu nặng nề và kém súc tích ở Band 7+.',
  },
] as const;

export const ERROR_BOSS_BY_CODE: Readonly<Record<string, ErrorBossTaxonomyItem>> = Object.fromEntries(
  ERROR_BOSS_TAXONOMY.map((item) => [item.code, item]),
);

export function isValidErrorBossCode(code: string): boolean {
  return Object.prototype.hasOwnProperty.call(ERROR_BOSS_BY_CODE, code);
}

export function getTaxonomyItem(code: string): ErrorBossTaxonomyItem | undefined {
  return ERROR_BOSS_BY_CODE[code];
}

export function getBossFamilyForCode(code: string): BossFamilyId | null {
  const exact = ERROR_BOSS_BY_CODE[code];
  if (exact) return exact.bossFamily;
  for (const meta of Object.values(BOSS_FAMILIES)) {
    if (meta.codePrefixes.some((p) => code.startsWith(p))) {
      return meta.id;
    }
  }
  return null;
}

export function getTaxonomyByFamily(family: BossFamilyId): ErrorBossTaxonomyItem[] {
  return ERROR_BOSS_TAXONOMY.filter((item) => item.bossFamily === family);
}
