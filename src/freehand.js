// Free writing is a message in the active conversation. No exercise or grading state.
const notice = byId('notice');
let sent = false, observer, sleepTimer, visible = true, cached = false;
function isBound() { return !!draftKey; }
function labelPage() { return '自由书写画布'; }

/* INK_LINK */
let paired=false,link,lastDrawing;
const sheets = [];
let index=0, count=1, loading=false;
function copyKey() { return sheetKey(index)+':saved'; }
function action(id,fn) { byId(id).onclick=fn; }
function sheetKey(i) { return draftKey + (i ? ':page:'+(i+1) : ''); }

async function bindFromToolResult(result) {
  ui.bind(result);
  const data = result?.structuredContent ?? result;
  if (disposed || isBound() || data?.mode !== 'freehand' ||
      !/^[a-f0-9-]{36}$/i.test(data.canvas_id)) return;
  clearTimeout(connectTimer);
  paperStyle.bind(data);
  draftKey = 'writeinchat:freehand:' + data.canvas_id;
  paired=data.paired===true && typeof createInkLink==='function';
  if (paired) {
    link=await createInkLink(data.canvas_id).catch(()=>null);
    if (disposed) return;
    if (!mobile) {
      if (link) link.listen();
      else ui.text(message, '此客户端无法接收双屏手写，请更新后重试。');
      return;
    }
    document.querySelector('main').classList.add('link-writer');
  }
  count = Number.isInteger(data.count) ? Math.max(1,Math.min(10,data.count)) : 1;
  try {
    const local=Number(localStorage.getItem(draftKey+':count'));
    if (Number.isInteger(local) && local>count && local<=10) count=local;
  } catch {}
  if (window.IntersectionObserver) {
    observer = new IntersectionObserver(entries => {
      if (!entries.length || disposed) return;
      visible = entries.at(-1).isIntersecting;
      pageVisibility();
    });
    observer.observe(document.querySelector('main'));
  }
  await selectSheet(0);
  if (paired && !disposed && !pages[0]?.answered()) ui.text(message, '双屏书写 · 发送后自动换纸');
}

function refresh() {
  const locked = saving || penDown || loading;
  submit.hidden = sent;
  submit.disabled = locked || !pages[0]?.answered();
  ui.text(byId('send-label'), saving ? '发送中…' : '发送');
  byId('sheets').hidden = paired;
  byId('last-drawing').hidden=!paired || !lastDrawing || !!pages[0]?.strokes.length;
  byId('last-drawing').disabled=locked;
  byId('edit-sheet').hidden = !sent;
  byId('keep-copy').hidden = !sent;
  byId('keep-copy').disabled = locked;
  ui.text(byId('keep-copy'), sheets[index]?.kept ? '移除本机副本' : '保存本机副本');
  byId('edit-sheet').disabled = locked;
  for (const id of ['prev-sheet','next-sheet','sheet-number']) byId(id).hidden=count===1;
  byId('sheet-number').textContent=(index+1)+' / '+count;
  byId('prev-sheet').disabled=locked || index===0;
  byId('next-sheet').disabled=locked || index+1===count;
  byId('new-sheet').disabled=locked || count>=10;
  pages[0]?.update();
}

async function selectSheet(next,edit=false) {
  if (loading || disposed || saving || penDown || next<0 || next>=count) return;
  loading=true;
  clearTimeout(sleepTimer);
  sleepTimer=undefined;
  pages[0]?.detach();
  pages=[];
  index=next;
  paperStyle.open(sheetKey(index));
  let entry=sheets[index];
  if (!entry) {
    const store=await openFreehandStore(sheetKey(index));
    if (disposed) {store.close();return;}
    entry=sheets[index]={store,version:0,sent:false,cached:true};
    if (!store.strokes.length) {
      const copy=await openFreehandStore(copyKey());
      copy.close();
      if (disposed) return;
      if (copy.strokes.length) {
        for (const stroke of copy.strokes) store.strokes.push(stroke);
        entry.sent=entry.kept=true;
      }
    }
  }
  if (edit && entry.sent) {
    // Editing starts a new draft. The message already sent is immutable.
    entry.page.dispose();
    entry.page=null;
    entry.sent=false;
  }
  sent=entry.sent;
  cached=entry.cached;
  if (entry.page) entry.page.attach();
  else {
    entry.page=createPage(null,index,entry.store.strokes);
    if (sent) entry.page.preview();
  }
  pages=[entry.page];
  loading=false;
  ui.text(notice, entry.warning || '');
  ui.text(message, sent ? '已发送到当前对话' : entry.store.strokes.length ? '已恢复本机草稿' : '');
  if (sent && entry.kept) ui.text(message, '已恢复本机副本');
  if (edit) changed();
  else { refresh(); pageVisibility(); }
}

action('last-drawing',()=>{
  if (!lastDrawing || pages[0]?.strokes.length || penDown || saving || disposed) return;
  pages[0].strokes.push(...lastDrawing);
  pages[0].restore(pages[0].strokes);
  lastDrawing=null;
  changed();
});
action('prev-sheet',()=>selectSheet(index-1));
action('next-sheet',()=>selectSheet(index+1));
action('new-sheet',()=>{
  if (loading || disposed || saving || penDown || count>=10) return;
  count++;
  try { localStorage.setItem(draftKey+':count',String(count)); } catch {}
  void selectSheet(count-1);
});
action('edit-sheet',()=>selectSheet(index,true));
action('keep-copy',async()=>{
  if (!sent || loading || disposed) return;
  const entry=sheets[index];
  loading=true;
  refresh();
  const copy=await openFreehandStore(copyKey());
  try {
    if (disposed) return;
    const ok=entry.kept ? await copy.save([]) : await copy.save(entry.store.strokes);
    if (ok) {
      entry.kept=!entry.kept;
      ui.text(message, entry.kept ? '已在此设备保留副本' : '已移除本机副本');
    }
    ui.text(notice, ok ? '' : '无法更新本机副本，请检查存储权限。');
  } finally {
    copy.close();
    loading=false;
    if (!disposed) refresh();
  }
});

function changed() {
  const entry=sheets[index];
  message.textContent = notice.textContent = entry.warning = '';
  cached = entry.cached = false;
  const edit = ++entry.version;
  entry.store.save(entry.page.strokes).then(saved=>{
    if (disposed || entry.sent || edit !== entry.version) return;
    entry.cached = saved;
    if (!saved) entry.warning = '本机无法保存草稿，发送前请勿关闭此页。';
    if (entry !== sheets[index]) return;
    cached = saved;
    ui.text(notice, entry.warning);
    pageVisibility();
  });
  refresh();
  pageVisibility();
}

// Older ChatGPT clients may only accept text follow-ups. Attach the actual
// file to widget state first. Never send a text-only request without the image.
function paperNote(style) {
  return style ? ui.t({id:'纸张：{style}',args:{style:paperStyle.label(style)}}) : '';
}
async function sendFile({image,mime_type,paper},attempt) {
  const api = window.openai;
  if (!api?.uploadFile || !api.setWidgetState || !api.sendFollowUpMessage) {
    throw Error('当前客户端暂不支持发送手写图片。请更新 ChatGPT 后重试。');
  }
  const bytes = Uint8Array.from(atob(image),c=>c.charCodeAt(0));
  const file = new File([bytes],mime_type==='image/png' ? 'handwriting.png' : 'handwriting.jpg',{type:mime_type});
  const {fileId} = await api.uploadFile(file,{library:false});
  if (!fileId || disposed || attempt.expired) throw Error('图片未上传，请重试。');
  api.setWidgetState({...api.widgetState,imageIds:[fileId]});
  const result = await api.sendFollowUpMessage({prompt:[ui.t('请结合上文看这张手写图。'),paperNote(paper)].filter(Boolean).join(' '),scrollToBottom:!mobile});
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
      content:[{type:'image',data:sheet.image,mimeType:sheet.mime_type},
        ...(sheet.paper ? [{type:'text',text:paperNote(sheet.paper)}] : [])],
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
  let timeout, route;
  const attempt = {expired:false};
  try {
    if (navigator.onLine === false) throw Error('网络已断开，请联网后重试。');
    const sheet = page.export();
    sheet.paper = paperStyle.background();
    route=await Promise.race([
      link ? link.send(sheet,attempt) : sendImage(sheet,attempt),
      new Promise((_,reject)=>{ timeout = setTimeout(()=>reject(Error('发送超时')),link?50000:30000); }),
    ]);
  } catch (error) {
    attempt.expired = true;
    if (disposed) return;
    saving = false;
    const reason = String(error?.message || '');
    ui.text(message, /超时/.test(reason)
      ? '发送结果未知，请先检查原对话再重试。'
      : navigator.onLine === false ? '离线中，联网后可重新发送。'
      : reason.startsWith('请等待') ? reason
      : reason.startsWith('当前客户端') ? reason : '未能发送，笔迹已保留。请重试。');
    refresh();
    pageVisibility();
    return;
  } finally { clearTimeout(timeout); }
  const entry=sheets[index];
  sent=entry.sent=true;
  entry.kept=false;
  await entry.store.clear();
  if (disposed) return;
  saving=false;
  ui.text(notice, entry.warning='');
  if (paired) {
    lastDrawing=page.strokes.splice(0);
    page.restore(page.strokes);
    sent=entry.sent=false;
    ui.text(message, route==='desktop'?'已从电脑发出 · 可以继续写':'已从此设备发出 · 可以继续写');
    byId('pages').querySelector('.paper').scrollTop=0;
  } else {
    ui.text(message, '已发送到当前对话');
    page.preview();
  }
  refresh();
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
  for (const entry of sheets) {
    if (!entry) continue;
    entry.store.close();
    if (entry.page !== pages[0]) entry.page?.dispose();
  }
  observer?.disconnect();
  clearTimeout(sleepTimer);
}
