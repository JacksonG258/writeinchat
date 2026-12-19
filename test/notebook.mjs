import test from 'node:test';
import assert from 'node:assert/strict';
import {freehand} from '../build.mjs';
const engines=await import(process.env.PLAYWRIGHT_PATH||'playwright');
for (const engine of ['chromium','webkit']) test(engine+' independent sheets, editing sent strokes and opt-in local copy',async t=>{
  const b=await engines[engine].launch();
  t.after(()=>b.close());
  const p=await b.newPage({locale:'zh-CN',viewport:{width:840,height:920},hasTouch:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(7000);
  await p.route('https://example.org/**',r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}iframe{border:0;width:100%;height:900px}</style><iframe></iframe>'}));
  await p.goto('https://example.org/');
  await p.evaluate(({html,canvas_id})=>{
    const frame=document.querySelector('iframe');
    window.reopen=()=>frame.srcdoc=html;
    window.calls=[];
    window.onmessage=e=>{
      if(e.source!==frame.contentWindow)return;
      const {method,params,id}=e.data;
      const send=data=>e.source.postMessage({jsonrpc:'2.0',...data},'*');
      if(method==='ui/notifications/initialized')send({method:'ui/notifications/tool-result',params:{mode:'freehand',canvas_id,paper_style:"ruled",count:3,ui_language:{language:'zh',revision:1}}});
      if(method==='ui/message'||method==='tools/call')calls.push({method,params});
      if(id)send({id,result:{hostContext:{platform:'mobile'},mode:params?.mode}});
    };
    reopen();
  },{html:freehand,canvas_id:crypto.randomUUID()});
  const f=p.frameLocator('iframe'),click=id=>f.locator('#'+id).click();
  const page=async n=>f.getByText(n+' / 3',{exact:true}).waitFor();
  const stroke=async x=>f.locator('canvas').evaluate((el,x)=>{
    const b=el.getBoundingClientRect();
    for(const [type,y] of [['pointerdown',40],['pointermove',80],['pointerup',125]])
      el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'pen',pointerId:1,clientX:x+b.x,clientY:y+b.y}));
  },x);
  await page(1);
  const picker=f.locator('#paper-style');
  assert.equal(await picker.evaluate(el=>el.value),'ruled');
  const menu=f.locator('#paper-menu');
  assert.deepEqual(await menu.locator('button').allTextContents(),['空白纸','方格纸','横线纸','点阵纸','细方格','坐标纸','等距网格','康奈尔笔记','五线谱','英文四线格','田字格','米字格']);
  await picker.click();
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Escape');
  assert.ok(await menu.isHidden());
  assert.equal(await picker.evaluate(el=>el.value),'ruled');
  await stroke(100);
  const image=()=>f.locator('canvas').evaluate(()=>pages[0].export().image);
  const original=await image();
  assert.ok(original);
  const patterns=new Set();
  for(const name of ['blank','grid','ruled','fine','graph','isometric','cornell','staff','english','tian','mi','dotted']) {
    await picker.click();
    await menu.locator('button[value="'+name+'"]').click();
    assert.ok(await menu.isHidden());
    assert.equal(await menu.locator('[aria-pressed=true]').evaluate(el=>el.value),name);
    const style=await f.locator('.paper').evaluate(e=>getComputedStyle(e).background);
    assert.ok(!patterns.has(style),'distinct guides for '+name);
    patterns.add(style);
    assert.ok(await f.locator('#undo').isEnabled());
    const enabled=['graph','isometric','staff','english','tian','mi'].includes(name);
    const include=menu.locator('#include-paper');
    assert.equal(await include.isChecked(),enabled);
    assert.equal(await include.isDisabled(),name==='blank');
    assert.equal((await image())!==original,enabled,name);
    if (name==='staff') {
      const lines=await f.locator('canvas').evaluate(async()=>{
        const image=new Image();
        image.src='data:image/png;base64,'+pages[0].export().image;
        await image.decode();
        const c=document.createElement('canvas');
        c.width=image.width;
        c.height=Math.round(c.width/20*2.8);
        const ctx=c.getContext('2d');
        ctx.drawImage(image,0,0);
        const pixels=ctx.getImageData(c.width-8,0,1,c.height).data;
        const rows=[];
        for(let y=0;y<c.height;y++) if(pixels[y*4]<245 && (!y || pixels[y*4-4]>=245)) rows.push(y);
        return rows;
      });
      assert.equal(lines.length,5);
    }
    if (name!=='blank') {
      await picker.click();
      await include.click();
      assert.equal((await image())===original,enabled,name+' override');
      await p.keyboard.press('Escape');
    }
  }
  await click('next-sheet');await page(2);
  assert.equal(await picker.evaluate(el=>el.value),'ruled');
  assert.ok(await f.locator('#submit').isDisabled());
  await stroke(180);
  await click('undo');
  await click('prev-sheet');await page(1);
  assert.equal(await picker.evaluate(el=>el.value),'dotted');
  assert.ok(await menu.locator('#include-paper').isChecked());
  assert.ok(await f.locator('#submit').isEnabled());
  await click('submit');
  await f.locator('#edit-sheet').waitFor();
  await click('next-sheet');await page(2);
  assert.ok(await f.locator('#redo').isEnabled());
  await click('redo');
  await click('prev-sheet');await page(1);
  await click('edit-sheet');
  assert.ok(await f.locator('#undo').isEnabled());
  await stroke(200);
  await click('submit');
  await click('keep-copy');
  await f.getByText('已在此设备保留副本').waitFor();
  assert.match(await p.evaluate(()=>calls[0].params.content[1].text),/点阵纸/);
  assert.deepEqual(await p.evaluate(()=>calls.map(c=>c.method)),['ui/message','ui/message']);
  assert.ok(await p.evaluate(()=>calls[0].params.content[0].data!==calls[1].params.content[0].data));
  await p.evaluate(()=>reopen());
  await f.getByText('已恢复本机副本').waitFor();
  assert.equal(await picker.evaluate(el=>el.value),'dotted');
  assert.ok(await menu.locator('#include-paper').isChecked());
  await click('keep-copy');
  await f.getByText('已移除本机副本').waitFor();
  await click('next-sheet');await page(2);
  await f.getByText('已恢复本机草稿').waitFor();
  await click('new-sheet');
  await f.getByText('4 / 4').waitFor();
  assert.equal(await f.locator('canvas').count(),1);
  for(const width of [820,375,320]) {
    await p.setViewportSize({width,height:850});
    // Wait for the new viewport *inside* the iframe and palette ResizeObserver.
    await p.waitForFunction(w=>document.querySelector('iframe').contentWindow.innerWidth===w,width);
    await f.locator('body').evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const dims=await f.locator('body').evaluate(el=>[el.scrollWidth,innerWidth,
      document.querySelector('#submit').offsetTop,document.querySelector('#expand').offsetTop]);
    assert.ok(dims[0]<=dims[1],JSON.stringify(dims));
    assert.equal(dims[2],dims[3],'send and expand share one row');
    await picker.click();
    assert.ok(await menu.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight && el.scrollWidth<=el.clientWidth;
    }));
    await p.keyboard.press('Escape');
  }
  await p.evaluate(()=>reopen());
  await f.getByText('1 / 4').waitFor();
  assert.ok(await f.locator('#submit').isDisabled());
  assert.deepEqual(errors,[]);
});
