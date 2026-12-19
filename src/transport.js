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
  if (response.error) request.reject(Object.assign(new Error(ui.errorKey(response.error.message)), { code: response.error.code }));
  else request.resolve(response.result);
});

function supportsMessages(bridge) {
  const caps = bridge?.hostCapabilities;
  return !!(caps?.message?.text || caps?.experimental?.['openai/message'] ||
    typeof window.openai?.sendFollowUpMessage === 'function' || !caps);
}
