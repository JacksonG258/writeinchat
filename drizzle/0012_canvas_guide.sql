-- A model-provided underlay lives only as long as the existing paired pad.
ALTER TABLE handwriting_relay ADD COLUMN guide_thread TEXT;
--> statement-breakpoint
ALTER TABLE handwriting_relay ADD COLUMN guide_revision INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE handwriting_relay ADD COLUMN guide_packet TEXT;
