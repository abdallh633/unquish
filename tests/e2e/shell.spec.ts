import { securityHeaders } from '../../csp.config.ts';
import { site } from '../../site.config.ts';
import { expect, expectAccessible, test } from './fixtures.ts';

const pages = ['/', '/styleguide.html'];

test('home page loads', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(new RegExp(site.name));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.tagline);
  await expect(page.getByRole('button', { name: 'Scan with camera' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Upload photo' })).toBeEnabled();
  await expect(page.getByRole('link', { name: /GitHub/ })).toHaveAttribute('href', site.repo);
});

for (const path of pages) {
  test(`${path} has one h1 and sends every security header`, async ({ page }) => {
    const response = await page.goto(path);
    await expect(page.locator('h1')).toHaveCount(1);
    for (const [name, value] of Object.entries(securityHeaders)) {
      expect(response?.headers()[name.toLowerCase()], name).toBe(value);
    }
  });

  test(`${path} does not scroll sideways on a small phone`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(path);
    await expect(page.locator('#theme-toggle svg')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${path} has no axe violations in ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
      await expect(page.locator('#theme-toggle svg')).toBeVisible();
      await expectAccessible(page);
    });
  }
}

test('the self-hosted fonts are used', async ({ page }) => {
  await page.goto('/styleguide.html');
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter((font) => font.status === 'loaded')
      .map((font) => `${font.family.replaceAll('"', '')} ${font.weight}`);
  });
  expect(loaded.sort()).toEqual([
    'IBM Plex Mono 400',
    'IBM Plex Mono 500',
    'IBM Plex Sans 400',
    'IBM Plex Sans 500',
    'IBM Plex Sans 600',
  ]);
});

test('theme toggle switches and is remembered', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'light');

  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(17, 20, 19)');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');

  // Back to the device's own theme: the site follows the device again.
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveAttribute('data-theme', 'dark');
});

test('without JavaScript there is no theme button that does nothing', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('#theme-toggle')).toBeHidden();
  await context.close();
});
