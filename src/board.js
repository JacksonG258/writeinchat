'use strict';

const byId = (id) => document.getElementById(id);
const paper = byId('ink');
const paperScroll = byId('paper-scroll');
const ink = paper.getContext('2d');
const pending = new Map();
const draftKey = 'ink-practice-board-v1';
const scratchId = 'scratch';
let nextRequest = 0;
let exercise = null;
let session = null;
let boundSession = null;
let modePickerOpen = false;
let settingMode = false;
let feedback = '';
let reviewRetry = null;
let reviewId = null;
let reviewWaitUntil = 0;
let reviewing = false;
let strokes = [];
let active = null;
let scroll = null;
let mode = 'pen';
let saving = false;
let submissionId = '';
let error = '';
let hostReady = false;
let hostOrigin = '*';
let legacyBridge = false;
let reportedReady = false;
let presentation = document.documentElement.dataset.presentation;
const requestedMode = presentation;
const requiresBinding = document.documentElement.dataset.chatBound === 'true';
const usesPairing = document.documentElement.dataset.pairing === 'true';
const historical = document.documentElement.dataset.historical === 'true';
const mobileDevice = /iPad|iPhone|iPod|Android/i.test(navigator.userAgent) ||
  (/Mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1) ||
  ['mobile', 'tablet'].includes(new URLSearchParams(location.search).get('deviceType'));
const desktopNotice = (historical || usesPairing) && !mobileDevice;
let hostDisplayModes = [];
const chatBoard = requiresBinding || requestedMode === 'inline';
let questionVisible = false;
let bindingPolls = 0;
const seenInput = new Set();
const sizes = { pen: 5, eraser: 32 };

function bindFromToolResult(result) {
  if (!chatBoard || (usesPairing && boundSession)) return;
  let data = result?.structuredContent ?? result;
  if (Array.isArray(result?.content) && !data?.bound_session) {
    try { data = JSON.parse(result.content[0]?.text); } catch { return; }
  }
  if (typeof data?.bound_session === 'string' && /^[a-f0-9-]{36}$/i.test(data.bound_session)) boundSession = data.bound_session;
}

function bindFromToolInput(input) {
  const id = input?.arguments?.session_id ?? input?.session_id;
  if (chatBoard && !usesPairing && typeof id === 'string' && /^[a-f0-9-]{36}$/i.test(id)) boundSession = id;
}

function notify(method, params) {
  window.parent.postMessage({ jsonrpc: '2.0', method, params }, hostOrigin);
}

function rpc(method, params, timeoutMs = 15_000) {
  const id = ++nextRequest;
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      pending.delete(id);
      reject(new Error('连接超时，请稍后重试。'));
    }, timeoutMs);
    pending.set(id, { resolve, reject, timeout });
    window.parent.postMessage({ jsonrpc: '2.0', id, method, params }, hostOrigin);
  });
}

window.addEventListener('message', (message) => {
  const response = message.data;
  if (message.source !== window.parent || response?.jsonrpc !== '2.0') return;
  if (hostOrigin !== '*' && message.origin !== hostOrigin) return;
  if (response.method === 'ui/notifications/tool-result') {
    bindFromToolResult(response.params);
    return;
  }
  if (response.method === 'ui/notifications/tool-input') {
    bindFromToolInput(response.params);
    return;
  }
  if (response.method === 'ui/notifications/host-context-changed') {
    applyHostContext(response.params);
    return;
  }
  if (!pending.has(response.id)) return;
  if (hostOrigin === '*' && message.origin !== 'null') hostOrigin = message.origin;
  const request = pending.get(response.id);
  clearTimeout(request.timeout);
  pending.delete(response.id);
  if (response.error) request.reject(Object.assign(new Error(response.error.message), { code: response.error.code }));
  else request.resolve(response.result);
});

async function tool(name, args = {}) {
  const result = legacyBridge ? await window.openai.callTool(name, args)
    : await rpc('tools/call', { name, arguments: args });
  if (result?.isError) throw new Error(result.content?.[0]?.text || '答题板暂时无法完成此操作。');
  if (result?.structuredContent) return result.structuredContent;
  return JSON.parse(result.content[0].text);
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

function drawPoint(stroke, point, previous) {
  ink.globalCompositeOperation = stroke.mode === 'eraser' ? 'destination-out' : 'source-over';
  const width = stroke.mode === 'eraser' ? (stroke.size ?? 32) : (stroke.size ?? 5) * (.7 + .65 * point.pressure);
  ink.strokeStyle = ink.fillStyle = '#172b46';
  ink.lineCap = 'round';
  ink.lineJoin = 'round';
  ink.lineWidth = width;
  ink.beginPath();
  if (previous) {
    ink.moveTo(previous.x, previous.y);
    ink.lineTo(point.x, point.y);
    ink.stroke();
  } else {
    ink.arc(point.x, point.y, width / 2, 0, 2 * Math.PI);
    ink.fill();
  }
}

function redraw() {
  ink.clearRect(0, 0, paper.width, paper.height);
  for (const stroke of strokes) {
    stroke.points.forEach((point, index) => drawPoint(stroke, point, stroke.points[index - 1]));
  }
}

function pointFrom(event) {
  const frame = paper.getBoundingClientRect();
  return {
    x: Math.round((event.clientX - frame.left) * paper.width / frame.width),
    y: Math.round((event.clientY - frame.top) * paper.height / frame.height),
    pressure: Math.round((event.pressure || event.force || .45) * 100) / 100,
  };
}

function updateControls() {
  const editable = Boolean(session?.mode && !saving && !settingMode);
  const showModes = Boolean(session && (!session.mode || modePickerOpen));
  const modeToggle = byId('mode-toggle');
  modeToggle.hidden = !session?.mode;
  modeToggle.disabled = saving || settingMode || reviewing;
  modeToggle.setAttribute('aria-expanded', String(showModes));
  byId('mode-picker').hidden = !showModes;
  byId('pairing').hidden = !usesPairing || !hostReady || Boolean(boundSession);
  byId('workspace').hidden = !session?.mode;
  for (const button of document.querySelectorAll('[data-mode]')) {
    button.disabled = saving || settingMode || reviewing;
    button.setAttribute('aria-pressed', String(button.dataset.mode === session?.mode));
  }
  byId('pen').disabled = byId('eraser').disabled = !editable;
  byId('pen').setAttribute('aria-pressed', String(mode === 'pen'));
  byId('eraser').setAttribute('aria-pressed', String(mode === 'eraser'));
  byId('undo').disabled = !editable || strokes.length === 0;
  byId('submit').disabled = !editable || reviewing || !strokes.some(stroke => stroke.mode === 'pen');
  byId('submit').textContent = saving ? '正在交卷' : '交卷';
  byId('connection').textContent = !hostReady ? '连接中' : session?.mode === 'split' ? 'iPad＋显示屏'
    : session?.mode === 'solo' ? '仅 iPad' : session ? '选择使用方式' : '等待连接';
  byId('status').textContent = error || feedback || (!exercise ? '可以直接手写交卷。' : '');
  byId('review-retry').hidden = !reviewRetry;
  byId('review-retry').disabled = reviewing;
  renderQuestion();
}

function renderQuestion() {
  const split = session?.mode === 'split';
  const toggle = byId('question-toggle');
  toggle.hidden = !split || !exercise;
  toggle.textContent = questionVisible ? '隐藏题目' : '显示题目';
  toggle.setAttribute('aria-expanded', String(questionVisible));
  const question = byId('question');
  question.hidden = (usesPairing && !boundSession) || (split && (!exercise || !questionVisible));
  const text = exercise?.question || (session?.mode === 'solo' ? '可以直接手写，或在这条对话里请 ChatGPT 出题。'
    : session ? '先选择这次练习的使用方式。'
    : requiresBinding && bindingPolls < 4 ? '正在连接这条对话的练习。'
    : '请回到练习对话，重新打开全屏答题板。');
  if (question.textContent !== text) question.textContent = text;
}

byId('pairing').addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = event.currentTarget.querySelector('button');
  const code = byId('pair-code').value.replace(/[\s-]/g, '');
  if (submit.disabled || boundSession) return;
  submit.disabled = true;
  byId('pair-status').textContent = '';
  try {
    const result = await tool('pair_board', { code });
    if (!result.bound_session) throw new Error('未能连接练习。');
    boundSession = result.bound_session;
    updateControls();
  } catch (failure) { byId('pair-status').textContent = failure.message; }
  finally { submit.disabled = false; }
});

byId('question-toggle').addEventListener('click', () => {
  questionVisible = !questionVisible;
  renderQuestion();
});

function startStroke(source, id, sample) {
  if (!session?.mode || saving || settingMode || active) return false;
  scroll = null;
  submissionId = '';
  const stroke = { mode, size: sizes[mode], points: [pointFrom(sample)] };
  active = { source, id, stroke };
  strokes.push(stroke);
  drawPoint(stroke, stroke.points[0]);
  return true;
}

function extendStroke(sample) {
  const point = pointFrom(sample);
  const points = active.stroke.points;
  drawPoint(active.stroke, point, points.at(-1));
  points.push(point);
}

function finishStroke() {
  active = null;
  saveDraft();
  updateControls();
}

function startScroll(source, id, event) {
  if (active || scroll) return false;
  scroll = { source, id, startY: event.clientY, startTop: paperScroll.scrollTop };
  return true;
}

function moveScroll(event) {
  paperScroll.scrollTop = scroll.startTop + scroll.startY - event.clientY;
}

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
  for (const sample of samples.length ? samples : [event]) extendStroke(sample);
});

for (const eventType of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  window.addEventListener(eventType, (event) => {
    if (active?.source === 'pointer' && active.id === event.pointerId) finishStroke();
    if (scroll?.source === 'pointer' && scroll.id === event.pointerId) scroll = null;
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
    if (active) finishStroke();
    else scroll = null;
  });
}

for (const name of ['pen', 'eraser']) {
  byId(name).addEventListener('click', () => { noteInput('toolbar'); mode = name; updateControls(); });
  const slider = byId(`${name}-size`);
  slider.addEventListener('input', () => {
    sizes[name] = Number(slider.value);
    byId(`${name}-value`).value = slider.value;
  });
}
byId('mode-toggle').addEventListener('click', () => {
  if (active || byId('mode-toggle').disabled) return;
  modePickerOpen = !modePickerOpen;
  byId('mode-status').textContent = '';
  updateControls();
  if (modePickerOpen) byId('mode-picker').querySelector('[aria-pressed="true"]')?.focus();
});

for (const button of document.querySelectorAll('[data-mode]')) {
  button.addEventListener('click', async () => {
    if (!session || button.disabled || active) return;
    settingMode = true;
    byId('mode-status').textContent = '';
    updateControls();
    try {
      if (session.mode !== button.dataset.mode) {
        const selected = await tool('set_practice_mode', { session_id: session.id, mode: button.dataset.mode });
        session = selected.session;
        questionVisible = false;
      }
      modePickerOpen = false;
    } catch (failure) { byId('mode-status').textContent = failure.message; }
    finally {
      settingMode = false;
      updateControls();
      if (byId('mode-picker').hidden) byId('mode-toggle').focus();
    }
  });
}
byId('undo').addEventListener('click', () => {
  strokes.pop();
  submissionId = '';
  redraw();
  saveDraft();
  updateControls();
});

function imageForSubmission() {
  const exported = document.createElement('canvas');
  exported.width = paper.width;
  exported.height = paper.height;
  const context = exported.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, paper.width, paper.height);
  context.drawImage(paper, 0, 0);
  const png = exported.toDataURL('image/png').split(',')[1];
  if (png.length <= 900_000) return { image: png, mime_type: 'image/png' };
  const jpeg = exported.toDataURL('image/jpeg', .86).split(',')[1];
  if (jpeg.length > 900_000) throw new Error('答卷太大，无法提交。');
  return { image: jpeg, mime_type: 'image/jpeg' };
}

async function sendReviewPrompt(prompt) {
  const legacySend = window.openai?.sendFollowUpMessage;
  if (!legacyBridge || typeof legacySend !== 'function') {
    try {
      const result = await rpc('ui/message', {
        role: 'user', content: [{ type: 'text', text: prompt }],
        _meta: { 'openai/message': { target: 'active', send: true } },
      });
      if (result?.isError) throw new Error('消息未获批准');
      return;
    } catch (failure) {
      if (failure.code !== -32601 || typeof legacySend !== 'function') throw failure;
    }
  }
  let timeout;
  try {
    await Promise.race([
      legacySend.call(window.openai, { prompt, scrollToBottom: false }),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('消息发送超时')), 15_000); }),
    ]);
  } finally { clearTimeout(timeout); }
}

async function requestReview(id) {
  const prompt = `我刚交了一页手写答卷（submission_id: ${id}）。请用手写答题板的 get_submission 读取原图，在这条对话逐步用文字点评，指出第一处错误并先给提示。请勿打开答题板。`;
  reviewing = true;
  reviewRetry = null;
  reviewWaitUntil = Date.now() + 35_000;
  feedback = '答卷已保存，正在请求点评。';
  updateControls();
  try {
    await sendReviewPrompt(prompt);
    feedback = '点评请求已发送，等待原对话读取答卷。';
  } catch {
    reviewRetry = id;
    feedback = '答卷已保存，尚未确认原对话收到点评请求。';
  } finally { reviewing = false; updateControls(); }
}

byId('review-retry').addEventListener('click', () => {
  if (reviewRetry && !reviewing) void requestReview(reviewRetry);
});

function updateReview(review, connected) {
  if (!review || reviewing || (reviewId && review.id !== reviewId)) return;
  reviewId = review.id;
  if (review.opened) {
    reviewRetry = null;
    feedback = 'ChatGPT 已读取答卷，请在原对话查看点评。';
  } else if (review.channel === 'event' && connected && !review.exhausted) {
    reviewRetry = null;
    feedback = review.delivered ? '已通知原对话，等待 ChatGPT 读取答卷。' : '答卷已保存，正在通知原对话。';
  } else if (chatBoard && boundSession === session?.id && (review.exhausted || Date.now() >= reviewWaitUntil)) {
    reviewRetry = review.id;
    feedback = '答卷已保存，原对话还没有读取。';
  }
}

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
    strokes = [];
    submissionId = '';
    paperScroll.scrollTop = 0;
    redraw();
    saveDraft();
    reviewId = result.submission_id;
    reviewWaitUntil = Date.now() + 35_000;
    if (result.review_channel === 'chat') void requestReview(result.submission_id);
    else if (result.review_channel === 'event') feedback = '答卷已保存，已交给自动点评流程。';
    else feedback = '答卷已保存。在出题对话发送「请点评我刚交的答卷」。';
  } catch (failure) { error = failure.message; }
  finally { saving = false; updateControls(); }
});

async function poll() {
  try {
    bindFromToolInput(window.openai?.toolInput);
    bindFromToolResult(window.openai?.toolOutput);
    if (requiresBinding && !boundSession) {
      bindingPolls++;
      if (usesPairing) hostReady = true;
      updateControls();
      setTimeout(poll, bindingPolls < 6 ? 500 : 2200);
      return;
    }
    const bindingAtRequest = boundSession;
    const sessionAtRequest = session;
    const board = await tool('board_status', { session_id: boundSession ?? undefined, ...(!reportedReady ? { ready: true, presentation } : {}) });
    reportedReady = true;
    if (!saving && !settingMode && !active && bindingAtRequest === boundSession && sessionAtRequest === session) {
      const incoming = board.exercise;
      const changedSession = board.session?.id !== session?.id;
      const changed = incoming?.id !== exercise?.id || changedSession;
      session = board.session;
      exercise = incoming;
      if (changedSession) {
        modePickerOpen = false;
        feedback = '';
        reviewId = reviewRetry = null;
        reviewWaitUntil = 0;
      }
      if (changed) {
        ({ strokes, submissionId } = restoreDraft(incoming?.id, session?.id));
        scroll = null;
        paperScroll.scrollTop = 0;
        error = '';
        redraw();
      }
      updateReview(board.review, board.connected);
    }
    hostReady = true;
  } catch {
    hostReady = false;
  }
  updateControls();
  setTimeout(poll, 2200);
}

function reportInlineSize(context) {
  if ((context?.displayMode !== 'inline' && !desktopNotice) || typeof ResizeObserver !== 'function') return;
  const main = document.querySelector('main');
  new ResizeObserver(() => {
    if (presentation === 'inline') notify('ui/notifications/size-changed', { height: Math.ceil(main.getBoundingClientRect().height) });
  }).observe(main);
}

async function collapseHistoricalCard() {
  if (presentation !== 'fullscreen') return;
  const button = byId('return-to-chat');
  button.disabled = true;
  try {
    let result;
    if (!legacyBridge && hostDisplayModes.includes('inline')) {
      result = await rpc('ui/request-display-mode', { mode: 'inline' }, 4500).catch(() => null);
    }
    if (result?.mode !== 'inline' && presentation !== 'inline' && typeof window.openai?.requestDisplayMode === 'function') {
      result = await window.openai.requestDisplayMode({ mode: 'inline' });
    }
    applyHostContext({ displayMode: result?.mode ?? window.openai?.displayMode });
  } catch { /* The ChatGPT viewer can still be closed with its own control. */ }
  finally {
    button.disabled = false;
    if (presentation !== 'inline') byId('return-status').textContent = '可以用 ChatGPT 的「关闭查看器」返回对话。';
  }
}

byId('return-to-chat').addEventListener('click', () => void collapseHistoricalCard());

function applyHostContext(context) {
  if (['inline', 'fullscreen'].includes(context?.displayMode)) presentation = context.displayMode;
  const root = document.documentElement;
  root.dataset.displayMode = presentation;
  if (Array.isArray(context?.availableDisplayModes)) hostDisplayModes = context.availableDisplayModes;
  if (desktopNotice) byId('return-to-chat').hidden = presentation !== 'fullscreen';
  const insets = context?.safeAreaInsets;
  for (const edge of ['top', 'right', 'bottom', 'left']) {
    if (Number.isFinite(insets?.[edge])) root.style.setProperty(`--host-${edge}`, `${Math.max(0, insets[edge])}px`);
  }
}

async function connect() {
  try {
    const initialized = await rpc('ui/initialize', {
      protocolVersion: '2026-01-26', appInfo: { name: '手写答题板', version: '0.2.4' },
      appCapabilities: { availableDisplayModes: desktopNotice || historical ? ['inline']
        : requestedMode === 'unknown' ? ['inline', 'fullscreen'] : [requestedMode] },
    }, 4500);
    notify('ui/notifications/initialized', {});
    applyHostContext(initialized?.hostContext);
    reportInlineSize({ displayMode: presentation });
    if (desktopNotice) { void collapseHistoricalCard(); return; }
    await poll();
  } catch {
    if (typeof window.openai?.callTool === 'function') {
      legacyBridge = true;
      applyHostContext({ displayMode: window.openai.displayMode, safeAreaInsets: window.openai.safeArea?.insets });
      if (desktopNotice) { void collapseHistoricalCard(); return; }
      await poll();
      return;
    }
    byId('connection').textContent = '连接中，正在重试';
    setTimeout(connect, 3000);
  }
}

({ strokes } = restoreDraft());
if (desktopNotice) {
  document.documentElement.dataset.passiveLegacy = 'true';
  byId('historical-notice').hidden = false;
}
applyHostContext();
redraw();
updateControls();
if (window.parent !== window) void connect();
