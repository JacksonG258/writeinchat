import { DatabaseSync } from 'node:sqlite';
import { readFile } from 'node:fs/promises';

export async function localWorker(t) {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  sqlite.exec(await readFile('drizzle/0000_practice.sql', 'utf8'));
  sqlite.exec(await readFile('drizzle/0001_board_diagnostics.sql', 'utf8'));
  sqlite.exec(await readFile('drizzle/0002_review_sheets.sql', 'utf8'));
  sqlite.exec(await readFile('drizzle/0003_review_receipts.sql', 'utf8'));
  sqlite.exec(await readFile('drizzle/0004_review_text.sql', 'utf8'));
  sqlite.exec(await readFile('drizzle/0005_practice_chat.sql', 'utf8'));
  sqlite.exec(await readFile('drizzle/0006_worksheets.sql', 'utf8'));
  sqlite.exec(await readFile('drizzle/0007_question_cards.sql', 'utf8'));
  sqlite.exec(await readFile('drizzle/0008_handwriting_relay.sql','utf8'));
  sqlite.exec(await readFile('drizzle/0009_chat_language.sql','utf8'));
  sqlite.exec(await readFile('drizzle/0010_paper_style.sql','utf8'));
  sqlite.exec(await readFile('drizzle/0011_paper_template.sql','utf8'));
  sqlite.exec(await readFile('drizzle/0012_canvas_guide.sql','utf8'));
  const DB = { async batch(statements) {
    sqlite.exec('BEGIN');
    try {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      sqlite.exec('COMMIT');
      return results;
    } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
  }, prepare: (query) => ({ bind: (...values) => ({
    all: async () => ({ results: sqlite.prepare(query).all(...values) }),
    first: async () => sqlite.prepare(query).get(...values) ?? null,
    run: async () => ({ meta: sqlite.prepare(query).run(...values) }),
  }) }) };
  const background = [];
  const ctx = { waitUntil: (promise) => background.push(promise) };
  return {sqlite, DB, ctx, background};
}
