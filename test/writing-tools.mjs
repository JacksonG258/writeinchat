import test from 'node:test';
import assert from 'node:assert/strict';
import {freehand} from '../build.mjs';
const engines=await import(process.env.PLAYWRIGHT_PATH||'playwright');

for(const engine of ['chromium','webkit']) test(engine+' pen colors, highlighter, stroke erasing and page-local clear',async t=>{
  const browser=await engines[engine].launch();
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:760,height:720}});
  p.setDefaultTimeout(5000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('https://example.org/**',r=>r.fulfill({contentType:'text/html',
    body:'<style>body{margin:0}iframe{width:100%;height:100vh;border:0}</style><iframe></iframe>'}));
  await p.goto('https://example.org/');
  await p.evaluate(({html,id})=>{
    const frame=document.querySelector('iframe');
    window.reopen=()=>frame.srcdoc=html;
    window.onmessage=e=>{
      if(e.source!==frame.contentWindow)return;
      const send=value=>e.source.postMessage({jsonrpc:'2.0',...value},'*');
      if(e.data.method==='ui/notifications/initialized')send({method:'ui/notifications/tool-result',
        params:{canvas_id:id,mode:'freehand',count:2,ui_language:{language:'en',revision:1}}});
      if(e.data.id)send({id:e.data.id,result:{hostContext:{platform:'mobile'}}});
    };
    reopen();
  },{html:freehand,id:crypto.randomUUID()});
  const f=p.frameLocator('iframe'), canvas=f.locator('#ink');
  const click=id=>f.locator('#'+id).click();
  const option=key=>f.locator('[data-tool="'+key+'"]').click();
  const sizes=()=>canvas.evaluate(()=>pages[0].strokes.map(s=>[s.color,s.size,!!s.marker]));
  const image=()=>canvas.evaluate(()=>pages[0].export().image);
  const draw=(x,y,x2,y2)=>canvas.evaluate((c,[x,y,x2,y2])=>{
    const box=c.getBoundingClientRect();
    for(const [type,u,v] of [['pointerdown',x,y],['pointermove',(x+x2)/2,(y+y2)/2],['pointerup',x2,y2]])
      c.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'pen',pointerId:5,pressure:.5,clientX:box.x+u,clientY:box.y+v}));
  },[x,y,x2,y2]);
  await canvas.waitFor();
  assert.ok(await f.locator('.ink-menu').isHidden());
  await click('ink-options');
  await f.locator('[data-color="#2360ce"]').click();
  await draw(80,70,260,70);
  await click('ink-options');
  await option('marker');
  await f.locator('[data-color="#ffcd18"]').click();
  await draw(80,145,260,145);
  assert.deepEqual(await sizes(),[['#2360ce',5,false],['#ffcd18',44,true]]);
  const both=await image();
  const pixels=await canvas.evaluate(c=>{
    const scale=c.width/c.clientWidth;
    return [70,145].map(y=>Array.from(c.getContext('2d').getImageData(140*scale,y*scale,1,1).data));
  });
  assert.deepEqual(pixels[0],[35,96,206,255]);
  assert.ok(pixels[1][0]>240 && pixels[1][2]<50 && pixels[1][3]>90 && pixels[1][3]<130);
  const ring=f.locator('.eraser-preview > div');
  const checkRing=async(x,y,size)=>{
    const b=await ring.boundingBox(), c=await canvas.boundingBox();
    assert.ok(b && Math.abs(b.width-c.width*size/1200)<.2 && Math.abs(b.height-b.width)<.02);
    assert.ok(Math.abs(b.x+b.width/2-x)<1 && Math.abs(b.y+b.height/2-y)<1);
  };
  await click('eraser');
  const box=await canvas.boundingBox();
  const x=Math.round(box.x+110), y=Math.round(box.y+120);
  await p.mouse.move(x,y);
  await checkRing(x,y,32);
  assert.ok(await image()===both);
  await p.keyboard.down('Shift');
  await p.mouse.down();
  assert.ok(await ring.isHidden());
  await p.mouse.up();
  await p.keyboard.up('Shift');
  await p.mouse.move(x+10,y);
  await checkRing(x+10,y,32);
  await p.mouse.move(2,2);
  assert.ok(await ring.isHidden());
  await click('ink-options');
  await f.locator('#eraser-size').evaluate(el=>{el.value=64; el.dispatchEvent(new Event('input'));});
  await option('whole');
  await p.keyboard.press('Escape');
  await canvas.evaluate(c=>{
    const rect=c.getBoundingClientRect();
    c.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'pen',pointerId:5,
      clientX:rect.left+140,clientY:rect.top+30}));
  });
  await checkRing(box.x+140,box.y+30,64);
  await canvas.evaluate(c=>{
    const rect=c.getBoundingClientRect();
    c.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerType:'pen',pointerId:5,
      clientX:rect.left+140,clientY:rect.top+105}));
  });
  assert.ok(await ring.isHidden());
  assert.deepEqual(await sizes(),[['#ffcd18',44,true]]);
  assert.ok(await f.locator('#submit').isEnabled());
  await click('undo');assert.ok(await image()===both);
  await click('redo');assert.equal((await sizes()).length,1);
  await click('undo');
  await draw(150,20,150,200);
  assert.deepEqual(await sizes(),[]);
  await click('undo');assert.ok(await image()===both);
  await click('ink-options');await click('clear');
  assert.ok(await f.locator('#submit').isDisabled());
  await click('next-sheet');await f.getByText('2 / 2').waitFor();
  assert.ok(await f.locator('#undo').isDisabled());
  await click('prev-sheet');await f.getByText('1 / 2').waitFor();
  await click('undo');assert.ok(await image()===both);
  await click('redo');assert.deepEqual(await sizes(),[]);
  await click('undo');
  await p.evaluate(()=>reopen());
  await f.locator('#undo:enabled').waitFor();
  assert.ok(await image()===both);
  await p.setViewportSize({width:320,height:550});
  await click('ink-options');
  assert.ok(await f.locator('.ink-menu').evaluate(el=>{
    const b=el.getBoundingClientRect();
    return b.left>=0 && b.top>=0 && b.right<=innerWidth && b.bottom<=innerHeight && el.scrollWidth<=el.clientWidth;
  }));
  await p.keyboard.press('Escape');
  assert.deepEqual(errors,[]);
});
