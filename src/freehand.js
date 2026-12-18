// Free writing is a message in the active conversation. No exercise or grading state.
const notice = byId('notice');
let sent = false, observer, sleepTimer, visible = true, cached = false;
function isBound() { return !!draftKey; }
function labelPage() { return '自由书写画布'; }

function bindFromToolResult(result) {
  const data = result?.structuredContent ?? result;
  if (disposed || isBound() || data?.mode !== 'freehand' ||
      !/^[a-f0-9-]{36}$/i.test(data.canvas_id)) return;
  clearTimeout(connectTimer);
  draftKey = 'writeinchat:freehand:' + data.canvas_id;
  let strokes = [];
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey));
    if (Array.isArray(draft) && draft.every(s => ['pen','eraser'].includes(s?.mode) &&
        Array.isArray(s.points) && s.points.length && s.points.every(p => Number.isFinite(p?.x) && Number.isFinite(p.y)))) {
      strokes = draft;
    }
    cached = true;
  } catch { /* Warn on the first edit if storage is unavailable. */ }
  pages = [createPage(null,0,strokes)];
  message.textContent = strokes.length ? '已恢复本机草稿' : '';
  refresh();
  if (window.IntersectionObserver) {
    observer = new IntersectionObserver(entries => {
      if (!entries.length || disposed) return;
      visible = entries.at(-1).isIntersecting;
      pageVisibility();
    });
    observer.observe(document.querySelector('main'));
  }
  pageVisibility();
}

function refresh() {
  submit.disabled = saving || penDown || !pages[0]?.answered();
  byId('send-label').textContent = saving ? '发送中…' : '发送';
  pages[0]?.update();
}

function changed() {
  message.textContent = notice.textContent = '';
  try {
    if (pages[0].strokes.length) localStorage.setItem(draftKey, JSON.stringify(pages[0].strokes));
    else localStorage.removeItem(draftKey);
    cached = true;
  } catch {
    cached = false;
    notice.textContent = '本机无法保存草稿，发送前请勿关闭此页。';
  }
  refresh();
  pageVisibility();
}

// Older ChatGPT clients may only accept text follow-ups. Attach the actual
// file to widget state first. Never send a text-only request without the image.
async function sendFile({image,mime_type},attempt) {
  const api = window.openai;
  if (!api?.uploadFile || !api.setWidgetState || !api.sendFollowUpMessage) {
    throw Error('当前客户端暂不支持发送手写图片。请更新 ChatGPT 后重试。');
  }
  const bytes = Uint8Array.from(atob(image),c=>c.charCodeAt(0));
  const file = new File([bytes],mime_type==='image/png' ? 'handwriting.png' : 'handwriting.jpg',{type:mime_type});
  const {fileId} = await api.uploadFile(file,{library:false});
  if (!fileId || disposed || attempt.expired) throw Error('图片未上传，请重试。');
  api.setWidgetState({...api.widgetState,imageIds:[fileId]});
  const result = await api.sendFollowUpMessage({prompt:'请结合上文看这张手写图。',scrollToBottom:!mobile});
  if (result?.isError) throw Error('消息未获批准。');
}

async function sendImage(sheet,attempt) {
  const extended = hostCapabilities?.experimental?.['openai/message'];
  if (legacyBridge || (hostCapabilities?.message?.text && !hostCapabilities.message.image && !extended)) {
    return sendFile(sheet,attempt);
  }
  try {
    const result = await rpc('ui/message', {
      role:'user',
      content:[{type:'image',data:sheet.image,mimeType:sheet.mime_type}],
      _meta:{'openai/message':{target:'active',send:true}},
    });
    if (!result || result.isError) throw Error('发送未获确认。');
  } catch (error) {
    // Only retry via another transport if the original method is unsupported.
    if (error.code === -32601) return sendFile(sheet,attempt);
    throw error;
  }
}

submit.onclick = async () => {
  const page = pages[0];
  if (disposed || sent || saving || penDown || !page?.answered()) return;
  saving = true;
  page.wake();
  refresh();
  message.textContent = '';
  let timeout;
  const attempt = {expired:false};
  try {
    if (navigator.onLine === false) throw Error('网络已断开，请联网后重试。');
    const sheet = page.export();
    await Promise.race([
      sendImage(sheet,attempt),
      new Promise((_,reject)=>{ timeout = setTimeout(()=>reject(Error('发送超时')),30000); }),
    ]);
  } catch (error) {
    attempt.expired = true;
    if (disposed) return;
    saving = false;
    const reason = String(error?.message || '');
    message.textContent = /超时/.test(reason)
      ? '发送结果未知，请先检查原对话再重试。'
      : navigator.onLine === false ? '离线中，联网后可重新发送。'
      : reason.startsWith('当前客户端') ? reason : '未能发送，笔迹已保留。请重试。';
    refresh();
    pageVisibility();
    return;
  } finally { clearTimeout(timeout); }
  sent = true;
  disposeSheet();
  try {
    // Do not delete a newer draft made in another view of this message.
    if (localStorage.getItem(draftKey) === JSON.stringify(page.strokes)) localStorage.removeItem(draftKey);
  } catch {}
  if (disposed) return;
  notice.textContent = '';
  message.textContent = '已发送到当前对话';
  submit.hidden = true;
  page.preview();
};

function pageVisibility() {
  if (disposed || sent || !pages.length) return;
  if (fullscreen || (visible && !document.hidden && !suspended)) {
    clearTimeout(sleepTimer);
    sleepTimer = undefined;
    pages[0].wake();
  } else if (!saving && !penDown && cached) {
    sleepTimer ??= setTimeout(()=>{
      sleepTimer = undefined;
      if (!disposed && !sent && !saving && !penDown && cached && !fullscreen &&
          (!visible || document.hidden || suspended)) pages[0].sleep();
    },60000);
  }
}
function displayChanged() {
  if (sent) pages[0].preview();
  else pageVisibility();
}
function hideSheet() { pageVisibility(); }
function disposeSheet() {
  observer?.disconnect();
  clearTimeout(sleepTimer);
}
