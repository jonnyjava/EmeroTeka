import { spawn } from 'node:child_process';
import path from 'node:path';

const rawArgs = process.argv.slice(2);
const nextArgs = ['dev'];
let hasPort = false;

for (let i = 0; i < rawArgs.length; i++) {
  const arg = rawArgs[i];

  if (arg === '--host') {
    const next = rawArgs[i + 1];
    if (next && !next.startsWith('-')) {
      nextArgs.push('-H', next);
      i++;
    } else {
      nextArgs.push('-H', '0.0.0.0');
    }
    continue;
  }

  if (arg.startsWith('--host=')) {
    const hostVal = arg.slice('--host='.length) || '0.0.0.0';
    nextArgs.push('-H', hostVal);
    continue;
  }

  if (arg === '-p' || arg === '--port' || arg.startsWith('--port=')) {
    hasPort = true;
  }

  nextArgs.push(arg);
}

if (!hasPort) {
  nextArgs.push('-p', '3000');
}

const nextBin = path.resolve(process.cwd(), 'node_modules/.bin/next');
const child = spawn(nextBin, nextArgs, { stdio: 'inherit' });

const forwardSignal = (signal) => {
  if (!child.killed) {
    child.kill(signal);
  }
};

process.on('SIGINT', () => forwardSignal('SIGINT'));
process.on('SIGTERM', () => forwardSignal('SIGTERM'));

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
