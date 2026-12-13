import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';

export { expect };

export interface Guard {
  /** Everything the page did wrong so far. */
  readonly problems: readonly string[];
  /** Do not fail this test on problems. Only for tests of the guard itself. */
  expectProblems(): void;
}

/**
 * The privacy guard. It runs in every test that imports `test` from this file, and fails the
 * test on a request to another origin, a CSP violation, a console error or an uncaught error.
 */
export const test = base.extend<{ guard: Guard }>({
  guard: [
    async ({ context, baseURL }, use) => {
      if (!baseURL) throw new Error('The guard needs a baseURL');
      const { origin, host } = new URL(baseURL);
      const problems: string[] = [];
      const state = { problemsExpected: false };

      const checkOrigin = (address: string) => {
        const url = new URL(address);
        const local = url.origin === origin || (url.protocol === 'ws:' && url.host === host);
        // blob: and data: stay inside the page.
        if (local || url.protocol === 'blob:' || url.protocol === 'data:') return;
        problems.push(`request to another origin: ${address}`);
      };

      // On the context, so new tabs and workers are covered too.
      context.on('request', (request) => {
        checkOrigin(request.url());
      });
      context.on('page', (page) => {
        page.on('websocket', (socket) => {
          checkOrigin(socket.url());
        });
      });
      context.on('console', (message) => {
        if (message.type() === 'error') problems.push(`console error: ${message.text()}`);
      });
      context.on('weberror', (error) => {
        problems.push(`page error: ${error.error().message}`);
      });

      await context.exposeBinding('reportCspViolation', (_source, text: string) => {
        problems.push(`CSP violation: ${text}`);
      });
      await context.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (event) => {
          const report = Reflect.get(window, 'reportCspViolation') as (text: string) => void;
          report(`${event.effectiveDirective} blocked ${event.blockedURI}`);
        });
      });

      await use({
        problems,
        expectProblems() {
          state.problemsExpected = true;
        },
      });

      if (!state.problemsExpected) {
        expect(problems, 'the page broke the privacy or security rules').toEqual([]);
      }
    },
    { auto: true },
  ],
});

export async function expectAccessible(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(' | ')}`),
  ).toEqual([]);
}
