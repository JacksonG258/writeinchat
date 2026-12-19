-- 0010 restricts paper_style to the original four values. Keep existing rows
-- readable without rebuilding either table. Validate new IDs at the MCP boundary.
ALTER TABLE sessions ADD COLUMN paper_template TEXT;
--> statement-breakpoint
ALTER TABLE exercises ADD COLUMN paper_template TEXT;
