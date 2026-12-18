-- Private dual-screen mode only. Neither the page secret nor editable strokes are stored.
CREATE TABLE handwriting_relay (
  channel TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  seen INTEGER NOT NULL DEFAULT 0,
  expires INTEGER NOT NULL,
  ticket TEXT,
  phase TEXT NOT NULL DEFAULT 'idle',
  deadline INTEGER NOT NULL DEFAULT 0,
  packet TEXT
);
--> statement-breakpoint
CREATE INDEX handwriting_expiry ON handwriting_relay(expires);
--> statement-breakpoint
CREATE INDEX handwriting_packets ON handwriting_relay(deadline) WHERE packet IS NOT NULL;
