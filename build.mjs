import { cp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';

const [server, template, css, script, bridge, receiptTemplate, receiptScript, review] = await Promise.all(
  ['src/server.js', 'src/board.html', 'src/board.css', 'src/board.js', 'src/bridge.js', 'src/receipt.html', 'src/receipt.js', 'src/review.js']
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
  .replace('/* BOARD_JS */', () => review + '\n' + isolated);
const [mark, style, palette, controls, drawing, header, headerJs] = await Promise.all(
  ['src/mark.svg', 'src/design.css', 'src/palette.html', 'src/palette.js', 'src/ink.js', 'src/header.html', 'src/header.js'].map(file => readFile(file, 'utf8')),
);
const paperInput = await readFile('src/paper-input.js', 'utf8');
const withBridge = html => html.replace('/* BRIDGE_JS */', () => review + '\n' + bridge);
const [soloTemplate, soloCss, soloJs] = await Promise.all(
  ['html', 'css', 'js'].map(ext => readFile('src/solo/board.' + ext, 'utf8')),
);
function renderBoard(html, layout, logic) {
  return withBridge(html)
    .replace('<!-- HEADER -->', () => header.trim())
    .replaceAll('<!-- MARK -->', () => mark.trim())
    .replace('<!-- PALETTE -->', () => palette)
    .replace('/* BOARD_CSS */', () => style + '\n' + layout)
    .replace('/* BOARD_JS */', () => headerJs + '\n' + logic.replace('/* PAPER_INPUT_JS */', () => paperInput).replace('/* PALETTE_JS */', () => controls)
      .replace('/* INK_JS */', () => drawing));
}
const soloHtml = renderBoard(soloTemplate, soloCss, soloJs);
const receipt = withBridge(receiptTemplate).replace('/* RECEIPT_JS */', () => receiptScript);
const worksheetJs = await readFile('src/worksheet.js', 'utf8');
export const worksheet = withBridge(await readFile('src/worksheet.html', 'utf8'))
  .replace('<!-- MARK -->', () => mark.trim())
  .replace('<!-- PALETTE -->', () => palette)
  .replace('/* BOARD_CSS */', () => style)
  .replace('/* WORKSHEET_JS */', () => worksheetJs.replace('/* INK_JS */', () => drawing)
    .replace('/* PAPER_INPUT_JS */', () => paperInput).replace('/* PALETTE_JS */', () => controls));
const cardJs = await readFile('src/card.js', 'utf8');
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
const settings = `const boardOrigin = ${JSON.stringify(origin)};\nconst markUrl = ${JSON.stringify(markUrl)};\n`;
await writeFile('dist/server/index.js', settings + `const cardHtml = ${JSON.stringify(card)};\nconst worksheetHtml = ${JSON.stringify(worksheet)};\nconst soloHtml = ${JSON.stringify(soloHtml)};\nconst comparisonHtml = ${JSON.stringify(comparisonHtml)};\nconst receiptHtml = ${JSON.stringify(receipt)};\nconst boardHtml = ${JSON.stringify(board)};\n${server}`);
if (configured !== null) {
  await mkdir('dist/.openai', { recursive: true });
  await cp(hosting, 'dist/.openai/hosting.json');
} else {
  await rm('dist/.openai/hosting.json', { force: true });
}
