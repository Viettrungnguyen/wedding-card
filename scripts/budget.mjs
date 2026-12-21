import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
async function walk(dir) { const entries = await readdir(dir, { withFileTypes: true });return (await Promise.all(entries.map(e => e.isDirectory() ? walk(path.join(dir,e.name)) : path.join(dir,e.name)))).flat(); }
const files = await walk('dist');let total = 0, transfer = 0;
for(const file of files){const size=(await stat(file)).size;total+=size;transfer+=/\.(js|css|html|svg)$/.test(file)?gzipSync(await readFile(file)).byteLength:size;}
console.log(`Assets: ${(total/1024).toFixed(1)} KB raw; ${(transfer/1024).toFixed(1)} KB estimated gzip transfer, including all photos and fonts.`);
if(total>3_000_000)throw new Error('Page exceeds the 3 MB asset budget.');
