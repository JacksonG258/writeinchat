import { examples } from './math-examples.mjs';
// Three separate MCP hosts. This offline example simulates draft persistence in memory.
import { writeFile } from 'node:fs/promises';
import { card } from '../build.mjs';

const demo = `<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>writeinchat · 独立题卡</title>
<style>
body { max-width:1550px; margin:20px auto; padding:0 12px; font:15px system-ui; color-scheme:light dark; background:Canvas; color:CanvasText }
#cards {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr));gap:16px}
iframe { display:block; border:0; width:100%; height:600px; margin:20px 0 }
img { max-width:100% }
button { padding:8px 14px; cursor:pointer }
iframe.full { position:fixed; inset:0; z-index:2; margin:0; height:100dvh!important; width:100%; }
body:has(iframe.full) { overflow:hidden }
</style>
<h2>三道题，独立作答</h2>
<p>本地模拟 · 同步仅在此页面内进行，不上传或请求 AI 点评。刷新后重置。</p>
<div id="cards"></div>
<button id="again">在这里重新插入第 1 题</button>
<div id="result"></div>
<script>
const source = ${JSON.stringify(card).replaceAll('<', '\\u003c')};
const questions = ${JSON.stringify(examples.slice(0,3))};
const drafts = questions.map(() => ({revision:0, strokes:'[]'}));
const frames = new Map();
const group = crypto.randomUUID();
let submitted = false;
function add(index) {
  const frame = document.createElement('iframe');
  frame.title = '第 ' + (index + 1) + ' 题';
  frame.srcdoc = source.replaceAll('草稿自动保存到服务器','草稿仅保存到本页').replace('<html lang="zh-CN">','<html lang="zh-CN" data-slot="'+(index+1)+'">');
  document.querySelector('#cards').append(frame);
  frames.set(frame.contentWindow, {index,frame});
}
function handle(name,args,index) {
  if (name === 'card_visible') return {ok:true};
  const draft = drafts[index];
  if (submitted) return {submitted,duplicate:true,submittedPage: draft.answered
    ? {image:draft.image,mime_type:draft.mime_type} : {image:''}};
  if (name === 'card_status') return {enabled:true,revisions:drafts.map(d=>d.revision),
    missing:drafts.flatMap((d,i)=>d.answered?[]:[i+1]), strokes:args.restore?draft.strokes:undefined};
  if (name === 'save_card_draft') {
    if (args.revision !== draft.revision) throw Error('请重新插入题卡');
    Object.assign(draft,args);
    return {revision:++draft.revision};
  }
  if (name !== 'submit_cards' || drafts.some((d,i)=>d.revision!==args.revisions[i])) throw Error('请核对最新进度');
  submitted = true;
  const result = document.querySelector('#result');
  result.textContent = '本地交卷预览';
  drafts.forEach((d,i)=>{
    const p = document.createElement('p');
    p.textContent = (i+1)+'. '+questions[i]+(d.answered?'':' · 未作答');
    result.append(p);
    if (!d.answered) return;
    const img = new Image();
    img.src = 'data:'+d.mime_type+';base64,'+d.image;
    result.append(img);
  });
  return {submitted,submission_id:group};
}
window.onmessage = e => {
  if (!frames.has(e.source)) return;
  const {index,frame} = frames.get(e.source);
  const send = m => e.source.postMessage({jsonrpc:'2.0', ...m}, '*');
  const {id, method, params} = e.data;
  if (method === 'ui/notifications/initialized') send({method:'ui/notifications/tool-result',
    params:{structuredContent:{bound_session:'demo',exercise_id:group,page:index+1,total:questions.length,questions:[questions[index]]}}});
  if (method === 'ui/notifications/size-changed') frame.style.height = params.height+'px';
  if (!id) return;
  if (method === 'ui/request-display-mode') {
    frame.classList.toggle('full',params.mode==='fullscreen');
    send({id,result:{mode:params.mode}});
    return;
  }
  if (method === 'tools/call') {
    try { send({id,result:{structuredContent:handle(params.name,params.arguments,index)}}); }
    catch(error) { send({id,error:{message:error.message}}); }
  } else {
    if (method === 'ui/message') document.querySelector('#result').scrollIntoView();
    send({id,result:{}});
  }
};
questions.forEach((_,i)=>add(i));
document.querySelector('#again').onclick = () => add(0);
</script>`;
await writeFile('dist/worksheet-demo.html', demo);
