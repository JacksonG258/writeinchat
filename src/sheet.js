// Only the grip owns vertical dragging. Apple Pencil strokes and finger scrolling stay on the paper.
const sheet = byId('chat-sheet');
const grip = byId('sheet-grip');
const body = byId('sheet-body');
const gripHeight = 48;
let sheetReview = null;
let openRatio = 0;
let drag = null;
let suppressClickUntil = 0;
const sheetSpace = () => Math.max(100, main.clientHeight - (parseFloat(getComputedStyle(main).paddingBottom) || 0) - 24);
function setSheetHeight(ratio) {
  openRatio = ratio;
  const expanded = ratio > 0;
  sheet.style.height = (expanded ? Math.max(gripHeight, ratio * sheetSpace()) : gripHeight) + 'px';
  grip.setAttribute('aria-expanded', String(expanded));
  body.hidden = !expanded;
  renderSheet();
}
function renderSheet() {
  const solo = session?.mode === 'solo' && !modePickerOpen;
  main.classList.toggle('solo', solo);
  sheet.hidden = !solo;
  if (!solo) return;
  const original = sheetReview?.question ?? exercise?.question ?? '';
  const text = sheetReview?.text || (sheetReview?.opened
    ? '已读取答卷，正在等待解析。也可以打开完整对话查看。'
    : sheetReview ? '已交卷，等待 ChatGPT 点评。' : '交卷后可在这里查看本页解析。');
  const write = (id, value) => {
    if (byId(id).textContent !== value) byId(id).textContent = value;
  };

  write('grip-text', openRatio ? '下拉继续书写' : sheetReview?.text ? '解析已到 · 上拉查看' : '上拉查看解析');
  write('sheet-question', original);
  byId('sheet-question').hidden = !original;
  write('sheet-feedback', text);
  byId('show-chat').hidden = !chatBoard;
}
grip.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || active) return;
  suppressClickUntil = 0;
  drag = { id: event.pointerId, start: event.clientY, height: sheet.getBoundingClientRect().height, moved: false };
  grip.setPointerCapture(event.pointerId);
});
grip.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  const delta = drag.start - event.clientY;
  if (!drag.moved && Math.abs(delta) < 5) return;
  drag.moved = true;
  body.hidden = false;
  sheet.style.height = Math.max(gripHeight, Math.min(sheetSpace(), drag.height + delta)) + 'px';
});
function finishDrag(event) {
  if (drag?.id !== event.pointerId) return;
  const { start, moved } = drag;
  drag = null;
  if (!moved) return;
  suppressClickUntil = performance.now() + 400;
  const delta = start - event.clientY;
  const fraction = sheet.getBoundingClientRect().height / sheetSpace();
  if (event.type === 'pointercancel') setSheetHeight(openRatio);
  else if (delta < -45 && (openRatio <= .66 || fraction < .45)) setSheetHeight(0);
  else if (delta > 35 || fraction > .34) setSheetHeight(fraction > .8 ? .95 : .66);
  else setSheetHeight(0);
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) grip.addEventListener(type, finishDrag);
grip.addEventListener('click', event => {
  if (!event.detail || performance.now() >= suppressClickUntil) setSheetHeight(openRatio ? 0 : .66);
});
window.addEventListener('resize', () => setSheetHeight(openRatio));
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && openRatio) setSheetHeight(0);
});
byId('show-chat').addEventListener('click', async () => {
  if (active || saving) return;
  saveDraft();
  autoExpanded = true;
  setSheetHeight(0);
  expand.textContent = '继续书写';
  await changeDisplay('inline');
  if (presentation !== 'inline') byId('sheet-hint').textContent = '画布仍在全屏。可通过 ChatGPT 的关闭按钮返回原对话。';
});
