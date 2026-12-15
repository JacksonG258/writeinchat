import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

const [server, template, css, script, bridge, receiptTemplate, receiptScript, practiceChat] = await Promise.all(
  ['src/server.js', 'src/board.html', 'src/board.css', 'src/board.js', 'src/bridge.js', 'src/receipt.html', 'src/receipt.js', 'src/practice-chat.js']
    .map((path) => readFile(path, 'utf8')),
);
const withBridge = html => html.replace('/* BRIDGE_JS */', () => bridge);
const receipt = withBridge(receiptTemplate).replace('/* RECEIPT_JS */', () => receiptScript);
const board = withBridge(template).replace('/* BOARD_CSS */', () => css)
  .replace('/* BOARD_JS */', () => script.replace('/* PRACTICE_CHAT */', () => practiceChat));

await mkdir('dist/server', { recursive: true });
await mkdir('dist/.openai', { recursive: true });
await writeFile('dist/server/index.js', `const receiptHtml = ${JSON.stringify(receipt)};\nconst boardHtml = ${JSON.stringify(board)};\n${server}`);
await cp('.openai/hosting.json', 'dist/.openai/hosting.json');
