import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const directory = mkdtempSync(join(tmpdir(), 'mental-archive-build-'));
try {
  const archive = execFileSync('git', ['archive', 'HEAD'], {
    maxBuffer: 100 * 1024 * 1024,
  });
  execFileSync('tar', ['-x', '-C', directory], { input: archive });
  symlinkSync(resolve('node_modules'), join(directory, 'node_modules'));
  execFileSync('pnpm', ['build'], {
    cwd: directory,
    env: { ...process.env, VITE_BUILD_SHA: '' },
    stdio: 'inherit',
  });
  console.log('Archive build passed without .git or VITE_BUILD_SHA.');
} finally {
  rmSync(directory, { recursive: true, force: true });
}
