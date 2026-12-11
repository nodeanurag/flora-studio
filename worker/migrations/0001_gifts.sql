-- Initial D1 schema for Flora Studio short gift links and deduplicated photos.
CREATE TABLE IF NOT EXISTS photos (
  hash       TEXT PRIMARY KEY,
  type       TEXT NOT NULL,
  data       TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS gifts (
  id              TEXT PRIMARY KEY,
  payload         TEXT NOT NULL,
  photo_hash      TEXT,
  edit_hash       TEXT NOT NULL,
  created_at      INTEGER NOT NULL,
  expires_at      INTEGER,
  opens           INTEGER NOT NULL DEFAULT 0,
  first_opened_at INTEGER
);

CREATE INDEX IF NOT EXISTS gifts_expires ON gifts (expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS gifts_photo_hash ON gifts (photo_hash) WHERE photo_hash IS NOT NULL;
