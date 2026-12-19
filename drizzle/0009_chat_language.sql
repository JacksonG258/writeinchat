-- Per-account, per-chat UI preference. No message content or raw IDs.
CREATE TABLE chat_language (
  scope TEXT PRIMARY KEY,
  language TEXT NOT NULL CHECK (language IN ('zh','en')),
  revision INTEGER NOT NULL DEFAULT 1
);
