'use strict';

// One read-only receipt per question. Never replace it with a newer problem.
const label = byId('state');
let exerciseId = null;
function bindFromToolResult(result) {
  ui.bind(result);
  let data = result?.structuredContent ?? result;
  if (!data?.exercise_id && result?.content?.[0]?.text) {
    try { data = JSON.parse(result.content[0].text); } catch { return; }
  }
  if (!data?.exercise_id || !data.bound_session || !data.question || exerciseId) return;
  boundSession = data.bound_session;
  exerciseId = data.exercise_id;
  renderProblem(byId('problem'),data.question);
}
function bindFromToolInput(input) {
  const args = input?.arguments ?? input;
  if (!exerciseId && args?.question) renderProblem(byId('problem'),args.question);
}
function applyHostContext(context) {
  if (context?.platform === 'mobile') mobile = true;
}

const watch = createStatusPoll(async () => {
  if (!exerciseId) bindFromToolResult(window.openai?.toolOutput);
  if (mobile) return;
  if (!exerciseId) return 1500;
  const board = await tool('board_status', { session_id: boundSession, exercise_id: exerciseId, receiver: true });
  if (board.session?.id !== boundSession) return;
  const review = board.review;
  if (review?.exercise_id === exerciseId) {
    const answer = byId('analysis');
    const text = review.text ?? '';
    renderProblem(answer,text);
    // The desktop may not receive the native chat turn when the tablet sent it.
    answer.hidden = !text || (review.sender === 'desktop' && !byId('original').open);
    ui.text(label, text ? '已有点评' : review.opened ? '已交卷' : '等待点评');
    await desktopReview(board, exerciseId, label);
  }
  return statusDelay(review, 2500);
});

byId('original').addEventListener('toggle', () => {
  if (byId('original').open && byId('analysis').textContent) byId('analysis').hidden = false;
});
async function connectReceipt() {
  try {
    const bridge = await rpc('ui/initialize', {
      protocolVersion: '2026-01-26', appInfo: { name: ui.t('练习题'), version: '0.2.2+sync.2' },
      appCapabilities: { availableDisplayModes: ['inline'] },
    }, 4500);
    notify('ui/notifications/initialized', {});
    canSend = supportsMessages(bridge);
    applyHostContext(bridge?.hostContext);
  } catch {
    if (!window.openai?.callTool) return setTimeout(connectReceipt, 3000);
    legacyBridge = true;
    canSend = typeof window.openai.sendFollowUpMessage === 'function';
  }
  const root = document.querySelector('main');
  new ResizeObserver(() => notify('ui/notifications/size-changed', {
    height: Math.ceil(root.getBoundingClientRect().height),
  })).observe(root);
  void watch();
}
if (window.parent !== window) void connectReceipt();
