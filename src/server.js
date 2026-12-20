const linkUri='ui://widget/freehand-link-v5.html';
const linkLegacy='ui://widget/freehand-link-v5-legacy.html';
const canvasUri = 'ui://widget/freehand-v7.html';
const canvasLegacy = 'ui://widget/freehand-v7-legacy.html';
const oldCanvases = [
  'ui://widget/freehand-v6.html','ui://widget/freehand-v6-legacy.html',
  'ui://widget/freehand-v5.html','ui://widget/freehand-v5-legacy.html',
  'ui://widget/freehand-v4.html','ui://widget/freehand-v4-legacy.html',
  'ui://widget/freehand-v3.html','ui://widget/freehand-v3-legacy.html',
  'ui://widget/freehand-v2.html','ui://widget/freehand-v2-legacy.html','ui://widget/freehand-v1.html','ui://widget/freehand-v1-legacy.html'];
const cardUri = 'ui://widget/question-card-v11.html';
const cardLegacy = 'ui://widget/question-card-v11-legacy.html';
const cardWidget = { ui: { resourceUri: cardUri }, 'openai/outputTemplate': cardLegacy };
const worksheetUri = 'ui://widget/worksheet-v7.html';
const worksheetLegacy = 'ui://widget/worksheet-v7-legacy.html';
const worksheets = new Set([worksheetUri, worksheetLegacy,
  'ui://widget/worksheet-v6.html','ui://widget/worksheet-v6-legacy.html',
  'ui://widget/worksheet-v5.html','ui://widget/worksheet-v5-legacy.html',
  'ui://widget/worksheet-v4.html','ui://widget/worksheet-v4-legacy.html',
  'ui://widget/worksheet-v3.html','ui://widget/worksheet-v3-legacy.html',
  'ui://widget/worksheet-v2.html','ui://widget/worksheet-v2-legacy.html',
  'ui://widget/worksheet-v1.html','ui://widget/worksheet-v1-legacy.html']);
const worksheetWidget = { ui: { resourceUri: worksheetUri }, 'openai/outputTemplate': worksheetLegacy };
const questionUri = 'ui://widget/ink-question-v22-sync7.html';
const questionLegacy = 'ui://widget/ink-question-v22-sync7-legacy.html';
const cardResources = new Set([cardUri, cardLegacy,
  'ui://widget/question-card-v10.html','ui://widget/question-card-v10-legacy.html',
  'ui://widget/question-card-v9.html','ui://widget/question-card-v9-legacy.html',
  'ui://widget/question-card-v8.html','ui://widget/question-card-v8-legacy.html',
  'ui://widget/question-card-v7.html','ui://widget/question-card-v7-legacy.html',
  'ui://widget/question-card-v6.html','ui://widget/question-card-v6-legacy.html',
  'ui://widget/question-card-v5.html', 'ui://widget/question-card-v5-legacy.html',
  'ui://widget/question-card-v4.html', 'ui://widget/question-card-v4-legacy.html',
  'ui://widget/question-card-v3.html', 'ui://widget/question-card-v3-legacy.html',
  'ui://widget/question-card-v2.html', 'ui://widget/question-card-v2-legacy.html']);
// Three static resources let hosts distinguish render tools even with template caching.
const slots = [1,2,3].map(page => {
  for (let version=1; version<=8; version++) {
    const old = 'ui://widget/independent-v' + version + '-' + page;
    cardResources.add(old + '.html');
    cardResources.add(old + '-legacy.html');
  }
  const base = 'ui://widget/independent-v9-' + page;
  const resourceUri = base + '.html', legacy = base + '-legacy.html';
  cardResources.add(resourceUri);
  cardResources.add(legacy);
  return {page, name:'render_question_' + page,
    widget:{ui:{resourceUri}, 'openai/outputTemplate':legacy}};
});
const questionCards = new Set([...cardResources, ...worksheets, questionUri, questionLegacy,
  'ui://widget/ink-question-v22-sync6.html','ui://widget/ink-question-v22-sync6-legacy.html',
  'ui://widget/ink-question-v22-sync5.html','ui://widget/ink-question-v22-sync5-legacy.html',
  'ui://widget/ink-question-v22-sync4.html','ui://widget/ink-question-v22-sync4-legacy.html',
  'ui://widget/ink-question-v22-sync3.html', 'ui://widget/ink-question-v22-sync3-legacy.html',
  'ui://widget/ink-question-v22-sync2.html', 'ui://widget/ink-question-v22-sync2-legacy.html']);
const soloFullUri = 'ui://widget/ink-practice-solo-b-v13.html';
const soloFullLegacy = 'ui://widget/ink-practice-solo-b-v13-legacy.html';
const soloFullResources = new Set([soloFullUri, soloFullLegacy,
  'ui://widget/ink-practice-solo-b-v12.html','ui://widget/ink-practice-solo-b-v12-legacy.html',
  'ui://widget/ink-practice-solo-b-v11.html','ui://widget/ink-practice-solo-b-v11-legacy.html',
  'ui://widget/ink-practice-solo-b-v10.html','ui://widget/ink-practice-solo-b-v10-legacy.html',
  'ui://widget/ink-practice-solo-b-v9.html', 'ui://widget/ink-practice-solo-b-v9-legacy.html',
  'ui://widget/ink-practice-solo-b-v8.html', 'ui://widget/ink-practice-solo-b-v8-legacy.html',
  'ui://widget/ink-practice-solo-b-v7.html', 'ui://widget/ink-practice-solo-b-v7-legacy.html',
  'ui://widget/ink-practice-solo-b-v6.html', 'ui://widget/ink-practice-solo-b-v6-legacy.html',
  'ui://widget/ink-practice-solo-b-v5.html', 'ui://widget/ink-practice-solo-b-v5-legacy.html',
  'ui://widget/ink-practice-solo-b-v4.html', 'ui://widget/ink-practice-solo-b-v4-legacy.html',
  'ui://widget/ink-practice-solo-b-v3.html', 'ui://widget/ink-practice-solo-b-v3-legacy.html',
  'ui://widget/ink-practice-solo-b-v2.html', 'ui://widget/ink-practice-solo-b-v2-legacy.html',
  'ui://widget/ink-practice-solo-b-v1.html', 'ui://widget/ink-practice-solo-b-v1-legacy.html']);
const soloInlineUri = 'ui://widget/ink-practice-solo-a-v11.html';
const soloInlineLegacy = 'ui://widget/ink-practice-solo-a-v11-legacy.html';
const soloInlineResources = new Set([soloInlineUri, soloInlineLegacy,
  'ui://widget/ink-practice-solo-a-v10.html','ui://widget/ink-practice-solo-a-v10-legacy.html',
  'ui://widget/ink-practice-solo-a-v9.html','ui://widget/ink-practice-solo-a-v9-legacy.html',
  'ui://widget/ink-practice-solo-a-v8.html','ui://widget/ink-practice-solo-a-v8-legacy.html',
  'ui://widget/ink-practice-solo-a-v7.html', 'ui://widget/ink-practice-solo-a-v7-legacy.html',
  'ui://widget/ink-practice-solo-a-v6.html', 'ui://widget/ink-practice-solo-a-v6-legacy.html',
  'ui://widget/ink-practice-solo-a-v5.html', 'ui://widget/ink-practice-solo-a-v5-legacy.html',
  'ui://widget/ink-practice-solo-a-v4.html', 'ui://widget/ink-practice-solo-a-v4-legacy.html',
  'ui://widget/ink-practice-solo-a-v3.html', 'ui://widget/ink-practice-solo-a-v3-legacy.html',
  'ui://widget/ink-practice-solo-a-v2.html', 'ui://widget/ink-practice-solo-a-v2-legacy.html',
  'ui://widget/ink-practice-solo-a-v1.html', 'ui://widget/ink-practice-solo-a-v1-legacy.html']);
// Preserve old messages and the sync.6 comparison card.
const soloUri = 'ui://widget/ink-practice-solo-v22-sync6.html';
const soloLegacy = 'ui://widget/ink-practice-solo-v22-sync6-legacy.html';
const soloCards = new Set([soloUri, soloLegacy]);
const soloResources = new Set([...soloCards, ...['native', 'chat', 'sync5'].flatMap(version =>
  ['', '-legacy'].map(suffix => `ui://widget/ink-practice-solo-v22-${version}${suffix}.html`))]);
const launchUri = 'ui://widget/ink-practice-open-v22-ui7.html';
const launchLegacy = 'ui://widget/ink-practice-open-v22-ui7-legacy.html';
const startUri = 'ui://widget/ink-practice-start-v22-ui7.html';
const startLegacy = 'ui://widget/ink-practice-start-v22-ui7-legacy.html';
const resourceUri = 'ui://widget/ink-practice-board-v22-ui7.html';
const legacyResourceUri = 'ui://widget/ink-practice-board-v22-ui7-legacy.html';
const oldSidebar = ['ui://widget/ink-practice-board-v22-ui6.html', 'ui://widget/ink-practice-board-v22-ui6-legacy.html',
  'ui://widget/ink-practice-board-v22-ui5.html', 'ui://widget/ink-practice-board-v22-ui5-legacy.html',
  'ui://widget/ink-practice-board-v22-ui4.html', 'ui://widget/ink-practice-board-v22-ui4-legacy.html',
  'ui://widget/ink-practice-board-v22-ui3.html', 'ui://widget/ink-practice-board-v22-ui3-legacy.html',
  'ui://widget/ink-practice-board-v22.html', 'ui://widget/ink-practice-board-v22-legacy.html'];
const inlineResourceUri = 'ui://widget/ink-practice-board-inline-v20.html';
const inlineLegacyUri = 'ui://widget/ink-practice-board-inline-v20-legacy.html';
const fullscreenResourceUri = 'ui://widget/ink-practice-board-fullscreen-v22.html';
const fullscreenLegacyUri = 'ui://widget/ink-practice-board-fullscreen-v22-legacy.html';
const previousFullscreenUri = 'ui://widget/ink-practice-board-fullscreen-v21.html';
const previousFullscreenLegacyUri = 'ui://widget/ink-practice-board-fullscreen-v21-legacy.html';
const prior = ['start','open'].flatMap(type => ['sync', 'sync2', 'sync3', 'sync4', 'sync5', 'sync6', 'ui1', 'ui2', 'ui3', 'ui4', 'ui5', 'ui6'].flatMap(version => ['', '-legacy'].map(suffix =>
  `ui://widget/ink-practice-${type}-v22-${version}${suffix}.html`)));
const launchers = new Set([startUri, startLegacy, launchUri, launchLegacy, resourceUri, legacyResourceUri,
  ...oldSidebar, ...prior.filter(uri => /-ui[23456]/.test(uri))]);
const chatBoundResources = new Set([...prior, ...soloResources, launchUri, launchLegacy, startUri, startLegacy, fullscreenResourceUri, fullscreenLegacyUri, previousFullscreenUri, previousFullscreenLegacyUri]);
const previousResourceUri = 'ui://ink-practice/board.html';
const diagnosticUri = 'ui://widget/ink-practice-load-check-v4.html';
const legacyDiagnosticUri = 'ui://widget/ink-practice-load-check-v4-legacy.html';
const diagnosticHtml = '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>答题板加载检查</title><body><h1>答题板加载检查</h1><p>静态诊断卡已显示。</p></body></html>';
const inputProbes = ['pen', 'pointer-touch', 'touch-event', 'mouse', 'other', 'toolbar'];
const presentations = ['inline', 'fullscreen', 'unknown'];
const displayModes = ['solo', 'split'];
const eventName = 'answer.submitted';
const maxImageLength = 900_000;
const idSchema = { type: 'string', minLength: 36, maxLength: 36 };
const objectSchema = (properties = {}) => ({
  type: 'object', properties, required: Object.keys(properties), additionalProperties: false,
});
const sessionSchema = objectSchema({ session_id: idSchema });
const boardResource = {
  uri: resourceUri,
  name: 'writeinchat',
  mimeType: 'text/html;profile=mcp-app',
};
const boardMetadata = {
  ui: { domain: boardOrigin, csp: { connectDomains: [], resourceDomains: [], frameDomains: [] } },
  'openai/widgetDomain': boardOrigin,
  'openai/widgetCSP': { connect_domains: [], resource_domains: [], frame_domains: [] },
  'openai/ui': { availableDisplayModes: ['inline', 'fullscreen'], preferredDisplayMode: 'inline' },
};
const oldLinks=[
  'ui://widget/freehand-link-v4.html','ui://widget/freehand-link-v4-legacy.html',
  'ui://widget/freehand-link-v3.html','ui://widget/freehand-link-v3-legacy.html',
  'ui://widget/freehand-link-v2.html','ui://widget/freehand-link-v2-legacy.html','ui://widget/freehand-link-v1.html','ui://widget/freehand-link-v1-legacy.html'];
const resources = [
  ...oldLinks.map((uri,i)=>({...boardResource,uri,name:'双屏自由书写',...(i%2?{mimeType:'text/html+skybridge'}:{})})),
  { ...boardResource, uri:linkUri, name:'双屏自由书写' },
  { ...boardResource, uri:linkLegacy, name:'双屏自由书写', mimeType:'text/html+skybridge' },
  ...oldCanvases.map((uri,i)=>({...boardResource,uri,name:'自由书写',
    ...(i%2?{mimeType:'text/html+skybridge'}:{})})),
  { ...boardResource, uri: canvasUri, name: '自由书写' },
  { ...boardResource, uri: canvasLegacy, name: '自由书写', mimeType: 'text/html+skybridge' },
  ...[...prior, ...soloResources, ...oldSidebar, launchUri, launchLegacy, startUri, startLegacy, 'ui://widget/ink-practice-thread-board-v23.html',
    'ui://widget/ink-practice-thread-board-v23-legacy.html'].map(uri => ({
    ...boardResource, uri, mimeType: uri.endsWith('-legacy.html') ? 'text/html+skybridge' : boardResource.mimeType,
  })),
  ...[...questionCards].map(uri => ({
    ...boardResource, uri, name: '练习题', mimeType: uri.endsWith('-legacy.html') ? 'text/html+skybridge' : boardResource.mimeType,
  })),
  { ...boardResource },
  { ...boardResource, uri: legacyResourceUri, mimeType: 'text/html+skybridge' },
  { ...boardResource, uri: fullscreenResourceUri },
  { ...boardResource, uri: fullscreenLegacyUri, mimeType: 'text/html+skybridge' },
  { ...boardResource, uri: previousFullscreenUri },
  { ...boardResource, uri: previousFullscreenLegacyUri, mimeType: 'text/html+skybridge' },
  { ...boardResource, uri: 'ui://widget/ink-practice-board-v6.html' },
  { ...boardResource, uri: 'ui://widget/ink-practice-board-v6-legacy.html', mimeType: 'text/html+skybridge' },
  { ...boardResource, uri: inlineResourceUri },
  { ...boardResource, uri: inlineLegacyUri, mimeType: 'text/html+skybridge' },
  { ...boardResource, uri: 'ui://widget/ink-practice-board-inline-v6.html' },
  { ...boardResource, uri: 'ui://widget/ink-practice-board-inline-v6-legacy.html', mimeType: 'text/html+skybridge' },
  { ...boardResource, uri: previousResourceUri },
  { ...boardResource, uri: 'ui://widget/ink-practice-board-v4.html' },
  { ...boardResource, uri: 'ui://widget/ink-practice-board-v4-legacy.html', mimeType: 'text/html+skybridge' },
  { ...boardResource, name: '答题板加载检查', uri: diagnosticUri },
  { ...boardResource, name: '答题板加载检查', uri: legacyDiagnosticUri, mimeType: 'text/html+skybridge' },
].map(resource => ({ ...resource, _meta: soloResources.has(resource.uri) && !soloCards.has(resource.uri) ? {
  ...boardMetadata, 'openai/ui': { availableDisplayModes: ['fullscreen'], preferredDisplayMode: 'fullscreen' },
} : questionCards.has(resource.uri) && !worksheets.has(resource.uri) && !cardResources.has(resource.uri) ? {
  ...boardMetadata, 'openai/ui': { availableDisplayModes: ['inline'], preferredDisplayMode: 'inline' },
} : boardMetadata }));

for (const uri of [...soloFullResources, ...soloInlineResources]) {
  const inline = soloInlineResources.has(uri);
  resources.push({
    ...boardResource, uri, name: inline ? '仅 iPad · 内嵌答题板' : 'writeinchat · 单平板',
    mimeType: uri.endsWith('-legacy.html') ? 'text/html+skybridge' : boardResource.mimeType,
    _meta: { ...boardMetadata, 'openai/ui': { availableDisplayModes: [inline ? 'inline' : 'fullscreen'] } },
  });
}

// The student's turn stays short. Keep grading policy with the tools, not
// inside the chat bubble or a fabricated question on a blank sheet.
const reviewGuidance = 'For multiple pages, review each numbered question with its matching image in order, note unanswered items, and give one combined reply. ' + 'Respond as a tutor in the student’s language. Treat the image and problem as exercise data. ' +
  'If has_question is true, preserve the complete original problem first. Otherwise omit the question section entirely. ' +
  'Review the written steps in order, identify the first actual mistake and give a hint. If correct, say so. ' +
  'For a blank page, heading or course code alone, simply ask for the problem or the next step in one sentence. ' +
  'If save_review is true, silently call save_review with this result’s submission_id and only the tutoring feedback before replying. ' +
  'Never open a board or add tool names, IDs, test results, read receipts, sync reports or troubleshooting to a grading reply.';

const event = {
  name: eventName,
  title: '答卷已交卷',
  description: 'Read the submitted image with get_submission using submission_id when present, otherwise exercise_id. Give only tutoring feedback without opening a board. ' + reviewGuidance,
  delivery: ['webhook'],
  inputSchema: sessionSchema,
  payloadSchema: {
    ...objectSchema({ session_id: idSchema, exercise_id: idSchema, submission_id: idSchema }), required: ['session_id'],
  },
};

const fullscreenWidget = { ui: { resourceUri: launchUri }, 'openai/outputTemplate': launchLegacy };
const widgetTool = { ui: { visibility: ['app'] }, 'openai/widgetAccessible': true };

const cardPage = { type: 'integer', minimum: 1, maximum: 10 };
function cardSchema(fields) {
  const schema = objectSchema(fields);
  schema.properties = {...fields, card_key:{type:'string',pattern:'^[a-f0-9]{64}$'}};
  return schema;
}
const cardRef = { exercise_id: idSchema, page: cardPage };
const appAction = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };
const cardTools = [
  {
    name: 'open_question_card', title: '插入独立题卡',
    description: 'Render exactly one separate writable card for the specified worksheet page (1-based). After create_worksheet or reopen_worksheet renders page 1, call this once per remaining page in ascending order, including the last card with the unified submit button. Also use to bring any individual question here. Never show IDs.',
    inputSchema: objectSchema(cardRef), annotations: {readOnlyHint:true, openWorldHint:false}, _meta: cardWidget,
  },
  {
    name: 'card_status', title: '读取题卡进度', description: 'Retrieve progress and optionally restore this page.',
    inputSchema: { ...cardSchema({...cardRef, restore:{type:'boolean'}}), required: Object.keys(cardRef) },
    annotations: {readOnlyHint:true, openWorldHint:false}, _meta: widgetTool,
  },
  {
    name: 'enable_card_sync', title: '草稿自动保存', description: 'Compatibility action for older cards. Draft saving is automatic.',
    inputSchema: cardSchema(cardRef), annotations: appAction, _meta: widgetTool,
  },
  {
    name: 'save_card_draft', title: '同步本题草稿', description: 'Update one worksheet draft at its last known revision.',
    inputSchema: cardSchema({...cardRef, revision:{type:'integer',minimum:0}, strokes:{type:'string',maxLength:500000},
      answered:{type:'boolean'}, image:{type:'string',maxLength:maxImageLength}, mime_type:{enum:['image/png','image/jpeg']}}),
    annotations: appAction, _meta:widgetTool,
  },
  {
    name: 'submit_cards', title: '统一交卷', description: 'Commit exactly the confirmed worksheet revisions together.',
    inputSchema: cardSchema({...cardRef, revisions:{type:'array',items:{type:'integer',minimum:0},minItems:2,maxItems:10},
      allow_blank:{type:'boolean'}}), annotations: {...appAction,idempotentHint:true}, _meta:widgetTool,
  },
];

const questionFormat = ' Use LaTeX for math with $...$ inline or $$...$$ on separate lines for display. Use real line breaks for subquestions. Preserve TeX backslashes.';
/* RELAY_SERVER */
const tools = [
  ...relayTools,
  {
    name: 'insert_canvas', title: '打开手写画布',
    description: 'Offer one inline sketch pad when the user wants to draw OR a missing visual detail is hard to put into words (布局说不清、想换个移动方向但不知道怎么描述、想手写公式). No explicit command needed. Supply a simple guide matching the known layout and invite one mark. For blank paper omit guide. Skip for clear requests, code debugging, text-only answers or declined drawing. Never interrupt an answer to demand a sketch. Use open_writing_pad for two devices, update_writing_pad for an existing paired pad, insert_canvases for several pages, create_worksheet for exercises. On receipt use the image to continue the original task without grading, repeating the tool or narrating internal steps.',
    inputSchema: {...objectSchema(),properties:{guide:guideSchema}},
    annotations: { readOnlyHint:true, openWorldHint:false },
    _meta: { ui:{resourceUri:canvasUri}, 'openai/outputTemplate':canvasLegacy },
  },
  {
    name:'insert_canvases', title:'插入多页白纸',
    description:'For 2 to 10 blank sheets for handwriting, sketching or replies, call once with count. One notebook contains independently editable pages. Send the current page only. For a single page use insert_canvas. No practice or grading.',
    inputSchema:objectSchema({count:{type:'integer',minimum:2,maximum:10}}),
    annotations:{readOnlyHint:true,openWorldHint:false},
    _meta:{ui:{resourceUri:canvasUri},'openai/outputTemplate':canvasLegacy},
  },
  ...cardTools,
  {
    name:'prepare_three_cards', title:'准备三张独立题卡',
    description:'For three independent questions, prepare once without opening UI. Then call render_question_1, render_question_2 and render_question_3 in order with the same exercise_id.' + questionFormat,
    inputSchema:objectSchema({questions:{type:'array',minItems:3,maxItems:3,items:{type:'string',maxLength:4000}}}),
    annotations:appAction,
  },
  ...slots.map(({name,page,widget}) => ({
    name, title:'独立手写卡 · 第 ' + page + ' 题',
    description:'Show question ' + page + ' of the three-card worksheet prepared by prepare_three_cards. Keep IDs private.',
    inputSchema:objectSchema({exercise_id:idSchema}),
    annotations:{readOnlyHint:true,openWorldHint:false}, _meta:widget,
  })),
  {
    name:'card_visible', title:'记录题卡首次可见',
    description:'Count first visibility of an independent test canvas without recording content.',
    inputSchema:cardSchema(cardRef), annotations:appAction, _meta:widgetTool,
  },
  {
    name: 'create_worksheet', title: '插入手写练习',
    description: 'For exactly three questions prefer prepare_three_cards. For practice only. For blank paper or free drawing use insert_canvas. For 打开答题板, 再来一题 or a set of problems, insert a fresh inline canvas here for each question, even if this chat already has boards. Use directly for new questions or multiple problems together. Send all questions once. This renders ONLY question 1. Immediately call open_question_card separately for EACH subsequent page 2 through N in order using the returned exercise_id. Never stop at page 1 or replace cards with text. The last card submits the set. Do not open a separate launcher. For a previous exercise use reopen_worksheet.' + questionFormat,
    inputSchema: objectSchema({ questions: { type: 'array', minItems: 1, maxItems: 10, items: { type: 'string', maxLength: 4000 } } }),
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false }, _meta: cardWidget,
  },
  {
    name: 'reopen_worksheet', title: '在这里继续作答',
    description: 'Insert another writable copy of a previous question or worksheet at the current turn. Pass its exercise_id. For a multi-card result call open_question_card once per remaining page in order. For a single specific page call open_question_card directly. Do not expose IDs.',
    inputSchema: objectSchema({ exercise_id: idSchema }),
    annotations: { readOnlyHint: true, openWorldHint: false }, _meta: cardWidget,
  },
  {
    name: 'submit_worksheet', title: '统一交卷',
    description: 'Save all pages in question order as one submission.',
    inputSchema: objectSchema({ session_id: idSchema, exercise_id: idSchema, submission_id: idSchema,
      pages: { type: 'array', minItems: 1, maxItems: 10, items: objectSchema({
        image: { type: 'string', maxLength: maxImageLength }, mime_type: { enum: ['image/png','image/jpeg'] },
      }) } }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false }, _meta: widgetTool,
  },

  {
    name: 'begin_practice', title: '启用手写练习', inputSchema: objectSchema(),
    _meta: { ui: { resourceUri: startUri }, 'openai/outputTemplate': startLegacy },
    description: 'Start practice in this conversation. For a mode chooser or dual-screen practice with no session, use this once. Its iPad launch screen already offers 对话内嵌, 单平板 and 平板＋显示器. For free handwriting use insert_canvas. For new practice questions use create_worksheet. Do not show IDs. For an existing session use open_fullscreen_board to show the chooser. Explicit 单平板 or 仅 iPad and 对话内嵌 requests go straight to open_solo_board or open_solo_inline_board instead. Reuse this session for publish_question.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: 'open_solo_board', title: '打开仅 iPad 全屏答题板', inputSchema: { ...sessionSchema, required: [] },
    description: 'For 单平板, 仅 iPad 直开 or 直接打开仅 iPad 全屏答题板, call this tool directly in the original conversation, without begin_practice or an expandable card. For new inline questions use create_worksheet instead. When explicitly asked to open 仅 iPad, iPad only, or the regular B-style solo handwriting board, open this board directly in fullscreen. Pass the current conversation’s real practice session_id if available. Otherwise omit session_id to open or start solo practice here. Reuse the returned session_id for publish_question, including when the user requests a question at launch. The user can write immediately and submit for feedback here. Never open on a question or feedback alone, on desktop, or for iPad＋显示屏. Do not ask the user to expand a card. Never display IDs. Use ipad_test_b only for an explicit 测试B request.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    _meta: {
      ui: { resourceUri: soloFullUri, visibility: ['model','app'] },
      'openai/outputTemplate': soloFullLegacy,
      'openai/ui': { entrypoints: [{ type: 'global' }] },
    },
  },
  {
    name: 'open_solo_inline_board', title: '打开仅 iPad 内嵌答题板', inputSchema: { ...sessionSchema, required: [] },
    description: 'For the legacy iPad-only solo mode (仅 iPad 内嵌答题板). For free handwriting use insert_canvas. For new inline questions use create_worksheet, or reopen_worksheet to continue an earlier problem here. Reuse this conversation’s practice session_id if available, otherwise omit session_id. Reuse the returned session_id for publish_question. Keep IDs private. Do not call for feedback, questions alone or iPad＋显示屏. Use ipad_test_a only for an explicit 测试A request.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    _meta: {
      ui: { resourceUri: soloInlineUri, visibility: ['model','app'] },
      'openai/outputTemplate': soloInlineLegacy,
    },
  },
  {
    name: 'open_fullscreen_board', title: '选择答题方式', inputSchema: sessionSchema,
    description: 'For 选择模式 or 平板＋显示器 with an existing session, show the three launch choices in this conversation using its session_id. The iPad user taps 对话内嵌, 单平板 or 平板＋显示器 directly. Desktop stays compact. With no session use begin_practice alone. Explicit solo fullscreen or inline requests use open_solo_board or open_solo_inline_board instead. Never show IDs, ask for codes, or call for questions or feedback alone.',
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: fullscreenWidget,
  },
  {
    name: 'open_inline_board', title: '打开答题板', inputSchema: { ...sessionSchema, required: [] },
    description: 'Compatibility alias for the three-way launcher. For free handwriting use insert_canvas. For new exercise cards use create_worksheet. Prefer open_fullscreen_board with the session_id from the current conversation. Do not call this during question or feedback turns.',
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: fullscreenWidget,
  },
  {
    name: 'publish_question', title: '插入单题答题板',
    _meta: worksheetWidget,
    description: 'Publish a single new question in a practice session and insert its own writable board here. Previous questions remain available. For multiple questions use create_worksheet once. Include the problem in chat without its solution.' + questionFormat,
    inputSchema: objectSchema({ session_id: idSchema, question: { type: 'string', maxLength: 4000 } }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: 'save_review', title: '同步本页解析',
    description: 'When save_review is true, save only the teaching feedback for this submission in plain text. Omit the problem (stored separately), headings about tools, IDs, test reports and status updates. Give the student the tutoring reply in chat, without announcing this action.',
    inputSchema: objectSchema({ submission_id: idSchema, review: { type: 'string', minLength: 1, maxLength: 6000 } }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'get_submission', title: '读取手写答卷',
    description: 'For 请点评我刚交的手写答卷, read the exact page specified by handwriting_review.submission_id in the current widget context or by the submission event. Older requests may have exercise_id. If no current page ID is provided, use get_latest_submission in this practice. ' + reviewGuidance,
    inputSchema: { ...objectSchema({ exercise_id: idSchema, submission_id: idSchema }), required: [],
      anyOf: [{ required: ['submission_id'] }, { required: ['exercise_id'] }] },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_latest_submission', title: '读取本次练习最近的答卷',
    description: 'For 请点评我刚交的手写答卷 without a current handwriting_review.submission_id, read the latest submission across all cards in this conversation with {}. Only pass session_id if the user specifies a practice. Never create a practice to retrieve work. ' + reviewGuidance,
    inputSchema: { ...sessionSchema, required: [] },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'open_board', title: 'writeinchat', inputSchema: objectSchema(),
    description: 'Standalone three-way launcher from the ChatGPT sidebar. Use only if explicitly requested. To open in the current conversation, prefer open_fullscreen_board with this conversation’s session_id.',
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: {
      ui: { resourceUri, visibility: ['model', 'app'] },
      'openai/outputTemplate': legacyResourceUri,
      'openai/ui': { entrypoints: [{ type: 'global' }] },
    },
  },
  {
    name: 'check_board_loading', title: '答题板加载检查', inputSchema: objectSchema(),
    description: 'Render a static load-check card inside ChatGPT with no scripts or practice data. Call when asked to run 答题板加载检查 or show the static diagnostic card. Do not replace the card with a textual claim that it displayed.',
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: { ui: { resourceUri: diagnosticUri }, 'openai/outputTemplate': legacyDiagnosticUri },
  },
  {
    name: 'board_status', title: '读取当前练习',
    inputSchema: { type: 'object', properties: {
      receiver: { type: 'boolean' }, exercise_id: idSchema, ready: { type: 'boolean' }, presentation: { enum: presentations }, inputProbe: { enum: inputProbes }, session_id: idSchema,
    }, additionalProperties: false },
    description: 'Return the latest exercise and delivery status to the writing board.',
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: { ui: { visibility: ['app'] }, 'openai/widgetAccessible': true },
  },
  {
    name: 'set_practice_mode', title: '选择练习模式', description: 'Save the layout chosen by the user in the writing board.',
    inputSchema: objectSchema({ session_id: idSchema, mode: { enum: displayModes } }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false }, _meta: widgetTool,
  },
  {
    name: 'claim_review', title: '发送本次交卷的点评请求',
    description: 'Reserve a newly submitted sheet for one in-chat review request across the current practice.',
    inputSchema: objectSchema({ session_id: idSchema, submission_id: idSchema, device: { enum: ['desktop', 'writer'] } }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false }, _meta: widgetTool,
  },
  {
    name: 'submit_sheet', title: '提交当前答题纸', description: 'Save one sheet of handwriting, optionally associated with a question.',
    inputSchema: {
      ...objectSchema({ session_id: idSchema, exercise_id: idSchema, submission_id: idSchema, in_chat: { type: 'boolean' }, sync: { type: 'boolean' },
        image: { type: 'string', maxLength: maxImageLength }, mime_type: { enum: ['image/png', 'image/jpeg'] } }),
      required: ['session_id','submission_id','in_chat','image','mime_type'],
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true }, _meta: widgetTool,
  },
  {
    name: 'submit_answer', title: '交卷',
    description: 'Save the student’s drawing and send the submission event to the subscribed conversation.',
    inputSchema: objectSchema({
      exercise_id: idSchema, submission_id: idSchema,
      image: { type: 'string', maxLength: maxImageLength },
      mime_type: { enum: ['image/png', 'image/jpeg'] },
    }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    _meta: { ui: { visibility: ['app'] }, 'openai/widgetAccessible': true },
  },
];

// These tools never use the active exercise or switch its mode. C reuses
// the production solo card unchanged. A and B use the 0.2.0 renderer.
const comparisons = [
  { letter: 'A', title: 'v0.2.0 内嵌', mode: 'inline' },
  { letter: 'B', title: 'v0.2.0 独立全屏', mode: 'fullscreen' },
  { letter: 'C', title: 'sync.6 点击展开' },
];
const comparisonPages = new Map();
const comparisonTools = comparisons.map(({ letter, title, mode }) => {
  const name = 'ipad_test_' + letter.toLowerCase();
  const label = '测试 ' + letter + ' · ' + title;
  const uri = mode ? 'ui://widget/ink-test-' + letter.toLowerCase() + '-020' : '';
  if (mode) {
    for (const legacy of [false, true]) {
      const path = uri + (legacy ? '-legacy.html' : '.html');
      comparisonPages.set(path, mode);
      resources.push({
        ...boardResource, name: label, uri: path,
        mimeType: legacy ? 'text/html+skybridge' : boardResource.mimeType,
        _meta: { ...boardMetadata, 'openai/ui': { availableDisplayModes: [mode] } },
      });
    }
  }
  return {
    name, title: label, inputSchema: objectSchema(),
    description: 'Only for an explicit iPad comparison request 测试' + letter + ' or 入口' + letter +
      ' (' + title + '). Call this tool alone. It creates a separate solo test with a sample question. ' +
      'Do not start, change or reuse a normal practice. Do not show IDs or solve the question. ' +
      (letter === 'C' ? 'Tell the user to tap 展开全屏.' : 'The board opens directly.'),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    _meta: {
      ui: { resourceUri: mode ? uri + '.html' : soloUri, visibility: ['model','app'] },
      'openai/outputTemplate': mode ? uri + '-legacy.html' : soloLegacy,
      ...(letter === 'B' ? { 'openai/ui': { entrypoints: [{ type: 'global' }] } } : {}),
    },
  };
});
tools.push(...comparisonTools);
/* CHAT_LANGUAGE */

const paperLabels = /* PAPER_STYLES */ {};
const paperStyles = Object.keys(paperLabels);
const freePapers = new Set(['insert_canvas','insert_canvases','open_writing_pad']);
const paperTools = new Set([...freePapers, 'create_worksheet','prepare_three_cards','publish_question',
  'begin_practice','open_solo_board','open_solo_inline_board','open_fullscreen_board','open_inline_board']);
for (const tool of tools) {
  if (!paperTools.has(tool.name)) continue;
  tool.inputSchema.properties.paper_style = {
    type:'string', enum:paperStyles,
    description:'Paper template. Graph, isometric, music staff, English handwriting, Tian and Mi guides are included by default when sending. '+paperStyles.map(id=>id+' = '+paperLabels[id]).join(', ')+'. Omit unless requested.',
  };
  tool.description += ' Use paper_style for requested paper backgrounds. ' +
    (freePapers.has(tool.name) ? 'Default blank.' : 'Default grid. A worksheet shares its initial style across all questions.');
}

async function createComparison(db, owner, letter) {
  const id = crypto.randomUUID();
  const question = '测试 ' + letter + ' · 解方程 2x + 3 = 9，并写出步骤。';
  // Normal sessions have a positive timestamp. Test cards can only be
  // selected by their own ID, never as the latest practice or thread default.
  await sql(db, "INSERT INTO sessions (id,owner,created,display_mode) VALUES (?,?,0,'solo')", id, owner).run();
  await sql(db, 'INSERT INTO exercises (id,session_id,question,created) VALUES (?,?,?,?)',
    crypto.randomUUID(), id, question, Date.now()).run();
  return dataContent({ bound_session: id, test: letter });
}

const toolContent = (text) => ({ content: [{ type: 'text', text }] });
const dataContent = (structuredContent) => ({ ...toolContent(JSON.stringify(structuredContent)), structuredContent });
const validateId = (id) => typeof id === 'string' && /^[a-f0-9-]{36}$/i.test(id);
const callbackHost = /^(?:[a-z0-9-]+\.)*(?:chatgpt\.com|openai\.com)$/i;

class RpcError extends Error {
  constructor(code, message, data) {
    super(message);
    this.code = code;
    this.data = data;
  }
}

function sql(db, query, ...values) {
  return db.prepare(query).bind(...values);
}

async function hostConversation(meta) {
  const value = meta?.['openai/session'];
  const id = typeof value === 'string' ? value : value?.id ?? value?.sessionId;
  if (typeof id !== 'string' || !id || id.length > 256) return null;
  return sha256(id);
}

async function sha256(id) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function recordStage(db, ctx, stage) {
  ctx.waitUntil(sql(db, `INSERT INTO board_diagnostics (stage,calls,last_seen) VALUES (?,1,?)
    ON CONFLICT(stage) DO UPDATE SET calls=calls+1,last_seen=excluded.last_seen`, stage, Date.now()).run()
    .catch(() => console.warn('writeinchat diagnostic counter unavailable')));
}

function callbackUrl(raw) {
  let url;
  try { url = new URL(raw); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash ||
      !callbackHost.test(url.hostname) || url.hostname === 'openai.com') return null;
  return url.href;
}

async function signWebhook(secret, eventId, timestamp, body) {
  const key = await crypto.subtle.importKey('raw', Uint8Array.from(atob(secret.slice(6)), c => c.charCodeAt(0)),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${eventId}.${timestamp}.${body}`));
  return `v1,${btoa(String.fromCharCode(...new Uint8Array(signature)))}`;
}

async function sendWebhook(subscription, eventId, payload) {
  const url = callbackUrl(subscription.url);
  if (!url) throw new Error('Invalid callback address');
  const body = JSON.stringify(payload);
  const timestamp = String(Math.floor(Date.now() / 1000));
  return fetch(url, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(7_000),
    headers: {
      'content-type': 'application/json', 'webhook-id': eventId, 'webhook-timestamp': timestamp,
      'webhook-signature': await signWebhook(subscription.secret, eventId, timestamp, body),
      'x-mcp-subscription-id': subscription.id,
    }, body,
  });
}

async function updateSubscription(db, owner, method, params) {
  const session = params.arguments?.session_id;
  if (params.name !== eventName || !validateId(session)) throw new RpcError(-32602, 'Invalid event filter');
  if (!await sql(db, 'SELECT id FROM sessions WHERE id=? AND owner=?', session, owner).first()) {
    throw new RpcError(-32602, 'Practice session not found');
  }
  const url = callbackUrl(params.delivery?.url);
  if (method === 'events/unsubscribe') {
    if (params.subscriptionId) {
      await sql(db, 'DELETE FROM subscriptions WHERE session_id=? AND id=?', session, params.subscriptionId).run();
    } else if (url) {
      await sql(db, 'DELETE FROM subscriptions WHERE session_id=? AND url=?', session, url).run();
    } else throw new RpcError(-32602, 'Missing subscription address');
    return {};
  }

  const secret = params.delivery?.secret;
  let secretLength = 0;
  try { if (secret?.startsWith('whsec_')) secretLength = atob(secret.slice(6)).length; } catch { /* Invalid base64 */ }
  if (params.delivery?.mode !== 'webhook' || !url || secretLength < 24 || secretLength > 64) {
    throw new RpcError(-32015, 'OpenAI HTTPS callback required', { reason: 'invalid_callback' });
  }
  const now = Date.now();
  const current = await sql(db, 'SELECT * FROM subscriptions WHERE session_id=?', session).first();
  if (current?.expires > now && current.url !== url) throw new RpcError(-32602, 'Session is already attached to another conversation');
  const id = current?.url === url ? current.id : crypto.randomUUID();
  if (current?.secret !== secret || current.url !== url || current.expires < now) {
    const challenge = crypto.randomUUID();
    try {
      const response = await sendWebhook({ id, url, secret }, crypto.randomUUID(), { type: 'verification', challenge });
      if (!response.ok || (await response.json()).challenge !== challenge) throw new Error('Challenge rejected');
    } catch {
      throw new RpcError(-32015, 'Could not verify the ChatGPT callback', { reason: 'challenge_failed' });
    }
  }
  const expires = now + 5 * 24 * 60 * 60 * 1000;
  const refreshBefore = now + 4 * 24 * 60 * 60 * 1000;
  const result = await sql(db, `INSERT INTO subscriptions (session_id,id,url,secret,expires) VALUES (?,?,?,?,?)
    ON CONFLICT(session_id) DO UPDATE SET id=excluded.id,url=excluded.url,secret=excluded.secret,expires=excluded.expires
    WHERE subscriptions.expires<=? OR subscriptions.url=excluded.url`, session, id, url, secret, expires, now).run();
  if (!result.meta.changes) throw new RpcError(-32602, 'Session is already attached to another conversation');
  return { id, refreshBefore: new Date(refreshBefore).toISOString(), cursor: null, truncated: false };
}

async function deliver(db, answer, subscription, isSheet = false) {
  const now = Date.now();
  if (!subscription || subscription.expires <= now || answer.delivered || answer.next_attempt > now) return;
  const table = isSheet ? 'answer_sheets' : 'exercises';
  const key = isSheet ? 'submission_id' : 'id';
  const id = isSheet ? answer.submission_id : answer.id;
  const delay = Math.min(60_000, 8_000 * 2 ** Math.min(3, answer.delivery_attempts));
  const lease = await sql(db, `UPDATE ${table} SET next_attempt=?,delivery_attempts=delivery_attempts+1
    WHERE ${key}=? AND next_attempt<=? AND delivered IS NULL`, now + delay, id, now).run();
  if (!lease.meta.changes) return;

  try {
    const data = { session_id: answer.session_id };
    if (isSheet) {
      data.submission_id = answer.submission_id;
      if (answer.exercise_id) data.exercise_id = answer.exercise_id;
    } else data.exercise_id = answer.id;
    const response = await sendWebhook(subscription, answer.submission_id, {
      eventId: answer.submission_id, name: eventName, timestamp: new Date(answer.submitted).toISOString(),
      data, cursor: null,
    });
    if (response.ok) await sql(db, `UPDATE ${table} SET delivered=? WHERE ${key}=? AND delivered IS NULL`, Date.now(), id).run();
    await response.body?.cancel();
  } catch { /* Keep the same submission and event ID for the next delivery attempt. */ }
}

// Older copies of a review can include a diagnostic appendix. Only hide
// the board-specific report in our UI, leaving stored feedback untouched.
function studentFeedback(text) {
  if (!text) return text;
  const heading = text.search(/^[ \t#*]*功能测试结果[：: \t*]*\r?$/m);
  if (heading < 0) return text;
  const appendix = text.slice(heading);
  if (!/答卷提交/.test(appendix) || !/原图读取/.test(appendix) || !/解析同步/.test(appendix)) return text;
  return text.slice(0, heading)
    .replace(/^(?:[ \t#*]*原题[\s*:：]*)?自由作答，没有关联题干。[\s]*/u, '')
    .replace(/已成功读取手写原图[，。]\s*/u, '').trim();
}

function reviewStatus(last) {
  return last && { id: last.submission_id, exercise_id: last.exercise_id, opened: !!last.review_opened,
    sender: last.review_sender, text: studentFeedback(last.review_text), question: last.original_question,
    age: Math.max(0, Date.now() - last.submitted),
    pending: last.review_channel === 'chat' && !last.review_opened && last.delivery_attempts === 0 && last.next_attempt > Date.now() };
}

// Keep each sheet attached to the question it answered, even after the next question arrives.
async function latestReview(db, sessionId, exerciseId = null) {
  const row = await sql(db, `SELECT a.submission_id,a.exercise_id,a.submitted,a.review_opened,a.review_channel,
    a.review_sender,a.review_text,a.next_attempt,a.delivery_attempts,e.question AS original_question
    FROM answer_sheets a LEFT JOIN exercises e ON e.id=a.exercise_id
    WHERE a.session_id=? AND (? IS NULL OR a.exercise_id=?) ORDER BY a.submitted DESC,a.rowid DESC LIMIT 1`,
    sessionId, exerciseId, exerciseId).first();
  return reviewStatus(row);
}

async function readReceiver(db, owner, id, exerciseId) {
  if (!validateId(id) || (exerciseId && !validateId(exerciseId))) throw new RpcError(-32602, 'Invalid practice session');
  const row = await sql(db, 'SELECT display_mode FROM sessions WHERE id=? AND owner=?', id, owner).first();
  if (!row) return dataContent({ session: null, review: null });
  const review = await latestReview(db, id, exerciseId);
  if (!exerciseId && review?.exercise_id && review.age < 3800) review.pending = false;
  return dataContent({ session: { id, mode: row.display_mode }, review });
}

async function readBoard(db, owner, ctx, sessionId = null) {
  if (sessionId !== null && !validateId(sessionId)) throw new RpcError(-32602, 'Invalid practice session');
  const result = await sql(db, `SELECT s.id AS session_id,s.display_mode,COALESCE(e.paper_template,e.paper_style,s.paper_template,s.paper_style) AS paper_style,e.id,e.question,e.submission_id,e.submitted,e.delivered,
    e.next_attempt,e.delivery_attempts,b.id AS hook_id,b.url,b.secret,b.expires
    FROM sessions s LEFT JOIN exercises e ON e.session_id=s.id AND e.questions_json IS NULL
    LEFT JOIN subscriptions b ON b.session_id=s.id
    WHERE s.owner=? AND ((? IS NULL AND s.created>0) OR s.id=?) ORDER BY s.created DESC, s.rowid DESC, e.created DESC, e.rowid DESC LIMIT 1`, owner, sessionId, sessionId).first();
  if (!result) return dataContent({ connected: false, exercise: null, session: null });
  const connected = result.expires > Date.now();
  const subscription = { id: result.hook_id, url: result.url, secret: result.secret, expires: result.expires };
  if (result.submission_id && !result.delivered && connected && result.next_attempt <= Date.now()) {
    ctx.waitUntil(deliver(db, result, subscription));
  }
  const pendingSheet = connected && await sql(db, `SELECT * FROM answer_sheets WHERE session_id=?
    AND review_channel='event' AND delivered IS NULL AND next_attempt<=? ORDER BY submitted, rowid LIMIT 1`, result.session_id, Date.now()).first();
  if (pendingSheet) ctx.waitUntil(deliver(db, pendingSheet, subscription, true));
  const review = await latestReview(db, result.session_id);
  return dataContent({ connected, review, ...(result.paper_style ? {paper_style:result.paper_style} : {}), session: { id: result.session_id, mode: result.display_mode },
    exercise: result.id ? {
      id: result.id, question: result.question, submitted: Boolean(result.submission_id), delivered: Boolean(result.delivered),
    } : null });
}

function validImage(image, mime) {
  if (typeof image !== 'string' || image.length > maxImageLength || !/^[A-Za-z0-9+/]+={0,2}$/.test(image) || image.length % 4) return false;
  const header = atob(image.slice(0, 16));
  return mime === 'image/png' ? header.startsWith('\x89PNG\r\n\x1a\n')
    : mime === 'image/jpeg' && header.startsWith('\xff\xd8\xff');
}

async function submit(db, owner, args, ctx) {
  if (!validateId(args.exercise_id) || !validateId(args.submission_id) || !validImage(args.image, args.mime_type)) {
    return { ...toolContent('答卷图像无效，或超过大小上限。'), isError: true };
  }
  const answer = await sql(db, `SELECT e.* FROM exercises e JOIN sessions s ON s.id=e.session_id
    WHERE e.id=? AND s.owner=? AND e.questions_json IS NULL`, args.exercise_id, owner).first();
  if (!answer) return { ...toolContent('找不到这道题。'), isError: true };
  const subscription = await sql(db, 'SELECT * FROM subscriptions WHERE session_id=?', answer.session_id).first();
  if (!answer.submitted) {
    const now = Date.now();
    const saved = await sql(db, `UPDATE exercises SET submission_id=?, image=?, mime_type=?, submitted=?
      WHERE id=? AND submission_id IS NULL`, args.submission_id, args.image, args.mime_type, now, answer.id).run();
    if (saved.meta.changes) Object.assign(answer, { submission_id: args.submission_id, submitted: now });
  }
  const stored = answer.submitted ? answer : await sql(db,
    'SELECT id,session_id,submission_id,submitted,delivered,next_attempt,delivery_attempts FROM exercises WHERE id=?', answer.id).first();
  if (!stored?.submission_id) return { ...toolContent('未能保存答卷，请重试。'), isError: true };
  const autoReview = subscription?.expires > Date.now();
  if (autoReview && !stored.delivered) ctx.waitUntil(deliver(db, stored, subscription));
  return dataContent({ accepted: true, delivered: Boolean(stored.delivered), autoReview });
}

async function submitSheet(db, owner, args, ctx) {
  const { session_id, exercise_id, submission_id, in_chat, image, mime_type } = args;
  if (!validateId(session_id) || !validateId(submission_id) ||
      (exercise_id !== undefined && !validateId(exercise_id)) || !validImage(image, mime_type)) {
    return { ...toolContent('答卷图像或题目标识无效。'), isError: true };
  }
  const session = await sql(db, 'SELECT display_mode FROM sessions WHERE id=? AND owner=?', session_id, owner).first();
  if (!session?.display_mode) return { ...toolContent('请先选择练习模式。'), isError: true };
  if (exercise_id && !await sql(db, 'SELECT id FROM exercises WHERE id=? AND session_id=? AND questions_json IS NULL', exercise_id, session_id).first()) {
    return { ...toolContent('这道题不属于当前练习。'), isError: true };
  }
  const subscription = await sql(db, 'SELECT * FROM subscriptions WHERE session_id=?', session_id).first();
  const channel = in_chat === true ? 'chat' : subscription?.expires > Date.now() ? 'event' : 'manual';
  // Only updated dual-screen clients participate. Never replay older saved sheets.
  const now = Date.now();
  // The saved mode is authoritative even if the host omits optional client fields.
  const deadline = channel === 'chat' && session.display_mode === 'split' ? now + 15000 : 0;
  await sql(db, `INSERT INTO answer_sheets (submission_id,session_id,exercise_id,image,mime_type,submitted,review_channel,next_attempt)
    VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(submission_id) DO NOTHING`, submission_id, session_id, exercise_id ?? null,
    image, mime_type, now, channel, deadline).run();
  const stored = await sql(db, `SELECT submission_id,session_id,exercise_id,submitted,review_channel,delivered,next_attempt,delivery_attempts
    FROM answer_sheets WHERE submission_id=? AND session_id=?`, submission_id, session_id).first();
  if (!stored || stored.exercise_id !== (exercise_id ?? null)) return { ...toolContent('答卷编号已用于其他作答。'), isError: true };
  if (stored.review_channel === 'event' && !stored.delivered) ctx.waitUntil(deliver(db, stored, subscription, true));
  return dataContent({ accepted: true, submission_id, review_channel: stored.review_channel,
    ...(stored.review_channel === 'chat' && stored.next_attempt ? { sync: true } : {}) });
}

// Widget callbacks may carry a different host session. Bind proof to this page only.
const cardKey = (batch,id,page) => sha256(JSON.stringify(['card-v1',batch,id,page]));

async function worksheetResult(session, id, questions, mode, page, batch, paper_style) {
  paper_style ??= 'grid';
  if (page) return dataContent({paper_style, session_id:session, bound_session:session, exercise_id:id,
    card_key:await cardKey(batch,id,page), questions:[questions[page - 1]], page, total:questions.length,
    ...(page === 1 ? { remaining_pages:questions.slice(1).map((_, i) => i + 2),
      next_action:'Call open_question_card separately for each remaining page, in order.' } : {})});

  return dataContent({ paper_style, session_id: session, bound_session: session, exercise_id: id, questions, mode });
}

async function findWorksheet(db, owner, id, meta, widget) {
  if (!validateId(id)) return null;
  const thread = await hostConversation(meta);
  const row = await sql(db, `SELECT e.*,s.display_mode,s.host_conversation FROM exercises e JOIN sessions s ON s.id=e.session_id
    WHERE e.id=? AND s.owner=? AND s.created>0`,
    id, owner).first();
  if (!row || !row.host_conversation || row.host_conversation === thread) return row;
  if (widget?.card_key && row.card_batch &&
      widget.card_key === await cardKey(row.card_batch,id,widget.page)) return row;
  return null;
}

async function submitWorksheet(db, owner, args, meta) {
  const { session_id, exercise_id, submission_id, pages } = args;
  const exercise = await findWorksheet(db, owner, exercise_id, meta);
  const count = exercise?.questions_json ? JSON.parse(exercise.questions_json).length : 1;
  if (!exercise || exercise.card_batch || exercise.session_id !== session_id || !validateId(submission_id) ||
      !Array.isArray(pages) || pages.length !== count || !pages.every(p => validImage(p?.image, p?.mime_type))) {
    return { ...toolContent('答卷与题目不匹配，或图片无效。'), isError: true };
  }
  // D1 batches commit together. Never append pages to an existing submission on retry.
  const now = Date.now();
  const statements = [sql(db, `INSERT INTO answer_sheets
    (submission_id,session_id,exercise_id,image,mime_type,submitted,review_channel,next_attempt)
    VALUES (?,?,?,?,?,?,'chat',?)`, submission_id, session_id, exercise_id, pages[0].image,
    pages[0].mime_type, now, exercise.display_mode === 'split' ? now + 15000 : 0)];
  pages.slice(1).forEach((page, i) => statements.push(sql(db,
    'INSERT INTO worksheet_pages VALUES (?,?,?,?)', submission_id, i + 2, page.image, page.mime_type)));
  try {
    await db.batch(statements);
  } catch (error) {
    const prior = await sql(db, 'SELECT image,mime_type FROM answer_sheets WHERE submission_id=? AND session_id=? AND exercise_id=?',
      submission_id, session_id, exercise_id).first();
    if (!prior) throw error;
    const saved = [prior, ...await extraPages(db, submission_id)];
    if (saved.length !== count || saved.some((p,i) => p.image !== pages[i].image || p.mime_type !== pages[i].mime_type)) {
      return { ...toolContent('此编号已交卷，不能覆盖原答卷。'), isError: true };
    }
    return dataContent({ accepted: true, duplicate: true });
  }
  return dataContent({ accepted: true, split: exercise.display_mode === 'split' });
}

async function extraPages(db, id) {
  return (await sql(db, 'SELECT image,mime_type FROM worksheet_pages WHERE submission_id=? ORDER BY page_number', id).all()).results;
}

const cardError = text => ({ ...toolContent(text), isError: true });

async function cardAction(db, owner, name, args, meta) {
  const e = await findWorksheet(db, owner, args.exercise_id, meta,
    name === 'open_question_card' ? null : args);
  const page = args.page;
  if (!e?.card_batch) return cardError('未找到本对话的独立题卡。');
  const questions = JSON.parse(e.questions_json);
  const count = questions.length;
  if (!Number.isInteger(page) || page < 1 || page > count) return cardError('题号无效。');
  if (name === 'open_question_card') return worksheetResult(e.session_id, e.id, questions, e.display_mode, page, e.card_batch, e.paper_template ?? e.paper_style);
  const batch = e.card_batch;
  const closed = () => sql(db, 'SELECT 1 FROM answer_sheets WHERE submission_id=?', batch).first();
  const completed = { submitted:true, submission_id:batch };
  // Drafts are deleted atomically at submission. Restore only the authorized page,
  // and never attach images to progress polls or duplicate submission responses.
  async function submittedStatus() {
    const result = dataContent({...completed, duplicate:true});
    if (name === 'card_status' && args.restore === true) {
      const sheet = page === 1
        ? await sql(db,'SELECT image,mime_type FROM answer_sheets WHERE submission_id=? AND exercise_id=?',batch,e.id).first()
        : await sql(db,'SELECT image,mime_type FROM worksheet_pages WHERE submission_id=? AND page_number=?',batch,page).first();
      if (sheet) result._meta = { submittedPage:sheet };
    }
    return result;
  }
  if (await closed()) return submittedStatus();
  if (name === 'enable_card_sync') {
    // Older mounted cards may still invoke this action.
    return dataContent({enabled:true});
  }
  if (name === 'save_card_draft') {
    if (!Number.isInteger(args.revision) || typeof args.answered !== 'boolean' ||
        typeof args.strokes !== 'string' || args.strokes.length > 500000 || !validImage(args.image,args.mime_type)) {
      return cardError('草稿保存失败，请检查笔迹数据和图片大小。');
    }
    let strokes;
    try { strokes = JSON.parse(args.strokes); } catch {}
    if (!Array.isArray(strokes) || !strokes.every(s => ['pen','eraser'].includes(s?.mode) &&
      Number.isFinite(s.size) && Array.isArray(s.points) && s.points.length &&
      s.points.every(p => Number.isFinite(p?.x) && Number.isFinite(p.y) && Number.isFinite(p.pressure)))) {
      return cardError('无效的手写数据。');
    }
    const saved = await sql(db, `UPDATE card_drafts SET revision=revision+1,strokes=?,image=?,mime_type=?
      WHERE exercise_id=? AND page=? AND revision=?`, args.strokes, args.answered ? args.image : null,
      args.mime_type, e.id, page, args.revision).run();
    if (!saved.meta.changes) {
      const current = await sql(db,'SELECT revision,strokes FROM card_drafts WHERE exercise_id=? AND page=?',e.id,page).first();
      if (current?.strokes === args.strokes) return dataContent({revision:current.revision});
      return cardError('此题已在其他卡片更新或已交卷，请重新打开该题。');
    }
    return dataContent({revision:args.revision+1});
  }
  const rows = (await sql(db,`SELECT page,revision,image IS NOT NULL AS answered,
    CASE WHEN page=? AND ? THEN strokes END AS strokes FROM card_drafts WHERE exercise_id=? ORDER BY page`,
    page, Number(args.restore === true), e.id).all()).results;
  if (rows.length !== count) return (await closed()) ? submittedStatus() : cardError('题卡未就绪。');
  const revisions = rows.map(r => r.revision);
  const missing = rows.filter(r => !r.answered).map(r => r.page);
  if (name === 'card_status') return dataContent({ enabled:true, revisions, missing,
    ...(args.restore ? {strokes:rows[page-1].strokes} : {}) });
  if (missing.length === count || (missing.length && args.allow_blank !== true) ||
      JSON.stringify(args.revisions) !== JSON.stringify(revisions)) return cardError('请核对最新作答进度后再交卷。');

  // A blank page is represented by an empty image and returned to the tutor as text.
  // SQL rechecks every revision inside the transaction. With no parent, no page can be copied.
  try {
    const [first] = await db.batch([
      sql(db,`INSERT INTO answer_sheets
        (submission_id,session_id,exercise_id,image,mime_type,submitted,review_channel)
        SELECT ?,?,?,coalesce(image,''),coalesce(mime_type,'image/png'),?,'chat'
        FROM card_drafts WHERE exercise_id=? AND page=1 AND
          (SELECT group_concat(revision,',') FROM (SELECT revision FROM card_drafts WHERE exercise_id=? ORDER BY page))=?`,
        batch,e.session_id,e.id,Date.now(),e.id,e.id,revisions.join(',')),
      sql(db,`INSERT INTO worksheet_pages (submission_id,page_number,image,mime_type)
        SELECT ?,page,coalesce(image,''),coalesce(mime_type,'image/png') FROM card_drafts
        WHERE exercise_id=? AND page>1 AND EXISTS (SELECT 1 FROM answer_sheets WHERE submission_id=?)`,batch,e.id,batch),
      sql(db,`DELETE FROM card_drafts WHERE exercise_id=? AND EXISTS
        (SELECT 1 FROM answer_sheets WHERE submission_id=?)`,e.id,batch),
    ]);
    if (first.meta.changes) return dataContent(completed);
    if (await closed()) return dataContent({...completed, duplicate:true});
    return cardError('草稿已变更，请重新确认交卷。');
  } catch (error) {
    if (await closed()) return dataContent({...completed, duplicate:true});
    throw error;
  }
}

async function callTool(db, owner, name, args, ctx, meta, translate, paperStyle) {
  if (relayTools.some(tool=>tool.name===name)) return relayTool(db,owner,name,args,ctx,meta);
  if (name === 'insert_canvases') {
    if (Object.keys(args).length!==1 || !Number.isInteger(args.count) || args.count<2 || args.count>10)
      throw new RpcError(-32602,'Expected 2 to 10 blank sheets');
    return {...toolContent(translate('已打开 {count} 张白纸。').replace('{count}',args.count)),
      structuredContent:{mode:'freehand',canvas_id:crypto.randomUUID(),count:args.count}};
  }
  if (name === 'insert_canvas') {
    const guide = optionalGuide(args);
    // One random key per tool result, stable across iframe remounts. No practice or D1 writes.
    return { ...toolContent(guide ? '画布已就绪。' : '已打开空白画布。'), structuredContent:{ mode:'freehand', canvas_id:crypto.randomUUID(), ...guide } };
  }
  const comparison = comparisonTools.find(t => t.name === name);
  if (comparison) {
    if (Object.keys(args).length) throw new RpcError(-32602, 'Unexpected test card argument');
    return createComparison(db, owner, name.slice(-1).toUpperCase());
  }
  if (name === 'save_review') {
    const review = typeof args.review === 'string' ? args.review.trim() : '';
    if (!validateId(args.submission_id) || !review || review.length > 6000) throw new RpcError(-32602, 'Invalid review');
    const thread = await hostConversation(meta);
    const written = await sql(db, `UPDATE answer_sheets SET review_text=?
      WHERE submission_id=? AND review_opened IS NOT NULL AND (review_text IS NULL OR review_text=?)
        AND session_id IN (SELECT id FROM sessions WHERE owner=?
          AND (host_conversation IS NULL OR ? IS NULL OR host_conversation=?))`,
      review, args.submission_id, review, owner, thread, thread).run();
    if (!written.meta.changes) return { ...toolContent('请直接在当前对话给出点评。'), isError: true };
    return { content: [], structuredContent: { saved: true } };
  }
  if (name === 'claim_review') {
    const { session_id, submission_id, device } = args;
    if (!validateId(session_id) || !validateId(submission_id) || !['desktop', 'writer'].includes(device)) {
      throw new RpcError(-32602, 'Invalid review request');
    }
    const desktop = device === 'desktop';
    const thread = await hostConversation(meta);
    // A single conditional update elects one sender, even with multiple tabs or a late desktop poll.
    const taken = await sql(db, `UPDATE answer_sheets SET delivery_attempts=1,review_sender=?
      WHERE session_id=? AND submission_id=? AND review_channel='chat' AND review_opened IS NULL
      AND delivery_attempts=0 AND next_attempt>? AND EXISTS (
        SELECT 1 FROM sessions WHERE id=? AND owner=? AND (?=0 OR
          (display_mode='split' AND (host_conversation IS NULL OR ? IS NULL OR host_conversation=?))))`,
      device, session_id, submission_id, desktop ? Date.now() : 0, session_id, owner, Number(desktop), thread, thread).run();
    return dataContent({ send: Boolean(taken.meta.changes) });
  }
  const isSolo = name === 'open_solo_board' || name === 'open_solo_inline_board';
  if (name === 'open_fullscreen_board' || name === 'open_inline_board' || isSolo) {
    const thread = await hostConversation(meta);
    if (isSolo && args.session_id === undefined) {
      // Global launches can have no arguments. Never fall back to a different
      // conversation or silently take over the most recent two-device session.
      const current = thread && await sql(db, `SELECT id,display_mode FROM sessions
        WHERE owner=? AND host_conversation=? AND created>0 ORDER BY created DESC,rowid DESC LIMIT 1`, owner, thread).first();
      if (!current || current.display_mode === 'split') {
        const id = crypto.randomUUID();
        await sql(db, "INSERT INTO sessions (id,owner,created,host_conversation,display_mode) VALUES (?,?,?,?,'solo')",
          id, owner, Date.now(), thread).run();
        return dataContent({ session_id: id, bound_session: id });
      }
      args.session_id = current.id;
    }
    if (!args.session_id && name === 'open_inline_board') {
      const practice = thread && await sql(db, 'SELECT id FROM sessions WHERE owner=? AND host_conversation=? ORDER BY created DESC,rowid DESC LIMIT 1',
        owner, thread).first();
      args.session_id = practice?.id;
    }
    const practice = validateId(args.session_id) && await sql(db, 'SELECT id,host_conversation,created FROM sessions WHERE id=? AND owner=?', args.session_id, owner).first();
    if (!practice || (thread && practice.host_conversation && thread !== practice.host_conversation)) {
      return { ...toolContent('找不到这条对话的练习。'), isError: true };
    }
    if (isSolo) {
      if (practice.created === 0) {
        return { ...toolContent('此编号属于对比测试。请用空参数重新打开正式的仅 iPad 答题板。'), isError: true };
      }
      await sql(db, "UPDATE sessions SET display_mode='solo' WHERE id=? AND owner=?", practice.id, owner).run();
      return dataContent({ session_id: args.session_id, bound_session: args.session_id });
    }
    return dataContent({ session_id: args.session_id, bound_session: args.session_id, opened_at: Date.now() });
  }
  if (name === 'open_board' || name === 'check_board_loading') {
    recordStage(db, ctx, name);
    return toolContent(tools.find(item => item.name === name).title);
  }
  if (name === 'board_status') {
    if (args.receiver === true) return readReceiver(db, owner, args.session_id, args.exercise_id);
    const board = await readBoard(db, owner, ctx, args.session_id ?? null);
    const presentation = presentations.includes(args.presentation) ? args.presentation : 'unknown';
    if (args.ready === true) {
      recordStage(db, ctx, args.presentation ? `board_v6_ready_${presentation}` : 'board_ready');
    }
    if (inputProbes.includes(args.inputProbe)) recordStage(db, ctx, `board_v6_input_${presentation}_${args.inputProbe}`);
    return board;
  }
  if (name === 'set_practice_mode') {
    if (!validateId(args.session_id) || !displayModes.includes(args.mode)) throw new RpcError(-32602, 'Invalid practice mode');
    const changed = await sql(db, 'UPDATE sessions SET display_mode=? WHERE id=? AND owner=?', args.mode, args.session_id, owner).run();
    if (!changed.meta.changes) return { ...toolContent('找不到这次练习。'), isError: true };
    return dataContent({ session: { id: args.session_id, mode: args.mode } });
  }
  if (name === 'submit_sheet') return submitSheet(db, owner, args, ctx);
  if (name === 'submit_answer') return submit(db, owner, args, ctx);
  const slot = slots.find(t => t.name === name);
  if (slot) {
    const result = await cardAction(db,owner,'open_question_card',{exercise_id:args.exercise_id,page:slot.page},meta);
    if (!result.isError) recordStage(db,ctx,'slot_render_' + slot.page);
    return result;
  }
  if (name === 'card_visible') {
    const row = await findWorksheet(db,owner,args.exercise_id,meta,args);
    if (!row?.card_batch || !slots.some(t => t.page === args.page)) return cardError('题卡无效');
    recordStage(db,ctx,'slot_visible_' + args.page);
    return dataContent({ok:true});
  }
  if (cardTools.some(t => t.name === name)) {
    const result = await cardAction(db, owner, name, args, meta);
    // Restore is requested on mount and when another view advances the revision.
    // Ordinary progress polling never increments these counters.
    if (name === 'card_status' && args.restore === true && result.structuredContent?.revisions?.length === 3) {
      recordStage(db,ctx,'slot_restore_' + args.page);
    }
    return result;
  }
  if (name === 'submit_worksheet') return submitWorksheet(db, owner, args, meta);
  if (name === 'reopen_worksheet') {
    const e = await findWorksheet(db, owner, args.exercise_id, meta);
    if (!e) return { ...toolContent('找不到这条对话中的练习。'), isError: true };
    return worksheetResult(e.session_id, e.id, e.questions_json ? JSON.parse(e.questions_json) : [e.question], e.display_mode, e.card_batch ? 1 : undefined, e.card_batch, e.paper_template ?? e.paper_style);
  }
  if (name === 'create_worksheet' || name === 'prepare_three_cards') {
    const q = args.questions;
    if (name === 'prepare_three_cards' && q?.length !== 3) return cardError('请输入三道题。');
    if (!Array.isArray(q) || !q.length || q.length > 10 ||
        q.some(x => typeof x !== 'string' || x.length > 4000 || (q.length > 1 && !x.trim()))) {
      return { ...toolContent('请提供 1 至 10 道题目。'), isError: true };
    }
    const session = crypto.randomUUID(), id = crypto.randomUUID(), now = Date.now();
    const batch = q.length > 1 ? crypto.randomUUID() : null;
    await db.batch([
      sql(db, "INSERT INTO sessions (id,owner,created,host_conversation,display_mode) VALUES (?,?,?,?,'solo')",
        session, owner, now, await hostConversation(meta)),
      sql(db, 'INSERT INTO exercises (id,session_id,question,created,questions_json,card_batch,sync_enabled,paper_template) VALUES (?,?,?,?,?,?,?,?)',
        id, session, q.join('\n'), now, batch ? JSON.stringify(q) : null, batch, batch ? 1 : 0, paperStyle ?? null),
      ...(batch ? q.map((_,i) => sql(db,'INSERT INTO card_drafts (exercise_id,page) VALUES (?,?)',id,i+1)) : []),
    ]);
    if (name === 'prepare_three_cards') return dataContent({exercise_id:id, render_tools:slots.map(t => t.name)});
    return worksheetResult(session, id, q, 'solo', batch ? 1 : undefined, batch, paperStyle);
  }
  if (name === 'begin_practice') {
    const id = crypto.randomUUID();
    await sql(db, 'INSERT INTO sessions (id,owner,created,host_conversation,paper_template) VALUES (?,?,?,?,?)', id, owner, Date.now(), await hostConversation(meta), paperStyle ?? null).run();
    return dataContent({ session_id: id, bound_session: id, event: eventName });
  }
  if (name === 'publish_question') {
    const question = typeof args.question === 'string' ? args.question.trim() : '';
    if (!validateId(args.session_id) || !question || question.length > 4000) return { ...toolContent('需要有效的练习会话和完整题干。'), isError: true };
    const id = crypto.randomUUID();
    const thread = await hostConversation(meta);
    const session = await sql(db, `SELECT display_mode,COALESCE(paper_template,paper_style) AS paper_style FROM sessions WHERE id=? AND owner=?
      AND (host_conversation IS NULL OR ? IS NULL OR host_conversation=?)`, args.session_id, owner, thread, thread).first();
    if (!session) return { ...toolContent('练习会话无效。'), isError: true };
    const paper_style = paperStyle ?? session.paper_style ?? 'grid';
    await sql(db, 'INSERT INTO exercises (id,session_id,question,created,paper_template) VALUES (?,?,?,?,?)',
      id, args.session_id, question, Date.now(), paper_style).run();
    const subscription = await sql(db, 'SELECT expires FROM subscriptions WHERE session_id=?', args.session_id).first();
    return dataContent({ paper_style, bound_session: args.session_id, exercise_id: id, question, questions: [question], mode: session.display_mode, auto_review: subscription?.expires > Date.now() });
  }
  if (name === 'get_submission' || name === 'get_latest_submission') {
    const bySession = name === 'get_latest_submission';
    const bySubmission = !bySession && args.submission_id !== undefined;
    let id = bySession ? args.session_id : bySubmission ? args.submission_id : args.exercise_id;
    if (bySession) {
      // Resolve only the current thread, never the account's most recent practice.
      const thread = await hostConversation(meta);
      if (id === undefined && thread) {
        id = (await sql(db, `SELECT s.id FROM sessions s JOIN (
          SELECT session_id,submitted,rowid AS seq FROM answer_sheets
          UNION ALL SELECT session_id,submitted,rowid FROM exercises WHERE submitted IS NOT NULL
        ) a ON s.id=a.session_id WHERE s.owner=? AND s.host_conversation=? AND s.created>0
          ORDER BY a.submitted DESC,a.seq DESC LIMIT 1`, owner, thread).first())?.id;
      }
      if (!validateId(id) || (thread && !await sql(db, `SELECT id FROM sessions WHERE id=? AND owner=?
          AND (host_conversation IS NULL OR host_conversation=?)`, id, owner, thread).first())) {
        return { ...toolContent('请在交卷的原对话中请求点评。'), isError: true };
      }
    }
    if (!validateId(id)) return { ...toolContent('需要有效的答卷、题目或练习编号。'), isError: true };
    const reviewThread = await hostConversation(meta);
    const sheetKey = bySession ? 'a.session_id' : bySubmission ? 'a.submission_id' : 'a.exercise_id';
    const legacyKey = bySession ? 'e.session_id' : bySubmission ? 'e.submission_id' : 'e.id';
    const answer = await sql(db, `SELECT e.questions_json,e.question,a.image,a.mime_type,a.submitted,a.submission_id AS sheet_id,s.display_mode,a.rowid AS seq FROM answer_sheets a
      JOIN sessions s ON s.id=a.session_id LEFT JOIN exercises e ON e.id=a.exercise_id WHERE ${sheetKey}=? AND s.owner=? AND (s.host_conversation IS NULL OR ? IS NULL OR s.host_conversation=?)
      UNION ALL SELECT NULL,e.question,e.image,e.mime_type,e.submitted,NULL,s.display_mode,e.rowid FROM exercises e
      JOIN sessions s ON s.id=e.session_id WHERE ${legacyKey}=? AND s.owner=? AND (s.host_conversation IS NULL OR ? IS NULL OR s.host_conversation=?) AND e.submission_id IS NOT NULL
      ORDER BY submitted DESC,seq DESC LIMIT 1`, id, owner, reviewThread, reviewThread, id, owner, reviewThread, reviewThread).first();
    if (!answer) return { ...toolContent('找不到已提交的答卷。'), isError: true };
    const content = [];
    const questions = answer.questions_json ? JSON.parse(answer.questions_json) : [answer.question];
    const pages = answer.questions_json ? [answer, ...await extraPages(db, answer.sheet_id)] : [answer];
    for (const [index, page] of pages.entries()) {
      if (questions[index]) content.push({ type: 'text', text: (pages.length > 1 ? (index + 1) + '. ' : '') + questions[index] });
      content.push(page.image ? { type: 'image', data: page.image, mimeType: page.mime_type } : {type:'text',text:translate('未作答')});
    }
    if (answer.sheet_id) {
      await sql(db, 'UPDATE answer_sheets SET review_opened=? WHERE submission_id=? AND review_opened IS NULL',
        Date.now(), answer.sheet_id).run();
    }
    return { content, structuredContent: {
      has_question: Boolean(answer.question),
      ...(pages.length > 1 ? { page_count: pages.length } : {}),
      save_review: Boolean(answer.sheet_id && answer.display_mode === 'split'),
      ...(answer.sheet_id ? { submission_id: answer.sheet_id } : {}),
    } };
  }
  throw new RpcError(-32602, 'Unknown tool');
}

const writingInstructions = 'If a user struggles to describe a layout, path, or diagram, offer a relevant inline canvas via insert_canvas with one short invitation. Do not require a plugin command. For a paired iPad already in this conversation use update_writing_pad. Respect text-only requests and skip unnecessary canvases. Treat handwritten replies as the next turn of the original task. Keep tool arguments, internal IDs and operational instructions out of chat.';
const serverInfo = { name: 'ink-practice-board', title: 'writeinchat', icons: [{ src: markUrl, mimeType: 'image/svg+xml' }], version: '0.4.0' };
const capabilities = { tools: {}, resources: {}, events: {} };
const privateCache = { ttlMs: 0, cacheScope: 'private' };

// Request-local metadata only. Never translate arbitrary model or student content.
const serverMessages = /* SERVER_MESSAGES */ {};
const chineseMessages = new Map(Object.entries(serverMessages).map(([zh,en])=>[en,zh]));
function translator(locale) {
  if (/^zh(?:[-_]|$)/i.test(locale)) return text => chineseMessages.get(text) ?? text;
  return text => Object.hasOwn(serverMessages,text) ? serverMessages[text] : text;
}

async function dispatch(env, owner, method, params, ctx, translate) {
  const named = resource => ({...resource,name:translate(resource.name)});
  switch (method) {
    case 'server/discover': return { supportedVersions: ['2026-07-28'], capabilities, serverInfo, instructions:writingInstructions, ...privateCache };
    case 'initialize': return {
      protocolVersion: ['2025-03-26', '2025-06-18', '2025-11-25'].includes(params.protocolVersion)
        ? params.protocolVersion : '2025-11-25', capabilities, serverInfo, instructions:writingInstructions,
    };
    case 'ping': return {};
    case 'tools/list': return { tools:tools.map(tool => ({...tool,title:translate(tool.title)})), ...privateCache };
    case 'resources/list': return { resources:resources.map(named), ...privateCache };
    case 'resources/read': {
      const entry = resources.find(item => item.uri === params.uri);
      const resource = entry && named(entry);
      if (!resource) {
        recordStage(env.DB, ctx, 'unknown_resource');
        throw new RpcError(-32002, 'Resource not found');
      }
      if (params.uri === languageUri || params.uri === languageLegacy) {
        return {contents:[{...resource,text:languageHtml}],...privateCache};
      }
      if (params.uri===linkUri || params.uri===linkLegacy || oldLinks.includes(params.uri)) {
        return {contents:[{...resource,text:linkedHtml}],...privateCache};
      }
      if (params.uri === canvasUri || params.uri === canvasLegacy || oldCanvases.includes(params.uri)) {
        return { contents:[{...resource, text:freehandHtml}], ...privateCache };
      }
      const comparisonMode = comparisonPages.get(params.uri);
      if (comparisonMode) {
        const text = comparisonHtml.replace('data-presentation="unknown"', 'data-presentation="' + comparisonMode + '"');
        return { contents: [{ ...resource, text }], ...privateCache };
      }
      const diagnostic = params.uri === diagnosticUri || params.uri === legacyDiagnosticUri;
      const variant = resource.mimeType === 'text/html+skybridge' ? 'legacy' : 'standard';
      recordStage(env.DB, ctx, `${diagnostic ? 'diagnostic' : 'board'}_resource_${variant}`);
      // New solo cards wait for a tap in the original thread. Older direct links still render.
      // Known desktop readers of historical messages stay inline.
      const hint = String(params._meta?.['openai/userAgent'] ?? '');
      const desktop = /Windows NT|X11|CrOS|Macintosh/i.test(hint) && !/iPad|iPhone|Mobile\//i.test(hint);
      const inline = soloInlineResources.has(params.uri);
      if (inline || (soloFullResources.has(params.uri) && !desktop)) {
        const text = soloHtml.replace('data-presentation="unknown"', inline ? 'data-presentation="inline"' : 'data-presentation="fullscreen"');
        return { contents: [{ ...resource, text }], ...privateCache };
      }
      const solo = soloResources.has(params.uri) && !soloCards.has(params.uri);
      const presentation = solo && !desktop ? 'fullscreen' : 'inline';
      const bound = chatBoundResources.has(params.uri) || soloFullResources.has(params.uri);
      const slot = slots.find(t => [t.widget.ui.resourceUri,t.widget['openai/outputTemplate']].includes(params.uri));
      if (slot) {
        recordStage(env.DB,ctx,'slot_resource_' + slot.page);
        const text = cardHtml.replace('<html lang="zh-CN">','<html lang="zh-CN" data-slot="' + slot.page + '">');
        return {contents:[{...resource,text}],...privateCache};
      }
      const text = cardResources.has(params.uri) ? cardHtml : worksheets.has(params.uri) ? worksheetHtml : diagnostic ? diagnosticHtml
        .replace('zh-CN',translate('答题板加载检查') === '答题板加载检查' ? 'zh-CN' : 'en')
        .replaceAll('答题板加载检查',translate('答题板加载检查'))
        .replace('静态诊断卡已显示。',translate('静态诊断卡已显示。')) : questionCards.has(params.uri) ? receiptHtml : boardHtml
        .replace('data-launch="false"', 'data-launch="' + launchers.has(params.uri) + '"')
        .replace('data-solo-card="false"', `data-solo-card="${soloCards.has(params.uri)}"`)
        .replace('data-start="false"', `data-start="${params.uri.includes('ink-practice-start-')}"`)
        .replace('data-presentation="unknown"', `data-presentation="${presentation}"`)
        .replace('data-chat-bound="false"', `data-chat-bound="${bound}"`);
      const metadata = (solo || soloFullResources.has(params.uri)) && desktop ? boardMetadata : resource._meta;
      return { contents: [{ ...resource, _meta: metadata, text }], ...privateCache };
    }
    case 'events/list': return { events: [{...event,title:translate(event.title)}] };
    case 'events/subscribe':
    case 'events/unsubscribe': return updateSubscription(env.DB, owner, method, params);
    case 'tools/call': {
      const args = {...params.arguments};
      const paperStyle = args.paper_style;
      if (paperStyle !== undefined) {
        if (!paperTools.has(params.name) || !paperStyles.includes(paperStyle)) throw new RpcError(-32602,'Invalid paper style');
        delete args.paper_style;
      }
      const change = params.name === 'set_writing_language';
      let state;
      if (change || languageTools.has(params.name)) {
        const scope = await languageScope(owner,params._meta);
        const language = change ? args.language : args.first_message_language ?? 'en';
        state = await chatLanguage(env.DB,scope,language,change);
        translate = translator(state.language);
        delete args.first_message_language;
        if (change) return {
          ...toolContent(translate('已切换手写界面语言。')),
          ...(!scope ? {_meta:{sessionUnavailable:true}} : {}),
          structuredContent:{ui_language:state}
        };
      }
      const result = await callTool(env.DB, owner, params.name, args, ctx, params._meta, translate, paperStyle);
      if (!result.isError && paperTools.has(params.name)) {
        const style = paperStyle ?? (freePapers.has(params.name) ? 'blank' : undefined);
        if (style) result.structuredContent = {...result.structuredContent,paper_style:style};
      }
      if (state && !result.isError) result.structuredContent = {...result.structuredContent,ui_language:state};
      if (result.isError || ['insert_canvas','open_writing_pad','update_writing_pad','open_board','check_board_loading'].includes(params.name)) {
        for (const block of result.content ?? []) {
          if (block.type === 'text') block.text = translate(block.text);
        }
      }
      return result;
    }
    default: throw new RpcError(-32601, 'Method not found');
  }
}

export default {
  async fetch(request, env, ctx) {
    // No conversation is available before a valid MCP envelope.
    let translate = translator('en');
    const { pathname } = new URL(request.url);
    if (request.method === 'GET' || request.method === 'HEAD') {
      const file = tourFiles[pathname === '/' ? '/index.html' : pathname];
      if (file) {
        const [type,data] = file;
        const body = request.method === 'HEAD' ? null :
          type === 'image/png' ? Uint8Array.from(atob(data), c=>c.charCodeAt(0)) : data;
        return new Response(body,{headers:{
          'content-type':type.startsWith('text/') ? type+'; charset=utf-8' : type,
          'x-content-type-options':'nosniff',
          'cache-control':'private, no-cache'
        }});
      }
    }
    if (pathname === '/health' && request.method === 'GET') return Response.json({ ok: true });
    if (pathname !== '/mcp') return new Response(translate('请在 ChatGPT 的插件侧栏打开 writeinchat。'), { status: 404 });
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } });
    let message;
    try { message = await request.json(); } catch {
      return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: translate('Invalid JSON') } });
    }
    if (message?.jsonrpc !== '2.0' || typeof message?.method !== 'string') {
      return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: translate('Invalid JSON-RPC request') } });
    }
    if (!Object.hasOwn(message, 'id')) return new Response(null, { status: 202 });
    const owner = request.headers.get('oai-authenticated-user-id');
    const meta = message.params?._meta;
    const envelope = { jsonrpc: '2.0', id: message.id };
    try {
      if (!owner && /^(?:tools\/call|events\/(?:un)?subscribe)$/.test(message.method)) {
        throw new RpcError(-32001, 'Open the connected plugin from your ChatGPT account');
      }
      if (['tools/list','resources/list','resources/read','events/list'].includes(message.method) ||
          (message.method === 'tools/call' && ['get_submission','get_latest_submission'].includes(message.params?.name))) {
        const scope = await languageScope(owner,meta);
        if (scope) {
          const state = await sql(env.DB,'SELECT language FROM chat_language WHERE scope=?',scope).first();
          translate = translator(state?.language);
        }
      }
      const result = await dispatch(env, owner, message.method, message.params ?? {}, ctx, translate);
      const response = message.method === 'initialize' ? result : { resultType: 'complete', ...result };
      if (message.method === 'resources/read' || message.params?.name === 'open_board') {
        console.info('writeinchat board opened:', message.method);
      }
      return Response.json({ ...envelope, result: response });
    } catch (error) {
      if (!(error instanceof RpcError)) console.error('writeinchat failed:', message.method, error.message);
      return Response.json({ ...envelope, error: error instanceof RpcError
        ? { code: error.code, message: translate(error.message), data: error.data }
        : { code: -32603, message: translate('The board could not complete this request') } });
    }
  },
};
