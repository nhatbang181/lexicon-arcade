/**
 * Hợp đồng kiểu dữ liệu khóa tại Cổng GV0 cho phân hệ IceElse Vocab Studio & Chrome Clipper.
 * Mọi module trong `src/core/vocab/`, `src/features/vocab/`, `functions/api/` và `extensions/iceelse-clipper/`
 * phải tuân thủ đúng cấu trúc này (xem `docs/dieu-phoi-iceelse-v4/01-SPEC-CHI-TIET-VOCAB-STUDIO.md` §1).
 */

export type VocabSenseSource = 'vault' | 'dict' | 'ctx_fallback';
export type VocabRecordStatus = 'inbox' | 'active' | 'snoozed' | 'archived';
export type VocabEnrichStatus = 'pending' | 'ready' | 'partial' | 'failed';
export type VocabCaptureOrigin =
  | 'extension_quick'
  | 'extension_popup'
  | 'extension_sidepanel'
  | 'web_ctrl_k'
  | 'n4_garden'
  | 'bulk_import';
export type VocabLookupProvider =
  | 'cache'
  | 'vault'
  | 'workers_ai'
  | 'groq'
  | 'gemini'
  | 'google_dict'
  | 'chrome_translator';
export type VocabGymModeId =
  | 'audio_walk'
  | 'speed_60s'
  | 'collocation'
  | 'contrastive'
  | 'word_family'
  | 'story_weaver';

export type VocabPos = 'n' | 'v' | 'adj' | 'adv' | 'phr' | 'idiom' | 'prep' | 'other';

export interface VocabSenseOption {
  /** Nguồn băm xác định: "vault:<id>" | "dict:<lemma>:<pos>:<primaryTerm>" | "ctx:<normSentence>" */
  senseKey: string;
  /** 6 ký tự hex tính tất định bằng FNV-1a 64-bit đồng bộ (`backup.ts:213`) */
  senseHash6: string;
  senseSource: VocabSenseSource;
  pos: VocabPos;
  /** Nghĩa tiếng Việt ngắn gọn <= 8 từ */
  meaningVi: string;
  /** Nhãn ngữ cảnh ngắn (vd "Chính sách / Hậu quả") */
  contextTagVi: string;
  definitionEn: string;
  exampleEn: string;
  exampleVi?: string;
  register?: 'formal' | 'neutral' | 'informal';
  collocations?: string[];
  concreteness: 'concrete' | 'abstract';
}

export interface ContextualLookupRequest {
  term: string;
  /** Tối đa 300 ký tự — 1 câu duy nhất chứa từ */
  sourceSentence?: string;
  sourceUrl?: string;
  sourceTitle?: string;
  /** Danh sách nghĩa Pha 1 dựng sẵn từ client (Vault/gtx) nếu có */
  clientSenses?: VocabSenseOption[];
  /** Tùy chọn chỉ dùng khi chạy cổng `npm run qa:vocab-acc` để đo từng provider */
  forceProvider?: 'workers_ai' | 'groq' | 'gemini';
}

export interface ContextualLookupDisambiguation {
  mode: 'matched_context' | 'ambiguous_multi' | 'no_context';
  confidence: 'high' | 'medium' | 'low';
  /** Cấm LLM tự bịa nghĩa: chỉ trả index trong `senses[]` của Pha 1 hoặc `null` */
  matchedSenseIndex: number | null;
  whyInContextVi?: string;
}

export interface ContextualLookupResponse {
  term: string;
  lemma: string;
  /** Ưu tiên hiển thị #1 trên toàn app & extension */
  ipaUs?: string;
  ipaUk?: string;
  /** Đường dẫn proxy cùng origin `/api/vocab/media/...` hoặc `/vault/...` */
  audioUsUrl?: string;
  audioUkUrl?: string;
  cefr?: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  wordFamily?: Array<{ form: string; pos: string }>;
  etymologyVi?: string;
  synonyms?: string[];
  sourceSentenceVi?: string;
  disambiguation: ContextualLookupDisambiguation;
  /** Luôn giữ nguyên kho nghĩa từ điển Pha 1 để UI hiện song song (C-VS-13) */
  senses: VocabSenseOption[];
  providerUsed: VocabLookupProvider;
}

export interface PersonalVocabRecord {
  /** Khóa chính thống nhất: `pvocab:<lemmaSlug>_<senseHash6>` */
  id: string;
  term: string;
  lemma: string;
  senseKey: string;
  senseSource: VocabSenseSource;
  pos: string[];
  cefr?: string;
  ipaUs?: string;
  ipaUk?: string;
  meaningVi: string;
  contextTagVi?: string;
  definitionEn?: string;
  whyInContextVi?: string;
  noteVi?: string;
  mnemonicVi?: string;
  etymologyVi?: string;
  confusables?: string[];
  collocations?: string[];
  wordFamily?: Array<{ form: string; pos: string }>;
  synonyms?: string[];
  concreteness?: 'concrete' | 'abstract';
  sourceSentence?: string;
  sourceSentenceVi?: string;
  sourceUrl?: string;
  sourceTitle?: string;
  extraExamples?: Array<{ en: string; vi?: string }>;
  audioUsUrl?: string;
  audioUkUrl?: string;
  imageUrl?: string;
  imageAttribution?: string;
  tags: string[];
  collection?: string;
  priorityOutput?: boolean;
  status: VocabRecordStatus;
  enrichStatus: VocabEnrichStatus;
  enrichSource?: VocabLookupProvider;
  rescueCount: number;
  /** Số lần tiếp xúc thụ động (Audio Walk / Speed 60s — không ghi FSRS) */
  exposures: number;
  usedInOutputCount: number;
  /** Số lần tra/gặp lại từ (tăng lên sẽ đẩy từ lên đầu Hộp chờ) */
  encounterCount: number;
  captureOrigin: VocabCaptureOrigin;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number | null;
}

export interface CapturePayload {
  /** UUID client-side chống trùng khi retry Offline Queue */
  clientId: string;
  term: string;
  lemma?: string;
  selectedSenses: VocabSenseOption[];
  sourceSentence?: string;
  sourceSentenceVi?: string;
  sourceUrl?: string;
  sourceTitle?: string;
  ipaUs?: string;
  ipaUk?: string;
  audioUsUrl?: string;
  audioUkUrl?: string;
  captureOrigin: VocabCaptureOrigin;
  /** false = vào Hộp chờ (`Lưu lại`); true = vào Active qua van tải (`Học luôn`) */
  learnImmediately?: boolean;
  tags?: string[];
}

export interface VocabSyncCardUpsert {
  cardId: string;
  itemId: string;
  payload: Record<string, unknown>;
  reps: number;
  lastReview?: number | null;
  updatedAt: number;
}

export interface VocabSyncRequest {
  sinceSeq: number;
  vocabUpserts: PersonalVocabRecord[];
  cardUpserts: VocabSyncCardUpsert[];
}

export interface VocabSyncResponse {
  latestSeq: number;
  vocabChanges: Array<{ record: PersonalVocabRecord; serverSeq: number }>;
  cardChanges: Array<{
    cardId: string;
    itemId: string;
    payload: Record<string, unknown>;
    serverSeq: number;
  }>;
}

export interface VocabGoldenItem {
  id: string;
  term: string;
  lemma: string;
  sourceSentence: string;
  expectedPos: string;
  expectedMeaningKeywordsVi: string[];
  expectedSenseTagEn: string;
  allowAmbiguous?: boolean;
}
