import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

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
const withBridge = html => html.replace('/* BRIDGE_JS */', () => review + '\n' + bridge);
const [soloTemplate, soloCss, soloJs] = await Promise.all(
  ['html', 'css', 'js'].map(ext => readFile('src/solo/board.' + ext, 'utf8')),
);
function renderBoard(html, layout, logic) {
  return withBridge(html)
    .replace('<!-- HEADER -->', () => header.trim())
    .replace('<!-- MARK -->', () => mark.trim())
    .replace('<!-- SMALL_MARK -->', () => mark.trim().replaceAll('sky', 'smallsky'))
    .replace('<!-- PALETTE -->', () => palette)
    .replace('/* BOARD_CSS */', () => style + '\n' + layout)
    .replace('/* BOARD_JS */', () => headerJs + '\n' + logic.replace('/* PALETTE_JS */', () => controls)
      .replace('/* INK_JS */', () => drawing));
}
const soloHtml = renderBoard(soloTemplate, soloCss, soloJs);
const receipt = withBridge(receiptTemplate).replace('/* RECEIPT_JS */', () => receiptScript);
const board = renderBoard(template, css, script);

await mkdir('dist/server', { recursive: true });
await mkdir('dist/.openai', { recursive: true });
await writeFile('dist/server/index.js', `const soloHtml = ${JSON.stringify(soloHtml)};\nconst comparisonHtml = ${JSON.stringify(comparisonHtml)};\nconst receiptHtml = ${JSON.stringify(receipt)};\nconst boardHtml = ${JSON.stringify(board)};\n${server}`);
await cp('.openai/hosting.json', 'dist/.openai/hosting.json');
