ALTER TABLE exercises ADD COLUMN card_batch TEXT;
--> statement-breakpoint
ALTER TABLE exercises ADD COLUMN sync_enabled INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE card_drafts (
  exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  page INTEGER NOT NULL CHECK (page BETWEEN 1 AND 10),
  revision INTEGER NOT NULL DEFAULT 0,
  strokes TEXT NOT NULL DEFAULT '[]',
  image TEXT,
  mime_type TEXT,
  PRIMARY KEY (exercise_id, page)
);
