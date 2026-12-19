// Run after npm run build with Playwright installed. The parent simulates only
// the host UI bridge. Tool requests and resources use the built worker + SQLite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { localWorker } from './local-worker.mjs';
import worker from '../dist/server/index.js';
const {chromium} = await import(process.env.PLAYWRIGHT_PATH || 'playwright');

test('three MCP resources remain independently writable through submission',async t => {
  const {DB,ctx,sqlite} = await localWorker(t);
  async function rpc(method,params={}) {
    const r = await worker.fetch(new Request('https://example.org/mcp',{
      method:'POST',headers:{'content-type':'application/json','oai-authenticated-user-id':'test-user'},
      body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})
    }),{DB},ctx);
    const {result,error} = await r.json();
    assert.ifError(error);
    return result;
  }
  const invoke = (name,args) => rpc('tools/call',{name,arguments:args,_meta:{'openai/session':'test-thread'}});
  const {tools} = await rpc('tools/list');
  const questions = ['解方程 2x + 5 = 13','解方程 3(x − 2) = 15','解方程 5x − 4 = 2x + 11'];
  const {exercise_id,render_tools} = (await invoke('prepare_three_cards',{questions,first_message_language:'zh',paper_style:'dotted'})).structuredContent;
  const cards = [];
  for (const name of render_tools) {
    const uri = tools.find(tool=>tool.name===name)._meta.ui.resourceUri;
    const result = await invoke(name,{exercise_id});
    const html = (await rpc('resources/read',{uri})).contents[0].text;
    cards.push({html,result});
  }
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const p = await browser.newPage({locale:'zh-CN',viewport:{width:1536,height:610}});
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>console.error(e.message));
  await p.exposeFunction('callWorker',params=>rpc('tools/call',params));
  await p.setContent(`<meta charset="utf-8"><style>
    body{margin:32px;background:#f2f1ed;color:#302924;font:16px system-ui}
    header{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:24px}
    b{font-size:25px}main{display:flex;gap:16px}iframe{border:none;width:100%;height:476px}
    </style><header><b>writeinchat　独立手写题卡</b>本地 MCP 测试 · 三个 iframe · 共用一份试卷</header><main></main>`);
  await p.evaluate(cards=>{
    const frames = new Map();
    window.onmessage = async e=>{
      if(!frames.has(e.source)) return;
      const {id,method,params}=e.data;
      const send = obj=>e.source.postMessage({jsonrpc:'2.0',...obj},'*');
      if(method==='ui/notifications/initialized')
        send({method:'ui/notifications/tool-result',params:frames.get(e.source)});
      if(method==='ui/request-display-mode'){
        const target = [...document.querySelectorAll('iframe')].find(el=>el.contentWindow===e.source);
        target.style.cssText = params.mode==='fullscreen' ? 'position:fixed;inset:0;z-index:2;height:100vh;width:100vw' : '';
        send({id,result:{mode:params.mode}});
        return;
      }
      if(id) send({id,result:method==='tools/call'?await window.callWorker(params):{}});
    };
    for(const card of cards){
      const frame=document.createElement('iframe');
      frame.srcdoc=card.html;
      document.querySelector('main').append(frame);
      frames.set(frame.contentWindow,card.result);
    }
  },cards);
  const frame=i=>p.frameLocator('iframe').nth(i);
  const first=frame(0);
  await first.locator('#grip').waitFor();
  assert.equal(await first.locator('#paper-style').evaluate(el=>el.value),'dotted');
  await first.locator('#paper-style').click();
  await first.locator('#paper-menu button[value="blank"]').click();
  await frame(1).locator('html[data-paper="dotted"]').waitFor({state:'attached'});
  assert.equal(await first.locator('#paper-style').evaluate(el=>el.value),'blank');
  assert.equal(await first.getByText('开启整组同步').count(),0);
  await first.locator('#eraser').click();
  assert.equal(await first.locator('#eraser').getAttribute('aria-pressed'),'true');
  await first.locator('#pen').click();
  await first.locator('#grip').click();
  assert.equal(await first.locator('#pen').isVisible(),false);
  await first.locator('#grip').click();
  await first.locator('#pen').waitFor();
  const sheet = first.locator('.paper');
  const offset = () => sheet.evaluate(el=>el.scrollTop);
  const trayBefore = await first.locator('.palette').boundingBox();
  const box = await sheet.boundingBox();
  const touch = await p.context().newCDPSession(p);
  const swipe = (type,y) => touch.send('Input.dispatchTouchEvent',{
    type,touchPoints:y===null?[]:[{x:box.x+80,y:box.y+y}]
  });
  await swipe('touchStart',155);
  await swipe('touchMove',110);
  await swipe('touchMove',45);
  await swipe('touchEnd',null);
  assert.ok(await offset()>60,'finger drag scrolls the paper');
  assert.equal(await frame(1).locator('.paper').evaluate(el=>el.scrollTop),0);
  assert.deepEqual(await first.locator('.palette').boundingBox(),trayBefore);
  assert.ok(await first.locator('#undo').isDisabled());
  async function backToTop() {
    await p.mouse.move(box.x+60,box.y+90);
    await p.mouse.wheel(0,-1200);
    await sheet.evaluate(el=>new Promise((resolve,reject)=>{
      let frames=120;
      function check(){
        if (!el.scrollTop) resolve();
        else if (--frames) requestAnimationFrame(check);
        else reject(Error('wheel did not scroll back to the top'));
      }
      check();
    }));
  }
  await backToTop();
  await p.mouse.move(box.x+80,box.y+140);
  await p.mouse.down({button:'middle'});
  await p.mouse.move(box.x+80,box.y+40,{steps:5});
  await p.mouse.up({button:'middle'});
  assert.ok(await offset()>60,'mouse pan scrolls the paper');
  assert.ok(await first.locator('#undo').isDisabled());
  await backToTop();
  const lines = [
    [[0,0],[35,48]],[[35,0],[0,48]],[[58,15],[95,15]],[[58,32],[95,32]]
  ];
  const digits=[[[[143,54],[143,-8],[109,32],[159,32]]],
    [[[108,0],[155,0],[124,55]]],
    [[[155,0],[115,0],[111,23],[133,18],[149,22],[157,34],[152,48],[137,55],[111,52]]]];
  for(let i=0;i<3;i++){
    const f=frame(i);
    await f.getByText(/用触控笔|已作答|已同步/).first().waitFor();
    const box=await f.locator('canvas').boundingBox();
    for(const stroke of [...lines,...digits[i]]){
      for(const [j,[x,y]] of stroke.entries()){
        await p.mouse.move(box.x+135+x,box.y+88+y,{steps:j?6:1});
        if(!j) await p.mouse.down();
      }
      await p.mouse.up();
    }
  }
  await frame(2).getByText(/已作答 3/).waitFor();
  // A paper-only edit must replace the saved bitmap before the group submits.
  const saved=()=>sqlite.prepare('SELECT revision,image,strokes FROM card_drafts WHERE exercise_id=? AND page=1').get(exercise_id);
  const inkOnly=saved();
  await first.locator('#paper-style').click();
  await first.locator('#paper-menu button[value="staff"]').click();
  await first.getByText(/已自动保存/).first().waitFor();
  const staff=saved();
  assert.ok(staff.revision>inkOnly.revision);
  assert.equal(staff.strokes,inkOnly.strokes);
  assert.ok(staff.image!==inkOnly.image);
  assert.equal(await frame(1).locator('#include-paper').isChecked(),false);
  await first.locator('#paper-style').click();
  await first.locator('#include-paper').click();
  await p.keyboard.press('Escape');
  await first.getByText(/已自动保存/).first().waitFor();
  assert.ok(saved().image===inkOnly.image);
  const pixels=()=>p.frames().slice(1).map(f=>f.evaluate(()=>document.querySelector('canvas').toDataURL()));
  const before=await Promise.all(pixels());
  assert.equal(new Set(before).size,3);
  await frame(1).locator('#question').click();
  await frame(1).getByRole('button',{name:'退出全屏'}).waitFor();
  const expanded=await frame(1).locator('.paper').boundingBox();
  assert.ok(expanded.width>1400 && expanded.height>400);
  assert.equal(await first.locator('#expand').getAttribute('aria-label'),'全屏');
  await p.screenshot({path:'dist/fullscreen-card.png'});
  await frame(1).getByRole('button',{name:'退出全屏'}).click();
  await frame(1).getByRole('button',{name:'全屏',exact:true}).waitFor();
  assert.deepEqual(await Promise.all(pixels()),before);
  await frame(1).locator('#undo').click();
  const after=await Promise.all(pixels());
  assert.deepEqual(after.map((s,i)=>s===before[i]),[true,false,true]);
  await frame(1).locator('#redo').click();
  assert.deepEqual(await Promise.all(pixels()),before);
  await frame(1).getByText(/已自动保存/).first().waitFor();
  await frame(2).getByText(/已作答 3/).waitFor();
  await p.mouse.move(0,0);
  await p.screenshot({path:'dist/three-frames.png'});
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM board_diagnostics WHERE stage LIKE 'slot_visible_%'").get().n,3);
  // Reload the first document with no local storage and restore from the worker.
  await p.locator('iframe').first().evaluate(el=>{el.srcdoc=el.srcdoc;});
  await first.getByText(/已自动保存/).waitFor();
  assert.deepEqual(await Promise.all(pixels()),before);
  await p.setViewportSize({width:1160,height:660});
  for (let i=0;i<3;i++) {
    const tray=await frame(i).locator('.palette').boundingBox();
    const canvas=await frame(i).locator('.paper').boundingBox();
    assert.ok(tray.x>=canvas.x && tray.x+tray.width<=canvas.x+canvas.width+1);
    assert.ok(tray.y>canvas.y+canvas.height/2);
    assert.ok(await frame(i).locator('#redo').evaluate(el=>el.getBoundingClientRect().right<=innerWidth));
  }
  await frame(2).getByText('统一交卷').click();
  await frame(2).getByText('确认交卷').waitFor();
  await frame(2).getByText('确认交卷').click();
  await frame(2).getByText(/已交卷/).first().waitFor();
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM answer_sheets').get().n,1);
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM card_drafts').get().n,0);
  assert.ok(await frame(2).locator('canvas').evaluate(c=>c.width<=480));
  // A fresh iframe has no draft or in-memory vectors. Only its submitted page can restore it.
  await p.locator('iframe').first().evaluate(el=>{el.srcdoc=el.srcdoc;});
  await first.getByText('本组已交卷').waitFor();
  await p.waitForFunction(()=>{
    const c=document.querySelector('iframe').contentDocument.querySelector('canvas');
    return c && c.width<=480 && c.getContext('2d').getImageData(0,0,c.width,c.height).data
      .some((v,i,a)=>i%4===0 && v<180 && a[i+3]===255);
  });
  assert.equal(await first.locator('.palette').isVisible(),false);
  await first.locator('#expand').click();
  await p.waitForFunction(()=>document.querySelector('iframe').contentDocument.querySelector('canvas').width>480);
  await first.locator('#expand').click();
  await p.waitForFunction(()=>document.querySelector('iframe').contentDocument.querySelector('canvas').width<=480);
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM answer_sheets').get().n,1);
});
