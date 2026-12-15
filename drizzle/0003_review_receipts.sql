ALTER TABLE answer_sheets ADD COLUMN review_opened INTEGER;
--> statement-breakpoint
ALTER TABLE sessions ADD COLUMN host_conversation TEXT;
--> statement-breakpoint
CREATE INDEX sessions_host_conversation ON sessions (owner, host_conversation, created DESC);
