CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE OR REPLACE FUNCTION immutable_unaccent(text)
RETURNS text
LANGUAGE sql
IMMUTABLE PARALLEL SAFE STRICT AS
$$
  SELECT public.unaccent($1)
$$;

DROP INDEX IF EXISTS idx_resolutions_search_tsv;

ALTER TABLE resolutions
  DROP COLUMN IF EXISTS search_tsv;

ALTER TABLE resolutions
  ADD COLUMN search_tsv TSVECTOR GENERATED ALWAYS AS (
    to_tsvector(
      'romanian',
      immutable_unaccent(coalesce(title, '') || ' ' || coalesce(raw_text, ''))
    )
  ) STORED;

CREATE INDEX idx_resolutions_search_tsv
  ON resolutions USING GIN (search_tsv);
