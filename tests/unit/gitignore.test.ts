import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// Exit code 0: ignored. 1: not ignored. Anything else: git itself failed.
const checkIgnore = (path: string) =>
  spawnSync('git', ['check-ignore', '--quiet', '--no-index', path]).status;

describe('.gitignore', () => {
  it.each(['private/x.md', 'notes/x.md', '.env', '.env.production', 'settings.local.json'])(
    'ignores %s',
    (path) => {
      expect(checkIgnore(path)).toBe(0);
    },
  );

  it('does not ignore normal files', () => {
    expect(checkIgnore('src/main.ts')).toBe(1);
  });
});
