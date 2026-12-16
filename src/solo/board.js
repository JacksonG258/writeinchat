'use strict';

const paper = byId('ink');
const paperScroll = byId('paper-scroll');
const ink = paper.getContext('2d');
const draftKey = 'ink-practice-board-v1';
const scratchId = 'scratch';
let exercise = null;
let session = null;
let feedback = '';
let reviewRetry = null;
let reviewing = false;
let strokes = [];
let active = null;
let scroll = null;
let mode = 'pen';
let saving = false;
let settingMode = false;
let questionVisible = false;
let reviewId = null;
let reviewDeadline = 0;
let submissionId = '';
let error = '';
let hostReady = false;
let reportedMode = null;
let hostMode = 'unknown';
const requestedMode = document.documentElement.dataset.presentation;
const seenInput = new Set();
const sizes = { pen: 5, eraser: 32 };

function bindFromToolResult(result) {
  let data = result?.structuredContent ?? result;
  if (Array.isArray(result?.content) && !data?.bound_session) {
    try { data = JSON.parse(result.content[0]?.text); } catch { return; }
  }
  if (typeof data?.bound_session === 'string' && /^[a-f0-9-]{36}$/i.test(data.bound_session)) boundSession = data.bound_session;
}

function bindFromToolInput(input) {
  const id = input?.arguments?.session_id ?? input?.session_id;
  if (!boundSession && typeof id === 'string' && /^[a-f0-9-]{36}$/i.test(id)) boundSession = id;
}

const logicalWidth = 1200;
let logicalHeight = 1500;
let previousWidth = 0;
let inkBottom = 0;
let resizePending = false;
let occlusions = [];
const main = document.querySelector('main');
const inline = requestedMode === 'inline';

// Keep strokes in the original 1200-unit coordinate space, independently of
// backing resolution. A tall, narrow window may need a longer page.
function fitPaper() {
  if (active) { resizePending = true; return; }
  resizePending = false;
  const width = paperScroll.clientWidth, height = paperScroll.clientHeight;
  if (!width || !height) return;
  const top = paperScroll.scrollTop;
  const minHeight = Math.max(height * logicalWidth / width, inkBottom);
  logicalHeight = Math.max(1500, Math.ceil(minHeight / 60) * 60);
  const density = Math.min(2, width * (window.devicePixelRatio || 1) / logicalWidth);
  // Limit memory on iPad, including when rotating a long split-view draft.
  const scale = Math.min(Math.max(1, density), Math.sqrt(8000000 / (logicalWidth * logicalHeight)), 8192 / logicalHeight);
  const pixelWidth = Math.floor(logicalWidth * scale), pixelHeight = Math.floor(logicalHeight * scale);
  if (paper.width !== pixelWidth || paper.height !== pixelHeight) {
    paper.width = pixelWidth;
    paper.height = pixelHeight;
    ink.setTransform(pixelWidth / logicalWidth, 0, 0, pixelHeight / logicalHeight, 0, 0);
    redraw();
  }
  paper.style.setProperty('--grid', width / 20 + 'px');
  if (previousWidth && previousWidth !== width) paperScroll.scrollTop = top * width / previousWidth;
  previousWidth = width;
  if (!inline) {
    const area = paperScroll.getBoundingClientRect();
    const viewport = window.visualViewport;
    let bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
    for (const rect of occlusions) {
      if (Number.isFinite(rect?.y) && rect.y + rect.height >= bottom - 80) bottom = Math.min(bottom, rect.y);
    }
    paperScroll.style.setProperty('--covered', Math.max(0, area.bottom - Math.max(area.top, bottom)) + 'px');
  }
}

function applyHostContext(context) {
  // A fullscreen request doesn't tell us how the host actually presented it.
  const display = context?.displayMode ?? window.openai?.displayMode;
  if (display === 'inline' || display === 'fullscreen') hostMode = display;
  if (context?.platform === 'mobile') mobile = true;
  if (inline) {
    const max = context?.containerDimensions?.maxHeight;
    if (Number.isFinite(max) && max > 0) main.style.setProperty('--inline-limit', max + 'px');
  } else {
    const rects = context?.['openai/occludingRects'];
    if (Array.isArray(rects)) occlusions = rects;
    for (const edge of ['top', 'right', 'left', 'bottom']) {
      const inset = context?.safeAreaInsets?.[edge];
      if (Number.isFinite(inset)) main.style.setProperty('--' + edge, inset + 'px');
    }
  }
  fitPaper();
}

function observeLayout() {
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(fitPaper).observe(paperScroll);
    if (inline) {
      let lastHeight = 0;
      new ResizeObserver(() => {
        const height = Math.ceil(main.getBoundingClientRect().height);
        if (height && height !== lastHeight) {
          lastHeight = height;
          notify('ui/notifications/size-changed', { height });
        }
      }).observe(main);
    }
  }
  window.addEventListener('resize', fitPaper);
  window.visualViewport?.addEventListener('resize', fitPaper);
}

const other = inline ? '全屏' : '内嵌';
const openPrompt = '请用手写答题板打开仅 iPad ' + other + '答题板，沿用本对话当前练习和题目。';
byId('view-label').textContent = inline ? '内嵌' : '全屏';
byId('other-view').textContent = '打开' + other + '画布';
byId('switch-info').textContent = '将在原对话发送「' + openPrompt + '」建议先交卷，避免未提交的笔迹丢失。';
byId('switch-view').addEventListener('click', async () => {
  byId('switch-view').disabled = true;
  try {
    await sendReviewPrompt(openPrompt, true);
    byId('views').open = false;
  } catch {
    byId('switch-info').textContent = '请在原对话发送「@手写答题板 打开仅 iPad ' + other + '答题板」。';
  } finally { byId('switch-view').disabled = false; }
});
const picker = byId('mode-picker');
const modeToggle = byId('mode-toggle');
const modeButtons = picker.querySelectorAll('[data-mode]');

function showPicker(open) {
  picker.hidden = !open;
  modeToggle.setAttribute('aria-expanded', String(open));
  byId('mode-status').textContent = '';
  if (open) byId('views').open = false;
}

modeToggle.addEventListener('click', () => {
  if (!active) showPicker(picker.hidden);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !picker.hidden) {
    showPicker(false);
    modeToggle.focus();
  }
});
byId('question-toggle').addEventListener('click', () => {
  questionVisible = !questionVisible;
  updateControls();
});
for (const button of modeButtons) {
  button.addEventListener('click', async () => {
    if (button.disabled || !session || active || settingMode) return;
    const id = session.id;
    const next = button.dataset.mode;
    if (next === session.mode) { showPicker(false); return; }
    settingMode = true;
    byId('mode-status').textContent = '';
    updateControls();
    try {
      const result = await tool('set_practice_mode', { session_id: id, mode: next });
      if (id !== boundSession || result.session?.id !== id || result.session.mode !== next) {
        throw new Error('切换未确认，请重试。');
      }
      session = result.session;
      questionVisible = false;
      showPicker(false);
    } catch (failure) {
      byId('mode-status').textContent = failure.message;
    } finally {
      settingMode = false;
      updateControls();
    }
  });
}

document.addEventListener('pointerdown', event => {
  if (!picker.hidden && !modeToggle.contains(event.target) && !picker.contains(event.target)) showPicker(false);
  if (!byId('views').contains(event.target)) byId('views').open = false;
});

function noteInput(kind, label) {
  if (label) byId('input-status').textContent = label;
  if (!hostReady || !boundSession || seenInput.has(kind)) return;
  seenInput.add(kind);
  void tool('board_status', { inputProbe: kind, presentation: hostMode, session_id: boundSession }).catch(() => seenInput.delete(kind));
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
  if (stroke.mode === 'pen') inkBottom = Math.max(inkBottom, point.y + (stroke.size ?? 5));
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
  inkBottom = 0;
  ink.clearRect(0, 0, paper.width, paper.height);
  for (const stroke of strokes) {
    stroke.points.forEach((point, index) => drawPoint(stroke, point, stroke.points[index - 1]));
  }
}

function pointFrom(event) {
  const frame = paper.getBoundingClientRect();
  return {
    x: Math.round((event.clientX - frame.left) * logicalWidth / frame.width),
    y: Math.min(logicalHeight, Math.round((event.clientY - frame.top) * logicalHeight / frame.height)),
    pressure: Math.round((event.pressure || event.force || .45) * 100) / 100,
  };
}

function boundPractice() {
  return session?.id === boundSession && ['solo', 'split'].includes(session?.mode);
}

function updateControls() {
  const ready = boundPractice();
  const split = session?.mode === 'split';
  const receiver = split && inline && !mobile;
  const editable = ready && !receiver && !saving && !settingMode;
  main.classList.toggle('receiver', receiver);
  main.classList.toggle('solo', ready && !split);
  byId('desktop-status').hidden = !receiver;
  main.querySelector('header').hidden = receiver;
  byId('workspace').hidden = !ready || receiver;
  modeToggle.disabled = !ready || saving || settingMode || reviewing;
  for (const button of modeButtons) {
    button.disabled = modeToggle.disabled;
    button.setAttribute('aria-pressed', String(button.dataset.mode === session?.mode));
  }
  byId('views').hidden = split;
  if (split) byId('views').open = false;
  byId('question-toggle').hidden = !split;
  byId('question-toggle').textContent = questionVisible ? '隐藏题目' : '显示题目';
  byId('question-toggle').setAttribute('aria-expanded', String(questionVisible));
  byId('question').hidden = split && !questionVisible;
  byId('pen').disabled = byId('eraser').disabled = !editable;
  byId('pen').setAttribute('aria-pressed', String(mode === 'pen'));
  byId('eraser').setAttribute('aria-pressed', String(mode === 'eraser'));
  byId('undo').disabled = !editable || strokes.length === 0;
  byId('submit').disabled = !editable || reviewing || !strokes.some(stroke => stroke.mode === 'pen');
  byId('submit').textContent = saving ? '正在交卷' : '交卷';
  byId('connection').textContent = !hostReady ? '连接中' : settingMode ? '切换中' : split ? 'iPad＋显示屏' : ready ? '仅 iPad' : '未连接';
  byId('status').textContent = error || feedback;
  byId('review-retry').hidden = !reviewRetry;
  byId('review-retry').disabled = reviewing || settingMode || !ready;
}

function startStroke(source, id, sample) {
  if (!boundPractice() || saving || settingMode || active) return false;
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
  if (!reviewRetry && !reviewing) { feedback = ''; error = ''; }
  if (resizePending) fitPaper();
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
byId('undo').addEventListener('click', () => {
  strokes.pop();
  submissionId = '';
  redraw();
  saveDraft();
  updateControls();
});

function imageForSubmission() {
  const exported = document.createElement('canvas');
  exported.width = logicalWidth;
  exported.height = logicalHeight;
  const context = exported.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, exported.width, exported.height);
  context.drawImage(paper, 0, 0, exported.width, exported.height);
  const png = exported.toDataURL('image/png').split(',')[1];
  if (png.length <= 900_000) return { image: png, mime_type: 'image/png' };
  const jpeg = exported.toDataURL('image/jpeg', .86).split(',')[1];
  if (jpeg.length > 900_000) throw new Error('答卷太大，无法提交。');
  return { image: jpeg, mime_type: 'image/jpeg' };
}

async function requestReview(id, sync = false) {
  const sessionId = session.id;
  reviewId = id;
  reviewRetry = null;
  reviewDeadline = Date.now() + 35_000;
  const prompt = `我刚交了一页手写答卷（submission_id: ${id}）。请使用手写答题板的 get_submission 工具读取这张原图，在当前对话中保留原题，逐步点评并指出第一处错误，先给提示。不要打开答题板。`;
  reviewing = true;
  feedback = sync ? '已交卷，正在同步到电脑。' : '答卷已保存，正在请求点评。';
  updateControls();
  try {
    // Give the original desktop conversation the same first chance as the split board.
    if (sync) {
      await new Promise(resolve => setTimeout(resolve, 8000));
      if (sessionId !== boundSession || reviewId !== id) return;
      if (!await claim(sessionId, id, 'writer')) {
        feedback = '答卷已保存，等待 ChatGPT 读取。';
        return;
      }
    }
    const solo = session.mode === 'solo';
    await sendReviewPrompt(solo ? prompt : reviewPrompt(id), solo);
    reviewRetry = null;
    feedback = '点评请求已发送，请在本对话查看。';
  } catch {
    reviewRetry = id;
    feedback = '答卷已保存。若对话没有出现点评，可以点「请求点评」。';
  } finally { reviewing = false; updateControls(); }
}

byId('review-retry').addEventListener('click', () => {
  if (reviewRetry && !reviewing) void requestReview(reviewRetry);
});

byId('submit').addEventListener('click', async () => {
  if (byId('submit').disabled || active) return;
  const sessionId = session.id;
  const exerciseId = exercise?.id;
  const inChat = boundSession === sessionId;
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
    fitPaper();
    saveDraft();
    if (result.review_channel === 'chat') void requestReview(result.submission_id, result.sync);
    else if (result.review_channel === 'event') feedback = '答卷已保存，已交给自动点评流程。';
    else feedback = '答卷已保存。在出题对话发送「请点评我刚交的答卷」。';
  } catch (failure) { error = failure.message; }
  finally { saving = false; updateControls(); }
});

async function poll() {
  try {
    bindFromToolInput(window.openai?.toolInput);
    bindFromToolResult(window.openai?.toolOutput);
    if (!boundSession) { setTimeout(poll, 500); return; }
    const bindingAtRequest = boundSession;
    const sessionAtRequest = session;
    const presentation = hostMode;
    const board = await tool('board_status', { session_id: boundSession,
      ...(reportedMode !== presentation ? { ready: true, presentation } : {}) });
    reportedMode = presentation;
    hostReady = true;
    if (!saving && !settingMode && !reviewing && !active && bindingAtRequest === boundSession && sessionAtRequest === session) {
      const incoming = board.exercise;
      const changed = incoming?.id !== exercise?.id || board.session?.id !== session?.id;
      if (board.session?.id !== session?.id || board.session?.mode !== session?.mode) {
        showPicker(false);
        questionVisible = false;
      }
      session = board.session;
      exercise = incoming;
      if (changed) {
        ({ strokes, submissionId } = restoreDraft(incoming?.id, session?.id));
        scroll = null;
        paperScroll.scrollTop = 0;
        error = '';
        feedback = '';
        reviewRetry = null;
        reviewId = null;
        redraw();
      }
      if (reviewId && board.review?.id === reviewId) {
        if (board.review.opened) {
          feedback = 'ChatGPT 已读取答卷，请在原对话查看点评。';
          reviewRetry = reviewId = null;
        } else if (Date.now() > reviewDeadline) {
          reviewRetry = reviewId;
          feedback = '答卷已保存，尚未确认 ChatGPT 读取。';
        }
      }
      const title = boundPractice() ? exercise?.question || '在本对话里出题，或者直接手写交卷。'
        : '请在本对话中重新打开答题板。';
      if (byId('question').textContent !== title) byId('question').textContent = title;
      updateControls();
      if (changed) fitPaper();
      if (!byId('desktop-status').hidden) {
        const status = byId('desktop-status');
        status.textContent = board.review?.opened ? 'ChatGPT 已读取答卷' : '手写练习 · 在 iPad 上作答';
        await desktopReview(board, null, status);
      }
    }
  } catch {
    hostReady = false;
  }
  updateControls();
  setTimeout(poll, 2200);
}

window.addEventListener('storage', (event) => {
  if (active || saving || !session || event.key !== draftStorageKey(exercise?.id ?? scratchId, session.id)) return;
  ({ strokes, submissionId } = restoreDraft(exercise?.id, session.id));
  redraw();
  fitPaper();
  updateControls();
});

async function connect() {
  try {
    const initialized = await rpc('ui/initialize', {
      protocolVersion: '2026-01-26', appInfo: { name: '手写答题板', version: '0.2.0' },
      appCapabilities: { availableDisplayModes: [requestedMode] },
    }, 4500);
    notify('ui/notifications/initialized', {});
    applyHostContext(initialized?.hostContext);
    observeLayout();
    await poll();
  } catch {
    if (typeof window.openai?.callTool === 'function') {
      legacyBridge = true;
      applyHostContext(window.openai);
      observeLayout();
      await poll();
      return;
    }
    byId('connection').textContent = '连接中，正在重试';
    setTimeout(connect, 3000);
  }
}

updateControls();
if (window.parent !== window) void connect();
