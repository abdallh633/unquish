import { globSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { site } from '../../site.config.ts';

// Addresses that are only names or links. The browser never loads anything from them.
// `.test` is reserved for examples and never exists.
const ALLOWED = ['www.w3.org', 'github.com', new URL(site.url).hostname];
const isAllowed = (host: string) => ALLOWED.includes(host) || host.endsWith('.test');

test('the built site has no address of another server in it', () => {
  const files = globSync('dist/**/*.{html,js,css,svg}');
  expect(files.length).toBeGreaterThan(5);
  const hosts = files.flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/https?:\/\/([\w.-]+)/g)].map(
      (match) => match[1] ?? '',
    ),
  );
  expect([...new Set(hosts)].filter((host) => !isAllowed(host))).toEqual([]);
});
