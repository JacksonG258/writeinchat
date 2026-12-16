'use strict';

const paper = byId('ink');
const paperScroll = byId('paper-scroll');
const ink = paper.getContext('2d');
const draftKey = 'ink-practice-board-v1';
const scratchId = 'scratch';
let exercise = null;
let session = null;
let modePickerOpen = false;
let settingMode = false;
let feedback = '';
let reviewRetry = null;
let reviewing = false;
let strokes = [];
let active = null;
let scroll = null;
let mode = 'pen';
let saving = false;
let submissionId = '';
let error = '';
let hostReady = false;
let reportedReady = false;
let presentation = document.documentElement.dataset.presentation;
const directFullscreen = presentation === 'fullscreen';

const requiresBinding = document.documentElement.dataset.chatBound === 'true';
const chatBoard = requiresBinding;
const soloCard = document.documentElement.dataset.soloCard === 'true';
const startCard = document.documentElement.dataset.start === 'true';
const summaryText = byId('summary-text');
const expand = byId('expand');
const main = document.querySelector('main');
let openedAt = 0;
let comparison = false;
let autoExpanded = false;
let changingDisplay = false;
let reviewId = null;
let reviewDeadline = 0;
let initialized = false;
let questionVisible = false;
let bindingPolls = 0;
const seenInput = new Set();
const sizes = { pen: 5, eraser: 32 };

function bindFromToolResult(result) {
  if (!chatBoard) return;
  let data = result?.structuredContent ?? result;
  if (Array.isArray(result?.content) && !data?.bound_session) {
    try { data = JSON.parse(result.content[0]?.text); } catch { return; }
  }
  if (data?.test === 'C' && !comparison) {
    comparison = true;
    renderLaunchers();
  }
  if (Number.isFinite(data?.opened_at)) openedAt = data.opened_at;
  if (typeof data?.bound_session === 'string' && /^[a-f0-9-]{36}$/i.test(data.bound_session)) boundSession = data.bound_session;
}

function bindFromToolInput(input) {
  const id = input?.arguments?.session_id ?? input?.session_id;
  if (chatBoard && typeof id === 'string' && /^[a-f0-9-]{36}$/i.test(id)) boundSession = id;
}

function noteInput(kind, label) {
  if (label) byId('input-status').textContent = label;
  if (!hostReady || seenInput.has(kind)) return;
  seenInput.add(kind);
  void tool('board_status', { inputProbe: kind, presentation, session_id: boundSession ?? undefined }).catch(() => seenInput.delete(kind));
}

function draftStorageKey(id, sessionId) {
  return sessionId ? `${draftKey}:${sessionId}:${id}` : `${draftKey}-scratch`;
}

function saveDraft() {
  const id = exercise?.id ?? scratchId;
  try { localStorage.setItem(draftStorageKey(id, session?.id), JSON.stringify({ id, strokes, submissionId })); }
  catch { /* Keep the current in-memory drawing available to submit. */ }
}

function restoreDraft(id = scratchId, sessionId) {
  try {
    const saved = localStorage.getItem(draftStorageKey(id, sessionId));
    const fallback = id !== scratchId && !saved ? localStorage.getItem(draftKey) : null;
    const draft = JSON.parse(saved ?? fallback);
    if (draft?.id === id && Array.isArray(draft.strokes)) return draft;
  } catch { /* A newly opened board starts with an empty canvas. */ }
  return { strokes: [], submissionId: '' };
}

/* INK_JS */
function fitPaper() { resizeInk(); }
if (typeof ResizeObserver === 'function') new ResizeObserver(fitPaper).observe(paperScroll);
window.addEventListener('resize', fitPaper);
window.visualViewport?.addEventListener('resize', fitPaper);

function updateControls() {
  document.documentElement.dataset.practice = session?.mode || '';
  const editable = Boolean(session?.mode && !saving && !settingMode);
  const showModes = Boolean(session && (!session.mode || modePickerOpen));
  const modeToggle = byId('mode-toggle');
  modeToggle.hidden = !session?.mode;
  modeToggle.disabled = saving || settingMode || reviewing;
  modeToggle.setAttribute('aria-expanded', String(showModes));
  byId('mode-picker').hidden = !showModes;
  byId('workspace').hidden = !session?.mode;
  for (const button of document.querySelectorAll('[data-mode]')) {
    button.disabled = saving || settingMode || reviewing;
    button.setAttribute('aria-pressed', String(button.dataset.mode === session?.mode));
  }
  byId('pen').disabled = byId('eraser').disabled = !editable;
  byId('pen').setAttribute('aria-pressed', String(mode === 'pen'));
  byId('eraser').setAttribute('aria-pressed', String(mode === 'eraser'));
  byId('redo').disabled = !editable || !future.length;
  byId('pen-size').disabled = byId('eraser-size').disabled = !editable;
  main.classList.toggle('connected', hostReady && !!session?.mode);
  byId('status').dataset.error = String(Boolean(error));
  byId('undo').disabled = !editable || strokes.length === 0;
  byId('submit').disabled = !editable || reviewing || !strokes.some(stroke => stroke.mode === 'pen');
  byId('submit').textContent = saving ? '正在交卷' : '交卷';
  byId('connection').textContent = !hostReady ? '连接中' : session?.mode === 'split' ? 'iPad＋显示屏'
    : session?.mode === 'solo' ? '仅 iPad' : '选择使用方式';
  byId('status').textContent = error || feedback || (!exercise ? '可以直接手写交卷。' : '');
  byId('review-retry').hidden = !reviewRetry;
  byId('review-retry').disabled = reviewing;
  renderLaunchers();
  renderQuestion();
}

function renderQuestion() {
  const split = session?.mode === 'split';
  const toggle = byId('question-toggle');
  toggle.hidden = !split || !exercise;
  toggle.textContent = questionVisible ? '隐藏题目' : '显示题目';
  toggle.setAttribute('aria-expanded', String(questionVisible));
  const question = byId('question');
  question.hidden = split && (!exercise || !questionVisible);
  const text = exercise?.question || (session?.mode === 'solo' ? '可以直接手写，或在这条对话里请 ChatGPT 出题。'
    : session ? '先选择这次练习的使用方式。'
    : requiresBinding && bindingPolls < 4 ? '正在连接这条对话的练习。'
    : '请回到原对话，重新打开全屏答题板。');
  if (question.textContent !== text) question.textContent = text;
}

byId('question-toggle').addEventListener('click', () => {
  questionVisible = !questionVisible;
  renderQuestion();
});

function startStroke(source, id, sample) {
  if (!session?.mode || saving || settingMode || active || grab) return false;
  haltPan();
  future.length = 0;
  submissionId = '';
  const stroke = { mode, size: sizes[mode], points: [pointFrom(sample)] };
  active = { source, id, stroke };
  strokes.push(stroke);
  recordDepth(stroke, stroke.points[0]);
  paintSample(ink, stroke, 0, true);
  return true;
}

function finishStroke() {
  const stroke = active.stroke;
  if (stroke.points.length > 1) paintSample(ink, stroke, stroke.points.length - 1, true);
  active = null;
  if (resizePending) fitPaper();
  saveDraft();
  updateControls();
}

/* PALETTE_JS */

paper.addEventListener('pointerdown', (event) => {
  let started;
  switch (event.pointerType) {
    case 'pen':
      noteInput('pen', '触控笔书写');
      started = startStroke('pointer', event.pointerId, event);
      break;
    case 'touch':
      noteInput('pointer-touch', active ? null : '手指滚动');
      started = startScroll('pointer', event.pointerId, event);
      break;
    case 'mouse':
      if (event.button !== 0) return;
      noteInput('mouse', '鼠标书写');
      started = startStroke('pointer', event.pointerId, event);
      break;
    default:
      return;
  }
  event.preventDefault();
  if (!started) return;
  try { paper.setPointerCapture(event.pointerId); }
  catch { /* Window listeners still track the stroke if capture is unavailable. */ }
});

window.addEventListener('pointermove', (event) => {
  if (scroll?.source === 'pointer' && scroll.id === event.pointerId) moveScroll(event);
  if (active?.source !== 'pointer' || active.id !== event.pointerId) return;
  const samples = event.getCoalescedEvents?.() ?? [];
  const frame = paper.getBoundingClientRect();
  for (const sample of samples.length ? samples : [event]) extendStroke(sample, frame);
});

for (const eventType of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  window.addEventListener(eventType, (event) => {
    if (active?.source === 'pointer' && active.id === event.pointerId) {
      if (eventType === 'pointerup') extendStroke(event);
      finishStroke();
    }
    if (scroll?.source === 'pointer' && scroll.id === event.pointerId) releaseScroll(eventType !== 'pointerup');
  });
}

paper.addEventListener('touchstart', (event) => {
  // WebKit can emit a TouchEvent even while the same pen stroke is tracked by PointerEvent.
  if (event.cancelable) event.preventDefault();
  const touches = Array.from(event.changedTouches);
  const stylus = touches.find(item => item.touchType === 'stylus');
  if (stylus) {
    noteInput('touch-event', '触控笔书写');
    startStroke('touch', stylus.identifier, stylus);
  } else if (touches.length && !active) {
    noteInput('touch-event', '手指滚动');
    startScroll('touch', touches[0].identifier, touches[0]);
  }
}, { passive: false });

paper.addEventListener('touchmove', (event) => {
  if (event.cancelable) event.preventDefault();
  const gesture = active ?? scroll;
  if (gesture?.source !== 'touch') return;
  const touch = Array.from(event.changedTouches).find(item => item.identifier === gesture.id);
  if (!touch) return;
  if (active) extendStroke(touch);
  else moveScroll(touch);
}, { passive: false });

for (const eventType of ['touchend', 'touchcancel']) {
  paper.addEventListener(eventType, (event) => {
    const gesture = active ?? scroll;
    if (gesture?.source !== 'touch' || !Array.from(event.changedTouches).some(item => item.identifier === gesture.id)) return;
    if (active) {
      if (eventType === 'touchend') extendStroke(Array.from(event.changedTouches).find(item => item.identifier === gesture.id));
      finishStroke();
    }
    else releaseScroll(eventType !== 'touchend');
  });
}

byId('mode-toggle').addEventListener('click', () => {
  if (active || byId('mode-toggle').disabled) return;
  modePickerOpen = !modePickerOpen;
  byId('mode-status').textContent = '';
  updateControls();
  if (modePickerOpen) revealPanel(byId('mode-picker'));
  if (modePickerOpen) byId('mode-picker').querySelector('[aria-pressed="true"]')?.focus();
});

for (const button of document.querySelectorAll('[data-mode]')) {
  button.addEventListener('click', async () => {
    if (!session || button.disabled || active) return;
    if (button.dataset.mode === 'solo' && canLaunchDirect()) {
      previewDirect();
      return;
    }
    directPrompt.hidden = true;
    settingMode = true;
    byId('mode-status').textContent = '';
    updateControls();
    try {
      if (button.dataset.mode === 'split' && inCard()) {
        await changeDisplay('fullscreen');
        if (presentation !== 'fullscreen') throw new Error('请再点一次，进入全屏书写。');
      }
      if (session.mode !== button.dataset.mode) {
        const selected = await tool('set_practice_mode', { session_id: session.id, mode: button.dataset.mode });
        session = selected.session;
        questionVisible = false;
      }
      if (selectedView && session.mode === 'split') selectedView = 'split';
      modePickerOpen = false;
    } catch (failure) { byId('mode-status').textContent = failure.message; }
    finally {
      settingMode = false;
      updateControls();
      if (byId('mode-picker').hidden) byId('mode-toggle').focus();
    }
  });
}
async function requestReview(id, sync = false) {
  const sessionId = session.id;
  reviewId = id;
  reviewing = true;
  reviewRetry = null;
  reviewDeadline = Date.now() + 35_000;
  feedback = sync ? '已交卷，正在同步到电脑。' : '已交卷，正在请求点评。';
  updateControls();
  try {
    if (sync) {
      await new Promise(resolve => setTimeout(resolve, 8000));
      if (boundSession !== sessionId || reviewId !== id) return;
      if (!await claim(sessionId, id, 'writer')) {
        feedback = '已保存答卷，等待 ChatGPT 读取。';
        return;
      }
    }
    const solo = session.mode === 'solo';
    const prompt = solo
      ? `请用手写答题板的 get_submission 读取我刚交的答卷（submission_id: ${id}），在本对话里保留原题并逐步点评，指出第一处问题，先给提示。`
      : reviewPrompt(id);
    await sendReviewPrompt(prompt, solo);
    feedback = '点评请求已发送，等待 ChatGPT 读取。';
  } catch {
    reviewRetry = id;
    feedback = '已保存答卷，尚未确认点评请求。';
  } finally { reviewing = false; updateControls(); }
}

async function receiveOnDesktop() {
  if (!boundSession || !requiresBinding || document.hidden) return;
  const id = boundSession;
  const board = await tool('board_status', { session_id: id, receiver: true });
  if (id !== boundSession || board.session?.id !== id || mobile) return;
  const review = board.review;
  if (review?.opened) summaryText.textContent = review.text ? '已收到解析' : 'ChatGPT 已读取答卷';
  if (startCard && review) {
    // A previous mobile turn may have replaced the question in the visible chat branch.
    const backup = byId('backup');
    const original = review.question || '';
    const analysis = review.sender === 'writer' ? review.text : '';
    const text = [original, analysis].filter(Boolean).join('\n\n');
    if (backup.textContent !== text) backup.textContent = text;
    backup.hidden = !text || review.sender === 'desktop';
  }
  await desktopReview(board, null, summaryText);
}

byId('review-retry').addEventListener('click', () => {
  if (reviewRetry && !reviewing) void requestReview(reviewRetry);
});

byId('submit').addEventListener('click', async () => {
  if (byId('submit').disabled || active) return;
  const sessionId = session.id;
  const exerciseId = exercise?.id;
  const inChat = chatBoard && boundSession === sessionId;
  saving = true;
  error = '';
  feedback = '';
  reviewRetry = null;
  submissionId ||= crypto.randomUUID();
  saveDraft();
  updateControls();
  try {
    const result = await tool('submit_sheet', {
      session_id: sessionId, exercise_id: exerciseId, submission_id: submissionId, in_chat: inChat, ...imageForSubmission(),
    });
    if (!result.accepted) throw new Error('未确认保存，笔迹已保留。');
    haltPan();
    future.length = 0;
    strokes = [];
    submissionId = '';
    paperScroll.scrollTop = 0;
    redraw();
    fitPaper();
    saveDraft();
    if (result.review_channel === 'chat') void requestReview(result.submission_id, result.sync);
    else if (result.review_channel === 'event') feedback = '答卷已保存，已交给自动点评流程。';
    else feedback = '答卷已保存。在出题对话发送「请点评我刚交的答卷」。';
  } catch (failure) { error = failure.message; }
  finally { saving = false; updateControls(); }
});

async function poll() {
  bindFromToolInput(window.openai?.toolInput);
  bindFromToolResult(window.openai?.toolOutput);
  if (!mobile) {
    try { await receiveOnDesktop(); } catch { /* A transient disconnect must not stop the receiver. */ }
    if (requiresBinding) setTimeout(poll, document.hidden ? 4000 : 1800);
    return;
  }
  if (atStart()) {
    if (requiresBinding && !boundSession) {
      bindingPolls++;
      setTimeout(() => { if (atStart()) void poll(); }, bindingPolls < 6 ? 500 : 2200);
    }
    showSurface();
    return;
  }
  if (presentation !== 'fullscreen' && !inCard()) {
    if (!autoExpanded && !startCard && !soloCard && (!requiresBinding || (openedAt && Math.abs(Date.now() - openedAt) < 60000))) {
      autoExpanded = true;
      await changeDisplay('fullscreen');
    }
    if (presentation !== 'fullscreen') {
      setTimeout(poll, 900);
      return;
    }
  }
  try {
    if (requiresBinding && !boundSession) {
      bindingPolls++;
      updateControls();
      setTimeout(poll, bindingPolls < 6 ? 500 : 2200);
      return;
    }
    const bindingAtRequest = boundSession;
    const sessionAtRequest = session;
    const board = await tool('board_status', { session_id: boundSession ?? undefined, ...(!reportedReady ? { ready: true, presentation } : {}) });
    reportedReady = true;
    if (!saving && !settingMode && !reviewing && !active && bindingAtRequest === boundSession && sessionAtRequest === session) {
      const incoming = board.exercise;
      const changedSession = board.session?.id !== session?.id;
      const changed = incoming?.id !== exercise?.id || changedSession;
      session = board.session;
      exercise = incoming;
      if (changedSession) modePickerOpen = false;
      if (changed) {
        ({ strokes, submissionId } = restoreDraft(incoming?.id, session?.id));
        haltPan();
        future.length = 0;
        paperScroll.scrollTop = 0;
        error = '';
        feedback = '';
        reviewRetry = null;
        reviewId = null;
        redraw();
        fitPaper();
      }
      if (reviewId && board.review?.id === reviewId && !reviewing) {
        if (board.review.opened) {
          feedback = 'ChatGPT 已读取答卷，请在原对话查看点评。';
          reviewRetry = null;
          reviewId = null;
        } else if (Date.now() > reviewDeadline) {
          reviewRetry = reviewId;
          feedback = '答卷已保存，尚未确认 ChatGPT 读取。';
        }
      }
    }
    hostReady = true;
  } catch {
    hostReady = false;
  }
  updateControls();
  setTimeout(poll, 2200);
}

async function changeDisplay(mode) {
  if (changingDisplay || (mode === 'fullscreen' && !mobile)) return;
  changingDisplay = expand.disabled = true;
  try {
    let result;
    if (!legacyBridge) result = await rpc('ui/request-display-mode', { mode }, 3500).catch(() => null);
    if (presentation !== mode && result?.mode !== mode && typeof window.openai?.requestDisplayMode === 'function') {
      result = await window.openai.requestDisplayMode({ mode });
    }
    if (presentation !== mode) applyHostContext({ displayMode: result?.mode ?? window.openai?.displayMode });
  } catch { /* Preserve the inline launcher if a host requires another user gesture. */ }
  finally {
    changingDisplay = expand.disabled = false;
    if (mode === 'fullscreen' && presentation !== mode) summaryText.textContent = '请点右侧按钮全屏书写';
    if (!mobile && mode === 'inline' && presentation !== mode && directFullscreen) {
      try { await window.openai?.requestClose?.(); } catch { /* Preserve the host's own close button. */ }
    }
  }
}

// Expanding an old card cannot change its ChatGPT container. Open a new
// fullscreen-only tool turn in the active chat, only after a visible preview.
const directPrompt = byId('direct-prompt');
const directMessage = byId('direct-message');
const directSend = byId('direct-send');
const directText = '请用手写答题板直接打开仅 iPad 全屏答题板，沿用本对话当前练习和题目。';
const directHelp = '请在原对话发送「@手写答题板 打开仅 iPad 全屏答题板」。';
const launch = byId('launch');
const note = byId('launch-note');
const choices = launch.querySelectorAll('[data-choice]');
let selectedView = '';
let choosing = false;
let launchFeedback = '';
function atStart() {
  return mobile && document.documentElement.dataset.launch === 'true' && !selectedView;
}
function inCard() {
  return selectedView === 'inline' && presentation === 'inline';
}
function showSurface() {
  launch.hidden = !atStart();
  main.classList.toggle('embedded', inCard());
  main.hidden = !mobile || atStart() || (presentation !== 'fullscreen' && !inCard());
  byId('summary-wrap').hidden = !main.hidden || atStart();
  if (launch.hidden) return;
  const waiting = !initialized || (requiresBinding && !boundSession);
  for (const button of choices) button.disabled = choosing || waiting;
  const message = launchFeedback || (waiting ? (bindingPolls >= 6
    ? '未连接到练习，请在原对话重新打开答题板。' : '正在连接练习…')
    : requiresBinding ? '单平板会在原对话发送一次全屏打开请求。'
    : '对话内嵌和单平板会向 ChatGPT 发送打开请求。');
  if (note.textContent !== message) note.textContent = message;
}

// Use the dedicated fullscreen-only turn for native chat. Expanding this
// mixed-mode card would instead give some iPads a centered composer.
for (const button of choices) {
  button.addEventListener('click', async () => {
    if (!atStart() || choosing || button.disabled) return;
    const view = button.dataset.choice;
    choosing = true;
    note.dataset.error = 'false';
    launchFeedback = '正在打开' + button.querySelector('strong').textContent + '…';
    showSurface();
    try {
      if (view === 'solo' || (view === 'inline' && !requiresBinding)) {
        // The standalone sidebar has no conversation card to write inside.
        const embedded = view === 'inline';
        const help = embedded ? '请在原对话发送「@手写答题板 打开对话内嵌答题板」。' : directHelp;
        if (!canSend) throw new Error(help);
        try {
          await sendReviewPrompt(embedded ? '请用手写答题板打开仅 iPad 内嵌答题板，沿用本对话当前练习和题目。' : directText, true);
        } catch { throw new Error(help); }
        launchFeedback = '已发送打开请求，请在原对话查看答题板。';
        return;
      }
      const target = view === 'inline' ? 'inline' : 'fullscreen';
      if (presentation !== target) await changeDisplay(target);
      if (presentation !== target) throw new Error('未能切换显示方式，请再点一次。');
      const id = requiresBinding ? boundSession : (await tool('board_status')).session?.id;
      if (!id) throw new Error('请先在 ChatGPT 对话发送「@手写答题板 打开答题板」。');
      const next = view === 'split' ? 'split' : 'solo';
      const result = await tool('set_practice_mode', {session_id: id, mode: next});
      if ((requiresBinding && boundSession !== id) || result.session?.id !== id || result.session.mode !== next) {
        throw new Error('未能确认练习，请重新选择。');
      }
      selectedView = view;
      launchFeedback = '';
      showSurface();
      await poll();
    } catch (failure) {
      launchFeedback = failure.message;
      note.dataset.error = 'true';
    } finally {
      choosing = false;
      showSurface();
    }
  });
}

function canLaunchDirect() {
  return mobile && requiresBinding && !comparison && !directFullscreen;
}

function renderLaunchers() {
  const direct = canLaunchDirect();
  byId('direct-solo').hidden = !direct;
  expand.hidden = !mobile || (direct && soloCard);
  byId('direct-again').hidden = inCard() || !direct || session?.mode !== 'solo' || modePickerOpen;
  byId('direct-again').disabled = saving || reviewing || settingMode;
  byId('solo-hint').textContent = direct ? '从原对话直开，使用底部原生聊天栏' : '全屏书写，使用原生 Ask ChatGPT';
  if (!direct) directPrompt.hidden = true;
}

function previewDirect() {
  if (!canLaunchDirect() || active || saving || reviewing || settingMode) return;
  if (!main.hidden) main.querySelector('header').after(directPrompt);
  else byId('summary').after(directPrompt);
  directMessage.textContent = canSend
    ? '将向原对话发送「' + directText + '」' + (strokes.length ? '切换前建议先交卷。' : '')
    : directHelp;
  directSend.hidden = !canSend;
  directPrompt.hidden = false;
  revealPanel(directPrompt);
}
byId('direct-solo').addEventListener('click', previewDirect);
byId('direct-again').addEventListener('click', previewDirect);
byId('direct-cancel').addEventListener('click', () => { directPrompt.hidden = true; });
directSend.addEventListener('click', async () => {
  if (!canLaunchDirect() || directPrompt.hidden || directSend.disabled || saving || reviewing || active) return;
  directSend.disabled = byId('direct-cancel').disabled = true;
  try {
    await sendReviewPrompt(directText, true);
    directMessage.textContent = '已请求直开。若仍在旧画布，请回到原对话查看新答题板。';
  } catch {
    directMessage.textContent = directHelp;
  } finally {
    directSend.hidden = true;
    directSend.disabled = byId('direct-cancel').disabled = false;
  }
});
expand.addEventListener('click', () => void changeDisplay('fullscreen'));

function reportInlineSize() {
  if (typeof ResizeObserver !== 'function') return;
  let last = 0;
  const observer = new ResizeObserver(() => {
    if (presentation !== 'inline') { last = 0; return; }
    const visible = !launch.hidden ? launch : !main.hidden ? main : byId('summary-wrap');
    const height = Math.ceil(visible.getBoundingClientRect().height);
    if (!height || height === last) return;
    last = height;
    notify('ui/notifications/size-changed', { height });
  });
  for (const surface of [launch, main, byId('summary-wrap')]) observer.observe(surface);
}

// The native sheet and keyboard live outside this frame. Give the paper
// extra scroll range beneath them without rescaling or moving its origin.
let composerRects = [];
function updateViewport() {
  const root = document.documentElement;
  if (presentation !== 'fullscreen') {
    root.style.removeProperty('--composer');
    root.style.removeProperty('--covered');
    return;
  }
  const viewport = window.visualViewport;
  const height = innerHeight;
  const visibleBottom = viewport && viewport.scale === 1 && viewport.height > 0
    ? Math.min(height, viewport.offsetTop + viewport.height) : height;
  let coveredFrom = visibleBottom;
  let overlap = 0;
  for (const rect of composerRects) {
    if (!rect || !Number.isFinite(rect.y) || !(rect.height > 0) || !(rect.width > 0) ||
        rect.y >= height || rect.y + rect.height <= 0) continue;
    if (rect.y + rect.height >= height - 96) overlap = Math.max(overlap, height - rect.y + 8);
    // A composer can float above the keyboard, away from the bottom edge.
    coveredFrom = Math.min(coveredFrom, Math.max(0, rect.y - 8));
  }
  root.style.setProperty('--covered', Math.ceil(height - coveredFrom) + 'px');
  root.style.setProperty('--composer', Math.min(overlap, height * .4) + 'px');
}
window.addEventListener('resize', updateViewport);
window.visualViewport?.addEventListener('resize', updateViewport);
window.visualViewport?.addEventListener('scroll', updateViewport);

function applyHostContext(context) {
  const previous = presentation;
  if (['inline', 'fullscreen'].includes(context?.displayMode)) presentation = context.displayMode;
  if (previous === 'fullscreen' && presentation === 'inline' && mobile && !changingDisplay) {
    autoExpanded = true;
    if (session && !active) saveDraft();
    expand.textContent = '继续书写';
  }
  const root = document.documentElement;
  if (context?.platform === 'mobile' && !mobile) {
    mobile = true;
    summaryText.textContent = soloCard ? '仅 iPad · 手写答题板' : '手写练习';
  }
  root.dataset.displayMode = presentation;
  const rects = context?.['openai/occludingRects'];
  if (presentation !== 'fullscreen') composerRects = [];
  else if (Array.isArray(rects)) composerRects = rects;
  updateViewport();
  const limit = context?.containerDimensions?.maxHeight;
  if (Number.isFinite(limit) && limit > 0) main.style.setProperty('--inline-limit', limit + 'px');
  showSurface();
  if (previous !== presentation) directPrompt.hidden = true;
  renderLaunchers();
  if (!mobile && presentation === 'fullscreen' && initialized && !changingDisplay) void changeDisplay('inline');
  const insets = context?.safeAreaInsets;
  for (const edge of ['top', 'right', 'bottom', 'left']) {
    if (Number.isFinite(insets?.[edge])) root.style.setProperty(`--host-${edge}`, `${Math.max(0, insets[edge])}px`);
  }
}

async function connect() {
  try {
    const bridge = await rpc('ui/initialize', {
      protocolVersion: '2026-01-26', appInfo: { name: '手写答题板', version: '0.2.2+sync.6' },
      appCapabilities: { availableDisplayModes: !mobile ? ['inline']
        : directFullscreen ? ['fullscreen'] : ['inline', 'fullscreen'] },
    }, 4500);
    notify('ui/notifications/initialized', {});
    initialized = true;
    canSend = supportsMessages(bridge);
    applyHostContext(bridge?.hostContext);
    reportInlineSize();
    await poll();
  } catch {
    if (typeof window.openai?.callTool === 'function') {
      legacyBridge = initialized = true;
      canSend = typeof window.openai.sendFollowUpMessage === 'function';
      reportInlineSize();
      applyHostContext({ displayMode: window.openai.displayMode, safeAreaInsets: window.openai.safeArea?.insets });
      await poll();
      return;
    }
    summaryText.textContent = '正在重新连接练习…';
    if (atStart()) note.textContent = '正在重新连接练习…';
    setTimeout(connect, 3000);
  }
}

window.addEventListener('openai:set_globals', event => {
  const globals = event.detail?.globals;
  if (globals?.displayMode || globals?.safeArea) applyHostContext({ displayMode: globals.displayMode, safeAreaInsets: globals.safeArea?.insets });
});

if (soloCard) expand.textContent = '展开全屏';
summaryText.textContent = !mobile ? '手写练习 · 在 iPad 上作答' : soloCard ? '仅 iPad · 手写答题板' : '手写练习';
applyHostContext();
redraw();
updateControls();
if (window.parent !== window) void connect();
