// Confirm the real templates have one receiver each. No ChatGPT or network needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {localWorker} from './local-worker.mjs';
import worker from '../dist/server/index.js';
const engines=await import(process.env.PLAYWRIGHT_PATH||'playwright');

for (const engine of ['chromium','webkit']) test(engine+' resumes receivers and solo boards once, without replacing ink',async t=>{
  const {DB,ctx}=await localWorker(t);
  async function rpc(method,params={}){
    const r=await worker.fetch(new Request('https://example.org/mcp',{method:'POST',
      body:JSON.stringify({id:1,jsonrpc:'2.0',method,params})}),{DB},ctx);
    return (await r.json()).result;
  }
  const {tools}=await rpc('tools/list');
  const widgets=['begin_practice','publish_question','open_solo_board','open_solo_inline_board','legacy'];
  const docs=await Promise.all(widgets.map(async name=>{
    const uri=name==='legacy'?'ui://widget/ink-question-v22-sync4.html':tools.find(t=>t.name===name)._meta.ui.resourceUri;
    return (await rpc('resources/read',{uri})).contents[0].text;
  }));
  const browser=await engines[engine].launch();
  t.after(()=>browser.close());
  const p=await browser.newPage();
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(8000);
  await p.clock.install();
  await p.route('https://example.org/**',route=>route.fulfill({contentType:'text/html',body:'<main></main>'}));
  await p.goto('https://example.org/');
  await p.evaluate(docs=>{
    const frames=[];
    window.reads=docs.map(()=>0);
    window.ids=docs.map(()=>crypto.randomUUID());
    window.hold=false;
    window.waiting=[];
    window.onmessage=async e=>{
      const i=frames.indexOf(e.source);
      if(i<0)return;
      const {method,id,params}=e.data;
      const mobile=i===2||i===3;
      const send=result=>e.source.postMessage({jsonrpc:'2.0',id,result},'*');
      if(method==='ui/initialize')return send({hostContext:{platform:mobile?'mobile':'desktop',displayMode:i===2?'fullscreen':'inline'}});
      if(method==='ui/notifications/initialized')e.source.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',
        params:{mode:mobile?'solo':'split',bound_session:ids[i],exercise_id:'fixture',questions:['2+2'],question:'2+2'}},'*');
      if(params?.name==='board_status'){
        if(!params.arguments.inputProbe)reads[i]++;
        if(hold)await new Promise(resolve=>waiting.push(resolve));
        return send({structuredContent:{session:{id:ids[i],mode:mobile?'solo':'split'},exercise:{id:'fixture',question:'2+2'}}});
      }
      if(id)send({});
    };
    docs.forEach(html=>{
      const el=document.createElement('iframe');
      el.style='width:720px;height:600px;display:block';
      el.srcdoc=html;
      document.body.append(el);
      frames.push(el.contentWindow);
    });
    window.state=hidden=>frames.forEach(f=>{
      Object.defineProperty(f.document,'hidden',{configurable:true,value:hidden});
      f.document.dispatchEvent(new f.Event('visibilitychange'));
    });
  },docs);
  const reads=()=>p.evaluate(()=>window.reads);
  const ready=async n=>p.waitForFunction(n=>reads.every(x=>x>=n),n);
  await ready(1);
  const solo=p.frameLocator('iframe').nth(2);
  const receipt=p.frameLocator('iframe').nth(4);
  await solo.getByRole('button',{name:'Submit',exact:true}).waitFor();
  await receipt.getByText('View question',{exact:false}).waitFor();
  for(const i of [2,3]) {
    const f=p.frameLocator('iframe').nth(i);
    await f.locator('#ink').waitFor();
    await f.locator('#ink').evaluate(canvas=>{
      const b=canvas.getBoundingClientRect();
      for(const [type,x] of [['pointerdown',70],['pointermove',110],['pointerup',150]])
        canvas.dispatchEvent(new PointerEvent(type,{pointerId:3,pointerType:'pen',clientX:b.x+x,clientY:b.y+50,bubbles:true}));
    });
    assert.ok(await f.locator('#submit').isEnabled());
  }
  await p.evaluate(()=>state(true));
  const base=await reads();
  await p.clock.fastForward(61000);
  assert.deepEqual(await reads(),base);
  await p.evaluate(()=>{hold=true;state(false)});
  await p.waitForFunction(()=>waiting.length===5);
  await p.evaluate(()=>{for(let n=0;n<12;n++){state(true);state(false)}});
  assert.deepEqual(await reads(),base.map(n=>n+1));
  await p.evaluate(()=>{hold=false;waiting.forEach(resolve=>resolve())});
  await ready(3);
  assert.deepEqual(await reads(),base.map(n=>n+2));
  await p.context().setOffline(true);
  await p.waitForFunction(()=>navigator.onLine===false);
  await p.clock.fastForward(30000);
  assert.deepEqual(await reads(),base.map(n=>n+2));
  await p.context().setOffline(false);
  await ready(4);
  assert.deepEqual(await reads(),base.map(n=>n+3));
  for(const i of [2,3])assert.ok(await p.frameLocator('iframe').nth(i).locator('#submit').isEnabled());
  assert.deepEqual(errors,[]);
});
