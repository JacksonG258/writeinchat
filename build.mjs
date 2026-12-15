import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

const [server, template, css, script] = await Promise.all(
  ['src/server.js', 'src/board.html', 'src/board.css', 'src/board.js']
    .map((path) => readFile(path, 'utf8')),
);
const board = template.replace('/* BOARD_CSS */', () => css)
  .replace('/* BOARD_JS */', () => script);

await mkdir('dist/server', { recursive: true });
await mkdir('dist/.openai', { recursive: true });
await writeFile('dist/server/index.js', `const boardHtml = ${JSON.stringify(board)};\n${server}`);
await cp('.openai/hosting.json', 'dist/.openai/hosting.json');
