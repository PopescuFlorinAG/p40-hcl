CREATE TABLE IF NOT EXISTS resolutions (
  id SERIAL PRIMARY KEY,
  number INTEGER NOT NULL,
  year INTEGER NOT NULL,
  adopted_at DATE NOT NULL,
  title TEXT NOT NULL,
  initiator TEXT,
  source_url TEXT,
  pdf_sha256 TEXT,
  raw_text TEXT NOT NULL DEFAULT '',
  ocr_quality_score NUMERIC(4, 3),
  search_tsv TSVECTOR GENERATED ALWAYS AS (
    to_tsvector('romanian', coalesce(title, '') || ' ' || coalesce(raw_text, ''))
  ) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (number, year)
);

CREATE INDEX IF NOT EXISTS idx_resolutions_search_tsv
  ON resolutions USING GIN (search_tsv);

CREATE INDEX IF NOT EXISTS idx_resolutions_year_number
  ON resolutions (year, number);

CREATE TABLE IF NOT EXISTS topics (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS resolution_topics (
  resolution_id INTEGER NOT NULL REFERENCES resolutions(id) ON DELETE CASCADE,
  topic_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  confidence NUMERIC(4, 3) NOT NULL DEFAULT 1.0,
  confirmed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  PRIMARY KEY (resolution_id, topic_id)
);

CREATE TABLE IF NOT EXISTS resolution_links (
  id SERIAL PRIMARY KEY,
  source_resolution_id INTEGER NOT NULL REFERENCES resolutions(id) ON DELETE CASCADE,
  target_resolution_id INTEGER REFERENCES resolutions(id) ON DELETE SET NULL,
  raw_reference TEXT NOT NULL,
  target_number INTEGER NOT NULL,
  target_year INTEGER,
  relation_type TEXT NOT NULL CHECK (relation_type IN ('modifies', 'repeals', 'amends')),
  resolution_status TEXT NOT NULL CHECK (
    resolution_status IN ('auto_resolved', 'ambiguous', 'confirmed', 'rejected')
  ),
  confidence NUMERIC(4, 3) NOT NULL DEFAULT 0.0,
  uncertainty_reason TEXT,
  confirmed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_resolution_links_target
  ON resolution_links (target_resolution_id);

CREATE INDEX IF NOT EXISTS idx_resolution_links_status
  ON resolution_links (resolution_status);

CREATE TABLE IF NOT EXISTS council_meetings (
  id SERIAL PRIMARY KEY,
  meeting_date DATE NOT NULL UNIQUE,
  title TEXT NOT NULL,
  source_file TEXT,
  pdf_sha256 TEXT,
  raw_text TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS meeting_votes (
  id SERIAL PRIMARY KEY,
  meeting_id INTEGER NOT NULL REFERENCES council_meetings(id) ON DELETE CASCADE,
  resolution_id INTEGER REFERENCES resolutions(id) ON DELETE SET NULL,
  councilor_name TEXT,
  vote_value TEXT NOT NULL CHECK (vote_value IN ('for', 'against', 'abstain', 'undetermined')),
  raw_excerpt TEXT NOT NULL,
  extraction_status TEXT NOT NULL CHECK (
    extraction_status IN ('extracted', 'undetermined', 'confirmed')
  ),
  confirmed_by INTEGER REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic_id INTEGER REFERENCES topics(id) ON DELETE CASCADE,
  keyword TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ingestion_jobs (
  id SERIAL PRIMARY KEY,
  job_type TEXT NOT NULL CHECK (job_type IN ('crawl', 'extract_text', 'classify', 'index')),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'done', 'failed', 'poisoned')),
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  last_error TEXT,
  poisoned_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
