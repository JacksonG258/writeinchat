'use strict';
const life = new AbortController();
function onWindow(type, handler) {
  window.addEventListener(type, handler, {signal:life.signal});
}
function disconnectBridge() {
  life.abort();
  for (const request of pending.values()) {
    clearTimeout(request.timeout);
    request.reject(new Error('页面已关闭。'));
  }
  pending.clear();
}
const pending = new Map();
let nextRequest = 0;
let hostOrigin = '*';
let legacyBridge = false;
let boundSession = null;
const byId = (id) => document.getElementById(id);
let canSend = true;
let mobile = /iPad|iPhone|iPod|Android/i.test(navigator.userAgent) ||
  (/Mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1) ||
  ['mobile', 'tablet'].includes(new URLSearchParams(location.search).get('deviceType'));
function notify(method, params) {
  window.parent.postMessage({ jsonrpc: '2.0', method, params }, hostOrigin);
}

function rpc(method, params, timeoutMs = 15_000) {
  if (life.signal.aborted) return Promise.reject(new Error('页面已关闭。'));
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

onWindow('message', (message) => {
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
  if (name === 'card_status' && result?._meta?.submittedPage) {
    return {...result.structuredContent, submittedPage:result._meta.submittedPage};
  }
  if (result?.structuredContent) return result.structuredContent;
  return JSON.parse(result.content[0].text);
}

async function sendReviewPrompt(prompt, nativeChat = false) {
  const legacySend = window.openai?.sendFollowUpMessage;
  if ((!legacyBridge && !nativeChat) || typeof legacySend !== 'function') {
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
      legacySend.call(window.openai, { prompt, scrollToBottom: !mobile }),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('消息发送超时')), 15_000); }),
    ]);
  } finally { clearTimeout(timeout); }
}

async function sendSheetForReview(id, nativeChat = false) {
  const sessionId = boundSession;
  await prepareReview(id);
  if (boundSession !== sessionId) throw new Error('练习已切换，请返回原对话查看。');
  await sendReviewPrompt(reviewMessage, nativeChat);
}

async function claim(sessionId, id, device) {
  const result = await tool('claim_review', { session_id: sessionId, submission_id: id, device });
  return result.send;
}


async function desktopReview(board, expectedExercise, message) {
  const review = board.review;
  if (mobile || document.hidden || !canSend || board.session?.id !== boundSession ||
      board.session.mode !== 'split' || !review?.pending) return;
  if (expectedExercise && review.exercise_id !== expectedExercise) return;
  // Give the component attached to the actual question precedence over an older practice launcher.
  if (!expectedExercise && review.exercise_id && review.age < 3800) return;
  if (!await claim(boundSession, review.id, 'desktop')) return;
  message.textContent = '已交卷';
  try {
    await sendSheetForReview(review.id);
    message.textContent = '等待点评';
  } catch {
    message.textContent = '已交卷，可在原对话请求点评。';
  }
}

function supportsMessages(bridge) {
  const caps = bridge?.hostCapabilities;
  return !!(caps?.message?.text || caps?.experimental?.['openai/message'] ||
    typeof window.openai?.sendFollowUpMessage === 'function' || !caps);
}
