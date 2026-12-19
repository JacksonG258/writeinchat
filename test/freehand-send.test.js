import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync('src/freehand.js','utf8');
const image='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jW9sAAAAASUVORK5CYII=';
function setup() {
  const events=[];
  const openai={
    async uploadFile(file,options) {
      assert.equal(file.type,'image/png');
      assert.equal(Buffer.from(await file.arrayBuffer()).toString('base64'),image);
      assert.equal(options.library,false);
      events.push('upload');
      return {fileId:'test-file'};
    },
    setWidgetState(state){assert.equal(state.imageIds[0],'test-file');events.push('attach')},
    async sendFollowUpMessage({prompt}){assert.doesNotMatch(prompt,/交卷|点评|submission_id/);events.push('followup')},
  };
  const ctx=vm.createContext({ui:{t:value=>value,text:(el,value)=>{el.textContent=value}},submit:{},byId(){return {}},window:{openai},hostCapabilities:{message:{text:{}}},
    legacyBridge:false,mobile:true,disposed:false,File,atob});
  vm.runInContext(source,ctx);
  return {events,ctx,send:attempt=>ctx.sendImage({image,mime_type:'image/png'},attempt??{})};
}

test('text-only host attaches the uploaded image before sending a contextual follow-up',async()=>{
  const {events,send}=setup();
  await send();
  assert.deepEqual(events,['upload','attach','followup']);
});
test('a late upload cannot send a follow-up after a timeout',async()=>{
  const {events,send}=setup();
  await assert.rejects(send({expired:true}));
  assert.deepEqual(events,['upload']);
});
test('missing image bridge never sends text alone',async()=>{
  const {ctx,events,send}=setup();
  delete ctx.window.openai.setWidgetState;
  await assert.rejects(send(),/暂不支持/);
  assert.deepEqual(events,[]);
});
test('only method-not-found permits a second transport, not rejection or ambiguous timeout',async()=>{
  const {ctx,events,send}=setup();
  ctx.hostCapabilities={message:{image:{}}};
  for(const code of [4001,undefined,-32601]){
    ctx.rpc=async()=>{throw Object.assign(Error('host error'),{code})};
    if(code!==-32601){
      await assert.rejects(send());
      assert.deepEqual(events,[]);
    } else {
      await send();
      assert.deepEqual(events,['upload','attach','followup']);
    }
  }
});
