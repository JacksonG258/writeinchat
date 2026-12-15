ALTER TABLE sessions ADD COLUMN display_mode TEXT CHECK (display_mode IN ('solo','split'));
--> statement-breakpoint
CREATE TABLE answer_sheets (
  submission_id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  exercise_id TEXT REFERENCES exercises(id),
  image TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  submitted INTEGER NOT NULL,
  review_channel TEXT NOT NULL CHECK (review_channel IN ('chat','event','manual')),
  delivered INTEGER,
  delivery_attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX answer_sheets_session_time ON answer_sheets (session_id, submitted DESC);
--> statement-breakpoint
CREATE INDEX answer_sheets_exercise_time ON answer_sheets (exercise_id, submitted DESC);
