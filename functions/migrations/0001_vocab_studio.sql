-- 0001_vocab_studio.sql — 6 bảng chuẩn cho IceElse Vocab Studio (D1 SQLite)

CREATE TABLE IF NOT EXISTS personal_vocab (
  id TEXT PRIMARY KEY,
  lemma TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'inbox',
  updated_at INTEGER NOT NULL,
  server_seq INTEGER NOT NULL,
  deleted_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_personal_vocab_seq ON personal_vocab(server_seq);
CREATE INDEX IF NOT EXISTS idx_personal_vocab_lemma ON personal_vocab(lemma);

CREATE TABLE IF NOT EXISTS srs_cards_sync (
  card_id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  reps INTEGER NOT NULL DEFAULT 0,
  last_review INTEGER,
  updated_at INTEGER NOT NULL,
  server_seq INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_srs_cards_sync_seq ON srs_cards_sync(server_seq);
CREATE INDEX IF NOT EXISTS idx_srs_cards_sync_item ON srs_cards_sync(item_id);

-- CẤM lưu `disambiguation` theo câu trong `dict_cache` (C-VS-02)!
CREATE TABLE IF NOT EXISTS dict_cache (
  lemma TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

-- Bảng riêng cho kết quả phân giải ngữ cảnh theo từng câu (C-VS-02)
CREATE TABLE IF NOT EXISTS context_cache (
  lemma TEXT NOT NULL,
  sentence_hash TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  PRIMARY KEY (lemma, sentence_hash)
);

CREATE TABLE IF NOT EXISTS daily_quotas (
  day_key TEXT PRIMARY KEY,
  ai_enrich_count INTEGER NOT NULL DEFAULT 0,
  ai_image_count INTEGER NOT NULL DEFAULT 0
);

-- Bộ đếm đơn điệu chống mất bản ghi do lệch đồng hồ PC <-> iPhone (BV-15)
CREATE TABLE IF NOT EXISTS sync_seq_counter (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  seq INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO sync_seq_counter (id, seq) VALUES (1, 0);
