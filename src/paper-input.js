const footprint=inkTools.eraserCursor(paper,paperScroll.parentElement,onWindow);
function showEraser(event,frame=paper.getBoundingClientRect()){
  footprint.show(event,(active?.stroke.size ?? sizes.eraser)*frame.width/logicalWidth,frame);
}
paper.addEventListener('pointerenter',hoverEraser);
paper.addEventListener('pointermove',hoverEraser);
function hoverEraser(event){
  if(active)return;
  if(mode==='eraser' && !saving && !tray.hidden && !scroll && !event.buttons &&
      (event.pointerType==='pen' || (event.pointerType==='mouse' && !event.shiftKey))) showEraser(event);
  else footprint.hide();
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
      if (event.button === 1 || (event.button === 0 && event.shiftKey)) {
        started = startScroll('pointer', event.pointerId, event);
        break;
      }
      if (event.button !== 0) return;
      noteInput('mouse', '鼠标书写');
      started = startStroke('pointer', event.pointerId, event);
      break;
    default:
      return;
  }
  event.preventDefault();
  if (!started) return;
  if(active?.id===event.pointerId && mode==='eraser') showEraser(event);
  else if(scroll) footprint.hide();
  try { paper.setPointerCapture(event.pointerId); }
  catch { /* Window listeners still track the stroke if capture is unavailable. */ }
});

onWindow('pointermove', (event) => {
  if (scroll?.source === 'pointer' && scroll.id === event.pointerId) moveScroll(event);
  if (active?.source !== 'pointer' || active.id !== event.pointerId) return;
  const samples = event.getCoalescedEvents?.() ?? [];
  const frame = paper.getBoundingClientRect();
  if(mode==='eraser') showEraser(event,frame);
  for (const sample of samples.length ? samples : [event]) extendStroke(sample, frame);
});

for (const eventType of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  onWindow(eventType, (event) => {
    if (active?.source === 'pointer' && active.id === event.pointerId) {
      if (eventType === 'pointerup') extendStroke(event);
      finishStroke();
    }
    if (scroll?.source === 'pointer' && scroll.id === event.pointerId) releaseScroll(eventType !== 'pointerup' || event.pointerType === 'mouse');
  });
}

paper.addEventListener('touchstart', (event) => {
  // WebKit can emit a TouchEvent even while the same pen stroke is tracked by PointerEvent.
  if (event.cancelable) event.preventDefault();
  const touches = Array.from(event.changedTouches);
  const stylus = touches.find(item => item.touchType === 'stylus');
  if (stylus) {
    noteInput('touch-event', '触控笔书写');
    if(startStroke('touch', stylus.identifier, stylus) && mode==='eraser') showEraser(stylus);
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
  if (active) {
    if(mode==='eraser') showEraser(touch);
    extendStroke(touch);
  }
  else moveScroll(touch);
}, { passive: false });

for (const eventType of ['touchend', 'touchcancel']) {
  paper.addEventListener(eventType, (event) => {
    const gesture = active ?? scroll;
    if (gesture?.source !== 'touch' || !Array.from(event.changedTouches).some(item => item.identifier === gesture.id)) return;
    if (active) {
      if (eventType === 'touchend') extendStroke(Array.from(event.changedTouches).find(item => item.identifier === gesture.id));
      finishStroke();
    }
    else releaseScroll(eventType !== 'touchend');
  });
}
