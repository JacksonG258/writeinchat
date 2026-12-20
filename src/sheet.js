'use strict';
const submit = byId('submit'), cancel = byId('cancel'), message = byId('status');
let draftKey, submissionId, pages = [], saving = false, penDown = false;
let connectTimer, disposed = false, suspended = false, connecting = false, hostCapabilities;

/* CONTROLLER_JS */

// Each instance owns its own canvas, coordinate system, pressure samples and history.
function createPage(question, index, strokes, guide=null) {
  // Each removable sheet owns its window-level pointer handlers.
  const listeners = new AbortController();
  const onWindow = (type,handler) => window.addEventListener(type,handler,{signal:listeners.signal});
  const card = document.getElementById('page').content.firstElementChild.cloneNode(true);
  ui.init(card);
  const container = document.getElementById('pages');
  const label = labelPage(card,question,index);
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
  ui.attr(paper,'aria-label',label);
  function setGuide(value) {
    guide=value;
    if (!asleep) guideBackground(paper,guide);
  }
  let asleep = false, readOnly = false, savedTop = 0;
  function fitPaper() {
    if (asleep || readOnly) return;
    resizeInk();
    paperScroll.style.setProperty('--covered', (tray.offsetHeight + 28) + 'px');
  }
  if (guide) setGuide(guide);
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
    undo.disabled = asleep || saving || penDown || !edits.canUndo();
    redo.disabled = asleep || saving || penDown || !future.length;
  }
  function startStroke(source, id, sample) {
    if (saving || penDown || grab || readOnly) return false;
    // A pen event can arrive one frame before the visibility notification.
    wake();
    haltPan();
    penDown = true;
    beginInk(source,id,sample);
    refresh();
    return true;
  }
  function finishStroke() {
    finishInk();
    active = null;
    penDown = false;
    if (resizePending) fitPaper();
    saveDraft();
  }
  /* PAPER_INPUT_JS */
  function restore(next) {
    strokes = next;
    edits.reset();
    redraw();
    measureInk();
    update();
  }
  measureTray();
  function sleep() {
    if (active || grab || scroll || readOnly || asleep) return;
    haltPan();
    footprint.hide();
    asleep = true;
    if (guide) paper.style.background='';
    savedTop = paperScroll.scrollTop;
    // Preserve intrinsic layout while releasing just the raster, not the vectors/history.
    paper.style.aspectRatio = paper.width + ' / ' + paper.height;
    paper.width = paper.height = 1;
    update();
  }
  function wake() {
    if (!asleep) return;
    asleep = false;
    if (guide) setGuide(guide);
    const width = previousWidth;
    fitPaper();
    paper.style.aspectRatio = '';
    paperScroll.scrollTop = width ? savedTop * previousWidth / width : savedTop;
    update();
  }
  // A submitted page is read-only. Never substitute a thumbnail for export.
  function preview(image, large = fullscreen) {
    tools.close();
    footprint.hide();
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
    edits.reset();
    if (image !== undefined) strokes = [];
  }
  function dispose() {
    listeners.abort();
    haltPan();
    cancelAnimationFrame(liftFrame);
    trayObserver?.disconnect();
    observer.disconnect();
  }
  return {
    sleep, wake, preview, dispose, restore, update, setGuide,
    detach() {
      footprint.hide();
      tools.close();
      if (readOnly) preview(undefined,false);
      else sleep();
      card.remove();
    },
    attach() {
      container.append(card);
      if (readOnly) preview();
      else wake();
    },
    endInput() { if (active) finishStroke(); },
    get strokes() { return strokes; },
    answered: () => hasInk, export: imageForSubmission,
  };
}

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
    if (changed) displayChanged();
    const label = fullscreen ? '退出全屏' : '全屏';
    ui.attr(expand,'title',label);
    ui.attr(expand,'aria-label',label);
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
    if (!reached()) ui.text(displayError, fullscreen
      ? '请使用客户端的关闭按钮退出全屏。' : '当前客户端未打开全屏，可继续在这里书写。');
  }
};
document.querySelector('.bar').addEventListener('click', event => {
  if (!fullscreen && !event.target.closest('button') && !window.getSelection()?.toString()) expand.click();
});
async function connectSheet() {
  clearTimeout(connectTimer);
  if (connecting || disposed || suspended || isBound()) return;
  connecting = true;
  try {
    const bridge = await rpc('ui/initialize', { protocolVersion: '2026-01-26',
      appInfo: { name: 'writeinchat', version: '1.0.0' }, appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'] } }, 4500);
    if (disposed) return;
    hostCapabilities = bridge?.hostCapabilities;
    notify('ui/notifications/initialized', {});
    applyHostContext(bridge?.hostContext);
    canSend = supportsMessages(bridge);
  } catch {
    if (disposed) return;
    if (!window.openai?.callTool && !window.openai?.toolOutput) {
      if (!suspended && !isBound()) connectTimer = setTimeout(connectSheet, 3000);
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
document.addEventListener('visibilitychange', pageVisibility, {signal:life.signal});
onWindow('pagehide', event => {
  suspended = true;
  clearTimeout(connectTimer);
  for (const page of pages) page.endInput();
  hideSheet();
  if (event.persisted) return;
  disposed = true;
  sizeObserver.disconnect();
  for (const page of pages) page.dispose();
  disposeSheet();
  disconnectBridge();
});
onWindow('pageshow', () => {
  if (!suspended) return;
  suspended = false;
  pageVisibility();
  if (window.parent !== window && !isBound()) void connectSheet();
});
if (window.parent !== window) void connectSheet();
