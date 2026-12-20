// WebKit writer and Chromium receiver. Only the ChatGPT UI bridge is simulated.
// By default use a throwaway in-memory Worker. Never send to production.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {localWorker} from './local-worker.mjs';
import app from '../dist/server/index.js';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_PATH || 'playwright');
const remote=process.env.WIC_TEST_ORIGIN;
async function backend(t){
  if (remote) {
    const config=JSON.parse(await readFile('.wrangler/stage.json','utf8'));
    assert.match(remote,/^https:\/\/wic-infra-test-[a-f0-9]{8}\.[\w-]+\.workers\.dev$/);
    assert.equal(new URL(remote).hostname.split('.')[0],config.name);
    const {STAGE_TOKEN}=JSON.parse(await readFile('.wrangler/auth.json','utf8'));
    return body=>fetch(remote+'/mcp',{method:'POST',headers:{authorization:'Bearer '+STAGE_TOKEN},body});
  }
  const {DB,ctx}=await localWorker(t);
  return body=>app.fetch(new Request('https://example.org/mcp',{method:'POST',
    headers:{'oai-authenticated-user-id':'tester'},body}),{DB},ctx);
}
test('paired sending, competing receivers, confirmation loss and idle fallback',async t=>{
  const invoke=await backend(t);
  const counts={};
  const rpc=async(method,params={})=>{
    const op=params.arguments?.action??params.name??method;
    counts[op]=(counts[op]||0)+1;
    const res=await invoke(JSON.stringify({jsonrpc:'2.0',method,params,id:1}));
    assert.equal(res.status,200);
    const {result,error}=await res.json();
    assert.ok(!error,JSON.stringify(error));
    return result;
  };
  const open=async()=>rpc('tools/call',{name:'open_writing_pad',arguments:{first_message_language:'zh',paper_style:'staff'}});
  const {tools}=await rpc('tools/list');
  const uri=tools.find(t=>t.name==='open_writing_pad')._meta.ui.resourceUri;
  const html=(await rpc('resources/read',{uri})).contents[0].text;
  const doc=await open();
  const errors=[];
  const b=await chromium.launch();
  t.after(()=>b.close());
  const w=await webkit.launch();
  t.after(()=>w.close());
  const mount=async(mobile,initial=doc,virtualTime=false)=>{
    const p=await (mobile?w:b).newPage({locale:'zh-CN',viewport:{width:820,height:1040},hasTouch:mobile,deviceScaleFactor:2});
    p.setDefaultTimeout(14000);
    if(virtualTime)await p.clock.install();
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('https://example.org/**',r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}iframe{width:100%;height:100dvh;border:0}</style><iframe></iframe>'}));
    await p.goto('https://example.org/');
    await p.exposeFunction('relay',params=>rpc('tools/call',params));
    await p.evaluate(({html,initial,mobile})=>{
      const frame=document.querySelector('iframe');
      window.images=[];
      window.reject=false;
      window.onmessage=async e=>{
        if(e.source!==frame.contentWindow)return;
        const {id,method,params}=e.data;
        const send=data=>e.source.postMessage({jsonrpc:'2.0',...data},'*');
        if(method==='ui/initialize')return send({id,result:{hostCapabilities:{message:{image:{},text:{}}},
          hostContext:{platform:mobile?'mobile':'desktop',displayMode:'inline'}}});
        if(method==='ui/notifications/initialized')return send({method:'ui/notifications/tool-result',params:initial});
        if(!id)return;
        if(method==='tools/call'){
          (window.actions??=[]).push(params.arguments.action || 'status');
          const result=await window.relay(params);
          if(window.loseOffer && params.arguments.action==='offer') return send({id,error:{message:'Lost acknowledgement'}});
          return send({id,result});
        }
        if(method==='ui/message'){
          if(window.reject)return send({id,result:{isError:true}});
          if(params.role!=='user'||params.content.length!==1||params.content[0].type!=='image')throw Error('Wrong message');
          const img=new Image();
          img.src='data:'+params.content[0].mimeType+';base64,'+params.content[0].data;
          await img.decode();
          if(img.width<1200)throw Error('Degraded export');
          images.push(params.content[0].data);
        }
        send({id,result:{mode:params?.mode}});
      };
      frame.srcdoc=html;
    },{html,initial,mobile});
    const f=p.frameLocator('iframe');
    if(mobile) await f.locator('canvas').waitFor();
    else await f.getByText('等待 iPad 发送').waitFor();
    return {p,f,n:()=>p.evaluate(()=>images.length)};
  };
  const a=await mount(false),second=await mount(false),pad=await mount(true);
  const receivers=async()=>await a.n()+await second.n();
  assert.equal(await a.f.locator('canvas').count(),0);
  await pad.f.locator('#expand').click();
  await pad.f.getByRole('button',{name:'退出全屏'}).waitFor();
  const draw=async(writer,x)=>writer.f.locator('canvas').evaluate((el,x)=>{
    const b=el.getBoundingClientRect();
    for(const [type,y] of [['pointerdown',80],['pointermove',150],['pointerup',210]])
      el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'pen',pointerId:2,
        clientX:b.x+x+(y%80),clientY:b.y+y,pressure:.7}));
  },x);
  const submit=()=>pad.f.locator('#submit').click();
  const delays=[];
  for(const x of [150,300]){
    await draw(pad,x);
    const start=Date.now();
    await submit();
    await pad.f.getByText(/已从电脑发出/).waitFor();
    delays.push(Date.now()-start);
    assert.equal(await receivers(),delays.length);
    assert.equal(await pad.n(),0);
    assert.ok(await pad.f.locator('#submit').isDisabled());
    assert.ok(await pad.f.getByRole('button',{name:'退出全屏'}).isVisible());
  }
  const images=[...await a.p.evaluate(()=>images),...await second.p.evaluate(()=>images)];
  assert.notEqual(images[0],images[1]);
  await pad.f.locator('#last-drawing').click();
  assert.ok(await pad.f.locator('#undo').isEnabled());
  await a.p.evaluate(()=>window.reject=true);
  await second.p.evaluate(()=>window.reject=true);
  await submit();
  await pad.f.getByText(/发送结果未知/).waitFor();
  assert.ok(await pad.f.locator('#submit').isEnabled());
  assert.equal(await pad.n(),0);
  assert.equal(await receivers(),2);
  const offlinePad=await mount(true,await open());
  await draw(offlinePad,80);
  await offlinePad.f.locator('#submit').click();
  await offlinePad.f.getByText(/已从此设备发出/).waitFor();
  assert.equal(await offlinePad.n(),1);
  if(!remote){
    await a.p.evaluate(()=>window.reject=false);
    await second.p.evaluate(()=>window.reject=false);
    await pad.p.evaluate(()=>window.loseOffer=true);
    await submit();
    await pad.f.getByText(/已从电脑发出/).waitFor();
    assert.equal(await receivers(),3);
    assert.equal(await pad.n(),0);
    assert.ok(await pad.f.locator('#submit').isDisabled());
    await draw(pad,240);
    await a.f.locator('#link-toggle').click();
    await second.f.locator('#link-toggle').click();
    await pad.p.evaluate(()=>window.loseOffer=false);
    await submit();
    await pad.f.getByText(/已从此设备发出/).waitFor();
    assert.equal(await pad.n(),1);
    assert.equal(await receivers(),3);
  }
  if(!remote){
    // Realistic quiet chat: keep receiving below the fold, but park on pagehide
    // and stop completely after 15 idle minutes. Advance only this browser's clock.
    const idle=await mount(false,await open(),true);
    const actions=()=>idle.p.evaluate(()=>window.actions);
    const advance=ms=>idle.p.clock.fastForward(ms);
    const lifecycle=name=>idle.f.locator('main').evaluate((el,name)=>{
      window.dispatchEvent(new PageTransitionEvent(name,{persisted:true}));
    },name);
    assert.deepEqual(await actions(),['ready','status']);
    await lifecycle('pagehide');
    await advance(240000);
    assert.deepEqual(await actions(),['ready','status']);
    await lifecycle('pageshow');
    await idle.p.waitForFunction(()=>window.actions.length>=4);
    await idle.f.getByText('等待 iPad 发送').waitFor();
    await advance(901000);
    await idle.f.getByText('双屏已暂停').waitFor();
    const asleep=await actions();
    assert.deepEqual(asleep,['ready','status','ready','status']);
    await advance(90000);
    assert.deepEqual(await actions(),asleep);
    await idle.f.getByRole('button',{name:'继续接收'}).click();
    await idle.f.getByText('等待 iPad 发送').waitFor();
    assert.deepEqual(await actions(),[...asleep,'ready','status']);
    await idle.f.getByRole('button',{name:'暂停接收'}).click();
    await advance(120000);
    assert.deepEqual(await actions(),[...asleep,'ready','status']);
  }
  if (!remote) {
    const paired=await open();
    const receiver=await mount(false,paired),writer=await mount(true,paired);
    const update=async(template,caption)=>rpc('tools/call',{name:'update_writing_pad',
      arguments:{canvas_id:paired.structuredContent.canvas_id,guide:{template,caption}}});
    await update('web','圈出导航的位置');
    await writer.f.getByText('圈出导航的位置').waitFor();
    assert.ok(await writer.f.locator('#submit').isDisabled(),'underlay alone is not a drawing');
    await draw(writer,185);
    await update('motion','画出移动方向');
    await writer.f.getByText(/有新底稿/).waitFor();
    assert.equal(await writer.f.locator('#guide-caption').textContent(),'圈出导航的位置');
    await writer.p.evaluate(()=>{const el=document.querySelector('iframe');el.srcdoc=el.srcdoc});
    await writer.f.getByText(/已恢复本机草稿/).waitFor();
    await writer.f.getByText(/有新底稿/).waitFor();
    assert.equal(await writer.f.locator('#guide-caption').textContent(),'圈出导航的位置');
    await writer.f.locator('#submit').click();
    await writer.f.getByText('画出移动方向').waitFor();
    assert.equal(await receiver.n(),1);
    assert.equal(await writer.n(),0);
    assert.equal(await receiver.f.locator('canvas').count(),0);
    await writer.f.locator('#last-drawing').click();
    await writer.f.getByText('圈出导航的位置').waitFor();
    assert.ok(await writer.f.locator('#submit').isEnabled());
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({remote:!!remote,delays,counts}));
});
