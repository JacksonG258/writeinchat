// One coordinate system for live input, old drafts, undo and saved sheets.
// The backing bitmap can be denser than the 1200-unit paper.
const logicalWidth = 1200;
let logicalHeight = 1500;
let previousWidth = 0;
let inkBottom = 0;
let resizePending = false;

function resizeInk() {
  if (active) { resizePending = true; return; }
  resizePending = false;
  const width = paperScroll.clientWidth, height = paperScroll.clientHeight;
  if (!width || !height) return;
  const top = paperScroll.scrollTop;
  const minHeight = Math.max(height * logicalWidth / width, inkBottom);
  const nextHeight = Math.max(1500, Math.ceil(minHeight / 60) * 60);
  // Supersample thin lines. Bound memory on long pages and large iPads.
  const targetWidth = width * Math.max(2, window.devicePixelRatio || 1) * 1.25;
  const scale = Math.min(Math.max(1.5, targetWidth / logicalWidth),
    Math.sqrt(10_000_000 / (logicalWidth * nextHeight)), 8192 / nextHeight);
  const pixelWidth = Math.floor(logicalWidth * scale), pixelHeight = Math.floor(nextHeight * scale);
  if (paper.width !== pixelWidth || paper.height !== pixelHeight || logicalHeight !== nextHeight) {
    logicalHeight = nextHeight;
    paper.width = pixelWidth;
    paper.height = pixelHeight;
    ink.setTransform(pixelWidth / logicalWidth, 0, 0, pixelHeight / logicalHeight, 0, 0);
    redraw();
  }
  // A constant column count keeps staff notes and grid positions stable in fullscreen.
  paperScroll.style.setProperty('--grid', width / 20 + 'px');
  paperScroll.style.setProperty('--sheet-height', width * pixelHeight / pixelWidth + 'px');
  if (previousWidth && previousWidth !== width) paperScroll.scrollTop = top * width / previousWidth;
  previousWidth = width;
}

// Keep fractional coordinates in drafts. Filtering pressure separately avoids
// abrupt width changes without rounding or snapping the pencil position.
function pointFrom(event, frame = paper.getBoundingClientRect()) {
  return {
    x: Math.round((event.clientX - frame.left) * logicalWidth * 100 / frame.width) / 100,
    y: Math.min(logicalHeight, Math.round((event.clientY - frame.top) * logicalHeight * 100 / frame.height) / 100),
    pressure: Math.round((event.pressure || event.force || .45) * 100) / 100,
  };
}

// Join successive midpoints with the sample as the control. Adjacent curves
// share a tangent. Short, noisy samples are softened more than longer moves.
function paintSample(ctx, stroke, i, end = false) {
  const pts = stroke.points, p = pts[i], a = pts[i - 1] || p, b = end ? p : pts[i + 1];
  const erasing = stroke.mode === 'eraser';
  const width = stroke.marker ? stroke.size : erasing ? (stroke.size ?? 32) : (stroke.size ?? 5) * (.7 + .65 * (p.pressure ?? .45));
  ctx.globalCompositeOperation = erasing ? 'destination-out' : stroke.marker ? 'destination-over' : 'source-over';
  ctx.strokeStyle = ctx.fillStyle = stroke.color ? inkTools.color(stroke.color)+(stroke.marker?'70':'') : '#302924';
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = width;
  ctx.beginPath();
  if (!b || (!i && end)) {
    ctx.arc(p.x, p.y, width / 2, 0, 2 * Math.PI);
    ctx.fill();
    return;
  }
  const x = (a.x + p.x) / 2, y = (a.y + p.y) / 2;
  const ex = (p.x + b.x) / 2, ey = (p.y + b.y) / 2;
  ctx.moveTo(x, y);
  // A repeated end control is a straight segment. WebKit can leave holes
  // when rasterizing that degenerate curve with a wide eraser.
  if (i===0 || end) ctx.lineTo(ex,ey);
  else ctx.quadraticCurveTo(p.x, p.y, ex, ey);
  ctx.stroke();
}

// Build a single continuous path for constant-width tools. A highlighter
// deposits translucent color only once, even where its own samples overlap.
function strokePath(stroke) {
  const path=new Path2D(), pts=stroke.points;
  path.moveTo(pts[0].x,pts[0].y);
  for (let i=0;i<pts.length-1;i++) {
    const a=pts[i], b=pts[i+1];
    path.quadraticCurveTo(a.x,a.y,(a.x+b.x)/2,(a.y+b.y)/2);
  }
  const last=pts.at(-1);
  path.lineTo(last.x+.001,last.y);
  return path;
}
function paintStroke(ctx, stroke) {
  if (stroke.marker) {
    ctx.lineCap=ctx.lineJoin='round';
    ctx.lineWidth=stroke.size||32;
    ctx.globalCompositeOperation='destination-over';
    ctx.strokeStyle=inkTools.color(stroke.color)+'70';
    ctx.stroke(strokePath(stroke));
    return;
  }
  const n = stroke.points.length;
  if (n > 1) paintSample(ctx, stroke, 0, true);
  for (let i = 0; i < n; i++) paintSample(ctx, stroke, i, i === n - 1);
}
function recordDepth(stroke, point) {
  if (stroke.mode === 'pen') inkBottom = Math.max(inkBottom, point.y + (stroke.size ?? 5));
}
function redraw() {
  inkBottom = 0;
  ink.clearRect(0, 0, logicalWidth, logicalHeight);
  for (const stroke of strokes) {
    for (const point of stroke.points) recordDepth(stroke, point);
    paintStroke(ink, stroke);
  }
}
function beginInk(source,id,sample) {
  tools.close();
  const point=pointFrom(sample);
  const stroke={mode,size:sizes[mode],points:[point]};
  active={source,id,stroke};
  if (mode==='eraser' && tools.whole) {
    active.group={removed:[]};
    active.paths=new WeakMap();
    eraseCrossing(point,point);
    return;
  }
  if (mode==='pen') {
    stroke.color=tools.color;
    if (tools.marker) stroke.marker=true;
  }
  future.length=0;
  strokes.push(stroke);
  recordDepth(stroke,point);
  paintSample(ink,stroke,0,true);
}

function eraseCrossing(a,b) {
  const {paths,group,stroke}=active;
  const before=strokes.length;
  ink.save();
  ink.resetTransform();
  ink.lineCap=ink.lineJoin='round';
  edits.remove(item=>{
    if (item.mode!=='pen') return false;
    if (!paths.has(item)) paths.set(item,strokePath(item));
    return inkTools.crossed(ink,paths.get(item),item.size||5,a,b,stroke.size/2);
  },group);
  ink.restore();
  if (strokes.length!==before) redraw();
}

function finishInk() {
  footprint.hide();
  const {stroke,group}=active;
  if (group) return;
  if (stroke.marker) redraw();
  else if (stroke.points.length>1) paintSample(ink,stroke,stroke.points.length-1,true);
}

function extendStroke(sample, frame) {
  const stroke = active.stroke;
  const points = stroke.points;
  const last = points.at(-1);
  const point = pointFrom(sample, frame);
  if (active.group) { eraseCrossing(last,point); points[0]=point; return; }
  const distance = Math.hypot(point.x - last.x, point.y - last.y);
  if (distance < .24) return;
  const weight = Math.min(1, .48 + distance * .105);
  point.x = Math.round((last.x + weight * (point.x - last.x)) * 100) / 100;
  point.y = Math.round((last.y + weight * (point.y - last.y)) * 100) / 100;
  point.pressure = Math.round((last.pressure * .62 + point.pressure * .38) * 100) / 100;
  points.push(point);
  recordDepth(stroke, point);
  paintSample(ink, stroke, points.length - 2);
}

function imageForSubmission() {
  const exported = document.createElement('canvas');
  // Render from strokes, not the composited preview. Erase on transparency
  // before filling white. Fall back to a smaller sheet for large submissions.
  const ratio = Math.min(1.5, Math.sqrt(5_000_000 / (logicalWidth * logicalHeight)), 8192 / logicalHeight);
  try {
    for (const scale of new Set([ratio, Math.min(1, ratio)])) {
      exported.width = Math.floor(logicalWidth * scale);
      exported.height = Math.floor(logicalHeight * scale);
      const context = exported.getContext('2d');
      if (!context) break;
      context.setTransform(exported.width / logicalWidth, 0, 0, exported.height / logicalHeight, 0, 0);
      for (const stroke of strokes) paintStroke(context, stroke);
      if (typeof guide!=='undefined' && guide) {
        context.globalCompositeOperation='destination-over';
        drawGuide(context,guide);
      }
      context.resetTransform();
      context.globalCompositeOperation = 'destination-over';
      const style=paperStyle.background();
      if (style) {
        paperExport.draw(context,style,exported.width,exported.height,exported.width/20);
      }
      context.fillStyle = '#fff';
      context.fillRect(0, 0, exported.width, exported.height);
      for (const mime_type of ['image/png', 'image/jpeg']) {
        const image = exported.toDataURL(mime_type, .9).split(',')[1];
        if (image && image.length <= 900_000) return { image, mime_type };
      }
    }
  } finally { exported.width = exported.height = 1; }
  throw new Error('无法生成答卷，请尝试分次交卷。');
}
