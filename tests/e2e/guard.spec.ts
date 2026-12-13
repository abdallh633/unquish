import { expect, test } from './fixtures.ts';

// These tests break the rules on purpose, to prove that the guard notices.

const OTHER_ORIGIN = 'https://tracker.example.test/pixel';

test.fail('a problem makes the test fail', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    console.error('logged');
  });
});

test('reports a request to another origin', async ({ page, guard }) => {
  guard.expectProblems();
  // Without the CSP, so that the request is really sent. It is answered here, not on the network.
  await page.route('/', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { 'content-type': 'text/html' } });
  });
  await page.route(OTHER_ORIGIN, (route) =>
    route.fulfill({ body: 'ok', headers: { 'access-control-allow-origin': '*' } }),
  );
  await page.goto('/');
  await page.evaluate((url) => fetch(url).then(() => undefined), OTHER_ORIGIN);
  expect(guard.problems).toEqual([`request to another origin: ${OTHER_ORIGIN}`]);
});

test('reports a CSP violation', async ({ page, guard }) => {
  guard.expectProblems();
  await page.goto('/');
  await page.evaluate((url) => fetch(url).catch(() => undefined), OTHER_ORIGIN);
  await expect
    .poll(() => guard.problems.join('\n'))
    .toContain(`CSP violation: connect-src blocked ${OTHER_ORIGIN}`);
});

test('reports uncaught errors and console errors', async ({ page, guard }) => {
  guard.expectProblems();
  await page.goto('/');
  await page.evaluate(() => {
    console.error('logged');
    setTimeout(() => {
      throw new Error('thrown');
    });
  });
  await expect
    .poll(() => guard.problems)
    .toEqual(expect.arrayContaining(['console error: logged', 'page error: thrown']));
});

test('the browser refuses to parse strings as HTML (Trusted Types)', async ({ page, guard }) => {
  guard.expectProblems();
  await page.goto('/');
  const error = await page.evaluate(() => {
    try {
      // Reflect.set, because ESLint does not allow a normal assignment.
      Reflect.set(document.body, 'innerHTML', '<b>x</b>');
      return 'no error';
    } catch (e) {
      return String(e);
    }
  });
  expect(error).toContain('TypeError');
  await expect
    .poll(() => guard.problems.join('\n'))
    .toContain('CSP violation: require-trusted-types-for');
});

for (const url of ['/theme-init.js', 'blob:', 'data:text/javascript,1']) {
  test(`the browser refuses a worker from ${url}`, async ({ page, guard }) => {
    guard.expectProblems();
    await page.goto('/');
    const error = await page.evaluate((address) => {
      const target = address === 'blob:' ? URL.createObjectURL(new Blob(['1'])) : address;
      try {
        // Reflect.construct, because ESLint does not allow `new Worker` here.
        Reflect.construct(Worker, [target]);
        return 'no error';
      } catch (e) {
        return String(e);
      }
    }, url);
    expect(error).toContain('TypeError');
  });
}
