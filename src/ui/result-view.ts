import type { DecodedCode, DecodeError } from '../core/decode/types.ts';
import { type Detail, explainPayload } from '../core/explain/explain.ts';
import { parsePayload } from '../core/payload/classify.ts';
import { toVisibleSegments } from '../core/text/unicode.ts';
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

/** Text nodes, with a visible marker in place of every hidden character. */
export const visibleText = (text: string): Node[] =>
  toVisibleSegments(text).map((segment) =>
    segment.kind === 'text'
      ? document.createTextNode(segment.text)
      : el('span', 'hidden-character', segment.text),
  );

/** A fixed number of dots, so that the length of the secret does not show. */
const MASK = '••••••••';

/** Hides a secret in `target` until the person presses the button. */
function showButton(target: HTMLElement, secret: string, name: string): HTMLButtonElement {
  const button = el('button', 'button button-small', icon('eye', 16), 'Show');
  button.type = 'button';
  button.setAttribute('aria-label', `Show ${name}`);
  const update = (shown: boolean) => {
    button.setAttribute('aria-pressed', String(shown));
    target.replaceChildren(...(shown ? visibleText(secret) : [MASK]));
  };
  button.addEventListener('click', () => {
    update(button.getAttribute('aria-pressed') !== 'true');
  });
  update(false);
  return button;
}

/** The key-value list of docs/DESIGN.md. */
export function keyValueList(details: readonly Detail[]): HTMLDListElement {
  return el(
    'dl',
    'key-values',
    ...details.map(({ label, value, mono, secret }) => {
      const text = el('span', mono ? 'key-value-code' : '');
      const content = el('dd', '', text);
      if (secret) content.append(showButton(text, value, label.toLowerCase()));
      else text.append(...visibleText(value));
      return el('div', '', el('dt', '', ...visibleText(label)), content);
    }),
  );
}

/**
 * Shows the raw content of one code and what it means. The content is attacker-controlled:
 * it only ever becomes a text node, never a link or HTML.
 */
function codeItem(code: DecodedCode, index: number, total: number): HTMLLIElement {
  const content = code.isBinary ? toHex(code.bytes) : code.text;
  const explanation = explainPayload(parsePayload(code));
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

  const raw = el('pre', 'code');
  const buttons = el('div', 'code-item-buttons', copyButton);
  if (explanation.rawIsSecret) {
    // The password is in the raw text too.
    buttons.prepend(showButton(raw, content, total > 1 ? `code ${String(index + 1)}` : 'content'));
  } else raw.append(...visibleText(content));

  return el(
    'li',
    'code-item',
    el('div', 'code-item-header', el('h3', '', name), buttons),
    ...notes,
    ...(content === '' ? [] : [raw]),
    el('p', 'code-item-type', explanation.typeLabel),
    el('p', '', ...visibleText(explanation.headline)),
    ...(explanation.details.length > 0 ? [keyValueList(explanation.details)] : []),
  );
}

export function codeList(codes: readonly DecodedCode[]): HTMLUListElement {
  return el('ul', 'code-list', ...codes.map((code, i) => codeItem(code, i, codes.length)));
}
