import { expect, test } from '../tests/e2e/fixtures.ts';

// Change this in every step that takes new screenshots.
const FOLDER = 'docs/screenshots/step-01';

const pages = [
  { name: 'home', path: '/' },
  { name: 'styleguide', path: '/styleguide.html' },
];
const sizes = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1280, height: 800 },
];

for (const { name, path } of pages) {
  for (const size of sizes) {
    for (const colorScheme of ['light', 'dark'] as const) {
      test(`${name} ${size.name} ${colorScheme}`, async ({ page }) => {
        await page.setViewportSize(size);
        await page.emulateMedia({ colorScheme });
        await page.goto(path);
        await expect(page.locator('#theme-toggle svg')).toBeVisible();
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        await page.screenshot({
          path: `${FOLDER}/${name}-${size.name}-${colorScheme}.png`,
          fullPage: name === 'styleguide',
        });
      });
    }
  }
}
