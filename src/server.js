const resourceUri = 'ui://widget/ink-practice-board-v22.html';
const legacyResourceUri = 'ui://widget/ink-practice-board-v22-legacy.html';
const inlineResourceUri = 'ui://widget/ink-practice-board-inline-v20.html';
const inlineLegacyUri = 'ui://widget/ink-practice-board-inline-v20-legacy.html';
const fullscreenResourceUri = 'ui://widget/ink-practice-board-fullscreen-v22.html';
const fullscreenLegacyUri = 'ui://widget/ink-practice-board-fullscreen-v22-legacy.html';
const threadBoardUri = 'ui://widget/ink-practice-thread-board-v23.html';
const threadBoardLegacyUri = 'ui://widget/ink-practice-thread-board-v23-legacy.html';
const threadBoardResources = new Set([threadBoardUri, threadBoardLegacyUri]);
const previousFullscreenUri = 'ui://widget/ink-practice-board-fullscreen-v21.html';
const previousFullscreenLegacyUri = 'ui://widget/ink-practice-board-fullscreen-v21-legacy.html';
const chatBoundResources = new Set([fullscreenResourceUri, fullscreenLegacyUri, previousFullscreenUri, previousFullscreenLegacyUri]);
const previousResourceUri = 'ui://ink-practice/board.html';
const diagnosticUri = 'ui://widget/ink-practice-load-check-v4.html';
const legacyDiagnosticUri = 'ui://widget/ink-practice-load-check-v4-legacy.html';
const diagnosticHtml = '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>答题板加载检查</title><body><h1>答题板加载检查</h1><p>静态诊断卡已显示。</p></body></html>';
const inputProbes = ['pen', 'pointer-touch', 'touch-event', 'mouse', 'other', 'toolbar'];
const presentations = ['inline', 'fullscreen', 'unknown'];
const displayModes = ['solo', 'split'];
const boardOrigin = 'https://ink-practice-board.jacksongeng.chatgpt.site';
const eventName = 'answer.submitted';
const maxImageLength = 900_000;
const maxDeliveryAttempts = 6;
const idSchema = { type: 'string', minLength: 36, maxLength: 36 };
const objectSchema = (properties = {}) => ({
  type: 'object', properties, required: Object.keys(properties), additionalProperties: false,
});
const sessionSchema = objectSchema({ session_id: idSchema });
const pairingCode = (id) => id.replaceAll('-', '').slice(0, 12).toUpperCase();
const boardResource = {
  uri: resourceUri,
  name: '手写答题板',
  mimeType: 'text/html;profile=mcp-app',
};
const boardMetadata = {
  ui: { domain: boardOrigin, csp: { connectDomains: [], resourceDomains: [], frameDomains: [] } },
  'openai/widgetDomain': boardOrigin,
  'openai/widgetCSP': { connect_domains: [], resource_domains: [], frame_domains: [] },
  'openai/ui': { availableDisplayModes: ['inline', 'fullscreen'] },
};
const resources = [
  { ...boardResource, mode: 'fullscreen' },
  { ...boardResource, uri: legacyResourceUri, mimeType: 'text/html+skybridge', mode: 'fullscreen' },
  { ...boardResource, uri: fullscreenResourceUri, mode: 'fullscreen' },
  { ...boardResource, uri: fullscreenLegacyUri, mimeType: 'text/html+skybridge', mode: 'fullscreen' },
  { ...boardResource, uri: threadBoardUri, mode: 'fullscreen' },
  { ...boardResource, uri: threadBoardLegacyUri, mimeType: 'text/html+skybridge', mode: 'fullscreen' },
  { ...boardResource, uri: previousFullscreenUri, mode: 'fullscreen' },
  { ...boardResource, uri: previousFullscreenLegacyUri, mimeType: 'text/html+skybridge', mode: 'fullscreen' },
  { ...boardResource, uri: 'ui://widget/ink-practice-board-v6.html', mode: 'fullscreen' },
  { ...boardResource, uri: 'ui://widget/ink-practice-board-v6-legacy.html', mimeType: 'text/html+skybridge', mode: 'fullscreen' },
  { ...boardResource, uri: inlineResourceUri, mode: 'inline' },
  { ...boardResource, uri: inlineLegacyUri, mimeType: 'text/html+skybridge', mode: 'inline' },
  { ...boardResource, uri: 'ui://widget/ink-practice-board-inline-v6.html', mode: 'inline' },
  { ...boardResource, uri: 'ui://widget/ink-practice-board-inline-v6-legacy.html', mimeType: 'text/html+skybridge', mode: 'inline' },
  { ...boardResource, uri: previousResourceUri },
  { ...boardResource, uri: 'ui://widget/ink-practice-board-v4.html' },
  { ...boardResource, uri: 'ui://widget/ink-practice-board-v4-legacy.html', mimeType: 'text/html+skybridge' },
  { ...boardResource, name: '答题板加载检查', uri: diagnosticUri, mode: 'inline' },
  { ...boardResource, name: '答题板加载检查', uri: legacyDiagnosticUri, mimeType: 'text/html+skybridge', mode: 'inline' },
].map(({ mode, ...resource }) => {
  const historical = chatBoundResources.has(resource.uri);
  if (!mode) return { ...resource, _meta: boardMetadata };
  return { ...resource, _meta: {
    ...boardMetadata,
    'openai/ui': historical ? { availableDisplayModes: ['inline'], preferredDisplayMode: 'inline' }
      : { availableDisplayModes: [mode], preferredDisplayMode: mode },
  } };
});

const event = {
  name: eventName,
  title: '答卷已交卷',
  description: 'A handwritten answer is ready. Call get_submission with submission_id when present, otherwise exercise_id. Provide feedback as plain text in this chat without opening a board.',
  delivery: ['webhook'],
  inputSchema: sessionSchema,
  payloadSchema: {
    ...objectSchema({ session_id: idSchema, exercise_id: idSchema, submission_id: idSchema }), required: ['session_id'],
  },
};

const widgetTool = { ui: { visibility: ['app'] }, 'openai/widgetAccessible': true };

const tools = [
  {
    name: 'begin_practice', title: '启用手写练习', inputSchema: objectSchema(),
    description: 'Start a practice in this conversation and return its session_id and pairing_code as text. Reuse the existing session in this conversation unless the user asks to start over. For setup, tell the user to use the 手写答题板 entry in this same conversation on iPhone or iPad and enter the pairing code. If the user explicitly asks for automatic grading in an eligible Work conversation, subscribe to answer.submitted with this session_id. Never render a board or repeat setup when publishing questions or reviewing.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: 'open_fullscreen_board', title: '获取答题板连接码', inputSchema: sessionSchema,
    description: 'Return the pairing code for the existing practice as text. Use only if the user explicitly asks to open or reconnect the board, using the session_id from this conversation. Explain that the user opens 手写答题板 themselves from the same conversation on the writing device, then enters the code. This tool never opens a board. Do not call for a new question, a submission or feedback.',
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'open_inline_board', title: '获取答题板连接码', inputSchema: { ...sessionSchema, required: [] },
    description: 'Compatibility alias for the text-only pairing code tool. Prefer open_fullscreen_board with the session_id from the current conversation. Do not call during question or feedback turns.',
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'publish_question', title: '同步练习题',
    description: 'Publish the complete question to the existing writing board. Show the question as plain conversation text, preserving its math and constraints. The open iPad board updates automatically. Do not open a board, include a board link, or give the solution when publishing a question.',
    inputSchema: objectSchema({ session_id: idSchema, question: { type: 'string', maxLength: 4000 } }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: 'get_submission', title: '读取手写答卷',
    description: 'Read the original image of a submitted answer. Prefer submission_id when a board message or event specifies it; exercise_id remains available for older messages. Respond in plain conversation text without opening a board. Review visible steps in order, name the first invalid step and give a hint. Say what is unclear if handwriting is ambiguous.',
    inputSchema: { ...objectSchema({ exercise_id: idSchema, submission_id: idSchema }), required: [],
      anyOf: [{ required: ['submission_id'] }, { required: ['exercise_id'] }] },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_latest_submission', title: '读取本次练习最近的答卷',
    description: 'When the user says they have submitted and asks to grade their latest answer, use the session_id already returned by begin_practice in this conversation. Read the original image, explain the visible steps in order and flag the first error. Never create a new session to read an existing answer.',
    inputSchema: sessionSchema,
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'writing_board', title: '手写答题板', inputSchema: objectSchema(),
    description: 'Full-screen writing area opened by the user from a practice conversation.',
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: {
      ui: { resourceUri: threadBoardUri, visibility: ['app'] },
      'openai/outputTemplate': threadBoardLegacyUri,
      'openai/ui': { entrypoints: [{ type: 'thread' }] },
    },
  },
  {
    name: 'open_board', title: '手写答题板', inputSchema: objectSchema(),
    description: 'Legacy standalone board opened by the user from the ChatGPT sidebar. Use the thread writing board for automatic reviews in regular Chat.',
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: {
      ui: { resourceUri, visibility: ['app'] },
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
    name: 'pair_board', title: '连接这次练习', description: 'Connect the writing board to a practice selected by the user.',
    inputSchema: objectSchema({ code: { type: 'string', pattern: '^[A-Fa-f0-9]{12}$' } }),
    annotations: { readOnlyHint: true, openWorldHint: false }, _meta: widgetTool,
  },
  {
    name: 'board_status', title: '读取当前练习',
    inputSchema: { type: 'object', properties: {
      ready: { type: 'boolean' }, presentation: { enum: presentations }, inputProbe: { enum: inputProbes }, session_id: idSchema,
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
    name: 'submit_sheet', title: '提交当前答题纸', description: 'Save one sheet of handwriting, optionally associated with a question.',
    inputSchema: {
      ...objectSchema({ session_id: idSchema, exercise_id: idSchema, submission_id: idSchema, in_chat: { type: 'boolean' },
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
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function recordStage(db, ctx, stage) {
  ctx.waitUntil(sql(db, `INSERT INTO board_diagnostics (stage,calls,last_seen) VALUES (?,1,?)
    ON CONFLICT(stage) DO UPDATE SET calls=calls+1,last_seen=excluded.last_seen`, stage, Date.now()).run()
    .catch(() => console.warn('Ink Practice diagnostic counter unavailable')));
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
  const thread = await hostConversation(params._meta);
  const practice = await sql(db, 'SELECT id,host_conversation FROM sessions WHERE id=? AND owner=?', session, owner).first();
  if (!practice || (thread && practice.host_conversation && thread !== practice.host_conversation)) {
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
  if (!subscription || subscription.expires <= now || answer.delivered || answer.review_opened ||
      answer.next_attempt > now || answer.delivery_attempts >= maxDeliveryAttempts) return;
  const table = isSheet ? 'answer_sheets' : 'exercises';
  const key = isSheet ? 'submission_id' : 'id';
  const id = isSheet ? answer.submission_id : answer.id;
  const delay = Math.min(60_000, 8_000 * 2 ** Math.min(3, answer.delivery_attempts));
  const lease = await sql(db, `UPDATE ${table} SET next_attempt=?,delivery_attempts=delivery_attempts+1
    WHERE ${key}=? AND next_attempt<=? AND delivered IS NULL${isSheet ? ' AND review_opened IS NULL' : ''}`, now + delay, id, now).run();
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
    if (response.ok) {
      await sql(db, `UPDATE ${table} SET delivered=? WHERE ${key}=? AND delivered IS NULL`, Date.now(), id).run();
    } else if (response.status === 410 || response.status === 413) {
      await sql(db, `UPDATE ${table} SET delivery_attempts=?,next_attempt=? WHERE ${key}=? AND delivered IS NULL`, maxDeliveryAttempts, Date.now(), id).run();
      if (response.status === 410) {
        await sql(db, 'UPDATE subscriptions SET expires=? WHERE id=? AND secret=? AND expires=?',
          Date.now(), subscription.id, subscription.secret, subscription.expires).run();
      }
    }
    await response.body?.cancel();
  } catch { /* Keep the same submission and event ID for the next delivery attempt. */ }
}

async function readBoard(db, owner, ctx, sessionId = null) {
  if (sessionId !== null && !validateId(sessionId)) throw new RpcError(-32602, 'Invalid practice session');
  const result = await sql(db, `SELECT s.id AS session_id,s.display_mode,e.id,e.question,e.submission_id,e.submitted,e.delivered,
    e.next_attempt,e.delivery_attempts,b.id AS hook_id,b.url,b.secret,b.expires
    FROM sessions s LEFT JOIN exercises e ON e.session_id=s.id
    LEFT JOIN subscriptions b ON b.session_id=s.id
    WHERE s.owner=? AND (? IS NULL OR s.id=?) ORDER BY s.created DESC, s.rowid DESC, e.created DESC, e.rowid DESC LIMIT 1`, owner, sessionId, sessionId).first();
  if (!result) return dataContent({ connected: false, exercise: null, session: null });
  const connected = result.expires > Date.now();
  const subscription = { id: result.hook_id, url: result.url, secret: result.secret, expires: result.expires };
  if (result.submission_id && !result.delivered && connected && result.next_attempt <= Date.now()) {
    ctx.waitUntil(deliver(db, result, subscription));
  }
  const pendingSheet = connected && await sql(db, `SELECT submission_id,session_id,exercise_id,submitted,delivered,delivery_attempts,next_attempt
    FROM answer_sheets WHERE session_id=? AND review_channel='event' AND delivered IS NULL AND review_opened IS NULL
    AND next_attempt<=? AND delivery_attempts<? ORDER BY submitted, rowid LIMIT 1`, result.session_id, Date.now(), maxDeliveryAttempts).first();
  if (pendingSheet) ctx.waitUntil(deliver(db, pendingSheet, subscription, true));
  const latest = await sql(db, `SELECT submission_id,review_channel,delivered,review_opened,delivery_attempts,next_attempt
    FROM answer_sheets WHERE session_id=? ORDER BY submitted DESC, rowid DESC LIMIT 1`, result.session_id).first();
  return dataContent({ connected, session: { id: result.session_id, mode: result.display_mode },
    review: latest ? { id: latest.submission_id, channel: latest.review_channel, delivered: Boolean(latest.delivered),
      opened: Boolean(latest.review_opened), exhausted: latest.delivery_attempts >= maxDeliveryAttempts && latest.next_attempt <= Date.now() } : null,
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
    WHERE e.id=? AND s.owner=?`, args.exercise_id, owner).first();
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
  if (!session?.display_mode) return { ...toolContent('请先选择本次练习的使用方式。'), isError: true };
  if (exercise_id && !await sql(db, 'SELECT id FROM exercises WHERE id=? AND session_id=?', exercise_id, session_id).first()) {
    return { ...toolContent('这道题不属于当前练习。'), isError: true };
  }
  const subscription = await sql(db, 'SELECT * FROM subscriptions WHERE session_id=?', session_id).first();
  const channel = subscription?.expires > Date.now() ? 'event' : in_chat === true ? 'chat' : 'manual';
  await sql(db, `INSERT INTO answer_sheets (submission_id,session_id,exercise_id,image,mime_type,submitted,review_channel)
    VALUES (?,?,?,?,?,?,?) ON CONFLICT(submission_id) DO NOTHING`, submission_id, session_id, exercise_id ?? null,
    image, mime_type, Date.now(), channel).run();
  const stored = await sql(db, `SELECT submission_id,session_id,exercise_id,submitted,review_channel,delivered,next_attempt,delivery_attempts,review_opened
    FROM answer_sheets WHERE submission_id=? AND session_id=?`, submission_id, session_id).first();
  if (!stored || stored.exercise_id !== (exercise_id ?? null)) return { ...toolContent('答卷编号已用于其他作答。'), isError: true };
  if (stored.review_channel === 'event' && !stored.delivered) ctx.waitUntil(deliver(db, stored, subscription, true));
  return dataContent({ accepted: true, submission_id, review_channel: stored.review_channel });
}

async function callTool(db, owner, name, args, ctx, meta) {
  if (name === 'open_fullscreen_board' || (name === 'open_inline_board' && args.session_id !== undefined)) {
    const thread = await hostConversation(meta);
    const session = validateId(args.session_id) && await sql(db, 'SELECT id,host_conversation FROM sessions WHERE id=? AND owner=?', args.session_id, owner).first();
    if (!session || (thread && session.host_conversation && thread !== session.host_conversation)) {
      return { ...toolContent('找不到这条对话的练习。'), isError: true };
    }
    if (thread && !session.host_conversation) await sql(db, 'UPDATE sessions SET host_conversation=? WHERE id=? AND host_conversation IS NULL', thread, session.id).run();
    return dataContent({ session_id: args.session_id, pairing_code: pairingCode(args.session_id) });
  }
  if (name === 'pair_board') {
    if (!/^[a-f0-9]{12}$/i.test(args.code ?? '')) return { ...toolContent('请输入 12 位连接码。'), isError: true };
    const thread = await hostConversation(meta);
    const session = await sql(db, `SELECT MIN(id) AS id FROM sessions
      WHERE owner=? AND SUBSTR(REPLACE(id,'-',''),1,12)=? AND (? IS NULL OR host_conversation IS NULL OR host_conversation=?)
      HAVING COUNT(*)=1`, owner, args.code.toLowerCase(), thread, thread).first();
    if (!session) return { ...toolContent('连接码无效。请在当前练习对话里重新获取连接码。'), isError: true };
    return dataContent({ bound_session: session.id });
  }
  if (name === 'writing_board') {
    const thread = await hostConversation(meta);
    const session = thread && await sql(db, `SELECT id FROM sessions WHERE owner=? AND host_conversation=?
      ORDER BY created DESC, rowid DESC LIMIT 1`, owner, thread).first();
    return dataContent({ bound_session: session?.id ?? null });
  }
  if (name === 'open_board' || name === 'open_inline_board' || name === 'check_board_loading') {
    recordStage(db, ctx, name);
    return toolContent(tools.find(item => item.name === name).title);
  }
  if (name === 'board_status') {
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
  if (name === 'begin_practice') {
    const id = crypto.randomUUID();
    await sql(db, 'INSERT INTO sessions (id,owner,created,host_conversation) VALUES (?,?,?,?)', id, owner, Date.now(), await hostConversation(meta)).run();
    return dataContent({ session_id: id, bound_session: id, pairing_code: pairingCode(id), event: eventName });
  }
  if (name === 'publish_question') {
    const question = typeof args.question === 'string' ? args.question.trim() : '';
    if (!validateId(args.session_id) || !question || question.length > 4000) return { ...toolContent('需要有效的练习会话和完整题干。'), isError: true };
    const id = crypto.randomUUID();
    const result = await sql(db, `INSERT INTO exercises (id,session_id,question,created)
      SELECT ?,id,?,? FROM sessions WHERE id=? AND owner=?
      AND NOT EXISTS (SELECT 1 FROM exercises e WHERE e.id=(
        SELECT id FROM exercises WHERE session_id=? ORDER BY created DESC, rowid DESC LIMIT 1
      ) AND e.submitted IS NULL AND NOT EXISTS (SELECT 1 FROM answer_sheets a WHERE a.exercise_id=e.id))`,
      id, question, Date.now(), args.session_id, owner, args.session_id).run();
    if (!result.meta.changes) return { ...toolContent('当前题目尚未交卷，或练习会话无效。'), isError: true };
    const subscription = await sql(db, 'SELECT expires FROM subscriptions WHERE session_id=?', args.session_id).first();
    return dataContent({ exercise_id: id, question, auto_review: subscription?.expires > Date.now() });
  }
  if (name === 'get_submission' || name === 'get_latest_submission') {
    const bySession = name === 'get_latest_submission';
    const bySubmission = !bySession && args.submission_id !== undefined;
    const id = bySession ? args.session_id : bySubmission ? args.submission_id : args.exercise_id;
    if (!validateId(id)) return { ...toolContent('需要有效的答卷、题目或练习编号。'), isError: true };
    const sheetKey = bySession ? 'a.session_id' : bySubmission ? 'a.submission_id' : 'a.exercise_id';
    const legacyKey = bySession ? 'e.session_id' : bySubmission ? 'e.submission_id' : 'e.id';
    const answer = await sql(db, `SELECT e.question,a.image,a.mime_type,a.submitted,a.submission_id AS sheet_id FROM answer_sheets a
      JOIN sessions s ON s.id=a.session_id LEFT JOIN exercises e ON e.id=a.exercise_id WHERE ${sheetKey}=? AND s.owner=?
      UNION ALL SELECT e.question,e.image,e.mime_type,e.submitted,NULL FROM exercises e
      JOIN sessions s ON s.id=e.session_id WHERE ${legacyKey}=? AND s.owner=? AND e.submission_id IS NOT NULL
      ORDER BY submitted DESC LIMIT 1`, id, owner, id, owner).first();
    if (!answer) return { ...toolContent('找不到已提交的答卷。'), isError: true };
    if (answer.sheet_id) ctx.waitUntil(sql(db, 'UPDATE answer_sheets SET review_opened=? WHERE submission_id=? AND review_opened IS NULL',
      Date.now(), answer.sheet_id).run().catch(() => console.warn('Ink Practice review receipt unavailable')));
    return { content: [{ type: 'text', text: answer.question ?? '自由作答，没有关联题干。请根据手写内容点评。' }, { type: 'image', data: answer.image, mimeType: answer.mime_type }] };
  }
  throw new RpcError(-32602, 'Unknown tool');
}

const serverInfo = { name: 'ink-practice-board', title: '手写答题板', version: '0.2.4' };
const capabilities = { tools: {}, resources: {}, events: {} };
const privateCache = { ttlMs: 0, cacheScope: 'private' };

async function dispatch(env, owner, method, params, ctx) {
  switch (method) {
    case 'server/discover': return { supportedVersions: ['2026-07-28'], capabilities, serverInfo, ...privateCache };
    case 'initialize': return {
      protocolVersion: ['2025-03-26', '2025-06-18', '2025-11-25'].includes(params.protocolVersion)
        ? params.protocolVersion : '2025-11-25', capabilities, serverInfo,
    };
    case 'ping': return {};
    case 'tools/list': return { tools, ...privateCache };
    case 'resources/list': return { resources, ...privateCache };
    case 'resources/read': {
      const resource = resources.find(item => item.uri === params.uri);
      if (!resource) {
        recordStage(env.DB, ctx, 'unknown_resource');
        throw new RpcError(-32002, 'Resource not found');
      }
      const diagnostic = params.uri === diagnosticUri || params.uri === legacyDiagnosticUri;
      const variant = resource.mimeType === 'text/html+skybridge' ? 'legacy' : 'standard';
      recordStage(env.DB, ctx, `${diagnostic ? 'diagnostic' : 'board'}_resource_${variant}`);
      const presentation = resource._meta['openai/ui'].preferredDisplayMode ?? 'unknown';
      const usesPairing = threadBoardResources.has(params.uri);
      const historical = chatBoundResources.has(params.uri);
      const bound = usesPairing || historical;
      const text = diagnostic ? diagnosticHtml : boardHtml
        .replace('data-presentation="unknown"', `data-presentation="${presentation}"`)
        .replace('data-chat-bound="false"', `data-chat-bound="${bound}"`)
        .replace('data-pairing="false"', `data-pairing="${usesPairing}"`)
        .replace('data-historical="false"', `data-historical="${historical}"`);
      return { contents: [{ ...resource, text }], ...privateCache };
    }
    case 'events/list': return { events: [event] };
    case 'events/subscribe':
    case 'events/unsubscribe': return updateSubscription(env.DB, owner, method, params);
    case 'tools/call': return callTool(env.DB, owner, params.name, params.arguments ?? {}, ctx, params._meta);
    default: throw new RpcError(-32601, 'Method not found');
  }
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === '/health' && request.method === 'GET') return Response.json({ ok: true });
    if (pathname !== '/mcp') return new Response('请在 ChatGPT 的插件侧栏打开手写答题板。', { status: 404 });
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } });
    let message;
    try { message = await request.json(); } catch {
      return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Invalid JSON' } });
    }
    if (message?.jsonrpc !== '2.0' || typeof message?.method !== 'string') {
      return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid JSON-RPC request' } });
    }
    if (!Object.hasOwn(message, 'id')) return new Response(null, { status: 202 });
    const owner = request.headers.get('oai-authenticated-user-id');
    const envelope = { jsonrpc: '2.0', id: message.id };
    try {
      if (!owner && /^(?:tools\/call|events\/(?:un)?subscribe)$/.test(message.method)) {
        throw new RpcError(-32001, 'Open the connected plugin from your ChatGPT account');
      }
      const result = await dispatch(env, owner, message.method, message.params ?? {}, ctx);
      const response = message.method === 'initialize' ? result : { resultType: 'complete', ...result };
      if (message.method === 'resources/read' || message.params?.name === 'open_board') {
        console.info('Ink Practice board opened:', message.method);
      }
      return Response.json({ ...envelope, result: response });
    } catch (error) {
      if (!(error instanceof RpcError)) console.error('Ink Practice failed:', message.method, error.message);
      return Response.json({ ...envelope, error: error instanceof RpcError
        ? { code: error.code, message: error.message, data: error.data }
        : { code: -32603, message: 'The board could not complete this request' } });
    }
  },
};
