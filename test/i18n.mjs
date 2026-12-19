import test from 'node:test';
import assert from 'node:assert/strict';
import {freehand,worksheet} from '../build.mjs';
import worker from '../dist/server/index.js';
import {localWorker} from './local-worker.mjs';

const engines=await import(process.env.PLAYWRIGHT_PATH||'playwright');
for (const engine of ['chromium','webkit']) test(engine+' locks language per chat and updates mounted cards only on explicit requests',async t=>{
  const {DB,ctx}=await localWorker(t);
  async function rpc(method,params){
    const r=await worker.fetch(new Request('https://example.org/mcp',{method:'POST',
      headers:{'oai-authenticated-user-id':'user'},body:JSON.stringify({id:1,jsonrpc:'2.0',method,params})}),{DB},ctx);
    const {result,error}=await r.json();
    assert.ifError(error);
    return result;
  }
  const call=(name,args,chat='chat-a')=>rpc('tools/call',{name,arguments:args,_meta:{'openai/session':chat}});
  const tool=(await rpc('tools/list',{})).tools.find(t=>t.name==='set_writing_language');
  const confirmation=(await rpc('resources/read',{uri:tool._meta.ui.resourceUri})).contents[0].text;
  const initial=await call('insert_canvases',{count:3,first_message_language:'zh'});
  const browser=await engines[engine].launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({locale:'en-US',viewport:{width:390,height:850}});
  const errors=[];
  p.on('pageerror',error=>errors.push(error.message));
  p.setDefaultTimeout(5000);
  await p.route('https://example.org/**',r=>r.fulfill({contentType:'text/html',
    body:'<style>body{margin:0}iframe{width:100%;height:720px;border:0}</style>'}));
  await p.goto('https://example.org/');
  await p.evaluate(()=>{
    localStorage.setItem('writeinchat.language','en');
    const results=new Map();
    window.mount=(html,result)=>{
      const frame=document.createElement('iframe');
      document.body.append(frame);
      results.set(frame.contentWindow,result);
      frame.srcdoc=html;
    };
    window.onmessage=({source,data:{method,id}})=>{
      const send=m=>source.postMessage({jsonrpc:'2.0',...m},'*');
      if (method==='ui/notifications/initialized') send({method:'ui/notifications/tool-result',params:results.get(source)});
      if (id) send({id,result:{hostContext:{platform:'mobile',locale:'en'}}});
    };
  });
  const mount=(html,result)=>p.evaluate(([html,result])=>window.mount(html,result),[html,result]);
  await mount(freehand,initial);
  await mount(worksheet,{exercise_id:'exercise',bound_session:'session',questions:['发送','Test $x^2$'],
    ui_language:initial.structuredContent.ui_language});
  await mount(freehand,await call('insert_canvas',{},'chat-b'));
  const frame=i=>p.frameLocator('iframe').nth(i);
  const paper=frame(0), practice=frame(1), other=frame(2);
  const button=(f,name)=>f.getByRole('button',{name,exact:true}).waitFor();
  await button(paper,'发送');
  await button(practice,'统一交卷');
  await button(other,'Send');
  assert.equal(await paper.locator('select.language').count(),0);
  assert.equal(await practice.locator('#progress').textContent(),'已作答 0 / 2');
  await paper.locator('canvas').evaluate(canvas=>{
    window.originalCanvas=canvas;
    const b=canvas.getBoundingClientRect();
    for(const [type,x] of [['pointerdown',40],['pointermove',70],['pointerup',100]])
      canvas.dispatchEvent(new PointerEvent(type,{pointerType:'pen',pointerId:8,bubbles:true,clientX:b.x+x,clientY:b.y+60}));
  });
  await p.evaluate(()=>document.querySelector('iframe').contentWindow.postMessage({
    jsonrpc:'2.0',method:'ui/notifications/host-context-changed',params:{locale:'fr'}},'*'));
  await mount(confirmation,await call('set_writing_language',{language:'zh'},'chat-b'));
  await button(other,'发送');
  await button(paper,'发送');
  await mount(confirmation,await call('set_writing_language',{language:'en'}));
  await button(paper,'Send');
  await button(practice,'Submit all');
  await button(other,'发送');
  assert.equal(await practice.locator('#progress').textContent(),'Answered 0 / 2');
  assert.equal(await practice.locator('#question').textContent(),'发送');
  assert.equal(await practice.locator('.katex').count(),1);
  assert.equal(await paper.locator('#pen').getAttribute('title'),'Pen');
  assert.equal(await paper.locator('canvas').getAttribute('aria-label'),'Freehand canvas');
  assert.ok(await paper.locator('canvas').evaluate(c=>c===window.originalCanvas));
  assert.ok(await paper.locator('#submit').isEnabled());
  await paper.locator('#undo').click();
  assert.ok(await paper.locator('#submit').isDisabled());
  await paper.locator('#redo').click();
  assert.ok(await paper.locator('#submit').isEnabled());
  await mount(freehand,initial);
  await button(frame(5),'Send');
  await mount(confirmation,await call('set_writing_language',{language:'zh'}));
  await button(paper,'发送');
  await button(frame(5),'发送');
  await button(practice,'统一交卷');
  assert.deepEqual(errors,[]);
});
