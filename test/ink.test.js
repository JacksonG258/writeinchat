import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/ink.js', import.meta.url), 'utf8');
const frame = {left: 10, top: 20, width: 800, height: 1000};

test('fractional input and continuous curves replay identically through pen and eraser lift', () => {
  const ops = [];
  const ink = {
    beginPath() {}, stroke() {}, fill() {},
    arc(...args) { ops.push(['dot', this.globalCompositeOperation, ...args]); },
    lineTo(...args) { ops.push(['line',this.globalCompositeOperation,this.lineWidth,...args]); },
    moveTo(...args) { ops.push(['move', ...args]); },
    quadraticCurveTo(...args) { ops.push(['curve', this.globalCompositeOperation, this.lineWidth, ...args]); },
  };
  const ctx = vm.createContext({ ink, active: null });
  vm.runInContext(source, ctx);
  const p = ctx.pointFrom({clientX: 11, clientY: 21, pressure: .5}, frame);
  assert.equal(p.x, 1.5);
  assert.equal(p.y, 1.5);
  for (const mode of ['pen', 'eraser']) {
    const stroke = {mode, size: 5, points: [p]};
    ctx.active = { stroke };
    ctx.paintSample(ink, stroke, 0, true);
    for (const [clientX, clientY] of [[11,21],[12,22],[19,28],[25,22]]) {
      ctx.extendStroke({clientX, clientY, pressure: .7}, frame);
    }
    assert.equal(stroke.points.length, 4);
    ctx.paintSample(ink, stroke, 3, true);
    assert.deepEqual(ops.at(-1).slice(-2), [22.5, 3]);
    assert.equal(ops.at(-1)[1], mode === 'eraser' ? 'destination-out' : 'source-over');
    const live = ops.splice(0);
    ctx.paintStroke(ink, stroke);
    assert.deepEqual(ops.splice(0), live);
  }
});

test('high DPI paper defers resizing until lift and respects bitmap budget', () => {
  const paper = {};
  const ctx = vm.createContext({
    paper, active: {}, strokes: [], window: {devicePixelRatio: 2},
    paperScroll: {clientWidth: 842, clientHeight: 800, style: {setProperty() {}}},
    ink: {setTransform() {}, clearRect() {}},
  });
  vm.runInContext(source, ctx);
  ctx.resizeInk();
  assert.equal(paper.width, undefined);
  ctx.active = null;
  ctx.resizeInk();
  assert.ok(paper.width >= 842 * 2);
  ctx.paperScroll.clientWidth = 2048;
  ctx.resizeInk();
  assert.ok(paper.width * paper.height <= 10_000_000);
});
