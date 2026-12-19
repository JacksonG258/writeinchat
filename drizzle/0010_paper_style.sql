-- NULL inherits the practice default (grid for historical sessions).
ALTER TABLE sessions ADD COLUMN paper_style TEXT CHECK (paper_style IN ('blank','grid','ruled','dotted'));
--> statement-breakpoint
ALTER TABLE exercises ADD COLUMN paper_style TEXT CHECK (paper_style IN ('blank','grid','ruled','dotted'));
