// Use only with the private staging adapter and synthetic test data.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import local from '../dist/server/index.js';
import {localWorker} from './local-worker.mjs';
import {readFile} from 'node:fs/promises';
const origin=process.env.WIC_TEST_ORIGIN;
if(!/^https:\/\/wic-infra-test-[a-f0-9]{8}\.[\w-]+\.workers\.dev$/.test(origin)) throw Error('Test Worker required');
const config=JSON.parse(await readFile('.wrangler/stage.json','utf8'));
assert.equal(new URL(origin).hostname.split('.')[0],config.name);
const url=origin+'/mcp';
const {STAGE_TOKEN}=JSON.parse(await readFile('.wrangler/auth.json','utf8'));
assert.equal((await fetch(url,{method:'POST'})).status,404);
const times=[],errors=[],counts={};
let input=0,output=0;
async function rpc(method,params={},other=false){
  const body=JSON.stringify({id:1,jsonrpc:'2.0',method,params});
  const start=performance.now();
  const r=await fetch(url,{method:'POST',headers:{authorization:'Bearer '+STAGE_TOKEN,
    'content-type':'application/json','x-test-owner':other?'other':'fixture'},body});
  assert.equal(r.status,200);
  const raw=await r.text();
  const {result,error}=JSON.parse(raw);
  const op=params.name||method;
  counts[op]=(counts[op]||0)+1;
  times.push(Math.round(performance.now()-start));
  input+=Buffer.byteLength(body); output+=Buffer.byteLength(raw);
  if(!other && (error||result.isError)) errors.push(op);
  assert.ok(!error,JSON.stringify(error));
  return result;
}
async function call(name,args={}){
  const r=await rpc('tools/call',{name,arguments:args});
  assert.ok(!r.isError,name+': '+r.content?.[0]?.text);
  return r.structuredContent;
}
const {DB,ctx,sqlite}=await localWorker({after(){}});
const {tools}=await rpc('tools/list');
async function resource(name){
  const uri=tools.find(t=>t.name===name)._meta.ui.resourceUri;
  const text=(await rpc('resources/read',{uri})).contents[0].text;
  const result=await local.fetch(new Request('https://example.org/mcp',{method:'POST',
    body:JSON.stringify({jsonrpc:'2.0',id:1,method:'resources/read',params:{uri}})}),{DB},ctx);
  const digest=s=>createHash('sha256').update(s).digest('hex');
  assert.equal(digest(text),digest((await result.json()).result.contents[0].text),'stale deployment: '+name);
  return text;
}
assert.equal((await call('insert_canvas')).mode,'freehand');
assert.ok((await resource('insert_canvas')).includes('ui/message'));
const {session_id}=await call('begin_practice');
await call('set_practice_mode',{session_id,mode:'split'});
const question='2 + 3 = ?';
const published=await call('publish_question',{session_id,question});
const {exercise_id}=published;
assert.equal((await call('board_status',{session_id})).exercise.question,question);
const html=await resource('publish_question');
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch();
const image='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jW9sAAAAASUVORK5CYII=';
const page={image,mime_type:'image/png'};
const tablet=await webkit.launch();
let delay;
try {
  const p=await browser.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  await p.exposeFunction('relay',params=>rpc('tools/call',params));
  await p.setContent('<iframe style="margin-top:1800px;width:750px;height:600px"></iframe>');
  await p.evaluate(({html,published})=>{
    window.turns=0;
    window.onmessage=async e=>{
      const {id,method,params}=e.data;
      const send=result=>e.source.postMessage({jsonrpc:'2.0',id,result},'*');
      if(method==='ui/initialize') return send({hostContext:{platform:'desktop'}});
      if(method==='ui/notifications/initialized')e.source.postMessage({jsonrpc:'2.0',
        method:'ui/notifications/tool-result',params:published},'*');
      if(method==='tools/call'){
        const r=await window.relay(params);
        window.ready=true;
        return send(r);
      }
      if(method==='ui/update-model-context')window.binding=JSON.parse(params.content[0].text).handwriting_review;
      if(method==='ui/message')window.turns++;
      if(id)send({});
    };
    document.querySelector('iframe').srcdoc=html;
  },{html,published});
  await p.waitForFunction(()=>window.ready);
  const t=await tablet.newPage({hasTouch:true,viewport:{width:820,height:1100},deviceScaleFactor:2});
  t.setDefaultTimeout(10000);
  t.on('pageerror',e=>errors.push(e.message));
  let sent,writerClaim=false;
  await t.exposeFunction('relay',async params=>{
    if(params.name==='submit_sheet') sent=params.arguments;
    const result=await rpc('tools/call',params);
    if(params.name==='claim_review') writerClaim=!result.structuredContent.send;
    return result;
  });
  await t.route('https://example.org/**',route=>route.fulfill({contentType:'text/html',
    body:'<iframe style="width:790px;height:1000px"></iframe>'}));
  await t.goto('https://example.org/');
  await t.evaluate(({html,session_id})=>{
    window.turns=0;
    window.onmessage=async e=>{
      const {id,method,params}=e.data;
      const send=result=>e.source.postMessage({jsonrpc:'2.0',id,result},'*');
      if(method==='ui/initialize') return send({hostContext:{platform:'mobile',displayMode:'inline'}});
      if(method==='ui/notifications/initialized')e.source.postMessage({jsonrpc:'2.0',
        method:'ui/notifications/tool-result',params:{bound_session:session_id}},'*');
      if(method==='ui/request-display-mode')return send({mode:params.mode});
      if(method==='tools/call')return send(await window.relay(params));
      if(method==='ui/message')window.turns++;
      if(id)send({});
    };
    document.querySelector('iframe').srcdoc=html;
  },{html:await resource('begin_practice'),session_id});
  const f=t.frameLocator('iframe');
  await f.locator('[data-choice="split"]').click();
  await f.locator('#workspace').waitFor();
  await f.locator('#ink').evaluate(canvas=>{
    const b=canvas.getBoundingClientRect();
    for(const [type,x,y] of [['pointerdown',80,80],['pointermove',130,150],['pointerup',250,90]]) {
      canvas.dispatchEvent(new PointerEvent(type,{pointerType:'pen',pointerId:7,pressure:.6,bubbles:true,
        clientX:b.x+x,clientY:b.y+y}));
    }
  });
  const started=performance.now();
  await f.locator('#submit').click();
  await p.waitForFunction(()=>turns===1,null,{timeout:8000});
  delay=Math.round(performance.now()-started);
  const {submission_id}=sent;
  assert.equal(sent.exercise_id,exercise_id);
  assert.deepEqual(await p.evaluate(()=>window.binding),{submission_id,session_id});
  assert.equal((await call('claim_review',{session_id,submission_id,device:'writer'})).send,false);
  const other=await rpc('tools/call',{name:'get_submission',arguments:{submission_id}},true);
  assert.ok(other.isError);
  const sheet=await rpc('tools/call',{name:'get_submission',arguments:{submission_id}});
  assert.equal(sheet.content[0].text,question);
  assert.equal(sheet.content[1].data,sent.image);
  await call('save_review',{submission_id,review:'Correct step.'});
  await p.waitForFunction(()=>document.querySelector('iframe').contentDocument.querySelector('#analysis')?.textContent.includes('Correct step.'));
  await t.waitForFunction(()=>document.querySelector('iframe').contentDocument.querySelector('#status').textContent.includes('请在原对话查看点评'),null,{timeout:16000});
  assert.ok(writerClaim,'tablet yielded the turn to the desktop');
  assert.equal(await t.evaluate(()=>turns),0);
  assert.equal(await p.evaluate(()=>turns),1);
  assert.ok(await f.locator('#undo').isDisabled());
}finally{await tablet.close();await browser.close()}
const multi=await call('create_worksheet',{questions:['x','y','z']});
const ref={exercise_id:multi.exercise_id,page:1};
const strokes=JSON.stringify([{mode:'pen',size:4,points:[{x:1,y:2,pressure:0.5}]}]);
await call('save_card_draft',{...ref,...page,revision:0,answered:true,strokes});
const restored=await call('card_status',{...ref,restore:true});
assert.equal(restored.strokes,strokes);
const done=await call('submit_cards',{...ref,page:3,revisions:restored.revisions,allow_blank:true});
assert.ok(done.submitted);
const pages=await rpc('tools/call',{name:'get_submission',arguments:{submission_id:done.submission_id}});
assert.equal(pages.content.filter(b=>b.type==='image').length,1);
assert.equal(pages.content.filter(b=>b.text==='未作答').length,2);
assert.deepEqual(errors,[]);
sqlite.close();
times.sort((a,b)=>a-b);
console.log(JSON.stringify({calls:times.length,counts,input,output,p95ms:times[Math.ceil(times.length*.95)-1],
  submitToPromptMs:delay,unexpectedFailures:errors.length}));
