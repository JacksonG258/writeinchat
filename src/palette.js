// Both production renderers mount this palette. Keep all effects off the ink path.
const edits = inkTools.history(()=>strokes);
const future = edits.future;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const brushes = ['pen', 'eraser'];
const tips = brushes.map(name => byId(name).querySelector('.implement'));
let lift = 0, velocity = 0, lastFrame = 0, liftFrame = 0;

// Analytic critical spring. A second tap retargets the moving tip without restarting it.
function positionTips(now) {
  const target = mode === 'pen' ? 0 : 1;
  const dt = Math.max(0, Math.min(.1, (now - lastFrame) / 1000));
  lastFrame = now;
  const omega = 2 * Math.PI / .27;
  const decay = Math.exp(-omega * dt);
  const delta = lift - target;
  const c = velocity + omega * delta;
  lift = target + (delta + c * dt) * decay;
  velocity = (velocity - omega * c * dt) * decay;
  if (reducedMotion.matches || (Math.abs(target - lift) < .001 && Math.abs(velocity) < .04)) {
    lift = target;
    velocity = liftFrame = 0;
  } else liftFrame = requestAnimationFrame(positionTips);
  tips[0].style.transform = 'translateY(' + lift * 8 + 'px)';
  tips[1].style.transform = 'translateY(' + (1 - lift) * 8 + 'px)';
}
function setTool(name) {
  mode = name;
  for (const key of brushes) byId(key + '-size').parentElement.hidden = name !== key;
  if (!liftFrame) positionTips(performance.now());
}
for (const name of brushes) {
  byId(name).addEventListener('click', () => {
    if (active) return;
    noteInput('toolbar');
    if (name===mode) byId('ink-options').click();
    else tools.set(name);
  });
  const slider = byId(name + '-size');
  function showSize() {
    const size = sizes[name] = Number(slider.value);
    const fraction = (size - Number(slider.min)) / (slider.max - slider.min);
    slider.style.setProperty('--value', fraction * 100 + '%');
    slider.parentElement.style.setProperty('--sample', (name === 'pen' ? 2 + 15 * fraction : 5 + 13 * fraction) + 'px');
    byId(name + '-value').value = slider.value;
  }
  slider.addEventListener('input', showSize);
  showSize();
}
setTool(mode);

const widths=byId('pen-size').closest('.widths');
const penWidths={pen:5,marker:44};
const tools=inkTools.mount({
  button:byId('ink-options'), widths, ui, listen:onWindow,
  locked:()=>!!active || saving || byId('pen').disabled,
  canClear:()=>strokes.some(s=>s.mode==='pen'),
  clear:()=>editHistory(edits.clear),
  choose(name,brush,rubber) {
    const slider=byId('pen-size');
    const marker=brush==='marker';
    slider.min=marker?16:2;
    slider.max=marker?90:22;
    slider.value=penWidths[brush];
    slider.dispatchEvent(new Event('input'));
    const pen=byId('pen'), eraser=byId('eraser');
    ui.text(pen.querySelector('span'),marker?'荧光笔':'笔');
    ui.attr(pen,'aria-label',marker?'荧光笔':'笔');
    ui.attr(pen,'title',marker?'荧光笔':'笔');
    ui.attr(eraser,'title',rubber==='whole'?'整笔擦除':'橡皮');
    eraser.classList.toggle('whole',rubber==='whole');
    footprint.hide();
    setTool(name);
    updateControls();
  }
});
byId('pen-size').addEventListener('input',e=>{
  penWidths[tools.marker?'marker':'pen']=Number(e.target.value);
});
function editHistory(apply) {
  if (active || saving) return;
  apply();
  submissionId = '';
  redraw();
  saveDraft();
  updateControls();
}
byId('undo').addEventListener('click', () => editHistory(edits.undo));
byId('redo').addEventListener('click', () => editHistory(edits.redo));

// Touch pans the page; the stylus cancels inertia before the very first sample.
let panFrame = 0;
function haltPan() {
  cancelAnimationFrame(panFrame);
  panFrame = 0;
  scroll = null;
}
function startScroll(source, id, event) {
  if (active || scroll) return false;
  haltPan();
  const y = event.clientY;
  scroll = { source, id, y, samples: [{y, t: performance.now()}] };
  return true;
}
function moveScroll(event) {
  const now = performance.now(), y = event.clientY;
  paperScroll.scrollTop += scroll.y - y;
  scroll.y = y;
  scroll.samples.push({y, t: now});
  while (scroll.samples.length > 2 && now - scroll.samples[0].t > 90) scroll.samples.shift();
}
function releaseScroll(cancelled) {
  const first = scroll.samples[0], last = scroll.samples.at(-1);
  haltPan();
  let time = performance.now();
  if (cancelled || reducedMotion.matches || time - last.t > 70 || last.t - first.t < 10) return;
  const speed = Math.max(-3, Math.min(3, (first.y - last.y) / (last.t - first.t)));
  if (Math.abs(speed) < .12) return;
  const origin = paperScroll.scrollTop;
  function glide(now) {
    panFrame = 0;
    if (active || scroll || reducedMotion.matches) return;
    const decay = Math.exp(-Math.max(0, now - time) / 190);
    paperScroll.scrollTop = origin + speed * 190 * (1 - decay);
    const edge = speed > 0 ? paperScroll.scrollTop + paperScroll.clientHeight >= paperScroll.scrollHeight - 1
      : paperScroll.scrollTop <= 0;
    if (!edge && Math.abs(speed * decay) > .02) panFrame = requestAnimationFrame(glide);
  }
  panFrame = requestAnimationFrame(glide);
}
onWindow('blur', haltPan);
paperScroll.addEventListener('wheel', haltPan, { passive: true });
paperScroll.addEventListener('pointerdown', () => {
  if (panFrame) haltPan();
}, { capture: true });

// A tap folds the controls into their grip. A drag leaves them exactly at
// release, including between edges. Fractions preserve placement on resize.
const tray = byId('grip').closest('.palette');
const handle = byId('grip');
const desk = byId('workspace');
let grab = null;
const position = { x: .5, y: 1 };
let limits;

function placeTray(x, y) {
  const constrain = (v, min, span) => Math.max(min, Math.min(min + span, v));
  const left = constrain(x, limits.left, limits.dx);
  const top = constrain(y, limits.top, limits.dy);
  if (limits.dx) position.x = (left - limits.left) / limits.dx;
  if (limits.dy) position.y = (top - limits.top) / limits.dy;
  tray.style.transform = 'translate3d(' + left + 'px,' + top + 'px,0)';
}
function measureTray() {
  if (desk.hidden || !desk.clientHeight || !desk.clientWidth) return;
  const dx = Math.max(0, desk.clientWidth - tray.offsetWidth);
  const dy = Math.max(0, desk.clientHeight - tray.offsetHeight);
  const left = Math.min(6, dx / 2), top = Math.min(14, dy / 2);
  limits = {left, top, dx:dx - 2 * left, dy:dy - 2 * top};
  placeTray(left + position.x * limits.dx, top + position.y * limits.dy);
}
function foldTray() {
  if (active || grab) return;
  const before = handle.getBoundingClientRect();
  const folded = tray.classList.toggle('folded');
  handle.setAttribute('aria-expanded', String(!folded));
  ui.attr(handle,'aria-label', folded ? '展开工具栏' : '收起工具栏');
  ui.attr(handle,'title',folded ? '轻点展开，拖动移动' : '轻点收起，拖动移动');
  measureTray();
  if (!limits) return;
  const area = desk.getBoundingClientRect();
  // Leave the grip under the finger, opening leftward near the right edge.
  const anchor = before.left + before.width / 2 - area.left;
  if (!folded) tray.classList.toggle('reverse', anchor > area.width / 2 &&
    anchor + tray.offsetWidth - handle.offsetWidth / 2 > area.width);
  placeTray(anchor - handle.offsetLeft - handle.offsetWidth / 2,
    before.top + before.height / 2 - area.top - handle.offsetTop - handle.offsetHeight / 2);
  if (!folded && !reducedMotion.matches) {
    for (const group of tray.querySelectorAll('.instruments, #ink-options, .history')) {
      group.animate?.([{opacity:0}, {opacity:1}], {duration:140});
    }
  }
}
let trayObserver;
if (typeof ResizeObserver === 'function') {
  trayObserver = new ResizeObserver(measureTray);
  trayObserver.observe(desk);
  trayObserver.observe(tray);
} else onWindow('resize', measureTray);

handle.addEventListener('pointerdown', event => {
  if (active || grab || event.button !== 0) return;
  haltPan();
  measureTray();
  const box = tray.getBoundingClientRect();
  grab = {
    id:event.pointerId, startX:event.clientX, startY:event.clientY,
    offsetX:event.clientX - box.left, offsetY:event.clientY - box.top, moving:false,
  };
  try { handle.setPointerCapture(event.pointerId); } catch { /* Window events remain available. */ }
});
function moveTray(event) {
  if (!grab || grab.id !== event.pointerId) return;
  if (!grab.moving && Math.hypot(event.clientX - grab.startX, event.clientY - grab.startY) < 6) return;
  grab.moving = true;
  const box = desk.getBoundingClientRect();
  placeTray(event.clientX - box.left - grab.offsetX, event.clientY - box.top - grab.offsetY);
}
onWindow('pointermove', moveTray);
for (const type of ['pointerup','pointercancel','lostpointercapture']) {
  onWindow(type, event => {
    if (!grab || grab.id !== event.pointerId) return;
    if (type === 'pointerup') moveTray(event);
    const tap = type === 'pointerup' && !grab.moving;
    grab = null;
    if (tap) foldTray();
  });
}
onWindow('blur', () => { grab = null; });
handle.addEventListener('click', event => {
  if (!event.detail) foldTray(); // Keyboard or an accessibility action.
});
handle.addEventListener('keydown', event => {
  const step = event.shiftKey ? 32 : 8;
  const delta = {ArrowLeft:[-step,0], ArrowRight:[step,0], ArrowUp:[0,-step], ArrowDown:[0,step]}[event.key];
  if (!delta || grab || active) return;
  event.preventDefault();
  measureTray();
  placeTray(limits.left + position.x * limits.dx + delta[0], limits.top + position.y * limits.dy + delta[1]);
});
