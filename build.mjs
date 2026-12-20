import { minify } from 'terser';
import { cp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';

const [serverTemplate, template, css, script, bridge, receiptTemplate, receiptScript, review] = await Promise.all(
  ['src/server.js', 'src/board.html', 'src/board.css', 'src/board.js', 'src/bridge.js', 'src/receipt.html', 'src/receipt.js', 'src/review.js']
    .map((path) => readFile(path, 'utf8')),
);
const messages = JSON.parse(await readFile('src/messages.json','utf8'));
const serverMessages = JSON.parse(await readFile('src/server-messages.json','utf8'));
const uiScript = await readFile('src/i18n.js','utf8');
function localized(html, extra = '') {
  // Avoid shipping unrelated practice prompts in the freehand widget.
  const labels = Object.entries(messages).filter(([key]) =>
    html.includes(key) || extra.includes(key) || uiScript.includes(key));
  if (html.includes('async function tool(')) labels.push(...errors);
  const script = uiScript.replace('/* MESSAGES */ {}', () => JSON.stringify(Object.fromEntries(labels)));
  return html.replace('<script>', () => '<script>' + script + '\n');
}
const relayServer = await readFile('src/relay-server.js','utf8');
const chatLanguage = await readFile('src/chat-language.js','utf8');
const paperStyles = JSON.stringify(JSON.parse(await readFile('src/paper-styles.json','utf8')));
const workerSource = serverTemplate.replace('/* PAPER_STYLES */ {}',()=>paperStyles).replace('/* RELAY_SERVER */',()=>relayServer)
  .replace('/* CHAT_LANGUAGE */',()=>chatLanguage);
const errors = Object.entries(serverMessages).filter(([key,value]) =>
  workerSource.includes("'" + value + "'") ||
  workerSource.includes("cardError('" + key + "'") || workerSource.includes("toolContent('" + key + "'"));
const server = workerSource.replace('/* SERVER_MESSAGES */ {}', () => JSON.stringify({
  ...serverMessages, ...Object.fromEntries(Object.entries(messages).filter(([key]) => workerSource.includes(key)))
}));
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
const comparisonHtml = localized(oldHtml.replace('/* BOARD_CSS */', () => oldCss)
  .replace('/* BOARD_JS */', () => review + '\n' + isolated));
const [mark, design, palette, controls, drawing, header, headerJs] = await Promise.all(
  ['src/mark.svg', 'src/design.css', 'src/palette.html', 'src/palette.js', 'src/ink.js', 'src/header.html', 'src/header.js'].map(file => readFile(file, 'utf8')),
);
const style = design + await readFile('docs/paper.css','utf8') + await readFile('docs/ink-tools.css','utf8');
const paperPicker = await readFile('src/paper-style.html','utf8');
const paperScript = await readFile('docs/ink-tools.js','utf8') + '\n' + await readFile('docs/paper-export.js','utf8') + '\n' + (await readFile('src/paper-style.js','utf8')).replace('/* PAPER_STYLES */ {}',()=>paperStyles);
const paperInput = await readFile('src/paper-input.js', 'utf8');
// Self-contained math in sandboxed frames, without requests to a CDN.
const katexRoot = 'node_modules/katex/';
const [katexJs,katexCss,license,mathJs,mathCss] = await Promise.all([
  katexRoot+'dist/katex.min.js',katexRoot+'dist/katex.min.css',katexRoot+'LICENSE','src/math.js','src/math.css'
].map(file=>readFile(file,'utf8')));
const fonts = new Map();
for (const [,file] of katexCss.matchAll(/url\((fonts\/[\w-]+\.woff2)\)/g)) {
  fonts.set(file,(await readFile(katexRoot+'dist/'+file)).toString('base64'));
}
const cssWithFonts = katexCss.replace(/src:url\((fonts\/[\w-]+\.woff2)\)[^}]+/g,
  (_,file)=>'src:url(data:font/woff2;base64,'+fonts.get(file)+') format("woff2")');
const mathStyle = cssWithFonts + '\n' + mathCss;
const mathScript = '/* '+license+' */\n'+katexJs+'\n;'+mathJs;
const transport = await readFile('src/transport.js', 'utf8');
const languageHtml = localized((await readFile('src/language.html','utf8'))
  .replace('/* TRANSPORT */',()=>transport));
const statusPoll = await readFile('src/status-poll.js', 'utf8');
const withBridge = html => html.replace('</style>',()=> mathStyle + '\n</style>')
  .replace('/* BRIDGE_JS */', () => review + '\n' + transport + '\n' + statusPoll + '\n' + bridge + '\n;' + mathScript);
const [soloTemplate, soloCss, soloJs] = await Promise.all(
  ['html', 'css', 'js'].map(ext => readFile('src/solo/board.' + ext, 'utf8')),
);
function renderBoard(html, layout, logic) {
  return localized(withBridge(html)
    .replace('<!-- HEADER -->', () => header.trim())
    .replaceAll('<!-- MARK -->', () => mark.trim())
    .replace('<!-- PALETTE -->', () => palette)
  .replace('<!-- PAPER_STYLE -->', () => paperPicker)
    .replace('/* BOARD_CSS */', () => style + '\n' + layout)
    .replace('/* BOARD_JS */', () => paperScript + '\n' + headerJs + '\n' + logic.replace('/* PAPER_INPUT_JS */', () => paperInput).replace('/* PALETTE_JS */', () => controls)
      .replace('/* INK_JS */', () => drawing)));
}
const soloHtml = renderBoard(soloTemplate, soloCss, soloJs);
const receipt = localized(withBridge(receiptTemplate).replace('/* RECEIPT_JS */', () => receiptScript));
const sheetJs = (await readFile('src/sheet.js','utf8'))
  .replace('/* INK_JS */', () => drawing)
  .replace('/* PAPER_INPUT_JS */', () => paperInput)
  .replace('/* PALETTE_JS */', () => controls);
const sheetTemplate = (await readFile('src/worksheet.html', 'utf8'))
  .replace('<!-- MARK -->', () => mark.trim())
  .replace('<!-- PALETTE -->', () => palette)
  .replace('<!-- PAPER_STYLE -->', () => paperPicker)
  .replace('/* BOARD_CSS */', () => style)
  .replace('/* WORKSHEET_JS */', () => paperScript + '\n' + sheetJs);
function sheetMarkup(labels) {
  return sheetTemplate.replace(/\{\{(title|cancel|submit|loading|area)\}\}/g, (_,key) => labels[key]);
}
const worksheetJs = await readFile('src/worksheet.js', 'utf8');
const linkJs = await readFile('src/freehand-link.js','utf8');
const cardJs = await readFile('src/card.js', 'utf8');
export const worksheet = localized(withBridge(sheetMarkup({
  title:'手写练习', cancel:'继续作答', submit:'交卷', loading:'正在加载练习…', area:'答题区',
})).replace('/* CONTROLLER_JS */', () => worksheetJs),cardJs);
// Blank paper needs neither a math bundle nor the grading bridge.
const paperNav = await readFile('src/freehand-nav.html','utf8');
const freehandJs = (await Promise.all(['src/freehand-store.js','src/canvas-guide.js','src/freehand.js']
  .map(path => readFile(path,'utf8')))).join('\n');
const freehandSource = localized(sheetMarkup({
  title:'自由书写', cancel:'取消', loading:'正在准备画布…', area:'自由书写区',
  submit:'<svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="m21 3-6.6 18-4.2-7.2L3 9.6 21 3ZM10.2 13.8 21 3"/></svg><span id="send-label">发送</span>',
})
  .replace('<html lang="zh-CN">','<html lang="zh-CN" class="freehand">')
  .replace('<span id="progress"></span>',()=>paperNav)
  .replace('</header>','<p id="guide-caption" dir="auto" aria-live="polite"></p><p id="guide-state" role="status"></p></header>')
  .replace('</style>','#guide-caption:not(:empty),#guide-state:not(:empty){padding:0 var(--edge) .6rem;overflow-wrap:anywhere}#guide-state{font-size:.9rem;color:var(--sub)}.receiving #guide-state,.receiving #guide-caption{display:none}</style>')
  .replace(/(<p id="status"[^>]*>.*?<\/p>)/, '$1<button id="keep-copy" hidden>保存本机副本</button>')
  .replace('/* BRIDGE_JS */', () => transport)
  .replace('/* CONTROLLER_JS */', () => freehandJs),linkJs);
// Retain identifiers used by the optional relay and the insertion point for its script.
const [prefix,freehandScript]=freehandSource.split('<script>');
const [body,suffix]=freehandScript.split('</script>');
const compact=await minify(body,{compress:false,mangle:false,format:{comments:/INK_LINK/}});
if (!compact.code.includes('/* INK_LINK */')) throw Error('Missing relay insertion point');
export const freehand=prefix+'<script>'+compact.code+'</script>'+suffix;
export const linked = freehand.replace('/* INK_LINK */',()=>statusPoll+'\n'+linkJs);
export const card = worksheet.replace('/* CARD_JS */', () => cardJs);
const board = renderBoard(template, css, script);

// A source checkout can build and test without a deployed ChatGPT Site.
const hosting = '.openai/hosting.json';
const configured = await readFile(hosting, 'utf8').catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return null;
});
const origin = configured === null ? 'https://writeinchat.example.invalid'
  : (await readFile('.openai/board-origin.txt', 'utf8')).trim();
if (new URL(origin).protocol !== 'https:' || new URL(origin).origin !== origin) {
  throw new Error('Expected a bare HTTPS origin in .openai/board-origin.txt');
}
const markUrl = 'data:image/svg+xml;base64,' + Buffer.from(mark).toString('base64');
await mkdir('dist/server', { recursive: true });
// Ship only the public product tour. Never expose arbitrary repository files.
const tourFiles = ['index.html','demo.js','ink-tools.js','ink-tools.css','paper-export.js','overview.css','paper.css','assets/writeinchat.png','assets/ridge.svg'];
for (const shot of ['sketch','papers','practice','tools']) for (const lang of ['en','zh']) for (const theme of ['light','dark']) {
  tourFiles.push('assets/'+shot+'-'+lang+'-'+theme+'.png');
}
const tour = {};
for (const file of tourFiles) {
  const type = {html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png'}[file.split('.').pop()];
  tour['/'+file] = [type, await readFile('docs/'+file,type==='image/png'?'base64':'utf8')];
}
const settings = `const boardOrigin = ${JSON.stringify(origin)};\nconst markUrl = ${JSON.stringify(markUrl)};\n`;
// Store the shared renderer once in the worker even though every iframe is standalone.
const pack = html => JSON.stringify(html.replace(mathScript,'/*MATH_SCRIPT*/').replace(mathStyle,'/*MATH_STYLE*/'));
const shared = 'const mathScript='+JSON.stringify(mathScript)+';\nconst mathStyle='+JSON.stringify(mathStyle)+';\n'+
  "const unpack = html => html.replace('/*MATH_SCRIPT*/',()=>mathScript).replace('/*MATH_STYLE*/',()=>mathStyle);\n";
await writeFile('dist/server/index.js', settings + shared + `const tourFiles = ${JSON.stringify(tour)};\nconst languageHtml = ${JSON.stringify(languageHtml)};\nconst freehandHtml = ${JSON.stringify(freehand)};\nconst linkedHtml = freehandHtml.replace('/* INK_LINK */',()=>${JSON.stringify(statusPoll+'\n'+linkJs)});\nconst cardHtml = unpack(${pack(card)});\nconst worksheetHtml = unpack(${pack(worksheet)});\nconst soloHtml = unpack(${pack(soloHtml)});\nconst comparisonHtml = ${JSON.stringify(comparisonHtml)};\nconst receiptHtml = unpack(${pack(receipt)});\nconst boardHtml = unpack(${pack(board)});\n${server}`);
if (configured !== null) {
  await mkdir('dist/.openai', { recursive: true });
  await cp(hosting, 'dist/.openai/hosting.json');
} else {
  await rm('dist/.openai/hosting.json', { force: true });
}
