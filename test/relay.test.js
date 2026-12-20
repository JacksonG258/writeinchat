import test from 'node:test';
import assert from 'node:assert/strict';
import {localWorker} from './local-worker.mjs';
import worker from '../dist/server/index.js';
import {createHash} from 'node:crypto';

async function setup(t){
  const {DB,ctx,sqlite}=await localWorker(t);
  const rpc=async(method,params={},owner='demo')=>{
    const res=await worker.fetch(new Request('https://example.org/mcp',{method:'POST',
      headers:{'oai-authenticated-user-id':owner},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}),{DB},ctx);
    return res.json();
  };
  const open=async()=>{
    const {canvas_id,paired}=(await rpc('tools/call',{name:'open_writing_pad',arguments:{}})).result.structuredContent;
    assert.equal(paired,true);
    return createHash('sha256').update('writeinchat:relay:'+canvas_id).digest('hex');
  };
  const channel=await open();
  const ticket=crypto.randomUUID(), packet='A'.repeat(64);
  async function call(action,params={},owner) {
    const name=action?'ink_link_action':'ink_link_status';
    const reply=await rpc('tools/call',{name,arguments:{channel,...(action?{action}:{}),...params}},owner);
    return reply.result?.structuredContent??reply.error;
  }
  const stored=()=>sqlite.prepare('SELECT * FROM handwriting_relay WHERE channel=?').get(channel);
  return {rpc,open,call,stored,sqlite,channel,ticket,packet};
}
test('a bound desktop receives the sealed image once and the packet is deleted at claim',async t=>{
  const {call,rpc,stored,open,channel,ticket,packet,sqlite}=await setup(t);
  const list=(await rpc('tools/list')).result.tools;
  for(const name of ['ink_link_status','ink_link_action']){
    assert.deepEqual(list.find(t=>t.name===name)._meta.ui.visibility,['app']);
  }
  assert.equal((await call('offer',{ticket,packet})).phase,'offline');
  assert.equal(stored().packet,null);
  assert.equal((await call('ready',{},'other')).phase,'closed');
  assert.equal((await call('ready')).phase,'ready');
  assert.equal((await call('offer',{ticket,packet})).phase,'offered');
  assert.equal((await call('offer',{ticket:crypto.randomUUID(),packet})).phase,'busy');
  assert.deepEqual(await call(null),{phase:'offered',ticket});
  assert.deepEqual(await call(null,{},'other'),{phase:'closed'});
  assert.equal((await call('claim',{ticket},'other')).packet,undefined);
  assert.equal((await call('claim',{channel:await open(),ticket})).packet,undefined);
  assert.equal(stored().packet,packet);
  const results=await Promise.all([call('claim',{ticket}),call('claim',{ticket})]);
  assert.equal(results.filter(r=>r.packet===packet).length,1);
  assert.equal(stored().packet,null);
  assert.equal((await call('cancel',{ticket})).phase,'claimed');
  assert.equal((await call('sent',{ticket})).phase,'sent');
  assert.equal((await call('offer',{ticket,packet})).phase,'sent');
  assert.equal((await call(null,{ticket})).phase,'sent');
  assert.equal(sqlite.prepare('SELECT count(*) n FROM sessions').get().n,0);
  assert.equal(sqlite.prepare('SELECT count(*) n FROM answer_sheets').get().n,0);
  assert.equal(stored().channel,channel);
});
test('cancellation and timeout cannot race with delivery, stale tickets cannot change later sends',async t=>{
  const {call,stored,sqlite,ticket,packet,open}=await setup(t);
  await call('ready');
  await call('offer',{ticket,packet});
  assert.equal((await call('cancel',{ticket})).phase,'cancelled');
  assert.equal(stored().packet,null);
  assert.equal((await call('claim',{ticket})).phase,'unavailable');
  const second=crypto.randomUUID();
  await call('offer',{ticket:second,packet});
  assert.equal((await call('sent',{ticket})).phase,'unknown');
  assert.equal(stored().phase,'offered');
  sqlite.exec('UPDATE handwriting_relay SET deadline=0');
  assert.equal((await call('claim',{ticket:second})).phase,'unavailable');
  assert.equal((await call(null,{ticket:second})).phase,'expired');
  await open();
  assert.equal(stored().packet,null);
  const third=crypto.randomUUID();
  await call('offer',{ticket:third,packet});
  await call('claim',{ticket:third});
  sqlite.exec('UPDATE handwriting_relay SET deadline=0');
  assert.equal((await call(null,{ticket:third})).phase,'uncertain');
  sqlite.exec('UPDATE handwriting_relay SET expires=0');
  assert.equal((await call('ready')).phase,'closed');
  await open();
  assert.equal(stored(),undefined);
});
test('invalid or oversized packets never enter storage',async t=>{
  const {call,stored,ticket}=await setup(t);
  await call('ready');
  for(const packet of [null,'','!'.repeat(64),'A'.repeat(910004)])
    assert.equal((await call('offer',{ticket,packet})).code,-32602);
  assert.equal(stored().packet,null);
});

test('guides use the paired result, conversation and owner, never a latest-account fallback',async t=>{
  const {rpc,sqlite}=await setup(t);
  const guide={template:'web',caption:'圈出导航的位置',boxes:[{x:5,y:2,w:90,h:10,label:'Home'}]};
  const invoke=(name,args,session='one',owner='demo')=>rpc('tools/call',{name,arguments:args,_meta:{'openai/session':session}},owner);
  const pad=(await invoke('open_writing_pad',{guide})).result;
  const {canvas_id}=pad.structuredContent;
  const update=(session,owner)=>invoke('update_writing_pad',{canvas_id,guide},session,owner);
  const channel=createHash('sha256').update('writeinchat:relay:'+canvas_id).digest('hex');
  const read=async since=>(await invoke('ink_link_status',{channel,since})).result.structuredContent;
  assert.deepEqual(pad.structuredContent.guide,guide);
  assert.equal((await update('other')).result.isError,true);
  assert.equal((await update('one','other')).result.isError,true);
  assert.equal((await read(0)).revision,0);
  assert.doesNotMatch(JSON.stringify((await update()).result),/canvas_id|Home|template/);
  const first=await read(0);
  assert.equal(first.revision,1);
  assert.ok(first.guide);
  assert.doesNotMatch(JSON.stringify(sqlite.prepare('SELECT * FROM handwriting_relay').all()),/Home|圈出|template/);
  assert.equal((await read(1)).guide,null);
  await update();
  assert.equal((await read(1)).revision,2);
  sqlite.exec('UPDATE handwriting_relay SET expires=0');
  assert.equal((await update()).result.isError,true);
  assert.equal((await read(0)).phase,'closed');
});
test('guided canvas refuses commands, markup and invalid geometry',async t=>{
  const {rpc}=await setup(t);
  const open=guide=>rpc('tools/call',{name:'insert_canvas',arguments:{guide}});
  for(const guide of [null,{}, {template:'exec'}, {template:'web',caption:'<img>'},
    {template:'web',caption:'update_writing_pad'}, {template:'phone',boxes:[{x:50,y:2,w:80,h:4}]},
    {template:'web',boxes:[{x:1,y:1,w:2,h:1,label:'hi',url:'https://example.org'}]}])
    assert.equal((await open(guide)).error.code,-32602);
  const guide={template:'motion',caption:'画出移动方向'};
  const out=(await open(guide)).result;
  assert.deepEqual(out.structuredContent.guide,guide);
  assert.doesNotMatch(JSON.stringify(out.content),/canvas_id|motion|template/);
  const tools=(await rpc('tools/list')).result.tools;
  assert.match(tools.find(t=>t.name==='insert_canvas').description,/布局说不清/);
  assert.equal(tools.find(t=>t.name==='update_writing_pad')._meta?.ui?.resourceUri,undefined);
});
