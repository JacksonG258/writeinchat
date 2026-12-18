import test from 'node:test';
import assert from 'node:assert/strict';
import {localWorker} from './local-worker.mjs';

// Optionally exercise the private Cloudflare wrapper against this in-memory DB.
// Only the cleanup function is used. Never bind a remote database here.
test('session cleanup cascades to drafts and submitted pages only for expired sessions', async t => {
  const {sqlite, DB} = await localWorker(t);
  const now = Date.now(), cutoff = now - 30 * 86400000;
  sqlite.exec('PRAGMA foreign_keys=ON');
  for (const [id,created] of [['expired',cutoff-1],['boundary',cutoff],['fresh',now]]) {
    sqlite.prepare('INSERT INTO sessions(id,owner,created) VALUES (?,?,?)').run(id,id,created);
    sqlite.prepare("INSERT INTO exercises(id,session_id,question,created) VALUES (?,?,'',?)").run(id,id,created);
    sqlite.prepare('INSERT INTO card_drafts(exercise_id,page) VALUES (?,1)').run(id);
    sqlite.prepare(`INSERT INTO answer_sheets(submission_id,session_id,exercise_id,image,mime_type,submitted,review_channel,review_text)
      VALUES (?,?,?,'','image/png',?,'chat','sample')`).run(id,id,id,created);
    sqlite.prepare("INSERT INTO worksheet_pages VALUES (?,2,'','image/png')").run(id);
  }
  if (process.env.RETENTION_MODULE) {
    const {cleanup} = await import(process.env.RETENTION_MODULE);
    await cleanup(DB,now);
  } else {
    // The public repository has no scheduled handler. Test its migration contract.
    for (const table of ['answer_sheets','exercises']) {
      sqlite.prepare('DELETE FROM '+table+' WHERE session_id IN (SELECT id FROM sessions WHERE created < ?)').run(cutoff);
    }
    sqlite.prepare('DELETE FROM sessions WHERE created < ?').run(cutoff);
  }
  for (const [table,col] of [['sessions','id'],['card_drafts','exercise_id'],['worksheet_pages','submission_id'],['answer_sheets','submission_id']]) {
    assert.deepEqual(sqlite.prepare('SELECT '+col+' AS id FROM '+table+' ORDER BY id').all().map(r=>r.id),['boundary','fresh']);
  }
  assert.deepEqual(sqlite.prepare('PRAGMA foreign_key_check').all(),[]);
});
