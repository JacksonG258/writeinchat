// Both production renderers mount this palette. Keep all effects off the ink path.
const future = [];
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
    setTool(name);
    updateControls();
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

function editHistory(from, to) {
  if (active || saving || settingMode || !from.length) return;
  to.push(from.pop());
  submissionId = '';
  redraw();
  saveDraft();
  updateControls();
}
byId('undo').addEventListener('click', () => editHistory(strokes, future));
byId('redo').addEventListener('click', () => editHistory(future, strokes));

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
window.addEventListener('blur', haltPan);
paperScroll.addEventListener('wheel', haltPan, { passive: true });
paperScroll.addEventListener('pointerdown', () => {
  if (panFrame) haltPan();
}, { capture: true });

function revealPanel(panel) {
  if (!panel || !panel.animate || panel.hidden) return;
  panel.getAnimations().forEach(animation => animation.cancel());
  const start = reducedMotion.matches ? {opacity: 0} : {opacity: 0, transform: 'scale(.94)'};
  panel.animate([start, { opacity: 1, transform: 'scale(1)' }],
    { duration: reducedMotion.matches ? 90 : 190, easing: 'cubic-bezier(.17,.85,.25,1)' });
}

// The palette moves independently of the paper. Drag from the handle or
// activate it to switch edges without requiring a precise finger gesture.
const tray = document.querySelector('.palette');
const handle = byId('grip');
const desk = byId('workspace');
let dockedBelow = false;
let travel = 0;
let y = 0;
let speed = 0;
let flight = 0;
let previousTime = 0;
let grab = null;

function paintTray() {
  tray.style.transform = 'translate(-50%, ' + y + 'px)';
}
function settle(now) {
  const target = dockedBelow ? travel : 0;
  const dt = Math.max(0, Math.min(.08, (now - previousTime) / 1000));
  previousTime = now;
  // Integrate a damped spring in small substeps even on slower frames.
  const omega = 2 * Math.PI / .31;
  const steps = Math.ceil(dt * 240);
  for (let i = 0; i < steps; i++) {
    speed += (omega * omega * (target - y) - 2 * .87 * omega * speed) * dt / steps;
    y += speed * dt / steps;
  }
  if (reducedMotion.matches || (Math.abs(target - y) < .35 && Math.abs(speed) < 3)) {
    y = target;
    speed = flight = 0;
  } else flight = requestAnimationFrame(settle);
  paintTray();
}
function dock(below) {
  cancelAnimationFrame(flight);
  dockedBelow = below;
  handle.setAttribute('aria-label', below ? '将工具栏移到顶部' : '将工具栏移到底部');
  previousTime = performance.now();
  settle(previousTime);
}
function measureTray() {
  if (desk.hidden || !desk.clientHeight) return;
  const limit = Math.max(0, desk.clientHeight - tray.offsetHeight - 2 * tray.offsetTop);
  if (limit === travel) return;
  travel = limit;
  if (grab) return;
  cancelAnimationFrame(flight);
  speed = flight = 0;
  y = dockedBelow ? travel : 0;
  paintTray();
}
if (typeof ResizeObserver === 'function') {
  const observer = new ResizeObserver(measureTray);
  observer.observe(desk);
  observer.observe(tray);
} else window.addEventListener('resize', measureTray);

handle.addEventListener('pointerdown', event => {
  if (active || grab || event.button !== 0) return;
  haltPan();
  measureTray();
  handle.setPointerCapture(event.pointerId);
  cancelAnimationFrame(flight);
  flight = speed = 0;
  grab = { id:event.pointerId, origin:y, finger:event.clientY, moving:false, samples:[] };
});
handle.addEventListener('pointermove', event => {
  if (!grab || grab.id !== event.pointerId) return;
  const distance = event.clientY - grab.finger;
  if (!grab.moving && Math.abs(distance) < 6) return;
  grab.moving = true;
  const raw = grab.origin + distance;
  const edge = Math.max(0, Math.min(travel, raw));
  const excess = raw - edge;
  y = edge + excess * .45 / (1 + Math.abs(excess) / 24);
  const now = performance.now();
  grab.samples.push({y,t:now});
  while (grab.samples.length > 1 && now - grab.samples[0].t > 85) grab.samples.shift();
  paintTray();
});
for (const type of ['pointerup','pointercancel','lostpointercapture']) {
  handle.addEventListener(type, event => {
    if (!grab || grab.id !== event.pointerId) return;
    const {moving, samples} = grab;
    grab = null;
    if (type !== 'pointerup') return dock(dockedBelow);
    if (!moving) return dock(!dockedBelow);
    const first = samples[0], last = samples.at(-1);
    if (last.t > first.t && performance.now() - last.t < 80) {
      speed = Math.max(-2400, Math.min(2400, 1000 * (last.y - first.y) / (last.t - first.t)));
    }
    dock(y + speed * .18 > travel / 2);
  });
}
handle.addEventListener('click', event => {
  if (!event.detail && !grab && !active) dock(!dockedBelow);
});
