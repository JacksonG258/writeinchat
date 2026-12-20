// Exercise the built MCP resource in real iframes. Only the ChatGPT host is mocked.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
const drivers=await import(process.env.PLAYWRIGHT_PATH || 'playwright');
async function rpc(method,params={}){
  const res=await worker.fetch(new Request('https://example.org/mcp',{
    method:'POST',headers:{'oai-authenticated-user-id':'tester'},
    body:JSON.stringify({id:1,jsonrpc:'2.0',method,params})
  }),{},{});
  return (await res.json()).result;
}
const tool=(await rpc('tools/list')).tools.find(t=>t.name==='insert_canvas');
const html=(await rpc('resources/read',{uri:tool._meta.ui.resourceUri})).contents[0].text;
const insert=guide=>rpc('tools/call',{name:tool.name,arguments:{first_message_language:'zh',guide}});
for(const engine of ['chromium','webkit']) test(engine+' sends the drawing, protects edits and skips grading',async t=>{
  const browser=await drivers[engine].launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({locale:'zh-CN',viewport:{width:820,height:1000},hasTouch:true,deviceScaleFactor:2});
  p.setDefaultTimeout(7000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('https://example.org/**',route=>route.fulfill({contentType:'text/html',
    body:'<style>body{margin:0}iframe{width:100%;height:720px;border:0}</style><iframe></iframe>'}));
  await p.goto('https://example.org/');
  await p.evaluate(({html,first,second})=>{
    const el=document.querySelector('iframe');
    window.state={attempts:0,images:0,calls:0,fail:true};
    window.readDraft = () => new Promise((resolve,reject)=>{
      const req=indexedDB.open('writeinchat-freehand',1);
      req.onsuccess=()=>{
        const db=req.result;
        const read=db.transaction('drafts').objectStore('drafts').get('writeinchat:freehand:'+first.structuredContent.canvas_id);
        read.onsuccess=()=>{db.close();resolve(read.result?JSON.parse(read.result).strokes:null)};
        read.onerror=()=>reject(read.error);
      };
      req.onerror=()=>reject(req.error);
    });
    window.mount=(other=false)=>{state.doc=other?second:first;el.srcdoc=html};
    window.onmessage=async e=>{
      if(e.source!==el.contentWindow)return;
      const {method,id,params}=e.data;
      const send=data=>e.source.postMessage({jsonrpc:'2.0',...data},'*');
      if(method==='ui/notifications/initialized'){
        send({method:'ui/notifications/tool-result',params:state.doc});
      }
      if(!id)return;
      if(method==='ui/initialize') return send({id,result:{hostCapabilities:{
        message:{text:{}},experimental:{'openai/message':{}}
      },hostContext:{platform:'mobile'}}});
      if(method==='ui/request-display-mode'){
        el.style.height=params.mode==='fullscreen'?'100dvh':'720px';
        return send({id,result:{mode:params.mode}});
      }
      if(method==='ui/message'){
        state.attempts++;
        if(state.fail)return send({id,result:{isError:true}});
        const [block]=params.content;
        state.valid=params.role==='user' && params.content.length===1 && block.type==='image' &&
          params._meta['openai/message'].target==='active' && params._meta['openai/message'].send===true;
        const img=new Image();
        img.src='data:'+block.mimeType+';base64,'+block.data;
        await img.decode();
        const c=document.createElement('canvas');
        c.width=img.width;c.height=img.height;
        const ctx=c.getContext('2d');
        ctx.drawImage(img,0,0);
        const pixels=ctx.getImageData(0,0,img.width,img.height).data;
        state.hd=img.width>=1200 && pixels[0]===255 && pixels[3]===255 &&
          pixels.some((v,i)=>i%4===0 && v<100 && pixels[i+3]===255);
        // The web frame top is y=32 on 1200-wide paper, far from the test strokes.
        state.hasGuide=ctx.getImageData(img.width/2,Math.round(img.width*32/1200),1,1).data[0]<200;
        state.images++;
      } else state.calls++;
      send({id,result:{}});
    };
    mount();
  },{html,first:await insert({template:'web',caption:'画出新的位置'}),second:await insert()});
  const f=p.frameLocator('iframe'),canvas=f.locator('canvas'),send=f.locator('#submit');
  await canvas.waitFor();
  await f.getByText('画出新的位置').waitFor();
  assert.match(await canvas.evaluate(c=>c.style.backgroundImage),/data:image/);
  assert.equal(await send.textContent(),'发送');
  assert.ok(await send.isDisabled());
  assert.equal(await f.getByText(/交卷|练习|点评/).count(),0);
  await f.locator('#grip').click();
  assert.ok(!await f.locator('#pen').isVisible());
  await f.locator('#grip').click();
  await f.locator('#expand').click();
  await f.getByRole('button',{name:'退出全屏'}).waitFor();
  const stroke=async()=>canvas.evaluate(c=>{
    const b=c.getBoundingClientRect();
    for(const [type,x,y] of [['pointerdown',80,80],['pointermove',130,150],['pointerup',250,90]]) {
      c.dispatchEvent(new PointerEvent(type,{pointerType:'pen',pointerId:7,pressure:.6,bubbles:true,
        clientX:b.x+x,clientY:b.y+y}));
    }
  });
  await stroke();
  assert.ok(await send.isEnabled());
  await f.locator('#eraser').click();
  await stroke();
  assert.ok(await send.isDisabled(),'fully erased page is blank');
  await f.locator('#undo').click();
  assert.ok(await send.isEnabled());
  await f.locator('#expand').click();
  await f.getByRole('button',{name:'全屏',exact:true}).waitFor();
  await p.waitForFunction(async()=>!localStorage.length && (await readDraft())?.length===1);
  const draft=await p.evaluate(()=>readDraft());
  await p.evaluate(()=>mount(true));
  await p.waitForFunction(()=>document.querySelector('iframe').contentDocument.querySelector('canvas') &&
    document.querySelector('iframe').contentDocument.querySelector('#submit').disabled);
  await p.evaluate(()=>mount());
  await f.getByText('已恢复本机草稿').waitFor();
  await p.context().setOffline(true);
  await send.click();
  await f.getByText(/离线中/).waitFor();
  assert.ok(await send.isEnabled());
  assert.equal(await p.evaluate(()=>state.attempts),0);
  await p.context().setOffline(false);
  await send.click();
  await f.getByText(/未能发送/).waitFor();
  assert.ok(await send.isEnabled());
  assert.deepEqual(await p.evaluate(()=>readDraft()),draft);
  await p.evaluate(()=>{state.fail=false});
  await send.evaluate(btn=>{btn.click();btn.click()});
  await f.getByText('已发送到当前对话').waitFor();
  assert.deepEqual(await p.evaluate(()=>[state.attempts,state.images,state.calls,state.valid,state.hd,localStorage.length]),
    [2,1,0,true,true,0]);
  assert.equal(await p.evaluate(()=>readDraft()),null);
  assert.ok(await p.evaluate(()=>state.hasGuide));
  assert.ok(await canvas.evaluate(c=>c.width<=480));
  assert.deepEqual(errors,[]);
});
