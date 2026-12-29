import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

test('website rebuild accepts native asset paths and still rejects unlisted files', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'writeinchat-tour-'));
  const docs = join(cwd, 'docs');
  await symlink(resolve('docs'), docs, process.platform === 'win32' ? 'junction' : 'dir');
  t.after(() => rm(cwd, {recursive:true, force:true}));
  const build = () => execFileSync(process.execPath, [resolve('scripts/build-website.mjs')], {cwd, stdio:'pipe'});
  const out = join(cwd, 'dist', 'website');
  build();
  await writeFile(join(out, 'index.html'), 'stale');
  build();
  assert.deepEqual(await readFile(join(out, 'index.html')), await readFile(join(docs, 'index.html')));
  await writeFile(join(out, 'assets', 'private.txt'), 'fixture');
  assert.throws(build, /Unexpected website file: assets.*private[.]txt/);
});
