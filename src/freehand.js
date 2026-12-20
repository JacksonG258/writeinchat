// Free writing is a message in the active conversation. No exercise or grading state.
const notice = byId('notice');
let sent = false, observer, sleepTimer, visible = true, cached = false;
function isBound() { return !!draftKey; }
function labelPage() { return '自由书写画布'; }

/* INK_LINK */
let paired=false,link,lastDrawing;
// Freeze a draft together with the exact guide it was written on. A new
// guide waits while a stroke, a local draft or a send is in progress.
let currentGuide={revision:0}, pendingGuide;
function showGuide() {
  byId('guide-caption').textContent=order[index]===1 ? currentGuide.guide?.caption??'' : '';
  ui.text(byId('guide-state'),pendingGuide?'有新底稿，发送本页后切换':'');
}
function receiveGuide(next) {
  if (disposed || !next || next.revision<=currentGuide.revision) return;
  if (!pendingGuide || next.revision>pendingGuide.revision) pendingGuide=next;
  if (!loading && !saving && !penDown && pages[0] && !pages[0].answered()) {
    currentGuide=pendingGuide;
    pendingGuide=null;
    pages[0].setGuide(currentGuide.guide);
    byId('pages').querySelector('.paper').scrollTop=0;
  }
  showGuide();
}
const sheets = [];
let index=0, loading=false;
let order=[], savedOrder=null, orderWarning='';
const dialog=byId('delete-dialog');
function copyKey() { return sheetKey(index)+':saved'; }
function action(id,fn) { byId(id).onclick=fn; }
// Old notebooks used the page number as a storage key. Keep those IDs even
// after renumbering, and give new pages unique IDs so deleted data cannot return.
function sheetKey(i) { return draftKey + (order[i]===1 ? '' : ':page:'+order[i]); }
function loadOrder(initial) {
  let count=Number.isInteger(initial) ? Math.max(1,Math.min(10,initial)) : 1;
  try {
    const local=Number(localStorage.getItem(draftKey+':count'));
    if (Number.isInteger(local) && local>count && local<=10) count=local;
    savedOrder=localStorage.getItem(draftKey+':order');
    const ids=JSON.parse(savedOrder);
    if (Array.isArray(ids) && ids.length && ids.length<=10 && new Set(ids).size===ids.length &&
        ids.every(id=>Number.isInteger(id) ? id>=1 && id<=10 : typeof id==='string' && /^[a-f0-9-]{36}$/.test(id))) return ids;
  } catch {}
  return Array.from({length:count},(_,i)=>i+1);
}
function changeOrder(next) {
  const key=draftKey+':order';
  try {
    if (localStorage.getItem(key)!==savedOrder) {
      ui.text(notice,'其他窗口已更改页序，请重新打开手写本。');
      return false;
    }
    const value=JSON.stringify(next);
    localStorage.setItem(key,value);
    savedOrder=value;
    orderWarning='';
  } catch { orderWarning='本机无法保存页序，重新打开后页码可能变化。'; }
  order=next;
  return true;
}

async function bindFromToolResult(result) {
  ui.bind(result);
  const data = result?.structuredContent ?? result;
  if (disposed || isBound() || data?.mode !== 'freehand' ||
      !/^[a-f0-9-]{36}$/i.test(data.canvas_id)) return;
  clearTimeout(connectTimer);
  paperStyle.bind(data);
  currentGuide={revision:0,guide:data.guide};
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
  order=loadOrder(data.count);
  if (window.IntersectionObserver) {
    observer = new IntersectionObserver(entries => {
      if (!entries.length || disposed) return;
      visible = entries.at(-1).isIntersecting;
      pageVisibility();
    });
    observer.observe(document.querySelector('main'));
  }
  await selectSheet(0);
  if (paired && link && !disposed) link.watchGuides(currentGuide.revision);
  if (paired && !disposed && !pages[0]?.answered()) ui.text(message, '双屏书写 · 发送后自动换纸');
}

function refresh() {
  const count=order.length;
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
  byId('delete-sheet').hidden=paired || count<=1;
  byId('delete-sheet').disabled=locked;
  pages[0]?.update();
}

async function selectSheet(next,edit=false) {
  if (loading || disposed || saving || penDown || next<0 || next>=order.length) return;
  loading=true;
  refresh();
  clearTimeout(sleepTimer);
  sleepTimer=undefined;
  pages[0]?.detach();
  pages=[];
  index=next;
  paperStyle.open(sheetKey(index));
  let entry=sheets[index];
  if (!entry) {
    // A resumed draft may still have a saved copy from an earlier send.
    const [store,copy]=await Promise.all([openFreehandStore(sheetKey(index)),openFreehandStore(copyKey())]);
    copy.close();
    if (disposed) {store.close();return;}
    if (paired && store.strokes.length && store.guide) currentGuide=store.guide;
    entry=sheets[index]={store,version:0,sent:false,cached:true,kept:copy.strokes.length>0};
    if (!store.strokes.length && entry.kept) {
      for (const stroke of copy.strokes) store.strokes.push(stroke);
      entry.sent=true;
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
    entry.page=createPage(null,index,entry.store.strokes,order[index]===1 ? currentGuide.guide : null);
    if (sent) entry.page.preview();
  }
  pages=[entry.page];
  showGuide();
  loading=false;
  ui.text(notice, [entry.warning,orderWarning]);
  ui.text(message, sent ? '已发送到当前对话' : entry.store.strokes.length ? '已恢复本机草稿' : '');
  if (sent && entry.kept) ui.text(message, '已恢复本机副本');
  if (edit) changed();
  else { refresh(); pageVisibility(); }
}

action('last-drawing',()=>{
  if (!lastDrawing || pages[0]?.strokes.length || penDown || saving || disposed) return;
  if (lastDrawing.guide.revision<currentGuide.revision && !pendingGuide) pendingGuide=currentGuide;
  currentGuide=lastDrawing.guide;
  pages[0].setGuide(currentGuide.guide);
  showGuide();
  pages[0].strokes.push(...lastDrawing.strokes);
  pages[0].restore(pages[0].strokes);
  lastDrawing=null;
  changed();
});
action('prev-sheet',()=>selectSheet(index-1));
action('next-sheet',()=>selectSheet(index+1));
action('new-sheet',()=>{
  if (loading || disposed || saving || penDown || paired || order.length>=10) return;
  if (changeOrder([...order,crypto.randomUUID()])) void selectSheet(order.length-1);
});
function canDelete() {
  return !paired && !loading && !disposed && !saving && !penDown && order.length>1;
}
async function removeSheet() {
  if (!canDelete()) return;
  const id=sheetKey(index);
  if (!changeOrder(order.filter((_,i)=>i!==index))) return;
  const [removed]=sheets.splice(index,1);
  removed.page.detach();
  removed.page.dispose();
  pages=[];
  paperStyle.forget(id);
  const selected=selectSheet(Math.min(index,order.length-1));
  // Drain pending saves before closing. clear() protects newer edits from another view.
  await removed.store.clear();
  removed.store.close();
  const copy=await openFreehandStore(id+':saved');
  await copy.clear();
  copy.close();
  await selected;
}
action('delete-sheet',()=>{
  if (!canDelete()) return;
  const entry=sheets[index];
  if (!entry.page.strokes.length && !entry.kept && !entry.sent) return removeSheet();
  ui.text(byId('delete-title'),{id:'删除第 {page} 页？',args:{page:index+1}});
  dialog.showModal();
});
action('cancel-delete',()=>dialog.close());
action('confirm-delete',()=>{
  if (!dialog.open) return;
  dialog.close();
  void removeSheet();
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
  if (pendingGuide) receiveGuide(pendingGuide);
  entry.store.save(entry.page.strokes,paired ? currentGuide : undefined).then(saved=>{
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
  const result = await api.sendFollowUpMessage({prompt:ui.t('手写图'),scrollToBottom:!mobile});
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
    lastDrawing={strokes:page.strokes.splice(0),guide:currentGuide};
    page.restore(page.strokes);
    if (pendingGuide) receiveGuide(pendingGuide);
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
  if (paired && mobile) link?.visibility();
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
  if (sent) pages[0]?.preview();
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
