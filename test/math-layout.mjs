import test from 'node:test';
import assert from 'node:assert/strict';
import { card } from '../build.mjs';
const {chromium} = await import(process.env.PLAYWRIGHT_PATH || 'playwright');

import { examples } from './math-examples.mjs';
test('offline inline and display math, layout, safe fallback',async t=>{
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const p = await browser.newPage({viewport:{width:1480,height:690},offline:true});
  p.on('pageerror',e=>console.error(e.message));
  await p.setContent('<style>body{margin:14px;background:#eeeae4;display:flex;gap:12px}iframe{border:0;width:100%;height:650px;border-radius:16px}</style>');
  await p.evaluate(({card,examples})=>{
    const frames = new Map();
    window.onmessage=e=>{
      if (!frames.has(e.source)) return;
      const {id,method} = e.data;
      const send = m=>e.source.postMessage({jsonrpc:'2.0',...m},'*');
      if (method==='ui/notifications/initialized') send({method:'ui/notifications/tool-result',
        params:{structuredContent:{bound_session:'demo',exercise_id:'demo',questions:[frames.get(e.source)]}}});
      if (id) send({id,result:{}});
    };
    for (const question of examples) {
      const frame = document.createElement('iframe');
      frame.srcdoc=card;
      document.body.append(frame);
      frames.set(frame.contentWindow,question);
    }
  },{card,examples});
  for(const f of p.frames().slice(1)){
    await f.locator('.katex-display').waitFor({timeout:4000});
    await f.evaluate(()=>document.fonts.ready);
    assert.equal(await f.locator('.formula-source').count(),0);
    assert.equal(await f.locator('#question').evaluate(el=>el.scrollHeight<=el.clientHeight+1),true);
    assert.equal(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.equal(await f.evaluate(()=>[...document.fonts].some(font=>font.status==='loaded')),true);
  }
  await p.screenshot({path:'dist/math-layout.png'});
  const first=p.frames()[1];
  assert.equal(await first.locator('strong').count(),1);
  assert.equal(await first.locator('.inline-formula').count(),1);
  await first.evaluate(()=>renderProblem(document.getElementById('question'),'<img src=x> $\\badcmd{x}$ and $x^2$'));
  assert.equal(await first.locator('#question img').count(),0);
  assert.equal(await first.locator('.formula-source').count(),1);
  assert.equal(await first.locator('.katex').count(),1);
});
