import { expect, test } from '../tests/e2e/fixtures.ts';
import { upload } from '../tests/e2e/scan-page.ts';

// Change this in every step that takes new screenshots.
const FOLDER = 'docs/screenshots/step-02';

const views = [
  { name: 'empty', file: null },
  { name: 'one-result', file: 'payload/url-https.png' },
  { name: 'multiple-results', file: 'multiple/sticker.png' },
  { name: 'error', file: 'not-qr/blank.png' },
];
const sizes = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1280, height: 800 },
];

for (const { name, file } of views) {
  for (const size of sizes) {
    for (const colorScheme of ['light', 'dark'] as const) {
      test(`${name} ${size.name} ${colorScheme}`, async ({ page }) => {
        await page.setViewportSize(size);
        await page.emulateMedia({ colorScheme });
        await page.goto('/');
        await expect(page.locator('#theme-toggle svg')).toBeVisible();
        if (file) await upload(page, file);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        await page.screenshot({ path: `${FOLDER}/${name}-${size.name}-${colorScheme}.png` });
      });
    }
  }
}
