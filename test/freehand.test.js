import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';

test('blank paper has its own renderer and never opens, creates or reads a practice',async()=>{
  let accesses=0;
  async function rpc(method,params={},owner='test'){
    const headers=owner?{'oai-authenticated-user-id':owner}:{};
    // Fail immediately if even a diagnostic tries to access the database.
    const response=await worker.fetch(new Request('https://example.org/mcp',{
      method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})
    }),{get DB(){return new Proxy({},{get(){accesses++;throw Error('unexpected database access')}})}},{});
    return response.json();
  }
  const {tools}=(await rpc('tools/list')).result;
  const tool=tools.find(t=>t.name==='insert_canvas');
  assert.deepEqual(Object.keys(tool.inputSchema.properties),['guide','first_message_language','paper_style']);
  assert.equal(tool.annotations.readOnlyHint,false);
  assert.ok(tools.find(t=>t.name==='create_worksheet').description.includes('insert_canvas'));
  const params={name:tool.name,arguments:{}};
  // Calls still require a signed-in owner, even though they don't persist anything.
  assert.equal((await rpc('tools/call',params,null)).error.code,-32001);
  assert.equal((await rpc('tools/call',{...params,arguments:{question:'test'}})).error.code,-32602);
  const first=(await rpc('tools/call',params)).result;
  const second=(await rpc('tools/call',params)).result;
  assert.equal(first.structuredContent.mode,'freehand');
  assert.match(first.structuredContent.canvas_id,/^[a-f0-9-]{36}$/);
  assert.notEqual(first.structuredContent.canvas_id,second.structuredContent.canvas_id);
  assert.doesNotMatch(JSON.stringify(first.content),/canvas_id|练习|交卷/);
  for(const uri of [tool._meta.ui.resourceUri,tool._meta['openai/outputTemplate']]){
    const html=(await rpc('resources/read',{uri})).result.contents[0].text;
    assert.match(html,/自由书写画布/);
    assert.doesNotMatch(html,/submit_worksheet|save_review|handwriting_review|请点评|katex|board_status/);
    assert.ok(Buffer.byteLength(html)<100000);
  }
  const blank=n=>rpc('tools/call',{name:'insert_canvases',arguments:{count:n}});
  for(const n of [null,1,-1,2.5,11,'3']) assert.equal((await blank(n)).error.code,-32602);
  const book=(await blank(3)).result.structuredContent;
  assert.equal(book.count,3);
  assert.equal(book.mode,'freehand');
  assert.notEqual(book.canvas_id,first.structuredContent.canvas_id);
  for (const uri of ['ui://widget/freehand-v1.html','ui://widget/freehand-v1-legacy.html']) {
    const result=await rpc('resources/read',{uri});
    assert.match(result.result.contents[0].text,/自由书写画布/);
  }
  assert.equal(accesses,0);
});
