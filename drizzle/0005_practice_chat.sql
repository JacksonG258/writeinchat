CREATE TABLE practice_turns (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  body TEXT NOT NULL,
  sent INTEGER NOT NULL,
  reply TEXT,
  replied INTEGER
);
--> statement-breakpoint
CREATE INDEX practice_turns_time ON practice_turns(session_id, sent DESC);
