import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const bridge = ['review','transport','bridge'].map(file => readFileSync(new URL('../src/' + file + '.js', import.meta.url), 'utf8')).join('\n');
const prompt = '请点评我刚交的手写答卷。';

function host(openai, unsupported = false) {
  const sent = [];
  const context = vm.createContext({ui:{t:value=>value,text:(el,value)=>{el.textContent=value}}, AbortController, navigator: {userAgent:'iPad'}, setTimeout, clearTimeout, window: {openai, addEventListener() {}} });
  vm.runInContext(bridge, context);
  context.rpc = async (method, args) => {
    sent.push({method, args});
    if (unsupported && method === 'ui/update-model-context') throw new Error('unsupported');
    return {};
  };
  return {context, sent};
}

test('each grading turn sends the correct page separately from the one visible sentence', async () => {
  const {context, sent} = host({});
  for (const id of [crypto.randomUUID(), crypto.randomUUID()]) {
    await context.sendSheetForReview(id);
    const [binding, turn] = sent.splice(0);
    assert.equal(binding.method, 'ui/update-model-context');
    assert.equal(JSON.parse(binding.args.content[0].text).handwriting_review.submission_id, id);
    assert.equal(turn.method, 'ui/message');
    assert.equal(turn.args.content.length, 1);
    assert.equal(turn.args.content[0].text, prompt);
    assert.equal(turn.args._meta['openai/message'].target, 'active');
    assert.ok(!JSON.stringify(turn).includes(id));
  }
});

test('unsupported context uses widget state without leaking technical text to the native composer', async () => {
  let state, visible;
  const {context} = host({
    widgetState: {privateContent: {keep: true}},
    setWidgetState(next) { state = next; },
    sendFollowUpMessage({prompt}) { visible = prompt; },
  }, true);
  const id = crypto.randomUUID();
  await context.sendSheetForReview(id, true);
  assert.equal(visible, prompt);
  assert.equal(state.modelContent.handwriting_review.submission_id, id);
  assert.equal(state.privateContent.keep, true);
});

test('a host without context or widget state still sends one ordinary request', async () => {
  const {context, sent} = host({}, true);
  await context.sendSheetForReview(crypto.randomUUID());
  const turns = sent.filter(item => item.method === 'ui/message');
  assert.equal(turns.length, 1);
  assert.equal(turns[0].args.content[0].text, prompt);
});
