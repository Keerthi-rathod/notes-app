-- Run this once against your Neon database.
-- Neon already has pgcrypto available; we use gen_random_uuid() for IDs.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT        NOT NULL UNIQUE,
  password_hash TEXT        NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notes (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       TEXT        NOT NULL,
  content     TEXT        NOT NULL DEFAULT '',
  is_pinned   BOOLEAN     NOT NULL DEFAULT FALSE,
  is_archived BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notes_user_id ON notes(user_id);

CREATE TABLE IF NOT EXISTS note_shares (
  note_id              UUID        NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  shared_with_user_id  UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shared_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (note_id, shared_with_user_id)
);

CREATE INDEX IF NOT EXISTS idx_shares_user ON note_shares(shared_with_user_id);
