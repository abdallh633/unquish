import type { Page } from '@playwright/test';
import { expect, expectAccessible, test } from './fixtures.ts';
import { contents, MASK, upload } from './scan-page.ts';

const result = (page: Page) => page.locator('#codes');
const value = (page: Page, label: string) =>
  result(page)
    .locator('.key-values > div')
    .filter({ has: page.locator('dt').getByText(label, { exact: true }) })
    .locator('dd > span');

/** Nothing in a result may open something. */
async function expectNothingToClick(page: Page) {
  await expect(result(page).locator('a, form, iframe, img')).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe('/');
  expect(page.context().pages()).toHaveLength(1);
}

for (const { file, type, label, secret } of [
  { file: 'wifi', type: 'Wi-Fi network', label: 'Password', secret: 'not-a-real-password' },
  { file: 'otpauth', type: 'Two-step login secret', label: 'Secret', secret: 'JBSWY3DPEHPK3PXP' },
]) {
  test(`${file}: hides the secret until the person asks for it`, async ({ page }) => {
    await page.goto('/');
    await upload(page, `payload/${file}.png`);
    await expect(result(page).getByText(type, { exact: true })).toBeVisible();
    await expect(value(page, label)).toHaveText(MASK);
    expect(await page.content()).not.toContain(secret);

    const show = page.getByRole('button', { name: `Show ${label.toLowerCase()}` });
    await expect(show).toHaveAttribute('aria-pressed', 'false');
    await show.click();
    await expect(show).toHaveAttribute('aria-pressed', 'true');
    await expect(value(page, label)).toHaveText(secret);
    // The raw text has its own button.
    expect(await contents(page)).toEqual([MASK]);
    await page.getByRole('button', { name: 'Show content' }).click();
    expect((await contents(page))[0]).toContain(secret);

    await show.press('Enter');
    await expect(value(page, label)).toHaveText(MASK);
    await expectNothingToClick(page);
  });
}

test('an authenticator export stays hidden', async ({ page }) => {
  await page.goto('/');
  await upload(page, 'payload/otpauth-migration.png');
  await expect(value(page, 'Accounts')).toHaveText('2');
  expect(await contents(page)).toEqual([MASK]);
});

test('explains a shop payment', async ({ page }) => {
  await page.goto('/');
  await upload(page, 'payload/emvco.png');
  await expect(result(page).getByText('Shop payment', { exact: true })).toBeVisible();
  await expect(value(page, 'Shop')).toHaveText('Northwind Parking');
  await expect(value(page, 'Amount')).toHaveText('4.50 EUR');
  await expect(value(page, 'Checksum')).toHaveText('Correct');
  await upload(page, 'payload/emvco-wrong-crc.png');
  await expect(value(page, 'Checksum')).toHaveText('Wrong or missing');
  await expectNothingToClick(page);
});

test('sees through a hidden javascript: link and does not run it', async ({ page }) => {
  let dialogs = 0;
  page.on('dialog', (dialog) => {
    dialogs++;
    void dialog.dismiss();
  });
  await page.goto('/');
  await upload(page, 'payload/javascript-obfuscated.png');
  await expect(result(page).getByText('Program code', { exact: true })).toBeVisible();
  await expect(value(page, 'Program')).toHaveText('alert(1)');
  expect(dialogs).toBe(0);
  await expectNothingToClick(page);
});

test('shows hidden characters as markers', async ({ page }) => {
  await page.goto('/');
  await upload(page, 'payload/text-bidi.png');
  await expect(result(page).locator('pre .hidden-character')).toHaveText([
    '⟨U+202E RIGHT-TO-LEFT OVERRIDE⟩',
    '⟨U+202C POP DIRECTIONAL FORMATTING⟩',
  ]);
  expect((await contents(page)).join('')).not.toMatch(/[\u202a-\u202e]/);
  await expectNothingToClick(page);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`results are accessible (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/');
    for (const name of ['wifi', 'otpauth', 'emvco', 'javascript-obfuscated', 'text-bidi']) {
      await upload(page, `payload/${name}.png`);
      const show = result(page).getByRole('button', { name: /^Show/ });
      if ((await show.count()) > 0) await show.first().click();
      await expectAccessible(page);
    }
  });
}

test('long values fit on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  for (const name of ['url-long', 'emvco', 'ethereum-transfer', 'text-bidi', 'otpauth']) {
    await upload(page, `payload/${name}.png`);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width, name).toBeLessThanOrEqual(320);
  }
});
