// Worksheet-specific state and submission policy.
let exerciseId, confirming = false, cardSync, splitTimer;
let receiver = false, checking = false;
const submitLabel = () => pages.length > 1 ? '统一交卷' : '交卷';
/* CARD_JS */

function isBound() { return !!exerciseId; }
function displayChanged() {
  cardSync?.displayChanged();
  if (submit.hidden && !cardSync && saving) for (const page of pages) page.preview();
}
function pageVisibility() {
  cardSync?.visibility();
  if (receiver) void watchSplit();
}
function hideSheet() {
  clearTimeout(splitTimer);
  cardSync?.endInput();
  cardSync?.visibility();
}
function disposeSheet() { cardSync?.dispose(); }
function labelPage(card,question,index) {
  if (index === 0 || cardSync) {
    const label = document.getElementById('question');
    renderProblem(label,question);
    label.hidden = !question;
  } else {
    const label = document.createElement('h2');
    renderProblem(label,(index + 1) + '. ' + question);
    card.prepend(label);
  }
  return '第 ' + (index + 1) + ' 题手写区';
}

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
