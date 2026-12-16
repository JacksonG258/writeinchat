import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

const [server, template, css, script, bridge, receiptTemplate, receiptScript] = await Promise.all(
  ['src/server.js', 'src/board.html', 'src/board.css', 'src/board.js', 'src/bridge.js', 'src/receipt.html', 'src/receipt.js']
    .map((path) => readFile(path, 'utf8')),
);
// Keep the old renderer intact and guard its two unbound board_status calls.
// A test card must never read the user's latest two-device session on startup.
const [oldHtml, oldCss, oldScript] = await Promise.all(
  ['board.html','board.css','board.js'].map(file => readFile('src/ipad-test-v020/' + file, 'utf8')),
);
const isolated = oldScript
  .replace('    const bindingAtRequest = boundSession;', `    if (!boundSession) {
      setTimeout(poll, 500);
      return;
    }
    const bindingAtRequest = boundSession;`)
  .replace('{ inputProbe: kind, presentation }', '{ inputProbe: kind, presentation, session_id: boundSession }');
const comparisonHtml = oldHtml.replace('/* BOARD_CSS */', () => oldCss)
  .replace('/* BOARD_JS */', () => isolated);
// The production solo board uses B's fullscreen handshake and markup. A
// conversation-bound solo sheet can request feedback without a subscription.
const soloFullHtml = comparisonHtml
  .replace('data-presentation="unknown"', 'data-presentation="fullscreen"')
  .replace("requestedMode === 'inline' && boundSession === sessionId", "session.mode === 'solo' && boundSession === sessionId")
  .replace('sendFollowUpMessage({ prompt })', 'sendFollowUpMessage({ prompt, scrollToBottom: false })')
  .replace("rpc('ui/message', { role: 'user',", "rpc('ui/message', { _meta: { 'openai/message': { target: 'active', send: true } }, role: 'user',")
  .replace('逐步点评并指出第一处错误，先给提示。', '在当前对话中保留原题，逐步点评并指出第一处错误，先给提示。不要打开答题板。');
const withBridge = html => html.replace('/* BRIDGE_JS */', () => bridge);
const receipt = withBridge(receiptTemplate).replace('/* RECEIPT_JS */', () => receiptScript);
const board = withBridge(template).replace('/* BOARD_CSS */', () => css)
  .replace('/* BOARD_JS */', () => script);

await mkdir('dist/server', { recursive: true });
await mkdir('dist/.openai', { recursive: true });
await writeFile('dist/server/index.js', `const soloFullHtml = ${JSON.stringify(soloFullHtml)};\nconst comparisonHtml = ${JSON.stringify(comparisonHtml)};\nconst receiptHtml = ${JSON.stringify(receipt)};\nconst boardHtml = ${JSON.stringify(board)};\n${server}`);
await cp('.openai/hosting.json', 'dist/.openai/hosting.json');
