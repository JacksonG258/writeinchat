ALTER TABLE exercises ADD COLUMN questions_json TEXT;
--> statement-breakpoint
-- The parent sheet contains page 1 and owns the single review request.
CREATE TABLE worksheet_pages (
  submission_id TEXT NOT NULL REFERENCES answer_sheets(submission_id) ON DELETE CASCADE,
  page_number INTEGER NOT NULL CHECK (page_number BETWEEN 2 AND 10),
  image TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  PRIMARY KEY (submission_id, page_number)
);
