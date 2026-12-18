// Simulated ChatGPT parent only. Exercise the built resources, including their real timers.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const {default:worker}=await import(pathToFileURL(resolve(process.argv[2] || 'dist/server/index.js')));
const {chromium}=await import(process.env.PLAYWRIGHT_PATH || 'playwright');
import {localWorker} from './local-worker.mjs';
const {DB,ctx,sqlite}=await localWorker({after(){}});
async function rpc(method,params={}) {
  const r=await worker.fetch(new Request('https://example.org/mcp',{method:'POST',
    body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}),{DB},ctx);
  return (await r.json()).result;
}
const {tools}=await rpc('tools/list');
async function widget(name) {
  const uri=tools.find(t=>t.name===name)._meta.ui.resourceUri;
  return (await rpc('resources/read',{uri})).contents[0].text;
}
const browser=await chromium.launch();
try {
  const p=await browser.newPage();
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.setContent('<style>iframe{display:block;width:720px;height:500px}</style>');
  await p.evaluate(({sheet,start,tablet,id})=>{
    const sources=[];
    window.counts=Array(12).fill(0);
    window.payload=0;
    window.onmessage=e=>{
      const n=sources.indexOf(e.source);
      if(n<0)return;
      const {id:req,method,params}=e.data;
      const send=result=>e.source.postMessage({jsonrpc:'2.0',id:req,result},'*');
      const exercise_id='exercise'+n;
      if(method==='ui/initialize') send({hostContext:{platform:n===11?'mobile':'desktop',displayMode:n===11?'fullscreen':'inline'}});
      if(method==='ui/notifications/initialized') e.source.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',
        params:{bound_session:id,mode:'split',...(n<10?{exercise_id,questions:['x='+n]}:{})}},'*');
      if(params?.name==='set_practice_mode') send({structuredContent:{session:{id,mode:'split'}}});
      if(method==='ui/request-display-mode') send({mode:params.mode});
      if(params?.name==='board_status'){
        counts[n]++;
        const structuredContent={session:{id,mode:'split'},exercise:{id:'exercise0',question:'x=0'},
          review:n>0&&n<10?{id:'r'+n,exercise_id,text:'ok',opened:true,age:240000}:null};
        payload+=JSON.stringify(structuredContent).length;
        send({structuredContent});
      }
    };
    for(let i=0;i<12;i++){
      const el=document.createElement('iframe');
      el.srcdoc=i===11?tablet:i===10?start:sheet;
      document.body.append(el);
      sources.push(el.contentWindow);
    }
  },{sheet:await widget('publish_question'),start:await widget('begin_practice'),
     tablet:await widget('open_fullscreen_board'),id:crypto.randomUUID()});
  await p.waitForFunction(()=>counts.slice(0,11).every(Boolean));
  await p.evaluate(()=>document.querySelector('iframe:last-child').contentDocument.querySelector('[data-choice="split"]')?.click());
  await p.waitForFunction(()=>counts.every(Boolean),null,{timeout:12000}).catch(async e=>{
    throw Error(e.message+JSON.stringify(await p.evaluate(()=>counts))+errors.join(','));
  });
  await p.evaluate(()=>{counts.fill(0);payload=0});
  await p.waitForTimeout(60000);
  const stats=await p.evaluate(()=>({worksheet:counts[0],history:counts.slice(1,10).reduce((a,b)=>a+b),
    desktop:counts[10],tablet:counts[11],total:counts.reduce((a,b)=>a+b),payload}));
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify(stats));
} finally {sqlite.close(); await browser.close()}
