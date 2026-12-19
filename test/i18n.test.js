import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../dist/server/index.js';
import {localWorker} from './local-worker.mjs';

async function request(method, params={}, language='en-US',env={},owner='test') {
  const response=await worker.fetch(new Request('https://example.org/mcp',{
    method:'POST', headers:{'accept-language':language,'oai-authenticated-user-id':owner},
    body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})
  }),env,env.ctx);
  const {result,error}=await response.json();
  assert.ifError(error);
  return result;
}

test('first message locks the chat UI, only explicit requests change it',async t=>{
  const env=await localWorker(t);
  const chat={'openai/session':'chat-a','openai/locale':'zh-TW'};
  const call=(name,args={},meta=chat,owner='test')=>request('tools/call',
    {name,arguments:args,_meta:meta},'zh-CN',env,owner);
  const open=async(...args)=>(await call('insert_canvas',...args)).structuredContent.ui_language;
  const first=await open({first_message_language:'zh'});
  assert.equal(first.language,'zh');
  assert.match(first.scope,/^[a-f0-9]{64}$/);
  assert.deepEqual(await open({first_message_language:'en'}),first);
  assert.deepEqual(await open({}, {...chat,'openai/locale':'fr'}),first);
  const other=await open({}, {'openai/session':'chat-b','openai/locale':'zh'});
  assert.equal(other.language,'en');
  assert.notEqual(other.scope,first.scope);
  assert.equal((await open({},chat,'user2')).language,'en');
  const en=await request('tools/list',{},'zh-CN',env);
  const cn=await request('tools/list',{_meta:chat},'en',env);
  assert.deepEqual(en.tools.map(t=>t.name),cn.tools.map(t=>t.name));
  for (const tool of en.tools) assert.doesNotMatch(tool.title,/\p{Script=Han}/u);
  assert.equal(cn.tools.find(t=>t.name==='insert_canvas').title,'插入空白画布');
  assert.equal(en.tools.find(t=>t.name==='insert_canvas').title,'Insert blank canvas');
  assert.equal((await call('insert_canvases',{count:3})).content[0].text,'已打开 3 张白纸。');
  const change=await call('set_writing_language',{language:'en'});
  assert.equal(change.structuredContent.ui_language.revision,2);
  assert.equal((await open({first_message_language:'zh'})).language,'en');
  assert.equal((await call('insert_canvases',{count:3})).content[0].text,'Opened 3 blank pages.');
  assert.deepEqual(await open({}, {'openai/session':'chat-b'}),other);
  assert.deepEqual(await open({}, {}),{language:'en',revision:1});
  assert.deepEqual(await open({first_message_language:'zh'}, {}),{language:'zh',revision:1});
  const invalid={name:'prepare_three_cards',arguments:{questions:['only one']}};
  assert.equal((await request('tools/call',invalid,'en',env)).content[0].text,'Enter three questions.');
  assert.equal((await call(invalid.name,{...invalid.arguments,first_message_language:'zh'},{})).content[0].text,'请输入三道题。');
  const uri=en.tools.find(t=>t.name==='check_board_loading')._meta.ui.resourceUri;
  assert.match((await request('resources/read',{uri},'en',env)).contents[0].text,/diagnostic card loaded/);
});

test('UI strings have English translations and matching placeholders',()=>{
  const messages=JSON.parse(readFileSync('src/messages.json','utf8'));
  const tokens=s=>(s.match(/\{\w+\}/g)??[]).sort();
  for (const [id,value] of Object.entries(messages)) {
    assert.ok(value.trim());
    assert.deepEqual(tokens(id),tokens(value),id);
  }
  for (const file of ['board','header','paper-style','palette','freehand-nav','receipt','worksheet','solo/board','ipad-test-v020/board']) {
    const source=readFileSync('src/'+file+'.html','utf8');
    for (const [,key] of source.matchAll(/(?:>|(?:aria-label|title|alt)=")([^<>"\n]*\p{Script=Han}[^<>"\n]*)(?:<|")/gu)) {
      assert.ok(Object.hasOwn(messages,key.trim()),file+' / '+key);
    }
  }
  for (const file of ['board','solo/board','ipad-test-v020/board','card','worksheet','sheet','palette',
    'bridge','transport','paper-style','freehand','freehand-link','paper-input','ink','review','receipt','header']) {
    const source=readFileSync('src/'+file+'.js','utf8');
    for (const [,key] of source.matchAll(/'([^'\n]*\p{Script=Han}[^'\n]*)'/gu)) {
      if (!['请等待','当前客户端'].includes(key)) assert.ok(Object.hasOwn(messages,key),file+' / '+key);
    }
  }
});
