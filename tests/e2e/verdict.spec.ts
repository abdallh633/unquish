import type { Page } from '@playwright/test';
import { expect, expectAccessible, test } from './fixtures.ts';
import { status, upload } from './scan-page.ts';

const OFFLINE_NOTE = "We checked this link offline. We can't see the page itself, so stay alert.";

const codes = (page: Page) => page.locator('#codes .code-item');
const photo = (page: Page) => page.locator('#codes .scan-verdict');
const badge = (page: Page) => codes(page).first().locator('.badge');
const titles = (page: Page) => codes(page).first().locator('.finding-title');

for (const { file, level, finding } of [
  {
    file: 'url-lookalike',
    level: 'Likely dangerous',
    finding: 'It looks like a city or government site, but it is not one',
  },
  {
    file: 'url-userinfo',
    level: 'Likely dangerous',
    finding: 'The link hides where it really goes',
  },
  { file: 'javascript', level: 'Likely dangerous', finding: 'This code contains a program' },
  { file: 'wifi-open', level: 'Be careful', finding: 'This Wi-Fi has no password' },
  { file: 'emvco-wrong-crc', level: 'Be careful', finding: 'damaged or was changed' },
  { file: 'wifi', level: 'Information', finding: 'Only join if you know whose network this is' },
  { file: 'emvco', level: 'Information', finding: 'Check the name and the amount before you pay' },
  { file: 'otpauth', level: 'Information', finding: 'This code contains a login secret' },
  { file: 'url-shortener', level: 'Information', finding: "We can't see where this short link" },
]) {
  test(`${file}: ${level}`, async ({ page, guard }) => {
    await page.goto('/');
    await upload(page, `payload/${file}.png`);
    await expect(badge(page)).toHaveText(level);
    await expect(badge(page).locator('svg')).toBeVisible();
    await expect(titles(page).first()).toContainText(finding);
    // Read aloud by screen readers.
    await expect(status(page)).toHaveText(`Found 1 QR code. ${level}.`);
    await expect(photo(page)).toHaveCount(0);
    await expect(page.getByText(OFFLINE_NOTE)).toHaveCount(0);
    await expect(page.locator('#codes a')).toHaveCount(0);
    expect(guard.problems).toEqual([]);
  });
}

test('an honest link: no warning signs, and what we cannot see', async ({ page }) => {
  await page.goto('/');
  await upload(page, 'payload/url-menu.png');
  await expect(badge(page)).toHaveText('No warning signs');
  await expect(codes(page).getByText(OFFLINE_NOTE)).toBeVisible();
  await expect(titles(page)).toHaveCount(0);
});

test('plain text has no line about links', async ({ page }) => {
  await page.goto('/');
  await upload(page, 'payload/text.png');
  await expect(badge(page)).toHaveText('No warning signs');
  await expect(page.getByText(OFFLINE_NOTE)).toHaveCount(0);
});

test('a sticker over another code: the warning comes first', async ({ page }) => {
  await page.goto('/');
  await upload(page, 'multiple/sticker.png');
  await expect(photo(page).locator('.badge')).toHaveText('Likely dangerous');
  await expect(photo(page).locator('.finding-title')).toHaveText(
    'A code may have been stuck over another one',
  );
  await expect(status(page)).toHaveText('Found 2 QR codes. Likely dangerous.');
  await expect(codes(page)).toHaveCount(2);
  await expect(page.locator('#codes > :first-child')).toHaveClass('scan-verdict');
  // No green badge next to the warning: this code can be the sticker.
  await expect(page.locator('#codes .badge-safe')).toHaveCount(0);
  await expect(codes(page).getByText('Read the warning about the whole photo first')).toBeVisible();
});

for (const { file, finding } of [
  { file: 'same-site', finding: 'There is more than one code in this photo' },
  { file: 'two-sites', finding: 'The codes lead to different websites' },
  { file: 'three', finding: 'There is more than one code in this photo' },
]) {
  test(`multiple/${file}: only information`, async ({ page }) => {
    await page.goto('/');
    await upload(page, `multiple/${file}.png`);
    await expect(photo(page).locator('.badge')).toHaveText('Information');
    await expect(photo(page).locator('.finding-title')).toHaveText(finding);
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`every level is accessible and fits on a small phone (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');
    for (const file of [
      'payload/url-menu',
      'payload/wifi',
      'payload/wifi-open',
      'payload/url-lookalike',
      'multiple/sticker',
    ]) {
      await upload(page, `${file}.png`);
      await expectAccessible(page);
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width, file).toBeLessThanOrEqual(320);
    }
  });
}
