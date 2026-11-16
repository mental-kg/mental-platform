import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveBuildSha } from '../scripts/build-sha';

describe('archive build release', () => {
  it('uses the supplied SHA without requiring a Git checkout', () => {
    expect(resolveBuildSha('a'.repeat(40), '/missing-checkout')).toBe(
      'a'.repeat(40),
    );
    expect(resolveBuildSha('abcdef0')).toBe('abcdef0');
  });
  it.each(['INVALID', 'abc123', 'a'.repeat(41), ' abcdef0', 'abcdef0\n'])(
    'rejects invalid supplied SHA %j',
    (sha) => {
      expect(resolveBuildSha(sha)).toBe('0000000');
    },
  );
  it('falls back without Git metadata', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'mental-build-sha-'));
    try {
      expect(resolveBuildSha('', cwd)).toBe('0000000');
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });
  it('uses a valid release with or without checkout metadata', () => {
    expect(resolveBuildSha('')).toMatch(/^[a-f0-9]{7,40}$/);
  });
});
