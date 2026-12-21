import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

function spawnNpm(args) {
  const options = { stdio: 'inherit' };
  if (process.platform !== 'win32') return spawn('npm', args, options);

  // Windows cannot spawn a .cmd file directly.
  const npmCli = process.env.npm_execpath;
  if (npmCli) return spawn(process.execPath, [npmCli, ...args], options);
  return spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/c', 'npm.cmd', ...args], options);
}

async function run(args) { await new Promise((resolve,reject)=>{const child=spawnNpm(args);child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(new Error(`Command exited ${code}`)));}); }
if(!existsSync('dist/index.html'))await run(['run','build']);
const children=[spawnNpm(['exec','--','wrangler','dev','--port','8787']),spawnNpm(['exec','--','vite','--host','0.0.0.0'])];
let stopping=false;
function stop(){if(stopping)return;stopping=true;children.forEach(child=>child.kill('SIGTERM'));}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
children.forEach(child=>{child.on('error',()=>{process.exitCode=1;stop();});child.on('exit',code=>{if(code&&!stopping){process.exitCode=code;stop();}});});
