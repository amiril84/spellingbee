-- Spelling Bee Coach schema v1
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'learner' CHECK (role IN ('learner','admin')),
  invite_id TEXT,
  prefs TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER
);

CREATE TABLE invites (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  max_uses INTEGER NOT NULL DEFAULT 1,
  used_count INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER,
  disabled INTEGER NOT NULL DEFAULT 0,
  created_by TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE otp_codes (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('register','login','delete')),
  code_hash TEXT NOT NULL,
  invite_id TEXT,
  pending_name TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL,
  consumed_at INTEGER,
  ip_hash TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_otp_email ON otp_codes(email, created_at);
CREATE INDEX idx_otp_ip ON otp_codes(ip_hash, created_at);

CREATE TABLE auth_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  user_agent TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  last_used_at INTEGER NOT NULL
);
CREATE INDEX idx_auth_user ON auth_sessions(user_id);

CREATE TABLE practice_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('study','exam')),
  method TEXT NOT NULL CHECK (method IN ('speak','type')),
  source TEXT NOT NULL DEFAULT 'all',
  level TEXT NOT NULL DEFAULT 'all',
  word_ids TEXT NOT NULL,
  total INTEGER NOT NULL,
  current_index INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','ended_early')),
  correct INTEGER NOT NULL DEFAULT 0,
  scored INTEGER NOT NULL DEFAULT 0,
  device TEXT,
  started_at INTEGER NOT NULL,
  finished_at INTEGER
);
CREATE INDEX idx_ps_user ON practice_sessions(user_id, started_at DESC);

CREATE TABLE attempts (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES practice_sessions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  idx INTEGER NOT NULL,
  word_id TEXT NOT NULL,
  method TEXT NOT NULL,
  listens_used INTEGER NOT NULL DEFAULT 0,
  definition_plays INTEGER NOT NULL DEFAULT 0,
  retry_count INTEGER NOT NULL DEFAULT 0,
  answer_ms INTEGER,
  typed_text TEXT,
  transcript TEXT,
  letters TEXT,
  verdict TEXT NOT NULL DEFAULT 'pending' CHECK (verdict IN ('pending','correct','incorrect','unclear','no_answer','not_scored')),
  said_word_start INTEGER,
  said_word_end INTEGER,
  self_correction INTEGER,
  feedback TEXT,
  misheard_reported INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  scored_at INTEGER,
  UNIQUE (session_id, idx)
);
CREATE INDEX idx_att_user ON attempts(user_id, created_at);

CREATE TABLE word_stats (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  word_id TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  correct INTEGER NOT NULL DEFAULT 0,
  wrong INTEGER NOT NULL DEFAULT 0,
  streak INTEGER NOT NULL DEFAULT 0,
  in_tricky INTEGER NOT NULL DEFAULT 0,
  last_result TEXT,
  last_seen_at INTEGER,
  PRIMARY KEY (user_id, word_id)
);

CREATE TABLE feedback (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  session_id TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('session_rating','bug','idea','other')),
  rating INTEGER,
  comment TEXT,
  page TEXT,
  device TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE ai_calls (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  attempt_id TEXT,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  status TEXT NOT NULL,
  latency_ms INTEGER,
  input_tokens INTEGER,
  output_tokens INTEGER,
  error TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_ai_user ON ai_calls(user_id, created_at);
