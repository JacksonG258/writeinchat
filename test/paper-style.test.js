import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../dist/server/index.js';
import {localWorker} from './local-worker.mjs';

test('paper requests persist across cards, reopening and paired practice',async t=>{
  const {DB,ctx}=await localWorker(t);
  async function rpc(method,params={}) {
    const r=await worker.fetch(new Request('https://example.org/mcp',{method:'POST',
      headers:{'oai-authenticated-user-id':'writer'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}),{DB},ctx);
    return r.json();
  }
  async function call(name,args={}) {
    const {result,error}=await rpc('tools/call',{name,arguments:args});
    assert.ifError(error);
    assert.ok(!result.isError,JSON.stringify(result.content));
    return result.structuredContent;
  }
  const {tools}=(await rpc('tools/list')).result;
  const styles=['blank','grid','ruled','dotted','fine','graph','isometric','cornell','staff','english','tian','mi'];
  for (const name of ['insert_canvas','insert_canvases','open_writing_pad','create_worksheet','publish_question','prepare_three_cards']) {
    const schema=tools.find(t=>t.name===name).inputSchema;
    assert.deepEqual(schema.properties.paper_style.enum,styles);
    assert.ok(!schema.required.includes('paper_style'));
  }
  assert.equal((await call('insert_canvas')).paper_style,'blank');
  assert.equal((await call('insert_canvases',{count:4,paper_style:'dotted'})).paper_style,'dotted');
  assert.equal((await call('open_writing_pad',{paper_style:'ruled'})).paper_style,'ruled');
  assert.equal((await call('create_worksheet',{questions:['x']})).paper_style,'grid');
  const bad=await rpc('tools/call',{name:'insert_canvas',arguments:{paper_style:'not-a-style'}});
  assert.equal(bad.error.code,-32602);
  const questions=['Q1','Q2','Q3'];
  for (const paper_style of styles) {
    const {exercise_id,render_tools}=await call('prepare_three_cards',{questions,paper_style});
    for (const name of render_tools) assert.equal((await call(name,{exercise_id})).paper_style,paper_style);
    assert.equal((await call('reopen_worksheet',{exercise_id})).paper_style,paper_style);
    const multi=await call('create_worksheet',{questions,paper_style});
    assert.equal((await call('open_question_card',{exercise_id:multi.exercise_id,page:2})).paper_style,paper_style);
  }
  const {session_id}=await call('begin_practice',{paper_style:'mi'});
  await call('set_practice_mode',{session_id,mode:'split'});
  assert.equal((await call('publish_question',{session_id,question:'Q1'})).paper_style,'mi');
  // Simulate an existing session that predates the expanded set.
  await DB.prepare("UPDATE sessions SET paper_template=NULL,paper_style='ruled' WHERE id=?").bind(session_id).run();
  assert.equal((await call('publish_question',{session_id,question:'v12'})).paper_style,'ruled');
  const single=await call('publish_question',{session_id,question:'Q2',paper_style:'blank'});
  assert.equal((await call('board_status',{session_id})).paper_style,'blank');
  assert.equal((await call('reopen_worksheet',{exercise_id:single.exercise_id})).paper_style,'blank');
});
