import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import {readFile} from 'node:fs/promises';
const engines=await import(process.env.PLAYWRIGHT_PATH||'playwright');

for (const engine of ['chromium','webkit']) test(engine+' interactive homepage with no external ink transport',async t=>{
  const b=await engines[engine].launch();
  t.after(()=>b.close());
  const p=await b.newPage({viewport:{width:1150,height:810},hasTouch:true});
  p.setDefaultTimeout(5000);
  const errors=[],requests=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async route=>{
    const req=route.request();
    const url=new URL(req.url());
    if(url.origin!=='https://example.org'||req.method()!=='GET'||url.pathname==='/mcp'){
      errors.push(req.url());return route.abort();
    }
    requests.push(url.pathname);
    const response=await worker.fetch(new Request(url));
    if(!response.ok)errors.push(String(url));
    await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),
      body:Buffer.from(await response.arrayBuffer())});
  });
  await p.goto('https://example.org/');
  const pad=p.locator('#pad');
  const bitmap=()=>pad.evaluate(el=>el.toDataURL());
  const click=id=>p.locator('#'+id).click();
  await p.waitForFunction(()=>document.querySelector('#pad').width>400);
  const sample=await bitmap();
  await click('clear');
  const blank=await bitmap();
  assert.ok(sample!==blank);
  assert.ok(await p.locator('#preview').isDisabled());
  await click('undo');
  assert.ok(await bitmap()===sample);
  await click('redo');
  const box=await pad.boundingBox();
  const draw=async()=>{
    await p.mouse.move(box.x+50,box.y+70);
    await p.mouse.down();
    await p.mouse.move(box.x+155,box.y+70,{steps:15});
    await p.mouse.up();
  };
  await draw();
  const line=await bitmap();
  assert.ok(line!==blank);
  await click('eraser');
  await draw();
  assert.ok(await bitmap()!==line);
  await click('undo');
  assert.ok(await bitmap()===line);
  await click('paper-toggle');
  assert.equal(await p.locator('#papers button').count(),12);
  await p.locator('#papers button[value=mi]').click();
  assert.equal(await p.locator('#demo').getAttribute('data-paper'),'mi');
  assert.ok(await bitmap()===line);
  await click('preview');
  assert.ok(await p.locator('dialog').isVisible());
  const download=p.waitForEvent('download');
  await click('download');
  const png=await readFile(await (await download).path());
  assert.equal(png.subarray(1,4).toString(),'PNG');
  await click('resume');
  await p.setViewportSize({width:320,height:750});
  await p.emulateMedia({colorScheme:'dark'});
  await click('language');
  await p.locator('html[lang=zh-CN]').waitFor({state:'attached'});
  await click('clear');
  const small=await pad.boundingBox();
  await p.touchscreen.tap(small.x+65,small.y+93);
  assert.ok(await p.locator('#preview').isEnabled());
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.ok(requests.includes('/demo.js'));
  assert.deepEqual(errors,[]);
});
