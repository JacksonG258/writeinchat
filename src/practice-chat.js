// A sibling of the paper. Its height changes locally, never the host display mode.
const chat = byId('practice-chat');
const grip = byId('chat-grip');
const chatBody = byId('chat-content');
const pane = byId('chat-scroll');
const lines = byId('chat-lines');
const earlier = byId('chat-earlier');
const note = byId('chat-note');
const input = byId('chat-input');
const send = byId('chat-send');
const messages = new Map();
const folded = 48;
let height = folded;
let previousHeight = 0;
let dragging = null;
let suppressTap = false;
let chatSession = null;
let fetching = false;
let sending = false;
let pendingTurn = null;
let scrollAfterExpand = false;

function chatExpanded() { return !chat.hidden && !chatBody.hidden; }
function ceiling() {
  const workspace = byId('workspace');
  const available = workspace.offsetHeight + chat.offsetHeight;
  const rest = workspace.offsetHeight - paperScroll.offsetHeight;
  return Math.max(folded, Math.min(Math.floor(innerHeight * .68), available - rest - 96));
}
function setHeight(px, max = ceiling(), live = false) {
  height = Math.min(max, Math.max(folded, Math.round(px)));
  if (!live && height < 124) height = folded;
  chat.style.height = height + 'px';
  const open = height > folded;
  chatBody.hidden = !open;
  grip.setAttribute('aria-expanded', String(open));
  byId('chat-label').textContent = open ? '练习对话' : '练习对话 · 上拉展开';
  if (!live) {
    if (!open) input.blur();
    else {
      previousHeight = height;
      if (scrollAfterExpand) pane.scrollTop = pane.scrollHeight;
      void refreshConversation();
    }
  }
}
function updateChatAccess() {
  if (chatSession !== session?.id) {
    chatSession = session?.id;
    messages.clear();
    lines.replaceChildren();
    note.textContent = '';
    earlier.hidden = true;
    pendingTurn = null;
    input.value = '';
    previousHeight = 0;
    setHeight(folded, folded);
  }
  const show = mobile && chatBoard && session?.mode === 'solo' && !modePickerOpen && presentation === 'fullscreen';
  if (chat.hidden === show) {
    chat.hidden = !show;
    if (show) requestAnimationFrame(() => setHeight(height));
    else { dragging = null; input.blur(); }
  }
  send.disabled = !show || saving || reviewing || sending || !input.value.trim();
}
function toggleChat() {
  if (active || chat.hidden) return;
  if (chatExpanded()) setHeight(folded);
  else {
    scrollAfterExpand = !messages.size;
    setHeight(previousHeight || Math.min(ceiling(), innerHeight * .46));
  }
}
grip.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button !== 0 || e.pointerType === 'pen' || active) return;
  suppressTap = false;
  dragging = { id: e.pointerId, y: e.clientY, start: height, max: ceiling(), moved: false };
  scrollAfterExpand = !chatExpanded() && !messages.size;
  try { grip.setPointerCapture(e.pointerId); } catch { /* Track with window events. */ }
});
window.addEventListener('pointermove', e => {
  if (dragging?.id !== e.pointerId) return;
  const dy = dragging.y - e.clientY;
  if (Math.abs(dy) < 5 && !dragging.moved) return;
  dragging.moved = true;
  setHeight(dragging.start + dy, dragging.max, true);
});
function releaseGrip(e) {
  if (dragging?.id !== e.pointerId) return;
  const d = dragging;
  dragging = null;
  if (!d.moved) return;
  suppressTap = true;
  const target = e.type === 'pointercancel' ? d.start :
    height < 116 && height < d.start ? folded : Math.max(165, height);
  setHeight(target, d.max);
}
for (const type of ['pointerup','pointercancel','lostpointercapture']) window.addEventListener(type,releaseGrip);
grip.addEventListener('click', e => {
  if (e.pointerType === 'pen' || (e.detail && suppressTap)) return;
  toggleChat();
});
grip.addEventListener('keydown', e => {
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault();
    setHeight(e.key === 'ArrowUp' ? Math.max(168,height + 72) : height - 72);
  }
});
window.addEventListener('resize', () => {
  if (!chat.hidden && !dragging) setHeight(height);
});

function renderMessages(older) {
  const previous = pane.scrollHeight;
  const nearEnd = previous - pane.clientHeight - pane.scrollTop < 50;
  const fragment = document.createDocumentFragment();
  for (const key of [...messages.keys()].sort()) {
    const entry = messages.get(key);
    const item = document.createElement('article');
    item.className = entry.role;
    const author = document.createElement('strong');
    author.textContent = entry.role === 'user' ? '你' : 'ChatGPT';
    const text = document.createElement('p');
    text.textContent = entry.body;
    item.append(author, text);
    fragment.append(item);
  }
  lines.replaceChildren(fragment);
  if (older) pane.scrollTop += pane.scrollHeight - previous;
  else if (nearEnd || scrollAfterExpand) pane.scrollTop = pane.scrollHeight;
  scrollAfterExpand = false;
}

async function refreshConversation(older = false) {
  if (!chatExpanded() || fetching || dragging || !chatSession || chatSession !== boundSession) return;
  const id = chatSession;
  fetching = true;
  earlier.disabled = true;
  try {
    const before = older ? [...messages.keys()].sort()[0] : undefined;
    const data = await tool('board_history',{session_id:id, before});
    if (id !== chatSession) return;
    const initial = !messages.size;
    let changed = false;
    for (const entry of data.messages) {
      if (!messages.has(entry.cursor)) {
        messages.set(entry.cursor,entry);
        changed = true;
      }
      if (pendingTurn && entry.cursor.endsWith('4' + pendingTurn.id)) pendingTurn = null;
    }
    if (initial || older) earlier.hidden = !data.more;
    if (pendingTurn) note.textContent = pendingTurn.uncertain ? '未确认发送，请检查原对话。'
      : Date.now() - pendingTurn.time > 45000 ? '这条回复还没有同步到画布。' : '等待 ChatGPT 回复…';
    else note.textContent = messages.size ? '' : '已同步的练习消息会显示在这里。';
    if (changed) renderMessages(older);
  } catch {
    note.textContent = '暂时无法同步，正在重试。';
  } finally { fetching = false; earlier.disabled = false; }
}
earlier.addEventListener('click', () => void refreshConversation(true));
input.addEventListener('input', () => {
  input.style.height = 'auto';
  input.style.height = Math.min(86,input.scrollHeight) + 'px';
  updateChatAccess();
});
byId('chat-form').addEventListener('submit', async e => {
  e.preventDefault();
  if (send.disabled || sending || !chatExpanded() || chatSession !== boundSession) return;
  const question = input.value.trim();
  if (!question) return;
  const id = crypto.randomUUID();
  const sid = chatSession;
  sending = true;
  input.readOnly = true;
  updateChatAccess();
  note.textContent = '正在发送…';
  let recorded = false;
  try {
    const result = await tool('board_question', { session_id:sid, turn_id:id, body:question });
    if (!result.recorded || sid !== chatSession || sid !== boundSession) throw Error('Practice changed');
    recorded = true;
    pendingTurn = { id, time: Date.now() };
    scrollAfterExpand = true;
    const context = '这是手写答题板的追问。请用 save_board_reply 将本次完整回答同步到画布，再在当前聊天中正常回答。turn_id: ' + id;
    if (legacyBridge) await sendReviewPrompt(question + '\n\n' + context, true);
    else {
      const sent = await rpc('ui/message', {
        role: 'user', content: [{type:'text',text:question},{type:'text',text:context,annotations:{audience:['assistant']}}],
        _meta: { 'openai/message': { target: 'active', send: true } },
      });
      if (sent?.isError) throw Error('Message not accepted');
    }
    if (sid === chatSession) { input.value = ''; input.style.height = 'auto'; }
  } catch {
    if (recorded && pendingTurn?.id === id) pendingTurn.uncertain = true;
    note.textContent = recorded ? '未确认发送，请检查原对话。' : '未能发送，追问已保留。';
  } finally {
    input.readOnly = false;
    sending = false;
    updateChatAccess();
    if (recorded) void refreshConversation();
  }
});
