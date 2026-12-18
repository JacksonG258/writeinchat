'use strict';
const submit = byId('submit'), cancel = byId('cancel'), message = byId('status');
let exerciseId, draftKey, submissionId, pages = [], saving = false, confirming = false;
let penDown = false;
const submitLabel = () => pages.length > 1 ? '统一交卷' : '交卷';

let cardSync;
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
  byId('progress').textContent = '已作答 ' + done + ' / ' + pages.length;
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
  const card = byId('page').content.firstElementChild.cloneNode(true);
  const find = selector => card.querySelector(selector);
  find('strong').textContent = String(index + 1).padStart(2, '0');
  find('span').textContent = question || '自由书写';
  const paper = find('canvas'), ink = paper.getContext('2d');
  const undo = find('.undo'), redo = find('.redo'), size = find('input');
  const future = [], sizes = { pen: 5, eraser: 32 };
  const paperScroll = byId('pages');
  let mode = 'pen', active = null;
  /* INK_JS */
  logicalHeight = 660;
  paper.width = 1800;
  paper.height = 990;
  paper.setAttribute('aria-label', '第 ' + (index + 1) + ' 题手写区');
  ink.scale(1.5, 1.5);
  redraw();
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
    undo.disabled = saving || penDown || !strokes.length;
    redo.disabled = saving || penDown || !future.length;
  }
  for (const button of card.querySelectorAll('[data-mode]')) {
    button.onclick = () => {
      mode = button.dataset.mode;
      size.value = sizes[mode];
      for (const b of card.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', b === button);
    };
  }
  size.oninput = () => { sizes[mode] = Number(size.value); };
  undo.onclick = () => { future.push(strokes.pop()); redraw(); measureInk(); changed(); };
  redo.onclick = () => { strokes.push(future.pop()); redraw(); measureInk(); changed(); };
  let pan;
  paper.onpointerdown = e => {
    if (penDown || e.button !== 0) return;
    if (e.pointerType === 'touch') {
      if (cardSync) return;
      pan = { id: e.pointerId, y: e.clientY, top: paperScroll.scrollTop };
      paper.setPointerCapture(e.pointerId);
      return;
    }
    if (saving) return;
    pan = null;
    e.preventDefault();
    paper.setPointerCapture(e.pointerId);
    const stroke = { mode, size: sizes[mode], points: [pointFrom(e)] };
    active = { id: e.pointerId, stroke };
    penDown = true;
    future.length = 0;
    strokes.push(stroke);
    paintSample(ink, stroke, 0, true);
    refresh();
  };
  paper.onpointermove = e => {
    if (pan?.id === e.pointerId && !penDown) {
      paperScroll.scrollTop = pan.top + pan.y - e.clientY;
      return;
    }
    if (active?.id !== e.pointerId) return;
    const frame = paper.getBoundingClientRect();
    const samples = e.getCoalescedEvents?.();
    for (const sample of samples?.length ? samples : [e]) extendStroke(sample, frame);
  };
  paper.onpointerup = paper.onpointercancel = paper.onlostpointercapture = e => {
    if (pan?.id === e.pointerId) pan = null;
    if (active?.id !== e.pointerId) return;
    if (e.type === 'pointerup') extendStroke(e);
    paintSample(ink, active.stroke, active.stroke.points.length - 1, true);
    active = null;
    penDown = false;
    measureInk();
    changed();
  };
  byId('pages').append(card);
  return { strokes, update, answered: () => hasInk, export: imageForSubmission };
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
    for (const b of document.querySelectorAll('article button,article input')) b.disabled = true;
  } catch (error) {
    saving = false;
    message.textContent = error.message;
    refresh();
  }
};

function bindFromToolInput() {}
function applyHostContext(context) {
  if (context?.platform === 'mobile') mobile = true;
}
function bindFromToolResult(result) {
  let data = result?.structuredContent ?? result;
  if (!data?.exercise_id && result?.content?.[0]?.text) {
    try { data = JSON.parse(result.content[0].text); } catch { return; }
  }
  if (exerciseId || !data?.exercise_id || !data.bound_session || !data.questions?.length) return;
  boundSession = data.bound_session;
  exerciseId = data.exercise_id;
  if (data.page && typeof bindCard === 'function') {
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
  if (!mobile && (data.mode === 'split' || data.mode == null)) void watchSplit();
}

async function watchSplit() {
  try {
    if (document.hidden) return setTimeout(watchSplit, 6000);
    const board = await tool('board_status', { session_id: boundSession, exercise_id: exerciseId, receiver: true });
    if (board.session?.mode === 'solo') return;
    if (board.review?.text) byId('analysis').textContent = board.review.text;
    await desktopReview(board, exerciseId, message);
  } catch { /* A later poll can recover a lost connection. */ }
  setTimeout(watchSplit, 3000);
}

async function connectWorksheet() {
  try {
    const bridge = await rpc('ui/initialize', { protocolVersion: '2026-01-26',
      appInfo: { name: 'writeinchat', version: '1.0.0' }, appCapabilities: { availableDisplayModes: ['inline'] } }, 4500);
    notify('ui/notifications/initialized', {});
    applyHostContext(bridge?.hostContext);
    canSend = supportsMessages(bridge);
  } catch {
    if (!window.openai?.callTool) return setTimeout(connectWorksheet, 3000);
    legacyBridge = true;
  }
  bindFromToolResult(window.openai?.toolOutput);
}
window.addEventListener('openai:set_globals', e => bindFromToolResult(e.detail?.globals?.toolOutput));
new ResizeObserver(() => notify('ui/notifications/size-changed', {
  height: Math.ceil(document.querySelector('main').getBoundingClientRect().height),
})).observe(document.querySelector('main'));
if (window.parent !== window) void connectWorksheet();
