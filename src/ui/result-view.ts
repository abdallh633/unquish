import type { DecodedCode, DecodeError } from '../core/decode/types.ts';
import { el } from './dom.ts';
import { icon } from './icons.ts';
import { showToast } from './toast.ts';

export const ERROR_MESSAGES: Record<Exclude<DecodeError, 'cancelled'>, string> = {
  'not-image': 'This file is not a photo we can read. Try a PNG or JPEG image.',
  'too-large': 'This photo is too large. Try one under 25 MB, or cut out the part with the code.',
  timeout: 'Reading this photo took too long, so we stopped. Try a smaller photo of just the code.',
  'decoder-failed': 'Something went wrong while reading this photo. Please try again.',
};

export const NOT_FOUND_MESSAGE =
  "We couldn't find a QR code in this image. Try a sharper, closer photo.";

export const foundMessage = (count: number) =>
  `Found ${String(count)} QR ${count === 1 ? 'code' : 'codes'}`;

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(' ');

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('Copied');
  } catch {
    showToast('Could not copy. Select the text and copy it yourself.');
  }
}

/**
 * Shows the raw content of one code. The content is attacker-controlled: it only ever becomes
 * a text node, never a link or HTML.
 */
function codeItem(code: DecodedCode, index: number, total: number): HTMLLIElement {
  const content = code.isBinary ? toHex(code.bytes) : code.text;
  const name = total > 1 ? `Code ${String(index + 1)}` : 'Content';

  const copyButton = el('button', 'button button-small', icon('copy', 16), 'Copy');
  copyButton.type = 'button';
  if (total > 1) copyButton.setAttribute('aria-label', `Copy code ${String(index + 1)}`);
  copyButton.addEventListener('click', () => void copy(content));

  const notes: Node[] = [];
  if (code.isBinary) {
    notes.push(el('p', 'note', 'This code contains data, not text. Here it is as hex numbers.'));
  }
  if (content === '') notes.push(el('p', 'note', 'This code is empty.'));

  return el(
    'li',
    'code-item',
    el('div', 'code-item-header', el('h3', '', name), copyButton),
    ...notes,
    ...(content === '' ? [] : [el('pre', 'code', content)]),
  );
}

export function codeList(codes: readonly DecodedCode[]): HTMLUListElement {
  return el('ul', 'code-list', ...codes.map((code, i) => codeItem(code, i, codes.length)));
}
