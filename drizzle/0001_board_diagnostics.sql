CREATE TABLE IF NOT EXISTS board_diagnostics (
  stage TEXT PRIMARY KEY,
  calls INTEGER NOT NULL,
  last_seen INTEGER NOT NULL
);
