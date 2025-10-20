#!/usr/bin/env node
import { spawn } from 'node:child_process';

async function main() {
  const command = spawn('npx', ['supabase', 'db', 'push'], {
    stdio: 'inherit',
    shell: process.platform === 'win32'
  });

  command.on('close', (code) => {
    if (code !== 0) {
      process.exit(code ?? 1);
    }
  });
}

await main();
