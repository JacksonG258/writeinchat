CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  created INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS sessions_owner_created ON sessions (owner, created DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS subscriptions (
  session_id TEXT PRIMARY KEY REFERENCES sessions(id),
  id TEXT NOT NULL,
  url TEXT NOT NULL,
  secret TEXT NOT NULL,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS exercises (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  question TEXT NOT NULL,
  created INTEGER NOT NULL,
  submission_id TEXT,
  image TEXT,
  mime_type TEXT,
  submitted INTEGER,
  delivered INTEGER,
  delivery_attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS exercises_session_created ON exercises (session_id, created DESC);
