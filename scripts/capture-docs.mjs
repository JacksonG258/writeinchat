// Run from the repository root with Playwright and Chromium installed.
// All pen input is synthetic. No user account, saved drafts or network calls.
import {freehand,card} from '../build.mjs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch();
const assets='docs/assets/';
const circle=(x,y,r)=>Array.from({length:41},(_,i)=>[x+r*Math.cos(i*Math.PI/20),y+r*Math.sin(i*Math.PI/20)]).flat();
const box=(x,y,w,h)=>[x,y,x+w,y,x+w,y+h,x,y+h,x,y];
// A small travel postcard wireframe. Coordinates are CSS pixels on the sheet.
const sketch=[
  box(69,24,427,192),[187,215,222,153,283,124,384,57,414,81,435,72,496,118],
  [217,215,242,173,282,169,358,119,388,134,428,117,496,159],
  [290,215,346,183,373,189,426,157,496,180],circle(313,77,23),
  [100,105,102,62,119,61,127,65,127,73,123,81,101,84,115,85,132,104],
  [142,70,148,70],[145,71,142,104],[138,104,151,104],
  [161,103,163,67,177,69,187,79,188,92,182,100,161,103],
  [223,74,216,67,206,69,199,80,198,94,204,103,216,102,223,94,223,86,212,86],
  [257,67,234,69,232,103,256,101],[235,85,251,83],
  [101,122,187,121],[101,130,164,129],box(101,155,76,26),[119,168,158,167]
];
const cube=[[78,115,172,61,266,115,173,169,78,115,78,223,173,278,266,224,266,115],
  [173,169,173,278],[112,137,112,240],[143,153,143,257],[211,149,211,255],[240,131,240,239]];
const solution=[
  [115,55,118,48,128,44,137,46,141,53,138,61,112,82,142,81],
  [151,54,158,52,175,80],[176,52,157,78,150,80],[200,66,227,65],[201,75,225,74],
  [264,43,252,56,251,71,255,80,265,81,273,76,274,66,267,61,252,65],
  [147,124,155,123,177,150],[178,122,155,149,148,150],[201,134,225,134],[201,143,225,142],
  [248,116,265,111,271,114,271,121,259,131,269,129,275,134,273,143,265,150,254,151,246,147],
  [300,138,311,150,338,110]
];
async function draw(frame,paths){
  await frame.locator('canvas').evaluate((el,paths)=>{
    const b=el.getBoundingClientRect();
    let i=0;
    const pen=(type,x,y)=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'pen',pointerId:1,
      pressure:.6,buttons:type==='pointerup'?0:1,clientX:b.left+x,clientY:b.top+y}));
    for(const line of paths) {
      pen('pointerdown',line[0],line[1]);
      for(let j=2;j<line.length;j+=2) {
        const x=line[j-2],y=line[j-1],dx=line[j]-x,dy=line[j+1]-y;
        const steps=Math.ceil(Math.hypot(dx,dy)/3);
        for(let k=1;k<=steps;k++,i++) pen('pointermove',x+dx*k/steps+Math.sin(i*.29)*.65,y+dy*k/steps+Math.cos(i*.21)*.8);
      }
      pen('pointerup',line.at(-2),line.at(-1));
    }
  },paths);
}
try {
  for(const language of ['en','zh']) for(const colorScheme of ['light','dark']) {
    const p=await browser.newPage({colorScheme,viewport:{width:600,height:530},deviceScaleFactor:2});
    p.setDefaultTimeout(5000);
    await p.route('https://example.org/**',r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}iframe{border:0;width:100%;height:530px}</style><iframe></iframe>'}));
    await p.goto('https://example.org/');
    const suffix=language+'-'+colorScheme+'.png';
    for(const kind of ['sketch','papers','practice','tools']){
      const practice=kind==='practice', papers=kind==='papers';
      await p.setViewportSize({width:kind==='tools'?840:papers?720:600,height:530});
      const data=practice ? {bound_session:crypto.randomUUID(),exercise_id:crypto.randomUUID(),
        questions:[(language==='zh'?'解方程':'Solve')+'  $2x+3=9$'],mode:'solo',paper_style:'grid'} :
        {canvas_id:crypto.randomUUID(),mode:'freehand',count:papers?3:1,paper_style:papers?'isometric':'dotted'};
      data.ui_language={language,revision:1};
      await p.evaluate(({html,data})=>{
        const frame=document.querySelector('iframe');
        window.onmessage=e=>{
          if(e.source!==frame.contentWindow)return;
          const send=body=>e.source.postMessage({jsonrpc:'2.0',...body},'*');
          if(e.data.id)send({id:e.data.id,result:{hostContext:{platform:'mobile'}}});
          if(e.data.method==='ui/notifications/initialized')send({method:'ui/notifications/tool-result',params:{structuredContent:data}});
        };
        frame.srcdoc=html;
      },{html:practice?card:freehand,data});
      const f=p.frameLocator('iframe');
      await f.locator('html[data-paper="'+data.paper_style+'"] canvas').waitFor();
      if(practice)await f.locator('.katex').first().waitFor();
      await f.locator('body').evaluate(()=>document.fonts.ready);
      const paths=practice?solution:papers?cube:sketch;
      const choose=async(brush,color)=>{
        await f.locator('#ink-options').click();
        await f.locator('[data-tool="'+brush+'"]').click();
        await f.locator('[data-color="'+color+'"]').click();
      };
      if(kind==='tools') {
        await choose('pen','#2360ce');
        await draw(f,[[58,40,55,181,239,180],[56,161,78,161,78,180]]);
        await choose('pen','#cf3539');
        await draw(f,[[58,41,239,180]]);
        await choose('pen','#302924');
        await draw(f,[
          [28,107,40,107,32,117,40,117,42,126,37,131,27,129],
          [136,192,124,208,144,207],[139,190,138,216],
          [168,80,153,80,152,91,162,89,167,94,166,103,160,106,151,104],
          [55,262,71,262,59,274,68,273,73,279,68,288,56,286],[75,253,81,250,83,254,75,262,84,262],
          [93,275,110,274],[102,266,101,284],
          [133,261,120,277,141,276],[136,260,135,288],[144,253,151,250,153,254,144,262,155,262],
          [166,270,184,269],[165,280,185,279],
          [212,260,197,260,196,273,205,271,211,275,211,283,206,288,195,286],[215,253,221,250,224,254,215,262,226,262]
        ]);
        await choose('marker','#ffcd18');
        await draw(f,[[48,278,124,276,232,274]]);
        await f.locator('#ink-options').click();
      } else await draw(f,paths.map(line=>line.map((v,i)=>v+(i%2===0?(papers?-70:practice?62:5):0))));
      await f.locator('#undo:enabled').waitFor();
      if(kind==='sketch') {
        await choose('marker','#ff9748');
        await draw(f,[[103,97,171,99,264,96]]);
        await choose('pen','#2360ce');
        await draw(f,[[220,215,246,174,286,170,362,120,392,135,432,118,500,159]]);
      }
      if(practice) {
        await choose('marker','#ffcd18');
        await draw(f,[[194,145,346,144]]);
        await choose('pen','#008569');
      }
      if(papers)await f.locator('#paper-style').click();
      await p.mouse.move(0,0);
      await f.locator('main').screenshot({path:assets+kind+'-'+suffix});
    }
    await p.close();
  }

  // Capture the illustrated before-and-after exactly as displayed on the product page.
  for(const language of ['en','zh']) for(const colorScheme of ['light','dark']) {
    const p=await browser.newPage({viewport:{width:1300,height:910},colorScheme,deviceScaleFactor:1.25});
    const url=pathToFileURL(resolve('docs/index.html'));
    url.searchParams.set('lang',language);
    await p.goto(url.href);
    await p.evaluate(()=>Promise.all([...document.images].map(el=>{ el.loading="eager"; return el.decode(); })));
    if(language==='en' && colorScheme==='light') await p.screenshot({path:assets+'cover.png',clip:{x:0,y:0,width:1300,height:Math.ceil(await p.locator('#demo').evaluate(el=>el.getBoundingClientRect().bottom))+12}});
    await p.locator('#story').screenshot({path:assets+'story-'+language+'-'+colorScheme+'.png'});
    await p.close();
  }
} finally { await browser.close(); }
