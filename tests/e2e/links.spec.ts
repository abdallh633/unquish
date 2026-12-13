import type { Page } from '@playwright/test';
import { expect, expectAccessible, test } from './fixtures.ts';
import { upload } from './scan-page.ts';

const link = (page: Page) => page.locator('#codes .link-item').first();
const visit = (page: Page) => link(page).locator('.visit').first();

for (const { file, site, notes } of [
  { file: 'url-homograph', site: 'xn--nrthwind-bank-i7k.test', notes: ['different alphabets'] },
  { file: 'url-homograph-xn', site: 'xn--nrthwind-bank-i7k.test', notes: ['different alphabets'] },
  { file: 'url-userinfo', site: 'evil.test', notes: ['looks like a web address'] },
  { file: 'url-ip-decimal', site: '203.0.113.7', notes: ['unusual form', 'not encrypted'] },
  { file: 'url-shortener', site: 'bit.ly', notes: ['short link'] },
  { file: 'url-dynamic-qr', site: 'qrco.de', notes: ['change the target'] },
  { file: 'url-subdomain', site: 'evil.test', notes: ['many parts in front'] },
  { file: 'url-download', site: 'files.example', notes: ['may download'] },
  { file: 'url-lookalike', site: 'paymeter-c1ty.test', notes: ['city or government', 'digit'] },
  { file: 'intent-lookalike', site: 'paymeter-c1ty.test', notes: ['city or government'] },
]) {
  test(`${file}: shows the real site and what is unusual`, async ({ page, guard }) => {
    const asked: string[] = [];
    page.context().on('request', (request) => {
      const { protocol, hostname } = new URL(request.url());
      // blob: is the photo itself.
      if (protocol !== 'blob:') asked.push(hostname);
    });
    await page.goto('/');
    await upload(page, `payload/${file}.png`);
    await expect(visit(page)).toHaveText(site);
    for (const note of notes) {
      await expect(link(page).locator('.notes').getByText(note)).toBeVisible();
    }
    // Nothing is opened, loaded or looked up, and there is nothing to click.
    await expect(page.locator('#codes a, #codes img, #codes iframe')).toHaveCount(0);
    expect([...new Set(asked)]).toEqual([new URL(page.url()).hostname]);
    expect(guard.problems).toEqual([]);
  });
}

test('shows a link inside a link', async ({ page }) => {
  await page.goto('/');
  await upload(page, 'payload/url-redirect.png');
  await expect(page.locator('#codes .visit')).toHaveText(['example.com', 'evil.test']);
  await expect(link(page).getByText('Link inside this link')).toBeVisible();
});

test('the page loads without the analysis', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(new URL(request.url()).pathname);
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(scripts.join(' ')).not.toContain('decoder.worker');
  await upload(page, 'payload/url-lookalike.png');
  await expect(visit(page)).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`link results are accessible and fit on a small phone (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');
    for (const name of [
      'url-homograph',
      'url-userinfo',
      'url-redirect',
      'url-subdomain',
      'url-long',
    ]) {
      await upload(page, `payload/${name}.png`);
      await expectAccessible(page);
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width, name).toBeLessThanOrEqual(320);
    }
  });
}
