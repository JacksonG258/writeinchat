// Optional Playwright suite. The browser clips a real iframe. Only the MCP host is mocked.
import test from 'node:test';
import assert from 'node:assert/strict';
import {card} from '../build.mjs';
const drivers = await import(process.env.PLAYWRIGHT_PATH || 'playwright');

for (const engine of ['chromium','webkit']) test(engine+' card lifecycle', async t=>{
  const browser=await drivers[engine].launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({locale:'zh-CN',viewport:{width:1024,height:780},deviceScaleFactor:2});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(8000);
  await p.clock.install();
  await p.setContent('<style>body{margin:0;height:2600px}iframe{width:720px;height:530px;border:none}</style>');
  await p.evaluate(html=>{
    const el=document.createElement('iframe');
    const state=window.host={reads:0,saves:0,revision:0,strokes:'[]'};
    window.onmessage=async e=>{
      if(e.source!==el.contentWindow)return;
      const {id,method,params}=e.data;
      const send=m=>e.source.postMessage({jsonrpc:'2.0',...m},'*');
      if(method==='ui/notifications/initialized')send({method:'ui/notifications/tool-result',
        params:{ui_language:{language:'zh',revision:1},bound_session:'test',exercise_id:'set',questions:['$x=1$'],page:1,total:3}});
      if(!id)return;
      let result={};
      if(method==='tools/call'){
        const args=params.arguments;
        if(params.name==='card_status'){
          state.reads++;
          result={revisions:[state.revision,0,0],missing:[2,3],...(args.restore?{strokes:state.strokes}:{})};
          if(state.hold)await new Promise(resolve=>state.release=resolve);
        }
        if(params.name==='save_card_draft'){
          state.saves++;
          if(state.offline || args.revision!==state.revision)return send({id,error:{message:'failed'}});
          state.strokes=args.strokes;
          result={revision:++state.revision};
        }
      }
      if(method==='ui/request-display-mode') result.mode=params.mode;
      send({id,result:method==='tools/call'?{structuredContent:result}:result});
    };
    el.srcdoc=html;
    document.body.append(el);
  },card);
  const f=p.frameLocator('iframe');
  const canvas=f.locator('canvas');
  await canvas.waitFor();
  const width=()=>canvas.evaluate(c=>c.width);
  const pixels=()=>canvas.evaluate(c=>c.toDataURL());
  const visible=async show=>{
    await p.evaluate(show=>scrollTo(0,show?0:1400),show);
    await p.waitForFunction(show=>new Promise(resolve=>{
      const io=new IntersectionObserver(([entry])=>{io.disconnect();resolve(entry.isIntersecting===show)});
      io.observe(document.querySelector('iframe'));
    }),show);
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  };
  const reads=()=>p.evaluate(()=>host.reads);
  const tick=ms=>p.clock.fastForward(ms);
  const draw=async y=>{
    const b=await f.locator('.paper').boundingBox();
    await p.mouse.move(b.x+80,b.y+y);
    await p.mouse.down();
    await p.mouse.move(b.x+190,b.y+y+40,{steps:6});
    await p.mouse.up();
  };
  await draw(90);
  await f.locator('#eraser').click();
  await draw(90);
  await f.locator('#undo').click();
  await f.getByText(/已自动保存/).first().waitFor();
  const before=await pixels();
  const paper=f.locator('.paper');
  await paper.evaluate(el=>{el.scrollTop=145});
  await visible(false);
  const base=await reads();
  await tick(61000);
  assert.equal(await reads(),base);
  assert.equal(await width(),1);
  await p.locator('iframe').evaluate(el=>{el.style.width='675px'});
  await p.waitForTimeout(80);
  assert.equal(await width(),1);
  await p.locator('iframe').evaluate(el=>{el.style.width='720px'});
  await visible(true);
  await p.waitForFunction(n=>host.reads>n,base);
  assert.ok(await pixels()===before,'same ink after wake');
  assert.equal(await paper.evaluate(el=>el.scrollTop),145);
  await f.locator('#redo').click();
  assert.ok(await pixels()!==before,'eraser can be replayed');
  await f.locator('#undo').click();
  assert.ok(await pixels()===before,'independent history survives sleep');
  await f.getByText(/已自动保存/).first().waitFor();
  await p.evaluate(()=>{host.hold=true});
  await visible(false);
  await visible(true);
  await p.waitForFunction(()=>!!host.release);
  const pending=await reads();
  for(let i=0;i<20;i++){await visible(false);await visible(true)}
  assert.equal(await reads(),pending);
  await p.evaluate(()=>{host.hold=false;host.release()});
  await p.waitForFunction(n=>host.reads===n+1,pending);
  await p.waitForTimeout(80);
  await tick(12100);
  await p.waitForFunction(n=>host.reads===n+2,pending);
  await p.waitForTimeout(80);
  assert.equal(await reads(),pending+2);
  await p.evaluate(()=>{host.offline=true});
  await f.locator('#pen').click();
  await draw(110);
  const dirty=await pixels();
  await visible(false);
  await tick(61000);
  await f.getByText('重试同步').waitFor({state:'attached'});
  assert.ok(await width()>1,'offline edit must not sleep');
  await p.evaluate(()=>{host.offline=false});
  await visible(true);
  await f.getByText(/已自动保存/).first().waitFor();
  assert.ok(await pixels()===dirty,'a stale server draft did not replace offline ink');
  assert.equal(await p.evaluate(()=>JSON.parse(host.strokes).length),2);
  const transition=type=>canvas.evaluate((c,type)=>window.dispatchEvent(new PageTransitionEvent(type,{persisted:true})),type);
  await transition('pagehide');
  const hidden=await reads();
  await tick(61000);
  assert.equal(await reads(),hidden);
  await transition('pageshow');
  await p.waitForFunction(n=>host.reads>n,hidden);
  await p.evaluate(()=>{host.revision++;host.strokes='[]'});
  await visible(false);
  await visible(true);
  await p.waitForFunction(()=>document.querySelector('iframe').contentDocument.querySelector('#undo').disabled);
  assert.ok(await pixels()!==dirty,'new revision restored after re-entry');
  // Unsaved edits with unavailable storage and a concurrent newer remote revision.
  await canvas.evaluate(()=>{
    Object.defineProperty(window,'localStorage',{get(){throw Error('storage disabled')}});
  });
  await draw(95);
  const local=await pixels();
  await p.evaluate(()=>{host.revision++});
  await tick(500);
  await f.getByText(/本机无法保存/).waitFor();
  await visible(false);
  await tick(61000);
  assert.ok(await width()>1);
  await visible(true);
  assert.ok(await pixels()===local,'conflict preserves local ink without storage');
  await canvas.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false})));
  const final=await reads();
  await tick(65000);
  assert.equal(await reads(),final);
  assert.deepEqual(errors,[]);
});
