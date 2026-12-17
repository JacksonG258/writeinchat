// Local host for exercising the actual bundled resource without an account.
import { writeFile } from 'node:fs/promises';
import { worksheet as widget } from '../build.mjs';
const demo = `<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>writeinchat · 本地试写</title>
<style>
body { max-width:700px; margin:20px auto; padding:0 12px; font:15px system-ui; color-scheme:light dark; background:Canvas; color:CanvasText }
iframe { display:block; border:0; width:100%; height:685px }
img { max-width:100% }
</style>
<p>本地试写 · 交卷仅预览图片，不上传或请求 AI 点评</p>
<iframe title="手写练习"></iframe>
<div id="result"></div>
<script>
const frame = document.querySelector('iframe');
const data = {
  questions: ['解方程 3(x − 2) = 12。','求函数 f(x) = x² + 3x 在 x = 2 处的导数。','计算 1 + 2 + … + 100。'],
  exercise_id: 'example', bound_session: 'local', mode: 'solo'
};
window.onmessage = e => {
  if (e.source !== frame.contentWindow) return;
  const send = m => frame.contentWindow.postMessage({jsonrpc:'2.0', ...m}, '*');
  const {id, method, params} = e.data;
  if (method === 'ui/notifications/initialized') {
    send({method:'ui/notifications/tool-result', params:{structuredContent:data}});
  }
  if (!id) return;
  if (method === 'tools/call' && params.name === 'submit_worksheet') {
    const result = document.querySelector('#result');
    result.textContent = '本地交卷预览';
    params.arguments.pages.forEach((page, index) => {
      const label = document.createElement('p');
      label.textContent = (index + 1) + '. ' + data.questions[index];
      const img = new Image();
      img.src = 'data:' + page.mime_type + ';base64,' + page.image;
      result.append(label, img);
    });
    send({id, result:{structuredContent:{accepted:true}}});
  } else if (method === 'ui/message') {
    document.querySelector('#result').scrollIntoView();
    send({id, result:{}});
  } else send({id, result:{}});
};
frame.srcdoc = ${JSON.stringify(widget).replaceAll('<', '\\u003c')};
</script>`;
await writeFile('dist/worksheet-demo.html', demo);
