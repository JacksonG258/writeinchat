// Worksheet-specific state and submission policy.
let exerciseId, confirming = false, cardSync;
let receiver = false;
const submitLabel = () => pages.length > 1 ? '统一交卷' : '交卷';
/* CARD_JS */

function isBound() { return !!exerciseId; }
function displayChanged() {
  cardSync?.displayChanged();
  if (submit.hidden && !cardSync && saving) for (const page of pages) page.preview();
}
function pageVisibility() {
  cardSync?.visibility();
}
function hideSheet() {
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
  return {id:'第 {page} 题手写区',args:{page:index+1}};
}

function persist() {
  try {
    localStorage.setItem(draftKey, JSON.stringify({ submissionId, strokes: pages.map(p => p.strokes) }));
    byId('notice').textContent = '';
  } catch { ui.text(byId('notice'), '本机无法保存草稿，请在离开前交卷。'); }
}

function refresh() {
  if (cardSync) return cardSync.refresh();
  const done = pages.filter(p => p.answered()).length;
  if (pages.length > 1) ui.text(byId('progress'), {id:'已作答 {done} / {total}',args:{done,total:pages.length}});
  submit.disabled = saving || penDown || !done;
  cancel.hidden = !confirming;
  ui.text(submit, saving ? '正在交卷…' : confirming ? '确认交卷' : submitLabel());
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
    ui.text(message, {id:'第 {pages} 题空白，仍要交卷吗？',args:{pages:missing}});
    refresh();
    return;
  }
  confirming = false;
  saving = true;
  refresh();
  submissionId ||= crypto.randomUUID();
  persist();
  ui.text(message, '正在保存…');
  try {
    const result = await tool('submit_worksheet', { session_id: boundSession, exercise_id: exerciseId,
      submission_id: submissionId, pages: pages.map(page => page.export()) });
    if (!result.accepted) throw new Error('尚未确认保存，请重试。');
    ui.text(message, result.duplicate ? '已保存，可在对话中请求点评。' : '已交卷');
    try { localStorage.removeItem(draftKey); } catch {}
    try {
      if (!result.duplicate && (!result.split || await claim(boundSession, submissionId, 'writer'))) {
        await sendSheetForReview(submissionId);
        ui.text(message, '已交卷，等待点评');
      }
    } catch {
      ui.text(message, '已交卷，请在对话中发送「请点评我刚交的手写答卷」。');
    }
    submit.hidden = true;
    submit.disabled = true;
    for (const page of pages) page.preview();
    for (const b of document.querySelectorAll('article button,article input')) b.disabled = true;
  } catch (error) {
    saving = false;
    ui.text(message, error.message);
    refresh();
  }
};

function bindFromToolResult(result) {
  ui.bind(result);
  let data = result?.structuredContent ?? result;
  if (!data?.exercise_id && result?.content?.[0]?.text) {
    try { data = JSON.parse(result.content[0].text); } catch { return; }
  }
  if (exerciseId || !data?.exercise_id || !data.bound_session || !data.questions?.length) return;
  paperStyle.bind(data);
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
  ui.text(message, draft ? '已恢复本机草稿' : '用触控笔或鼠标书写');
  refresh();
  receiver = !mobile && (data.mode === 'split' || data.mode == null);
  if (receiver) void watchSplit();
}

// Split receivers must keep listening outside the viewport while the chat is active.
const watchSplit = createStatusPoll(async () => {
  if (!receiver || disposed || suspended) return;
  const board = await tool('board_status', { session_id: boundSession, exercise_id: exerciseId, receiver: true });
  if (disposed || suspended || document.hidden) return;
  if (board.session?.mode === 'solo') { receiver = false; return; }
  if (board.review?.text) renderProblem(byId('analysis'),board.review.text);
  await desktopReview(board, exerciseId, message);
  return statusDelay(board.review);
});
