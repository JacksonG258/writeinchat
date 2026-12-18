'use strict';
const submit = byId('submit'), cancel = byId('cancel'), message = byId('status');
let exerciseId, draftKey, submissionId, pages = [], saving = false, confirming = false;
let penDown = false;
const submitLabel = () => pages.length > 1 ? '统一交卷' : '交卷';

let cardSync, splitTimer, connectTimer;
let disposed = false, suspended = false, receiver = false, checking = false, connecting = false;
/* CARD_JS */

function persist() {
  try {
    localStorage.setItem(draftKey, JSON.stringify({ submissionId, strokes: pages.map(p => p.strokes) }));
    byId('notice').textContent = '';
  } catch { byId('notice').textContent = '本机无法保存草稿，请在离开前交卷。'; }
}

function refresh() {
  if (cardSync) return cardSync.refresh();
  const done = pages.filter(p => p.answered()).length;
  if (pages.length > 1) byId('progress').textContent = '已作答 ' + done + ' / ' + pages.length;
  submit.disabled = saving || penDown || !done;
  cancel.hidden = !confirming;
  submit.textContent = saving ? '正在交卷…' : confirming ? '确认交卷' : submitLabel();
  for (const page of pages) page.update();
}

function changed() {
  if (cardSync) return cardSync.changed();
  submissionId = null;
  confirming = false;
  message.textContent = '';
  persist();
  refresh();
}

// Each instance owns its own canvas, coordinate system, pressure samples and history.
function createPage(question, index, strokes) {
  const card = document.getElementById('page').content.firstElementChild.cloneNode(true);
  const container = document.getElementById('pages');
  if (index === 0 || cardSync) {
    const label = document.getElementById('question');
    renderProblem(label,question);
    label.hidden = !question;
  } else {
    const label = document.createElement('h2');
    renderProblem(label,(index + 1) + '. ' + question);
    card.prepend(label);
  }
  container.append(card);
  // The shared palette resolves controls inside this page, even on legacy sheets.
  const byId = id => card.querySelector('#' + id);
  const paper = byId('ink'), ink = paper.getContext('2d');
  const undo = byId('undo'), redo = byId('redo');
  const sizes = { pen: 5, eraser: 32 };
  const paperScroll = card.querySelector('.paper');
  let mode = 'pen', active = null, scroll = null;
  function noteInput() {}
  function saveDraft() { measureInk(); changed(); }
  function updateControls() {
    byId('pen').setAttribute('aria-pressed',String(mode === 'pen'));
    byId('eraser').setAttribute('aria-pressed',String(mode === 'eraser'));
    update();
  }
  /* PALETTE_JS */
  /* INK_JS */
  paper.setAttribute('aria-label', '第 ' + (index + 1) + ' 题手写区');
  let asleep = false, readOnly = false, savedTop = 0;
  function fitPaper() {
    if (asleep || readOnly) return;
    resizeInk();
    paperScroll.style.setProperty('--covered', (tray.offsetHeight + 28) + 'px');
  }
  fitPaper();
  redraw();
  const observer = new ResizeObserver(fitPaper);
  observer.observe(paperScroll);
  observer.observe(tray);
  let hasInk = strokes.some(s => s.mode === 'pen');
  function measureInk() {
    // Only erasing can make a previously answered page blank.
    if (strokes.at(-1)?.mode !== 'eraser') {
      hasInk = strokes.some(s => s.mode === 'pen');
      return;
    }
    const pixels = ink.getImageData(0, 0, paper.width, paper.height).data;
    hasInk = false;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i]) { hasInk = true; break; }
    }
  }
  if (strokes.length) measureInk();
  function update() {
    undo.disabled = asleep || saving || penDown || !strokes.length;
    redo.disabled = asleep || saving || penDown || !future.length;
  }
  function startStroke(source, id, sample) {
    if (saving || penDown || grab || readOnly) return false;
    // A pen event can arrive one frame before the visibility notification.
    wake();
    haltPan();
    const stroke = { mode, size: sizes[mode], points: [pointFrom(sample)] };
    active = { source, id, stroke };
    penDown = true;
    future.length = 0;
    strokes.push(stroke);
    recordDepth(stroke, stroke.points[0]);
    paintSample(ink, stroke, 0, true);
    refresh();
    return true;
  }
  function finishStroke() {
    const {stroke} = active;
    if (stroke.points.length > 1) paintSample(ink, stroke, stroke.points.length - 1, true);
    active = null;
    penDown = false;
    if (resizePending) fitPaper();
    saveDraft();
  }
  /* PAPER_INPUT_JS */
  function restore(next) {
    strokes = next;
    future.length = 0;
    redraw();
    measureInk();
    update();
  }
  measureTray();
  function sleep() {
    if (active || grab || scroll || readOnly || asleep) return;
    haltPan();
    asleep = true;
    savedTop = paperScroll.scrollTop;
    // Preserve intrinsic layout while releasing just the raster, not the vectors/history.
    paper.style.aspectRatio = paper.width + ' / ' + paper.height;
    paper.width = paper.height = 1;
    update();
  }
  function wake() {
    if (!asleep) return;
    asleep = false;
    const width = previousWidth;
    fitPaper();
    paper.style.aspectRatio = '';
    paperScroll.scrollTop = width ? savedTop * previousWidth / width : savedTop;
    update();
  }
  // A submitted page is read-only. Never substitute a thumbnail for export.
  function preview(image, large = fullscreen) {
    readOnly = true;
    haltPan();
    tray.hidden = true;
    trayObserver?.disconnect();
    observer.disconnect();
    cancelAnimationFrame(liftFrame);
    paper.style.aspectRatio = '';
    paper.style.cursor = 'default';
    paperScroll.style.setProperty('--covered', '0px');
    const ratio = image?.naturalHeight / image?.naturalWidth || logicalHeight / logicalWidth;
    const width = Math.min(large ? (image?.naturalWidth || 1800) : 480,
      Math.sqrt((large ? 5000000 : 300000) / ratio), 8192 / ratio);
    paper.width = Math.max(1,Math.floor(width));
    paper.height = Math.max(1,Math.floor(width * ratio));
    if (image) {
      ink.imageSmoothingQuality = 'high';
      ink.drawImage(image,0,0,paper.width,paper.height);
    } else if (image === undefined) {
      ink.setTransform(paper.width/logicalWidth,0,0,paper.height/logicalHeight,0,0);
      redraw();
    }
    future.length = 0;
    if (image !== undefined) strokes = [];
  }
  function dispose() {
    haltPan();
    cancelAnimationFrame(liftFrame);
    trayObserver?.disconnect();
    observer.disconnect();
  }
  return {
    sleep, wake, preview, dispose, restore, update,
    endInput() { if (active) finishStroke(); },
    get strokes() { return strokes; },
    answered: () => hasInk, export: imageForSubmission,
  };
}

cancel.onclick = () => { confirming = false; message.textContent = ''; refresh(); };
submit.onclick = async () => {
  if (saving || penDown || submit.disabled) return;
  const missing = pages.flatMap((page, i) => page.answered() ? [] : [i + 1]);
  if (missing.length && !confirming) {
    confirming = true;
    message.textContent = '第 ' + missing.join('、') + ' 题空白，仍要交卷吗？';
    refresh();
    return;
  }
  confirming = false;
  saving = true;
  refresh();
  submissionId ||= crypto.randomUUID();
  persist();
  message.textContent = '正在保存…';
  try {
    const result = await tool('submit_worksheet', { session_id: boundSession, exercise_id: exerciseId,
      submission_id: submissionId, pages: pages.map(page => page.export()) });
    if (!result.accepted) throw new Error('尚未确认保存，请重试。');
    message.textContent = result.duplicate ? '已保存，可在对话中请求点评。' : '已交卷';
    try { localStorage.removeItem(draftKey); } catch {}
    try {
      if (!result.duplicate && (!result.split || await claim(boundSession, submissionId, 'writer'))) {
        await sendSheetForReview(submissionId);
        message.textContent = '已交卷，等待点评';
      }
    } catch {
      message.textContent = '已交卷，请在对话中发送「请点评我刚交的手写答卷」。';
    }
    submit.hidden = true;
    submit.disabled = true;
    for (const page of pages) page.preview();
    for (const b of document.querySelectorAll('article button,article input')) b.disabled = true;
  } catch (error) {
    saving = false;
    message.textContent = error.message;
    refresh();
  }
};

function bindFromToolInput() {}
const expand = byId('expand');
const displayError = byId('display-error');
let fullscreen = false;
function applyHostContext(context) {
  if (context?.platform === 'mobile') mobile = true;
  const mode = context?.displayMode;
  if (mode === 'inline' || mode === 'fullscreen') {
    const changed = fullscreen !== (mode === 'fullscreen');
    fullscreen = mode === 'fullscreen';
    document.documentElement.classList.toggle('fullscreen', fullscreen);
    if (changed) {
      cardSync?.displayChanged();
      if (submit.hidden && !cardSync && saving) for (const page of pages) page.preview();
    }
    expand.title = fullscreen ? '退出全屏' : '全屏';
    expand.setAttribute('aria-label', expand.title);
    displayError.textContent = '';
  }
  for (const edge of ['top','right','bottom','left']) {
    const inset = context?.safeAreaInsets?.[edge];
    if (Number.isFinite(inset)) document.documentElement.style.setProperty('--'+edge, inset+'px');
  }
}
expand.onclick = async () => {
  if (penDown || expand.disabled) return;
  expand.disabled = true;
  displayError.textContent = '';
  const mode = fullscreen ? 'inline' : 'fullscreen';
  const reached = () => fullscreen === (mode === 'fullscreen');
  try {
    if (!legacyBridge) {
      const result = await rpc('ui/request-display-mode', { mode }, 3500).catch(() => null);
      if (!reached() && result?.mode) applyHostContext({ displayMode:result.mode });
    }
    if (!reached() && typeof window.openai?.requestDisplayMode === 'function') {
      const result = await window.openai.requestDisplayMode({ mode });
      applyHostContext({ displayMode:result?.mode ?? window.openai.displayMode });
    }
  } catch { /* Keep this canvas intact when the host declines the request. */ }
  finally {
    expand.disabled = false;
    if (!reached()) displayError.textContent = fullscreen
      ? '请使用客户端的关闭按钮退出全屏。' : '当前客户端未打开全屏，可继续在这里书写。';
  }
};
document.querySelector('.bar').addEventListener('click', event => {
  if (!fullscreen && !event.target.closest('button') && !window.getSelection()?.toString()) expand.click();
});
function bindFromToolResult(result) {
  let data = result?.structuredContent ?? result;
  if (!data?.exercise_id && result?.content?.[0]?.text) {
    try { data = JSON.parse(result.content[0].text); } catch { return; }
  }
  if (exerciseId || !data?.exercise_id || !data.bound_session || !data.questions?.length) return;
  boundSession = data.bound_session;
  exerciseId = data.exercise_id;
  if (data.page && typeof bindCard === 'function') {
    clearTimeout(connectTimer);
    bindCard(data);
    return;
  }
  draftKey = 'writeinchat:worksheet:' + boundSession + ':' + exerciseId;
  let draft;
  try { draft = JSON.parse(localStorage.getItem(draftKey)); } catch {}
  submissionId = draft?.submissionId;
  if (data.questions.length === 1) byId('pages').style.maxHeight = 'none';
  pages = data.questions.map((q, i) => createPage(q, i, draft?.strokes?.[i] || []));
  message.textContent = draft ? '已恢复本机草稿' : '用触控笔或鼠标书写';
  refresh();
  receiver = !mobile && (data.mode === 'split' || data.mode == null);
  if (receiver) void watchSplit();
}

// Split receivers must keep listening outside the viewport while the chat is active.
async function watchSplit() {
  clearTimeout(splitTimer);
  if (!receiver || disposed || suspended || document.hidden || checking) return;
  checking = true;
  try {
    const board = await tool('board_status', { session_id: boundSession, exercise_id: exerciseId, receiver: true });
    if (disposed || suspended) return;
    if (board.session?.mode === 'solo') { receiver = false; return; }
    if (board.review?.text) renderProblem(byId('analysis'),board.review.text);
    await desktopReview(board, exerciseId, message);
  } catch { /* A later poll can recover a lost connection. */ }
  finally {
    checking = false;
    if (receiver && !disposed && !suspended && !document.hidden) splitTimer = setTimeout(watchSplit, 3000);
  }
}

async function connectWorksheet() {
  clearTimeout(connectTimer);
  if (connecting || disposed || suspended || exerciseId) return;
  connecting = true;
  try {
    const bridge = await rpc('ui/initialize', { protocolVersion: '2026-01-26',
      appInfo: { name: 'writeinchat', version: '1.0.0' }, appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'] } }, 4500);
    if (disposed) return;
    notify('ui/notifications/initialized', {});
    applyHostContext(bridge?.hostContext);
    canSend = supportsMessages(bridge);
  } catch {
    if (disposed) return;
    if (!window.openai?.callTool) {
      if (!suspended && !exerciseId) connectTimer = setTimeout(connectWorksheet, 3000);
      return;
    }
    legacyBridge = true;
    applyHostContext(window.openai);
  } finally { connecting = false; }
  bindFromToolResult(window.openai?.toolOutput);
}
onWindow('openai:set_globals', e => {
  applyHostContext(e.detail?.globals);
  bindFromToolResult(e.detail?.globals?.toolOutput);
});
const sizeObserver = new ResizeObserver(() => !fullscreen && notify('ui/notifications/size-changed', {
  height: Math.ceil(document.querySelector('main').getBoundingClientRect().height),
}));
sizeObserver.observe(document.querySelector('main'));
function pageVisibility() {
  cardSync?.visibility();
  if (receiver) void watchSplit();
}
document.addEventListener('visibilitychange', pageVisibility, {signal:life.signal});
onWindow('pagehide', event => {
  suspended = true;
  clearTimeout(connectTimer);
  clearTimeout(splitTimer);
  for (const page of pages) page.endInput();
  cardSync?.endInput();
  cardSync?.visibility();
  if (event.persisted) return;
  disposed = true;
  sizeObserver.disconnect();
  for (const page of pages) page.dispose();
  cardSync?.dispose();
  disconnectBridge();
});
onWindow('pageshow', () => {
  if (!suspended) return;
  suspended = false;
  pageVisibility();
  if (window.parent !== window && !exerciseId) void connectWorksheet();
});
if (window.parent !== window) void connectWorksheet();
