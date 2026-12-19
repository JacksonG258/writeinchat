import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import {readFile} from 'node:fs/promises';

test('serve allowlisted homepage files without a user session or database',async()=>{
  const get=(path,method='GET')=>worker.fetch(new Request('https://example.org'+path,{method}));
  assert.match(await (await get('/?lang=zh')).text(),/id="pad"/);
  assert.equal((await get('/','HEAD')).body,null);
  for(const path of ['/AGENTS.md','/.openai/hosting.json','/src/server.js','/assets/../README.md']){
    assert.equal((await get(path)).status,404);
  }
  assert.equal((await get('/mcp')).status,405);
  assert.deepEqual(await (await get('/health')).json(),{ok:true});
  const files=['index.html','demo.js','ink-tools.js','ink-tools.css','paper-export.js','paper.css','overview.css','assets/ridge.svg','assets/writeinchat.png'];
  for(const type of ['sketch','papers','practice','tools'])for(const lang of ['en','zh'])for(const theme of ['dark','light']){
    files.push('assets/'+type+'-'+lang+'-'+theme+'.png');
  }
  for(const file of files){
    const r=await get('/'+file);
    assert.equal(r.status,200,file);
    assert.ok(Buffer.from(await r.arrayBuffer()).equals(await readFile('docs/'+file)),file);
  }
});
