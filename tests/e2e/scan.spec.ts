import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { PNG } from 'pngjs';
import { expected, FIXTURES } from '../helpers.ts';
import { expect, expectAccessible, test } from './fixtures.ts';
import { contents, NOT_FOUND, shownText, status, upload } from './scan-page.ts';

/** Gives a file to the page like a drop or a paste does. */
async function sendFile(page: Page, kind: 'drop' | 'paste', file: string) {
  const bytes = [...readFileSync(`${FIXTURES}/${file}`)];
  await page.evaluate(
    ([type, data]) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(data)], 'photo.png', { type: 'image/png' }));
      const options = { bubbles: true, cancelable: true };
      document.body.dispatchEvent(
        type === 'drop'
          ? new DragEvent('drop', { ...options, dataTransfer: transfer })
          : new ClipboardEvent('paste', { ...options, clipboardData: transfer }),
      );
    },
    [kind, bytes] as const,
  );
}

test('reads every test image in the browser', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  for (const entry of expected) {
    await test.step(entry.file, async () => {
      await upload(page, entry.file);
      const shown = await contents(page);
      if (entry.expect === 'best-effort' && shown.length === 0) {
        console.info(`best-effort, not found in Chromium: ${entry.file}`);
        return;
      }
      expect.soft(shown.sort(), entry.file).toEqual(shownText(entry).sort());
      if (entry.expect === 'none') await expect(status(page)).toHaveText(NOT_FOUND);
    });
  }
});

/** A test image drawn `scale` times larger on a page of another size. */
function enlarge(file: string, width: number, height: number, scale: number) {
  const source = PNG.sync.read(readFileSync(`${FIXTURES}/${file}`));
  const target = new PNG({ width, height });
  target.data.fill(255);
  for (let y = 0; y < source.height * scale; y++) {
    for (let x = 0; x < source.width * scale; x++) {
      const from = (Math.floor(y / scale) * source.width + Math.floor(x / scale)) * 4;
      source.data.copy(target.data, (y * width + x) * 4, from, from + 4);
    }
  }
  return PNG.sync.write(target);
}

test('scales a photo of 20 megapixels down and still reads it', async ({ page }) => {
  const buffer = enlarge('clean/url-ecc-m.png', 5000, 4000, 4);
  await page.goto('/');
  await page
    .locator('#file-input')
    .setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer });
  await expect(status(page)).toHaveText(/^Found 1 QR code\. /);
  expect(await contents(page)).toEqual(['https://shop.example/menu']);
});

test('reads a code on a transparent background', async ({ page }) => {
  const png = PNG.sync.read(readFileSync(`${FIXTURES}/clean/url-ecc-m.png`));
  for (let i = 0; i < png.data.length; i += 4) {
    if (png.data[i] === 255) png.data.fill(0, i, i + 4);
  }
  await page.goto('/');
  await page
    .locator('#file-input')
    .setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG.sync.write(png) });
  await expect(status(page)).toHaveText(/^Found 1 QR code\. /);
});

test('loads the decoder only when it is needed, from our own site', async ({ page }) => {
  const requests: string[] = [];
  page.context().on('request', (request) => requests.push(new URL(request.url()).pathname));
  const decoderFiles = () => requests.filter((path) => /worker|\.wasm$/.test(path));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(decoderFiles()).toEqual([]);
  await upload(page, 'clean/url-ecc-m.png');
  await upload(page, 'multiple/two.png');
  expect(decoderFiles()).toEqual([
    expect.stringMatching(/^\/assets\/decoder\.worker-.*\.js$/),
    expect.stringMatching(/^\/assets\/zxing_reader-.*\.wasm$/),
  ]);
});

test('a new photo replaces the old result', async ({ page }) => {
  await page.goto('/');
  await upload(page, 'multiple/three.png');
  await expect(status(page)).toHaveText(/^Found 3 QR codes\. /);
  await expect(page.getByRole('heading', { name: 'Code 3' })).toBeVisible();
  await upload(page, 'payload/tel.png');
  await expect(status(page)).toHaveText(/^Found 1 QR code\. /);
  expect(await contents(page)).toEqual(['tel:+15550100']);
  await upload(page, 'not-qr/blank.png');
  await expect(status(page)).toHaveText(NOT_FOUND);
  expect(await contents(page)).toEqual([]);
});

for (const kind of ['drop', 'paste'] as const) {
  test(`${kind} works`, async ({ page }) => {
    await page.goto('/');
    await sendFile(page, kind, 'payload/mecard.png');
    await expect(status(page)).toHaveText(/^Found 1 QR code\. /);
    expect(await contents(page)).toEqual([
      'MECARD:N:Doe,Alex;TEL:+15550101;EMAIL:alex@example.com;;',
    ]);
  });
}

test('pasting text explains what to do', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', 'hello');
    document.body.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, clipboardData }));
  });
  await expect(status(page)).toHaveText(/no image to paste/);
});

test('a dropped link does not open', async ({ page }) => {
  await page.goto('/');
  const prevented = await page.evaluate(() =>
    ['dragover', 'drop'].map((type) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.setData('text/uri-list', 'https://example.com/');
      const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer });
      return !document.body.dispatchEvent(event);
    }),
  );
  expect(prevented).toEqual([true, true]);
  await expect(page.locator('.page')).toHaveAttribute('data-state', 'empty');
});

test('the photo chooser opens with the mouse and the keyboard', async ({ page }) => {
  await page.goto('/');
  for (const name of ['Upload photo', /Choose a photo/]) {
    const button = page.getByRole('button', { name });
    const byMouse = page.waitForEvent('filechooser');
    await button.click();
    await byMouse;
    const byKeyboard = page.waitForEvent('filechooser');
    await button.press('Enter');
    await byKeyboard;
  }
});

for (const file of ['payload/javascript.png', 'payload/data-uri.png', 'payload/url-https.png']) {
  test(`${file} is shown as text only`, async ({ page, context }) => {
    const surprises: string[] = [];
    page.on('dialog', (dialog) => {
      surprises.push('dialog');
      void dialog.dismiss();
    });
    context.on('page', () => surprises.push('new tab'));
    page.on('framenavigated', () => surprises.push('navigation'));
    await page.goto('/');
    surprises.length = 0;

    await upload(page, file);
    const content = page.locator('#codes pre');
    await content.click();
    await content.dblclick();
    expect(await content.evaluate((node) => node.childElementCount)).toBe(0);
    await expect(page.locator('#codes').locator('a, iframe, img, script, form')).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe('/');
    expect(surprises).toEqual([]);
  });
}

test('copy gives the exact content', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await upload(page, 'payload/text-unicode.png');
  await page.getByRole('button', { name: 'Copy' }).click();
  await expect(page.locator('#toast')).toHaveText('Copied');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect([copied]).toEqual(await contents(page));
});

test('stores nothing', async ({ page, context }) => {
  await page.goto('/');
  await upload(page, 'payload/otpauth.png');
  const stored = await page.evaluate(async () => [
    localStorage.length,
    sessionStorage.length,
    (await indexedDB.databases()).length,
    (await caches.keys()).length,
  ]);
  expect(stored).toEqual([0, 0, 0, 0]);
  expect(await context.cookies()).toEqual([]);
});

for (const colorScheme of ['light', 'dark'] as const) {
  for (const file of ['multiple/sticker.png', 'binary/not-utf8.png', 'not-qr/blank.png']) {
    test(`no axe violations in ${colorScheme} with ${file}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto('/');
      await upload(page, file);
      await expectAccessible(page);
    });
  }
}

test('a very long code does not scroll sideways on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await upload(page, 'payload/url-long.png');
  await expect(page.locator('#codes pre')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
