import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

const [server, template, css, script, bridge, receiptTemplate, receiptScript] = await Promise.all(
  ['src/server.js', 'src/board.html', 'src/board.css', 'src/board.js', 'src/bridge.js', 'src/receipt.html', 'src/receipt.js']
    .map((path) => readFile(path, 'utf8')),
);
// Keep the v0.2.0 conversation board independent of the dual-device app.
const [soloTemplate, soloCss, soloScript] = await Promise.all(
  ['board.html', 'board.css', 'board.js'].map(name => readFile('src/solo-v020/' + name, 'utf8')),
);
const soloHtml = soloTemplate.replace('/* BOARD_CSS */', () => soloCss)
  .replace('/* BOARD_JS */', () => soloScript)
  .replace('data-presentation="unknown"', 'data-presentation="inline"');

const withBridge = html => html.replace('/* BRIDGE_JS */', () => bridge);
const receipt = withBridge(receiptTemplate).replace('/* RECEIPT_JS */', () => receiptScript);
const board = withBridge(template).replace('/* BOARD_CSS */', () => css)
  .replace('/* BOARD_JS */', () => script);

await mkdir('dist/server', { recursive: true });
await mkdir('dist/.openai', { recursive: true });
await writeFile('dist/server/index.js', `const soloHtml = ${JSON.stringify(soloHtml)};\nconst receiptHtml = ${JSON.stringify(receipt)};\nconst boardHtml = ${JSON.stringify(board)};\n${server}`);
await cp('.openai/hosting.json', 'dist/.openai/hosting.json');
