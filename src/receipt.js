'use strict';

// One read-only receipt per question. Never replace it with a newer problem.
const label = byId('state');
let exerciseId = null;
let delay = 1500;
function bindFromToolResult(result) {
  let data = result?.structuredContent ?? result;
  if (!data?.exercise_id && result?.content?.[0]?.text) {
    try { data = JSON.parse(result.content[0].text); } catch { return; }
  }
  if (!data?.exercise_id || !data.bound_session || !data.question || exerciseId) return;
  boundSession = data.bound_session;
  exerciseId = data.exercise_id;
  byId('problem').textContent = data.question;
}
function bindFromToolInput(input) {
  const args = input?.arguments ?? input;
  if (!exerciseId && args?.question) byId('problem').textContent = args.question;
}
function applyHostContext(context) {
  if (context?.platform === 'mobile') mobile = true;
}

async function watch() {
  if (!exerciseId) bindFromToolResult(window.openai?.toolOutput);
  try {
    if (exerciseId && !document.hidden && !mobile) {
      const board = await tool('board_status', { session_id: boundSession, exercise_id: exerciseId, receiver: true });
      if (board.session?.id !== boundSession) return;
      const review = board.review;
      if (review?.exercise_id === exerciseId) {
        const answer = byId('analysis');
        const text = review.text ?? '';
        if (text !== answer.textContent) answer.textContent = text;
        // The desktop may not receive the native chat turn when the tablet sent it.
        answer.hidden = !text || (review.sender === 'desktop' && !byId('original').open);
        label.textContent = text ? '解析已同步' : review.opened ? 'ChatGPT 已读取答卷' : '已交卷，等待点评';
        await desktopReview(board, exerciseId, label);
      }
      const slow = !!(review && review.age > 150000 && review.text);
      delay = slow ? 4500 : 1500;
    }
  } catch {
    delay = Math.min(8000, delay * 2);
  } finally {
    if (!mobile) setTimeout(watch, document.hidden ? 4000 : delay);
  }
}

byId('original').addEventListener('toggle', () => {
  if (byId('original').open && byId('analysis').textContent) byId('analysis').hidden = false;
});
async function connectReceipt() {
  try {
    const bridge = await rpc('ui/initialize', {
      protocolVersion: '2026-01-26', appInfo: { name: '练习题', version: '0.2.2+sync.2' },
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
