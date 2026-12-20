// Prepare an independent Sites checkout. Only the Sites helper publishes it.
import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync, unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const [path, project, url] = process.argv.slice(2);
assert(path && project && url, 'Usage: npm run site:stage -- <checkout_path> <project_id> <current_live_url>');
const root = realpathSync(fileURLToPath(new URL('..', import.meta.url)));
const site = realpathSync(path);
const git = (dir,...args) => execFileSync('git', args, {cwd:dir,encoding:'utf8'}).trimEnd();
const files = ['src','drizzle','test','scripts','package.json','package-lock.json','build.mjs','README.md','README.zh-CN.md','docs'];
const tree = (dir,rev) => git(dir,'ls-tree',rev,'--',...files);
const read = name => readFileSync(join(site,'.openai',name),'utf8').trim();
assert.notEqual(root,site);
assert.equal(realpathSync(git(site,'rev-parse','--show-toplevel')),site);
assert.match(git(root,'branch','--show-current'),/^(dev|codex\/.+)$/);
const manifest = JSON.parse(read('hosting.json'));
assert.equal(manifest.project_id,project);
assert.equal(manifest.d1,'DB');
assert(manifest.capabilities.includes('mcp'));
assert.equal(read('board-origin.txt'),new URL(url).origin);
assert.equal(git(site,'status','--porcelain'),'','Site checkout has local changes');
assert.equal(git(root,'status','--porcelain','--',...files),'','Commit release inputs before staging');
const head = git(root,'rev-parse','HEAD');
const current = tree(site,'HEAD');
if (current === tree(root,head)) {
  console.log('Site source already matches',head);
  process.exit(0);
}
// The two Git repositories have separate histories. Match their tree IDs.
// The first Freehand release excluded docs and README files. Accept only
// that exact, audited six-entry snapshot, never arbitrary missing files.
const legacy = '38f6ff7faab62203b02934495be31c09c979c7cb';
const earlyFiles=['src','drizzle','test','package.json','package-lock.json','build.mjs'];
const base = git(root,'rev-list',head).split('\n').find(rev=>tree(root,rev)===current) ??
  (git(root,'ls-tree',legacy,'--',...earlyFiles)===current ? legacy : null);
assert(base,'Site source diverged. Review remote changes before publishing.');
const list = (dir,rev) => git(dir,'ls-tree','-r','-z','--name-only',rev,'--',...files).split('\0').filter(Boolean);
const next = new Set(list(root,head));
const old = list(site,'HEAD');
for (const [dir,rev] of [[root,head],[site,'HEAD']]) {
  assert(!/^(120000|160000) /m.test(git(dir,'ls-tree','-r',rev,'--',...files)),'Unexpected symlink or submodule');
}
const archive = execFileSync('git',['archive',head,'--',...files],{cwd:root,maxBuffer:64*1024*1024});
for (const file of old) if (!next.has(file)) unlinkSync(join(site,file));
execFileSync('tar',['-xf','-'],{cwd:site,input:archive});
git(site,'add','--',...files);
assert.equal(tree(site,git(site,'write-tree')),tree(root,head),'Incomplete Site sync');
console.log('Staged',base,'=>',head,'for',project);
