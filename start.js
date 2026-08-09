const { spawn } = require('child_process');

console.log('===================================================');
console.log('       🚀 QUICKSHOPP DUAL SERVER LAUNCHER         ');
console.log('===================================================');
console.log('[1/2] Starting Express + MongoDB Backend (Port 8000)...');
console.log('[2/2] Starting React + Vite Frontend (Port 3000)...');
console.log('===================================================\n');

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const backend = spawn(npmCmd, ['--prefix', 'backend', 'run', 'start'], { stdio: 'inherit' });
const frontend = spawn(npmCmd, ['--prefix', 'frontend', 'run', 'dev'], { stdio: 'inherit' });

function cleanup() {
  console.log('\nShutting down servers...');
  try { backend.kill(); } catch (e) {}
  try { frontend.kill(); } catch (e) {}
  process.exit();
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
process.on('exit', cleanup);
