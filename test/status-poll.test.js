import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

function fixture() {
  const document = new EventTarget(), win = new EventTarget(), timers = new Map();
  const context = vm.createContext({
    document, navigator:{onLine:true}, life:new AbortController(),
    onWindow:(name,fn)=>win.addEventListener(name,fn),
    setTimeout(fn,ms){timers.set(fn,ms);return fn},clearTimeout(fn){timers.delete(fn)}
  });
  vm.runInContext(readFileSync('src/status-poll.js','utf8'),context);
  return {context,timers,win,document, tick(){
    assert.equal(timers.size,1);
    return timers.keys().next().value();
  }};
}
test('offline, background and page cache pause reads, resume once without racing an old response',async()=>{
  const {context,timers,win,document,tick}=fixture();
  let count=0, release;
  const run=context.createStatusPoll(async()=>{
    if (++count===2) await new Promise(resolve=>release=resolve);
    return 3000;
  });
  const event=name=>win.dispatchEvent(new Event(name));
  const hide=hidden=>{document.hidden=hidden;document.dispatchEvent(new Event('visibilitychange'))};
  await run();
  const pending=tick();
  for(let i=0;i<30;i++){hide(true);hide(false)}
  assert.equal(count,2);
  release();
  await pending;
  assert.deepEqual([...timers.values()],[0]);
  await tick();
  assert.equal(count,3);
  hide(true);
  assert.equal(timers.size,0);
  context.navigator.onLine=false;
  hide(false);
  assert.equal(count,3);
  context.navigator.onLine=true;
  event('online');
  await new Promise(setImmediate);
  assert.equal(count,4);
  event('pagehide');
  event('online');
  assert.equal(timers.size,0);
  event('pageshow');
  await new Promise(setImmediate);
  assert.equal(count,5);
  assert.equal(timers.size,1);
  context.navigator.onLine=false;
  event('offline');
  assert.equal(timers.size,0);
});
test('recovery backs off with an upper bound below the tablet fallback and resets on success',async()=>{
  const {context,timers,tick}=fixture();
  let failing=true;
  const run=context.createStatusPoll(async()=>{if(failing)throw Error('transient');return 2000});
  await run();
  for(const delay of [1500,3000,5000,5000]){
    assert.deepEqual([...timers.values()],[delay]);
    await tick();
  }
  failing=false;
  await tick();
  assert.deepEqual([...timers.values()],[2000]);
  failing=true;
  await tick();
  assert.deepEqual([...timers.values()],[1500]);
  assert.equal(context.statusDelay({pending:true}),1200);
  assert.equal(context.statusDelay({text:'ok',age:300000}),5000);
});
