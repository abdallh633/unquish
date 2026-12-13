import { readFileSync } from 'node:fs';
import { FIXTURES } from '../helpers.ts';
import { expect, test } from './fixtures.ts';
import { contents, status, upload } from './scan-page.ts';

// Playwright's trace recorder tries to read broken images from inside the page. The CSP blocks
// that, and the guard reports it. Without the recorder there is no such request.
test.use({ trace: 'off' });

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"></svg>';
const badFiles = [
  { name: 'an SVG', type: 'image/svg+xml', body: Buffer.from(SVG), message: /not a photo/ },
  {
    name: 'an SVG named as PNG',
    type: 'image/png',
    body: Buffer.from(SVG),
    message: /not a photo/,
  },
  { name: 'a text file', type: 'text/plain', body: Buffer.from('hi'), message: /not a photo/ },
  { name: 'an empty file', type: 'image/png', body: Buffer.alloc(0), message: /not a photo/ },
  {
    name: 'a cut-off PNG',
    type: 'image/png',
    body: cutOff(),
    message: /not a photo|couldn't find/,
  },
  {
    name: 'a giant picture',
    type: 'image/png',
    body: giantPng(),
    message: /too large|not a photo/,
  },
  {
    name: 'a file over 25 MB',
    type: 'image/png',
    body: Buffer.alloc(25 * 1024 * 1024 + 1),
    message: /too large/,
  },
];

function cutOff() {
  return readFileSync(`${FIXTURES}/clean/url-ecc-m.png`).subarray(0, 200);
}

/** A tiny file that says it is 60,000 x 60,000 pixels. */
function giantPng() {
  const png = Buffer.from(readFileSync(`${FIXTURES}/clean/url-ecc-m.png`));
  png.writeUInt32BE(60_000, 16);
  png.writeUInt32BE(60_000, 20);
  return png;
}

for (const { name, type, body, message } of badFiles) {
  test(`refuses ${name}`, async ({ page }) => {
    await page.goto('/');
    await page.locator('#file-input').setInputFiles({ name: 'file', mimeType: type, buffer: body });
    await expect(page.locator('.page')).toHaveAttribute('data-state', 'error');
    await expect(status(page)).toHaveText(message);
    expect(await contents(page)).toEqual([]);
    // The page still works afterwards.
    await upload(page, 'payload/tel.png');
    expect(await contents(page)).toEqual(['tel:+15550100']);
  });
}
