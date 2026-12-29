import { copyFile, mkdir, readdir } from 'node:fs/promises';
import { sep } from 'node:path';

const output = 'dist/website';
await mkdir(output + '/assets', { recursive: true });
// Ship only the public product tour. Never expose arbitrary repository files.
const tourFiles = ['index.html','demo.js','ink-tools.js','ink-tools.css','paper-export.js','overview.css','paper.css','assets/writeinchat.png','assets/ridge.svg'];
for (const shot of ['sketch','papers','practice','tools']) for (const lang of ['en','zh']) for (const theme of ['light','dark']) {
  tourFiles.push('assets/'+shot+'-'+lang+'-'+theme+'.png');
}
for (const file of await readdir(output, { recursive: true })) {
  if (file !== 'assets' && !tourFiles.includes(file.split(sep).join('/'))) throw new Error('Unexpected website file: ' + file);
}
for (const file of tourFiles) await copyFile('docs/' + file, output + '/' + file);
