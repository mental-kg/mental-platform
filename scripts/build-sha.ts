import { execFileSync } from 'node:child_process';

export function resolveBuildSha(
  supplied = process.env.VITE_BUILD_SHA,
  cwd = process.cwd(),
): string {
  let candidate = supplied;
  if (!candidate) {
    try {
      candidate = execFileSync('git', ['rev-parse', 'HEAD'], {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
    } catch {
      return '0000000';
    }
  }
  return candidate === candidate.trim() && /^[a-f0-9]{7,40}$/.test(candidate)
    ? candidate
    : '0000000';
}
