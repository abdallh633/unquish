/** Helpers for the tests that scan a photo on the home page. */
import type { Page } from '@playwright/test';
import { explainPayload } from '../../src/core/explain/explain.ts';
import { parsePayload } from '../../src/core/payload/classify.ts';
import { toVisibleSegments } from '../../src/core/text/unicode.ts';
import { type Expected, FIXTURES, textCode } from '../helpers.ts';
import { expect } from './fixtures.ts';

const DONE = /^(found|error)$/;
export const NOT_FOUND = /couldn't find a QR code/;

export const contents = (page: Page) => page.locator('#codes pre').allTextContents();
export const status = (page: Page) => page.locator('#status');

export async function upload(page: Page, file: string) {
  await page.locator('#file-input').setInputFiles(`${FIXTURES}/${file}`);
  await expect(page.locator('.page')).toHaveAttribute('data-state', DONE);
}

export const MASK = '•'.repeat(8);

/** What the page must show for the codes of one test image. */
export function shownText({ file, codes }: Expected): string[] {
  return codes.map(({ text, bytesHex }) => {
    if (text !== null) {
      if (explainPayload(parsePayload(textCode(text))).rawIsSecret) return MASK;
      return toVisibleSegments(text)
        .map((segment) => segment.text)
        .join('');
    }
    const bytes = Buffer.from(bytesHex ?? '', 'hex');
    if (file.includes('latin1')) return bytes.toString('latin1');
    return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join(' ');
  });
}
