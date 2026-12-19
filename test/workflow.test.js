import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { localWorker } from './local-worker.mjs';
import test from 'node:test';
import worker from '../dist/server/index.js';

test('desktop question reaches iPad, and one submission reaches only its original conversation', async (t) => {
  const {sqlite, DB, ctx, background} = await localWorker(t);
  const callbacks = [];
  const secret = `whsec_${Buffer.alloc(32, 17).toString('base64')}`;
  const callback = 'https://chatgpt.com/mcp-events/desktop-original-chat';
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    const { 'webhook-id': id, 'webhook-timestamp': timestamp } = request.headers;
    const signature = createHmac('sha256', Buffer.from(secret.slice(6), 'base64'))
      .update(`${id}.${timestamp}.${request.body}`).digest('base64');
    assert.equal(request.headers['webhook-signature'], `v1,${signature}`);
    assert.equal(request.redirect, 'error');
    assert.equal(url, callback);
    const event = JSON.parse(request.body);
    if (event.type === 'verification') return Response.json({ challenge: event.challenge });
    callbacks.push(event);
    return new Response(null, { status: 204 });
  });

  const drain = async () => Promise.all(background.splice(0));
  const rpc = async (method, params, owner = 'same-chatgpt-account') => {
    const headers = { 'content-type': 'application/json', 'accept-language': 'zh-CN' };
    if (owner) headers['oai-authenticated-user-id'] = owner;
    const result = await worker.fetch(new Request('https://practice.example/mcp', {
      method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    }), { DB }, ctx);
    return result.json();
  };
  const call = async (name, args, owner) => (await rpc('tools/call', { name, arguments: args }, owner)).result;
  const discovered = (await rpc('server/discover')).result;
  assert.equal(discovered.serverInfo.version, '0.3.2');
  assert.deepEqual(discovered.capabilities.events, {});
  assert.equal(discovered.resultType, 'complete');
  const registered = (await rpc('tools/list')).result;
  const listedResources = (await rpc('resources/list')).result;
  assert.equal(registered.resultType, 'complete');
  const entry = registered.tools.find(({name}) => name === 'open_board');
  assert.equal(entry._meta['openai/ui'].entrypoints[0].type, 'global');
  assert.ok(entry._meta.ui.visibility.includes('model'));
  assert.notEqual(entry._meta['openai/outputTemplate'], entry._meta.ui.resourceUri);
  const resource = (await rpc('resources/read', { uri: entry._meta.ui.resourceUri })).result;
  assert.equal(resource.resultType, 'complete');
  for (const metadata of [discovered, registered, listedResources, resource]) {
    assert.equal(metadata.ttlMs, 0);
    assert.equal(metadata.cacheScope, 'private');
  }
  assert.match(resource.contents[0].text, /<canvas/);
  assert.match(resource.contents[0].text, /<title>writeinchat<\/title>/);
  const { serverInfo } = (await rpc('initialize', {})).result;
  assert.equal(serverInfo.title, 'writeinchat');
  assert.match(serverInfo.icons[0].src, /^data:image\/svg\+xml;base64,/);
  assert.match(resource.contents[0]._meta.ui.domain, /^https:\/\//);
  assert.deepEqual(resource.contents[0]._meta.ui.csp.resourceDomains, []);
  assert.ok(resource.contents[0]._meta['openai/ui'].availableDisplayModes.includes('fullscreen'));
  const soloTool = registered.tools.find(t => t.name === 'open_solo_board');
  assert.doesNotMatch(JSON.stringify(registered), /board_history|board_question|save_board_reply/);
  const soloCards = ['ui://widget/ink-practice-solo-v22-sync6.html','ui://widget/ink-practice-solo-v22-sync6-legacy.html'];
  const inlineTool = registered.tools.find(t => t.name === 'open_solo_inline_board');
  const inlineBoards = [inlineTool._meta.ui.resourceUri, inlineTool._meta['openai/outputTemplate']];
  const live = [soloTool._meta.ui.resourceUri, soloTool._meta['openai/outputTemplate']];
  await t.test('live solo opens like B and can review in the active conversation', async () => {
    const b = registered.tools.find(t => t.name === 'ipad_test_b');
    assert.deepEqual(soloTool._meta['openai/ui'], b._meta['openai/ui']);
    assert.deepEqual(soloTool.inputSchema.required, []);
    for (const [index, uri] of live.entries()) {
      const ref = index ? b._meta['openai/outputTemplate'] : b._meta.ui.resourceUri;
      const read = async (uri, agent='iPad') => (await rpc('resources/read', {uri,_meta:{'openai/userAgent':agent}})).result.contents[0];
      const prod = await read(uri), original = await read(ref);
      assert.deepEqual(prod._meta, original._meta);
      assert.equal(prod.mimeType, original.mimeType);
      assert.deepEqual(prod._meta['openai/ui'].availableDisplayModes, ['fullscreen']);
      assert.match(prod.text, /data-presentation="fullscreen"/);
      assert.match(prod.text, /availableDisplayModes: \[requestedMode\]/);
      assert.match(prod.text, /new ResizeObserver\(fitPaper\)/);
      assert.match(prod.text, /const presentation = hostMode/);
      assert.match(prod.text, /data-presentation="fullscreen"\] main\.solo/);
      assert.match(prod.text, /classList\.toggle\('solo', ready && !split\)/);
      const card = await read(inlineBoards[index]);
      assert.equal(card.mimeType, prod.mimeType);
      assert.deepEqual(card._meta['openai/ui'], {availableDisplayModes:['inline']});
      assert.equal(card.text, prod.text.replace('data-presentation="fullscreen"', 'data-presentation="inline"'));
      for (const prior of ['b-v1', 'b-v2', 'b-v3', 'b-v4', 'b-v5', 'b-v6', 'b-v7', 'b-v8', 'b-v9']) {
        assert.equal((await read(uri.replace('b-v10', prior))).text, prod.text);
      }
      for (const prior of ['a-v1','a-v2','a-v3','a-v4','a-v5','a-v6','a-v7']) {
        assert.equal((await read(inlineBoards[index].replace('a-v8', prior))).text, card.text);
      }
      assert.doesNotMatch(prod.text, /set_practice_mode|data-choice=/);
      assert.match(prod.text, /const inChat = boundSession === sessionId/);
      assert.match(prod.text, /requestReview\(result.submission_id, result.sync\)/);
      assert.match(prod.text, /target: 'active'/);
      assert.doesNotMatch(prod.text, /request-display-mode|requestModal|id="expand"|<textarea/);
      assert.doesNotThrow(() => new Function(prod.text.match(/<script>([\s\S]+)<\/script>/)[1]));
      const desktop = await read(uri,'Windows NT 10.0');
      assert.equal( desktop._meta['openai/ui'].preferredDisplayMode, 'inline');
      assert.match(desktop.text, /data-presentation="inline" data-chat-bound="true"/);
    }
  });
  const soloUris = ['native','chat','sync5'].flatMap(version => ['', '-legacy'].map(suffix =>
      `ui://widget/ink-practice-solo-v22-${version}${suffix}.html`));
  for (const item of listedResources.resources) {
    if (live.includes(item.uri) || inlineBoards.includes(item.uri) || /solo-[ab]-v\d/.test(item.uri) || item.uri.startsWith('ui://widget/ink-test-')) {
      assert.deepEqual(item._meta['openai/ui'].availableDisplayModes,
        [item.uri.includes('solo-a-v') || item.uri.includes('ink-test-a-') ? 'inline' : 'fullscreen']);
      continue;
    }
    assert.equal(item._meta['openai/ui'].preferredDisplayMode, soloUris.includes(item.uri) ? 'fullscreen' : 'inline', item.uri);
  }
  for (const uri of [...soloCards, ...soloUris]) {
    const native = (await rpc('resources/read', {uri})).result.contents[0];
    if (soloCards.includes(uri)) {
      assert.deepEqual(native._meta['openai/ui'], { availableDisplayModes: ['inline', 'fullscreen'], preferredDisplayMode: 'inline' });
      assert.match(native.text, /data-presentation="inline" data-chat-bound="true" data-start="false" data-solo-card="true"/);
      assert.match(native.text, /!autoExpanded && !startCard && !soloCard/);
    } else {
      assert.deepEqual(native._meta['openai/ui'].availableDisplayModes,['fullscreen']);
      assert.match(native.text, /data-presentation="fullscreen" data-chat-bound="true"/);
    }
    assert.doesNotMatch(native.text, /sheet-feedback|sheet-grip|return-chat|revealConversation|practice-chat|chat-grip|chat-form|<textarea|练习对话/);
    assert.match(native.text, /openai\/occludingRects/);
    assert.doesNotMatch(native.text, /requestModal|autofocus|showPicker/);
    assert.match(native.text, /window\.visualViewport/);
    assert.match(native.text, /if \(!mobile && presentation === 'fullscreen'.+changeDisplay\('inline'\)/);
    const desktop = (await rpc('resources/read', {uri, _meta:{'openai/userAgent':'Windows NT 10.0'}})).result.contents[0];
    assert.equal(desktop._meta['openai/ui'].preferredDisplayMode,'inline');
  }
  for (const uri of ['ui://widget/ink-practice-start-v22-ui1.html','ui://widget/ink-practice-open-v22-ui1-legacy.html',
    'ui://widget/ink-practice-start-v22-sync6.html','ui://widget/ink-practice-open-v22-sync6.html',
    'ui://widget/ink-practice-start-v22-sync5.html','ui://widget/ink-practice-open-v22-sync5.html',
    'ui://widget/ink-practice-start-v22-sync4.html','ui://widget/ink-practice-open-v22-sync4-legacy.html',
    'ui://widget/ink-practice-start-v22-sync2.html','ui://widget/ink-practice-open-v22-sync2-legacy.html']) {
    const old = (await rpc('resources/read', {uri})).result.contents[0];
    assert.match(old.text,/data-presentation="inline" data-chat-bound="true"/);
    assert.doesNotMatch(old.text,/sheet-feedback|practice-chat|return-chat|<textarea/);
  }
  assert.doesNotMatch(JSON.stringify(registered), /pairing|连接码|验证码/i);
  assert.doesNotMatch(resource.contents[0].text, /pairing|连接码|验证码/i);
  assert.equal(registered.tools.find(t => t.name === 'claim_review')._meta.ui.visibility.join(), 'app');
  const fullscreenTool = registered.tools.find(({ name }) => name === 'open_fullscreen_board');
  const fullscreenResource = (await rpc('resources/read', { uri: fullscreenTool._meta.ui.resourceUri })).result.contents[0];
  assert.deepEqual(fullscreenResource._meta['openai/ui'], { availableDisplayModes: ['inline', 'fullscreen'], preferredDisplayMode: 'inline' });
  assert.match(fullscreenResource.text, /data-presentation="inline" data-chat-bound="true"/);
  const fullscreenLegacy = (await rpc('resources/read', { uri: fullscreenTool._meta['openai/outputTemplate'] })).result.contents[0];
  assert.equal(fullscreenLegacy.text, fullscreenResource.text);
  for (const uri of [...live,...inlineBoards,fullscreenTool._meta.ui.resourceUri]) {
    const {text} = (await rpc('resources/read', {uri})).result.contents[0];
    for (const id of ['pen','eraser','undo','redo','grip','pen-size','eraser-size','question-toggle','question','submit','ink']) {
      assert.equal(text.split('id="' + id + '"').length, 2, uri + ' needs a unique ' + id);
    }
    for (const preference of ['reduced-motion','reduced-transparency','contrast','color-scheme']) {
      assert.ok(text.includes('prefers-' + preference));
    }
    assert.doesNotMatch(text, /mode-toggle|mode-picker|switch-view|id="views"|direct-again|data-mode=|使用方式/);
    assert.match(text, /aria-label="收起工具栏"/);
    assert.match(text, /quadraticCurveTo/);
    assert.match(text, /id="question" role="region" aria-live="polite" aria-label="题目"/);
    assert.match(text, /updateProblemScroll/);
    assert.doesNotMatch(text, /<!-- HEADER -->|INK_JS|PALETTE_JS|<!-- PALETTE -->/);
    assert.doesNotThrow(() => new Function(text.match(/<script>([\s\S]+)<\/script>/)[1]));
  }
  const inlineResource = (await rpc('resources/read', { uri: 'ui://widget/ink-practice-board-inline-v20.html' })).result.contents[0];
  assert.match(inlineResource.text, /data-presentation="inline"/);
  const start = registered.tools.find(tool => tool.name === 'begin_practice');
  const startWidget = (await rpc('resources/read', { uri: start._meta.ui.resourceUri })).result.contents[0];
  await t.test('current and previous iPad launchers offer three choices without changing direct solo or test cards', async () => {
    const read = async uri => (await rpc('resources/read', {uri})).result.contents[0].text;
    for (const entryTool of [entry, start, fullscreenTool, registered.tools.find(tool => tool.name === 'open_inline_board')]) {
      for (const uri of [entryTool._meta.ui.resourceUri, entryTool._meta['openai/outputTemplate']]) {
        const contents = await read(uri);
        assert.match(contents, /data-launch="true"/);
        assert.deepEqual([...contents.matchAll(/data-choice="([^"]+)"/g)].map(match => match[1]), ['inline','solo','split']);
        for (const name of ['对话内嵌', '单平板', '平板＋显示器']) assert.ok(contents.includes('<strong>' + name + '</strong>'));
        for (const version of entryTool === entry ? ['ui3','ui4','ui5','ui6'] : ['ui2','ui3','ui4','ui5','ui6']) {
          assert.match(await read(uri.replace('-ui7', '-' + version)), /data-launch="true"/);
        }
      }
    }
    for (const uri of [...live, ...inlineBoards, ...soloCards]) assert.doesNotMatch(await read(uri), /data-launch="true"/);
  });
  for (const card of [startWidget, fullscreenResource]) {
    assert.match(card.text, /set_practice_mode/);
    assert.match(card.text, /直接打开仅 iPad 全屏答题板/);
    assert.doesNotMatch(card.text.match(/<main[\s\S]*?<\/main>/)[0], /data-choice|mode-picker|direct-solo|switch-view|data-mode/);
  }
  assert.match(startWidget.text, /data-chat-bound="true" data-start="true"/);
  const receiptUri = registered.tools.find(tool => tool.name === 'publish_question')._meta.ui.resourceUri;
  const receipt = (await rpc('resources/read', {uri: receiptUri})).result.contents[0];
  assert.deepEqual(receipt._meta['openai/ui'].availableDisplayModes, ['inline','fullscreen']);
  assert.match(receipt.text, /<canvas/);
  assert.match(receipt.text, /统一交卷/);
  const oldReceipt = (await rpc('resources/read', {uri:'ui://widget/ink-question-v22-sync4.html'})).result.contents[0];
  assert.match(oldReceipt.text, /查看原题/);
  assert.doesNotMatch(oldReceipt.text, /<canvas/);
  for (const uri of [receiptUri, receiptUri.replace('sync3','sync2'), ...live, ...inlineBoards, fullscreenTool._meta.ui.resourceUri]) {
    const {text} = (await rpc('resources/read',{uri})).result.contents[0];
    assert.match(text, /请点评我刚交的手写答卷。/);
    assert.doesNotMatch(text, /我刚交了一页手写答卷|请用 get_submission|请用 save_review|功能测试结果/);
  }
  for (const widget of [receipt, fullscreenResource]) {
    assert.doesNotThrow(() => new Function(widget.text.match(/<script>([\s\S]+)<\/script>/)[1]));
  }
  for (const name of ['save_review', 'get_submission', 'get_latest_submission']) {
    const tool = registered.tools.find(tool => tool.name === name);
    assert.equal(tool._meta?.ui?.resourceUri, undefined, `${name} should never attach a board to the conversation`);
    assert.equal(tool._meta?.['openai/outputTemplate'], undefined);
  }
  const legacy = (await rpc('resources/read', { uri: entry._meta['openai/outputTemplate'] })).result.contents[0];
  assert.equal(legacy.mimeType, 'text/html+skybridge');
  assert.equal(legacy.text, resource.contents[0].text);
  const diagnostic = registered.tools.find(({name}) => name === 'check_board_loading');
  const diagnosticResult = (await rpc('resources/read', { uri: diagnostic._meta.ui.resourceUri })).result;
  assert.equal(diagnosticResult.ttlMs, 0);
  assert.equal(diagnosticResult.cacheScope, 'private');
  const diagnosticResource = diagnosticResult.contents[0];
  assert.match(diagnosticResource.text, /diagnostic card loaded/);
  assert.doesNotMatch(diagnosticResource.text, /<script|<canvas/);
  assert.equal((await call('check_board_loading')).resultType, 'complete');
  assert.equal((await call('open_board')).resultType, 'complete');
  assert.equal((await rpc('tools/call', { name: 'board_status' }, null)).error.code, -32001);

  const inThread = async (name, args, thread) => (await rpc('tools/call', {
    name, arguments: args, _meta: { 'openai/session': thread },
  })).result;
  const bound = (await inThread('begin_practice', {}, 'one')).structuredContent;
  assert.equal((await inThread('open_inline_board', {}, 'one')).structuredContent.bound_session, bound.session_id);
  assert.equal((await inThread('open_fullscreen_board', { session_id: bound.session_id }, 'two')).isError, true);
  const soloArgs = { session_id: bound.session_id };
  assert.equal((await inThread('open_solo_board',soloArgs,'two')).isError,true);
  assert.equal((await call('open_solo_board',soloArgs,'other')).isError,true);
  assert.equal((await call('board_status',soloArgs)).structuredContent.session.mode,null);
  const soloLaunch = (await inThread('open_solo_board',soloArgs,'one')).structuredContent;
  assert.equal(soloLaunch.bound_session, bound.session_id);
  assert.equal(soloLaunch.opened_at, undefined);
  assert.equal((await call('board_status',soloArgs)).structuredContent.session.mode,'solo');
  const image = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jW9sAAAAASUVORK5CYII=';
  await t.test('three distinct render tools serve three independent resources in one worksheet', async () => {
    const questions = ['解方程 2x + 5 = 13','解方程 3(x − 2) = 15','解方程 5x − 4 = 2x + 11'];
    const run = (name,args) => inThread(name,args,'slots');
    assert.ok((await run('prepare_three_cards',{questions:questions.slice(1)})).isError);
    const {exercise_id,render_tools} = (await run('prepare_three_cards',{questions})).structuredContent;
    assert.deepEqual(render_tools,['render_question_1','render_question_2','render_question_3']);
    const uris = new Set();
    for (const [i,name] of render_tools.entries()) {
      const page = i+1;
      const {_meta} = registered.tools.find(t => t.name === name);
      for (const uri of [_meta.ui.resourceUri,_meta['openai/outputTemplate']]) {
        uris.add(uri);
        const html = (await rpc('resources/read',{uri})).result.contents[0].text;
        assert.match(html,/ui\/request-display-mode/);
        assert.ok(html.includes('data-slot="'+page+'"'));
        assert.match(html,/<canvas/);
      }
      assert.ok((await inThread(name,{exercise_id},'elsewhere')).isError);
      const card = (await run(name,{exercise_id})).structuredContent;
      assert.deepEqual(card.questions,[questions[i]]);
      assert.equal(card.page,page);
      const ref = {exercise_id,page,card_key:card.card_key};
      await call('card_status',{...ref,restore:true});
      await call('card_status',{...ref,restore:false});
      await drain();
      assert.equal(sqlite.prepare('SELECT calls FROM board_diagnostics WHERE stage=?').get('slot_restore_'+page).calls,1);
      assert.equal((await call('card_visible',ref)).structuredContent.ok,true);
      assert.ok((await call('card_visible',ref,'other')).isError);
    }
    assert.equal(uris.size,6);
    for (const old of ['independent-v5-1','question-card-v7','worksheet-v3']) {
      for (const suffix of ['.html','-legacy.html']) {
        const uri = 'ui://widget/'+old+suffix;
        assert.match((await rpc('resources/read',{uri})).result.contents[0].text,/<canvas/);
      }
    }
  });
  await t.test('separate card calls share only the intended worksheet and commit one reviewed batch', async () => {
    const run = (name, args) => inThread(name,args,'group');
    const questions = ['one','two','three'];
    const first = (await run('create_worksheet',{questions})).structuredContent;
    assert.deepEqual(first.questions,['one']);
    assert.deepEqual(first.remaining_pages,[2,3]);
    const {exercise_id} = first;
    const ref = {exercise_id,page:3};
    for (const page of [3,2,1]) {
      const card = (await run('open_question_card',{exercise_id,page})).structuredContent;
      assert.deepEqual(card.questions,[questions[page-1]]);
      const widget = {exercise_id,page,card_key:card.card_key};
      assert.ok((await call('card_status',widget)).structuredContent?.missing);
      assert.ok((await inThread('card_status',widget,'widget')).structuredContent?.missing);
      assert.ok((await call('card_status',widget,'other')).isError);
      assert.ok((await call('card_status',{...widget,page:page%3+1})).isError);
      assert.ok((await inThread('open_question_card',widget,'wrong')).isError);
      assert.equal(card.total,3);
      assert.equal(card.page,page);
    }
    assert.ok((await run('open_question_card',{exercise_id,page:4})).isError);
    assert.ok((await inThread('card_status',ref,'wrong')).isError);
    assert.ok((await call('enable_card_sync',ref,'wrong')).isError);
    const save = (page,revision=0) => run('save_card_draft',{exercise_id,page,revision,
      strokes:JSON.stringify([{mode:'pen',size:5,points:[{x:page,y:revision,pressure:.5}]}]),
      image,mime_type:'image/png',answered:true});
    assert.equal((await run('card_status',ref)).structuredContent.enabled,true);
    assert.equal((await save(3)).structuredContent.revision,1);
    await save(1);
    const state = async () => (await run('card_status',{...ref,restore:true})).structuredContent;
    assert.deepEqual((await state()).missing,[2]);
    assert.equal(JSON.parse((await state()).strokes)[0].points[0].x,3);
    const commit = (revisions,allow_blank=false) => run('submit_cards',{...ref,revisions,allow_blank});
    assert.ok((await commit([1,0,1])).isError);
    await save(2);
    assert.ok((await commit([1,0,1],true)).isError);
    await save(1,1);
    assert.ok((await save(1)).isError);
    sqlite.exec("CREATE TRIGGER fail_card BEFORE INSERT ON worksheet_pages WHEN NEW.page_number=3 BEGIN SELECT RAISE(ABORT,'simulated failure'); END");
    assert.equal(await commit([2,1,1]),undefined);
    sqlite.exec('DROP TRIGGER fail_card');
    assert.deepEqual((await state()).revisions,[2,1,1]);
    const result = (await commit([2,1,1])).structuredContent;
    assert.ok(result.submitted && !result.duplicate);
    assert.ok((await commit([2,1,1])).structuredContent.duplicate);
    assert.equal(sqlite.prepare('SELECT count(*) AS n FROM card_drafts WHERE exercise_id=?').get(exercise_id).n,0);
    const answer = await run('get_submission',{submission_id:result.submission_id});
    assert.deepEqual(answer.content.filter(c=>c.type==='text').map(c=>c.text),['1. one','2. two','3. three']);
    assert.equal(answer.structuredContent.page_count,3);
    const restored = await run('card_status',{...ref,restore:true});
    assert.equal(restored._meta.submittedPage.image,image);
    assert.ok(!restored.content[0].text.includes(image));
    assert.equal((await run('card_status',ref))._meta?.submittedPage,undefined);
    assert.ok((await call('card_status',{...ref,restore:true},'other')).isError);
    assert.ok((await inThread('card_status',{...ref,restore:true},'wrong')).isError);
  });
  await t.test('a skipped card stays in its correct position', async () => {
    const run = (name,args) => inThread(name,args,'blank');
    const {exercise_id} = (await run('create_worksheet',{questions:['a','b','c']})).structuredContent;
    const ref = {exercise_id,page:2};
    sqlite.prepare('UPDATE exercises SET sync_enabled=0 WHERE id=?').run(exercise_id);
    await run('save_card_draft',{...ref,revision:0,answered:true,image,mime_type:'image/png',
      strokes:'[{"mode":"pen","size":5,"points":[{"x":1,"y":1,"pressure":0.5}]}]'});
    const {submission_id} = (await run('submit_cards',{exercise_id,page:3,revisions:[0,1,0],allow_blank:true})).structuredContent;
    for (const page of [1,2,3]) {
      const restored = await run('card_status',{exercise_id,page,restore:true});
      assert.equal(restored._meta.submittedPage.image,page===2 ? image : '');
    }
    const answer = await run('get_submission',{submission_id});
    assert.deepEqual(answer.content.map(c=>c.text||c.type),['1. a','Unanswered','2. b','image','3. c','Unanswered']);
  });
  await t.test('independent cards, atomic submission, retry and ordered worksheet review', async () => {
    const run = (name, args) => inThread(name, args, 'worksheet');
    const questions = ['2 + 3 = ?', '7 - 2 = ?', '9 / 3 = ?'];
    const {session_id, exercise_id} = (await run('create_worksheet', {questions})).structuredContent;
    // Exercise the v1 submission path for cards created before migration 0007.
    sqlite.prepare('UPDATE exercises SET card_batch=NULL WHERE id=?').run(exercise_id);
    const other = (await run('create_worksheet', {questions:['']})).structuredContent;
    assert.notEqual(other.exercise_id, exercise_id);
    assert.deepEqual((await run('reopen_worksheet', {exercise_id})).structuredContent.questions, questions);
    assert.equal((await inThread('reopen_worksheet', {exercise_id}, 'wrong')).isError,true);
    for (const invalid of [[], ['a',''], Array(11).fill('a')]) {
      assert.ok((await run('create_worksheet', {questions:invalid})).isError);
    }
    const submission_id = crypto.randomUUID();
    const pages = questions.map((_,i) => ({image: Buffer.concat([Buffer.from(image,'base64'), Buffer.alloc(i)]).toString('base64'),mime_type:'image/png'}));
    const args = { session_id, exercise_id, submission_id, pages };
    const send = edits => run('submit_worksheet', {...args,...edits});
    assert.ok((await send({pages: pages.slice(1)})).isError);
    assert.ok((await send({session_id: other.session_id})).isError);
    assert.ok((await call('submit_worksheet', args, 'someone-else')).isError);
    assert.ok((await inThread('submit_worksheet', args, 'wrong')).isError);
    assert.ok((await run('submit_sheet', {...args,...pages[0],in_chat:true})).isError);
    sqlite.exec("CREATE TRIGGER fail_page BEFORE INSERT ON worksheet_pages WHEN NEW.page_number=3 BEGIN SELECT RAISE(ABORT,'simulated failure'); END");
    assert.equal(await send(), undefined);
    sqlite.exec('DROP TRIGGER fail_page');
    assert.ok((await run('get_submission',{submission_id})).isError);
    assert.equal((await send()).structuredContent.accepted,true);
    assert.equal((await send()).structuredContent.duplicate,true);
    assert.ok((await send({pages:pages.toReversed()})).isError);
    const answer = await run('get_submission', {submission_id});
    assert.equal(answer.structuredContent.page_count,3);
    assert.deepEqual(answer.content,questions.flatMap((q,i) => [
      {type:'text',text:(i+1)+'. '+q}, {type:'image',data:pages[i].image,mimeType:'image/png'},
    ]));
    assert.deepEqual((await run('get_latest_submission',{})).content,answer.content);
    assert.ok((await inThread('get_submission',{submission_id},'other')).isError);
    assert.ok((await call('get_submission',{submission_id},'other')).isError);
  });
  await t.test('free answers never invent a question or return a test report, including on fallback', async () => {
    const {session_id} = (await inThread('begin_practice', {}, 'quiet')).structuredContent;
    await call('set_practice_mode', {session_id,mode:'split'});
    const first = crypto.randomUUID(), second = crypto.randomUUID();
    for (const submission_id of [first,second]) {
      await call('submit_sheet',{submission_id,session_id,in_chat:true,image,mime_type:'image/png'});
    }
    sqlite.prepare('UPDATE answer_sheets SET submitted=1234 WHERE session_id=?').run(session_id);
    const exact = await inThread('get_submission', {submission_id:first}, 'quiet');
    assert.equal(exact.structuredContent.submission_id, first);
    const recent = await inThread('get_latest_submission', {}, 'quiet');
    assert.equal(recent.structuredContent.submission_id, second);
    assert.equal(recent.structuredContent.save_review, true);
    assert.equal(recent.structuredContent.has_question, false);
    assert.deepEqual(recent.content, [{type:'image', data:image, mimeType:'image/png'}]);
    assert.equal((await inThread('get_latest_submission', {}, 'unrelated')).isError, true);
    assert.equal((await inThread('get_latest_submission', {session_id}, 'unrelated')).isError, true);
    assert.equal((await call('get_latest_submission', {})).isError,true);
    const review = '原题\n自由作答，没有关联题干。\n\n请写下要证明的命题。\n\n功能测试结果\n答卷提交\n原图读取\n解析同步';
    const result = await inThread('save_review', {submission_id:second,review},'quiet');
    assert.deepEqual(result.content, []);
    assert.equal(result.structuredContent.saved,true);
    const status = (await call('board_status',{session_id,receiver:true})).structuredContent;
    assert.equal(status.review.text,'请写下要证明的命题。');
    assert.equal(sqlite.prepare('SELECT review_text FROM answer_sheets WHERE submission_id=?').get(second).review_text,review);
  });
  await t.test('launch selection preserves the question and routes each submission in the selected mode', async () => {
    const {session_id} = (await inThread('open_solo_inline_board', {}, 'switch')).structuredContent;
    const question = '解方程 2x + 3 = 9';
    await call('publish_question', { session_id, question });
    const original = (await call('board_status', {session_id})).structuredContent.exercise;
    for (const mode of ['split', 'solo']) {
      const selected = (await call('set_practice_mode', {session_id, mode})).structuredContent;
      assert.deepEqual(selected.session, {id:session_id, mode});
      const board = (await call('board_status', {session_id})).structuredContent;
      assert.equal(board.exercise.id, original.id);
      assert.equal(board.exercise.question, question);
      const submission_id = crypto.randomUUID();
      const accepted = (await call('submit_sheet', {session_id, exercise_id:original.id, submission_id,
        image, mime_type:'image/png', in_chat:true})).structuredContent;
      assert.equal(accepted.review_channel, 'chat');
      assert.equal(Boolean(accepted.sync), mode === 'split');
      const claimed = await inThread('claim_review', {session_id, submission_id, device:'desktop'}, 'switch');
      assert.equal(claimed.structuredContent.send, mode === 'split');
    }
  });
  await t.test('solo reopens real questions in the same conversation and keeps test data separate', async () => {
    const first = (await inThread('open_solo_board', {}, 'live')).structuredContent;
    assert.equal(first.session_id, first.bound_session);
    assert.equal((await call('board_status', {session_id:first.session_id})).structuredContent.exercise, null);
    const question = '求导 f(x) = x²';
    await call('publish_question', { session_id:first.session_id, question });
    const card = (await inThread('open_solo_inline_board', {}, 'live')).structuredContent;
    assert.equal(first.bound_session, card.bound_session);
    assert.equal((await call('board_status', {session_id:card.bound_session})).structuredContent.exercise.question, question);
    assert.equal((await inThread('open_solo_inline_board', {session_id:card.bound_session}, 'other')).isError, true);
    const again = (await inThread('open_solo_board', {}, 'live')).structuredContent;
    assert.equal(first.bound_session, again.bound_session);
    assert.equal((await call('board_status', {session_id:again.bound_session})).structuredContent.exercise.question, question);
    const trial = (await call('ipad_test_b', {})).structuredContent;
    assert.equal((await call('open_solo_board', {session_id:trial.bound_session})).isError,true);
    await call('set_practice_mode', {session_id:first.session_id,mode:'split'});
    const independent = (await inThread('open_solo_board', {}, 'live')).structuredContent;
    assert.notEqual(independent.bound_session, first.bound_session);
    assert.equal((await call('board_status', {session_id:first.session_id})).structuredContent.session.mode,'split');
  });
  const { session_id } = (await call('begin_practice')).structuredContent;
  const question = '解方程 2x + 3 = 9，并写出每一步。';
  const { exercise_id, auto_review, board_url } = (await call('publish_question', { session_id, question })).structuredContent;
  assert.equal(board_url, undefined);
  assert.equal(auto_review, false);
  const beforeSubscription = (await call('board_status', { ready: true })).structuredContent;
  assert.equal(beforeSubscription.connected, false);
  assert.equal(beforeSubscription.exercise.question, question);
  await call('board_status', { ready: true, presentation: 'inline' });
  await call('board_status', { inputProbe: 'pen', presentation: 'inline' });
  const subscription = { name: 'answer.submitted', arguments: { session_id }, delivery: { mode: 'webhook', url: callback, secret } };
  assert.equal((await rpc('events/subscribe', subscription, 'another-account')).error.code, -32602);
  assert.equal((await rpc('events/subscribe', { ...subscription, delivery: { ...subscription.delivery, url: 'https://127.0.0.1/events' } })).error.code, -32015);
  assert.ok((await rpc('events/subscribe', subscription)).result.id);
  assert.equal((await rpc('events/subscribe', { ...subscription, delivery: { ...subscription.delivery, url: callback + '-different-chat' } })).error.code, -32602);

  const second = (await call('publish_question', { session_id, question: '下一题' })).structuredContent;
  assert.notEqual(second.exercise_id, exercise_id);
  assert.equal((await call('board_status')).structuredContent.exercise.question, '下一题');
  assert.deepEqual((await call('reopen_worksheet', {exercise_id})).structuredContent.questions, [question]);
  assert.equal((await call('board_status', {}, 'another-account')).structuredContent.exercise, null);

  const draft = { exercise_id, submission_id: crypto.randomUUID(), image, mime_type: 'image/png' };
  assert.equal((await call('submit_answer', draft, 'another-account')).isError, true);
  assert.ok((await call('submit_answer', draft)).structuredContent.accepted);
  await drain();
  assert.ok((await call('submit_answer', draft)).structuredContent.accepted);
  await drain();
  assert.equal(callbacks.length, 1);
  assert.deepEqual(callbacks[0].data, { session_id, exercise_id });
  assert.equal(sqlite.prepare('SELECT delivered FROM exercises WHERE id=?').get(exercise_id).delivered > 0, true);
  assert.equal((await call('get_submission', { exercise_id }, 'another-account')).isError, true);
  assert.deepEqual((await call('get_submission', { exercise_id })).content[1], { type: 'image', data: image, mimeType: 'image/png' });
  assert.equal((await call('publish_question', { session_id, question: '下一题' })).structuredContent.auto_review, true);
  const ordinarySession = (await call('begin_practice')).structuredContent.session_id;
  const manual = (await call('publish_question', { session_id: ordinarySession, question: '普通对话的练习' })).structuredContent;
  const saved = await call('submit_answer', { ...draft, exercise_id: manual.exercise_id, submission_id: crypto.randomUUID() });
  assert.deepEqual(saved.structuredContent, { accepted: true, delivered: false, autoReview: false });
  const submitted = (await call('board_status')).structuredContent;
  assert.equal(submitted.connected, false);
  assert.equal(submitted.exercise.submitted, true);
  assert.equal((await call('get_latest_submission', { session_id: ordinarySession })).content[1].data, image);
  assert.equal((await call('get_latest_submission', { session_id: ordinarySession }, 'another-account')).isError, true);
  const soloSession = (await call('begin_practice')).structuredContent.bound_session;
  assert.equal((await call('board_status', { session_id: soloSession })).structuredContent.session.mode, null);
  assert.equal((await call('set_practice_mode', { session_id: soloSession, mode: 'solo' }, 'another-account')).isError, true);
  assert.equal((await call('set_practice_mode', { session_id: soloSession, mode: 'solo' })).structuredContent.session.mode, 'solo');
  const scratch = { session_id: soloSession, submission_id: crypto.randomUUID(), in_chat: true, image, mime_type: 'image/png' };
  const a = await call('submit_sheet', scratch);
  const inChatAnswer = await call('get_submission',{submission_id:scratch.submission_id});
  assert.deepEqual(inChatAnswer.content, [{type:'image',data:image,mimeType:'image/png'}]);
  assert.deepEqual(inChatAnswer.structuredContent, {submission_id:scratch.submission_id,has_question:false,save_review:false});
  assert.deepEqual(a.structuredContent, { accepted: true, submission_id: scratch.submission_id, review_channel: 'chat' });
  assert.deepEqual((await call('submit_sheet', scratch)).structuredContent, a.structuredContent);
  assert.equal((await call('get_submission', { submission_id: scratch.submission_id })).content[0].data, image);
  assert.equal((await call('get_submission', { submission_id: scratch.submission_id }, 'another-account')).isError, true);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS total FROM answer_sheets WHERE session_id=?').get(soloSession).total, 1);
  assert.equal((await call('set_practice_mode', { session_id, mode: 'split' })).structuredContent.session.mode, 'split');
  const newest = (await call('board_status', { session_id })).structuredContent.exercise;
  const splitSheet = { ...scratch, session_id, exercise_id: newest.id, submission_id: crypto.randomUUID() };
  assert.equal((await call('open_fullscreen_board', { session_id })).structuredContent.bound_session, session_id);
  assert.equal((await call('open_fullscreen_board', { session_id }, 'another-account')).isError, true);
  assert.equal((await call('open_fullscreen_board', {})).isError, true);
  assert.equal((await call('open_inline_board', { session_id })).structuredContent.bound_session, session_id);
  assert.equal((await call('submit_sheet', splitSheet)).structuredContent.review_channel, 'chat');
  const claim = (submission_id, device, owner) => call('claim_review', {session_id, submission_id, device}, owner)
    .then(r => r.structuredContent.send);
  assert.equal((await call('board_status', {session_id})).structuredContent.review.pending, true, 'server infers split without optional sync flag');
  sqlite.prepare('UPDATE answer_sheets SET next_attempt=0 WHERE submission_id=?').run(splitSheet.submission_id);
  const historical = (await call('board_status', {session_id, receiver:true})).structuredContent.review;
  assert.equal(historical.question, newest.question, 'recover original even after old client submission');
  assert.equal(await claim(splitSheet.submission_id, 'desktop'), false, 'never replay old submissions');
  const synced = { ...splitSheet, sync: true, submission_id: crypto.randomUUID() };
  const savedSync = await call('submit_sheet', synced);
  assert.equal(savedSync.structuredContent.sync, true);
  assert.equal((await call('board_status', {session_id})).structuredContent.review.pending, true);
  const receiver = (await call('board_status', {session_id, receiver: true})).structuredContent;
  assert.equal(receiver.exercise, undefined);
  assert.equal(receiver.review.id, synced.submission_id);
  assert.equal(receiver.review.pending, false, 'prefer the new question over the earlier launcher');
  assert.equal((await call('board_status',{session_id,receiver:true,exercise_id:newest.id})).structuredContent.review.pending,true);
  assert.equal((await call('board_status', {session_id, receiver: true}, 'other')).structuredContent.review, null);
  assert.equal(await claim(synced.submission_id, 'desktop', 'other'), false);
  const attempts = await Promise.all(['desktop','desktop','writer'].map(device => claim(synced.submission_id, device)));
  assert.deepEqual(attempts, [true, false, false]);
  assert.equal((await call('submit_sheet', synced)).structuredContent.sync, true);
  assert.equal(await claim(synced.submission_id, 'writer'), false);
  assert.equal((await call('get_submission', { submission_id: synced.submission_id })).content[1].data, image);
  await drain();
  assert.equal((await call('board_status', {session_id})).structuredContent.review.opened, true);
  const graded = await call('get_submission',{submission_id:synced.submission_id});
  assert.deepEqual(graded.structuredContent,{submission_id:synced.submission_id,has_question:true,save_review:true});
  assert.equal(graded.content[0].text,newest.question);
  assert.equal(graded.content.length,2);
  const update = {submission_id:synced.submission_id, review:'第一步正确，请继续。'};
  assert.equal((await call('save_review',update,'other')).isError,true);
  assert.equal((await call('save_review',update)).isError,undefined);
  assert.equal((await call('save_review',update)).isError,undefined);
  assert.equal((await call('save_review',{...update,review:'其他内容'})).isError,true);
  const display = (await call('board_status', {session_id,receiver:true,exercise_id:newest.id})).structuredContent.review;
  assert.equal(display.sender,'desktop');
  assert.equal(display.text,update.review);
  assert.equal(display.question,newest.question);
  const late = crypto.randomUUID();
  await call('submit_sheet', {...synced, submission_id: late});
  sqlite.prepare('UPDATE answer_sheets SET next_attempt=1 WHERE submission_id=?').run(late);
  assert.equal(await claim(late,'desktop'), false);
  assert.equal(await claim(late,'writer'), true);
  assert.equal(await claim(late,'writer'), false);
  assert.equal((await call('board_status',{session_id})).structuredContent.review.sender,'writer');
  assert.equal((await call('save_review',{submission_id:late, review:'未读取'})).isError,true);
  const eventSheet = { ...splitSheet, submission_id: crypto.randomUUID(), in_chat: false };
  assert.equal((await call('submit_sheet', eventSheet)).structuredContent.review_channel, 'event');
  assert.equal((await call('publish_question', { session_id, question: '交卷后继续出题' })).structuredContent.question, '交卷后继续出题');
  const beforeSwitch = (await call('board_status', { session_id })).structuredContent;
  assert.equal(beforeSwitch.exercise.question, '交卷后继续出题');
  assert.equal(beforeSwitch.session.mode, 'split');

  await t.test('iPad A/B/C open isolated cards while an active split session stays intact', async () => {
    const latest = (await call('board_status', {})).structuredContent;
    const seen = new Set();
    for (const key of ['a', 'b', 'c']) {
      const name = 'ipad_test_' + key;
      const descriptor = registered.tools.find(tool => tool.name === name);
      assert.deepEqual(Object.keys(descriptor.inputSchema.properties), ['first_message_language']);
      assert.equal(descriptor._meta['openai/ui']?.entrypoints?.[0].type, key === 'b' ? 'global' : undefined);
      if (key === 'c') assert.equal(descriptor._meta.ui.resourceUri, soloCards[0]);
      for (const uri of [descriptor._meta.ui.resourceUri, descriptor._meta['openai/outputTemplate']]) {
        const page = (await rpc('resources/read', {uri})).result.contents[0];
        const mode = key === 'b' ? 'fullscreen' : 'inline';
        assert.ok(page.text.includes('data-presentation="' + mode + '"'));
        assert.doesNotThrow(() => new Function(page.text.match(/<script>([\s\S]+)<\/script>/)[1]));
        if (key !== 'c') {
          assert.deepEqual(page._meta['openai/ui'].availableDisplayModes, [mode]);
          assert.match(page.text, /version: '0\.2\.0'/);
          assert.match(page.text, /if \(!boundSession\)/);
          assert.doesNotMatch(page.text, /id="expand"|ui\/request-display-mode/);
        }
      }
      const entry = (await call(name, {})).structuredContent;
      const id = entry.bound_session;
      assert.notEqual(id, session_id);
      assert.equal(seen.has(id), false);
      seen.add(id);
      const board = (await call('board_status', {session_id:id})).structuredContent;
      assert.deepEqual(board.session, {id, mode:'solo'});
      assert.ok(board.exercise.question.startsWith('测试 ' + key.toUpperCase()));
      assert.equal((await call('board_status', {session_id:id}, 'other')).structuredContent.session, null);
      const saved = await call('submit_sheet', {session_id:id, exercise_id:board.exercise.id,
        submission_id:crypto.randomUUID(), image, mime_type:'image/png', in_chat:key !== 'b'});
      assert.equal(saved.structuredContent.review_channel, key === 'b' ? 'manual' : 'chat');
      assert.equal(saved.structuredContent.sync, undefined);
    }
    const active = (await call('board_status', {session_id})).structuredContent;
    assert.deepEqual(active.session, beforeSwitch.session);
    assert.deepEqual(active.exercise, beforeSwitch.exercise);
    assert.equal(active.review.id, beforeSwitch.review.id);
    assert.deepEqual((await call('board_status', {})).structuredContent.session, latest.session);
    await call('ipad_test_b', {}, 'tests-only');
    assert.equal((await call('board_status', {}, 'tests-only')).structuredContent.session, null);
  });

  const previous = (await call('board_status',{session_id,receiver:true,exercise_id:newest.id})).structuredContent.review;
  assert.equal(previous.question,newest.question);
  assert.equal((await call('board_status',{session_id,receiver:true,exercise_id:beforeSwitch.exercise.id})).structuredContent.review,null);
  assert.equal((await call('set_practice_mode', { session_id, mode: 'solo' })).structuredContent.session.mode, 'solo');
  const afterSwitch = (await call('board_status', { session_id })).structuredContent;
  assert.deepEqual(afterSwitch.exercise, beforeSwitch.exercise);
  assert.deepEqual(afterSwitch.session, { id: session_id, mode: 'solo' });
  assert.equal((await call('get_submission', { submission_id: splitSheet.submission_id })).content[1].data, image);
  await drain();
  assert.equal(callbacks.length, 2);
  assert.equal(callbacks[1].data.submission_id, eventSheet.submission_id);
  assert.equal(sqlite.prepare("SELECT calls FROM board_diagnostics WHERE stage='board_ready'").get().calls, 1);
  assert.equal(sqlite.prepare("SELECT calls FROM board_diagnostics WHERE stage='board_v6_ready_inline'").get().calls, 1);
  assert.equal(sqlite.prepare("SELECT calls FROM board_diagnostics WHERE stage='board_v6_input_inline_pen'").get().calls, 1);
});
