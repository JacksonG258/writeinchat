// Run with optional Playwright. Pass a saved build.mjs "card" export to compare a baseline.
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {card} from '../build.mjs';
const {chromium} = await import(process.env.PLAYWRIGHT_PATH || 'playwright');
const html = process.argv[2] ? await readFile(process.argv[2],'utf8') : card;
const mib = bytes => +(bytes / 1048576).toFixed(2);
const browser = await chromium.launch();
const system = await browser.newBrowserCDPSession();
console.log(browser.version());
async function memory(p,cdp) {
  await cdp.send('HeapProfiler.collectGarbage');
  const {usedSize} = await cdp.send('Runtime.getHeapUsage');
  const {processInfo} = await system.send('SystemInfo.getProcessInfo');
  const windows = process.platform === 'win32';
  // Working sets include shared pages. GPU process working set is not VRAM.
  const working = list => windows && list.length ? mib(Number(execFileSync('powershell.exe',
    ['-NoProfile','-Command','(Get-Process -Id '+list.map(x=>x.id).join(',')+
      ' -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum']))) : null;
  const rgba = await p.evaluate(()=>Array.from(document.querySelectorAll('iframe'),el=>{
    const c=el.contentDocument.querySelector('canvas');
    return c.width*c.height*4;
  }).reduce((a,b)=>a+b,0));
  return {heap:mib(usedSize),rgba:mib(rgba),working:working(processInfo),
    gpuProcess:working(processInfo.filter(x=>x.type==='GPU'))};
}
try {
  for (const n of [1,3,10,50]) {
    if (process.env.CARD_COUNT && n !== Number(process.env.CARD_COUNT)) continue;
    const p=await browser.newPage({viewport:{width:1024,height:780},deviceScaleFactor:2});
    const cdp=await p.context().newCDPSession(p);
    await p.setContent('<style>body{margin:0}iframe{display:block;width:720px;height:550px;border:0;margin-bottom:300px}</style>');
    await p.evaluate(({html,n})=>{
      const frames=[];
      window.calls=Array(n).fill(0);
      const start=performance.now();
      window.onmessage=e=>{
        const i=frames.indexOf(e.source);
        if(i<0)return;
        const {method,id,params}=e.data;
        const send=data=>e.source.postMessage({jsonrpc:'2.0',...data},'*');
        if(method==='ui/notifications/initialized') {
          send({method:'ui/notifications/tool-result',params:{exercise_id:'set'+Math.floor(i/10),
            bound_session:'test',questions:['$x+'+i+'=42$'],page:i%10+1,total:10}});
        } else if(id) {
          if(params?.name==='card_status') calls[i]++;
          send({id,result:{structuredContent:{missing:[],revisions:Array(10).fill(0),strokes:'[]'}}});
        }
      };
      for(let i=0;i<n;i++){
        const el=document.createElement('iframe');
        el.srcdoc=html;
        document.body.append(el);
        frames.push(el.contentWindow);
      }
      function ready(){
        if(document.querySelector('iframe').contentDocument?.querySelector('canvas')?.width>1)
          window.firstMs=Math.round(performance.now()-start);
        else requestAnimationFrame(ready);
      }
      ready();
    },{html,n});
    await p.waitForFunction(n=>window.firstMs!=null && Array.from(document.querySelectorAll('iframe'))
      .filter(el=>el.contentDocument?.querySelector('canvas')).length===n,n);
    const initial=await memory(p,cdp);
    const start=await p.evaluate(()=>{calls.fill(0);return performance.now()});
    await p.waitForTimeout(60000);
    const counts=await p.evaluate(start=>({firstMs,ms:Math.round(performance.now()-start),
      visible:calls[0],offscreen:calls.slice(1).reduce((a,b)=>a+b,0)}),start);
    const settled=await memory(p,cdp);
    const wakeMs=n===1?null:await p.evaluate(async()=>{
      const last=document.querySelector('iframe:last-child'),start=performance.now();
      last.scrollIntoView({block:'start'});
      while(last.contentDocument.querySelector('canvas').width===1){
        if(performance.now()-start>3000)throw Error('Wake timed out');
        await new Promise(requestAnimationFrame);
      }
      return Math.round(performance.now()-start);
    });
    console.log(JSON.stringify({n,...counts,initial,settled,wakeMs}));
    await p.close();
  }
} finally { await browser.close(); }
