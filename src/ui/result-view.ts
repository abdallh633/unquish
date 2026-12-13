import type { DecodeError } from '../core/decode/types.ts';
// Only types: the analysis itself runs in the worker.
import type { Detail } from '../core/explain/explain.ts';
import type { CodeReport, LinkReport, ScanReport } from '../core/report.ts';
import type { Finding, SeverityLevel } from '../core/rules/types.ts';
import { toVisibleSegments } from '../core/text/unicode.ts';
import { el } from './dom.ts';
import { icon } from './icons.ts';
import { severityBadge, severityLevels } from './severity.ts';
import { showToast } from './toast.ts';

export const ERROR_MESSAGES: Record<Exclude<DecodeError, 'cancelled'>, string> = {
  'not-image': 'This file is not a photo we can read. Try a PNG or JPEG image.',
  'too-large': 'This photo is too large. Try one under 25 MB, or cut out the part with the code.',
  timeout: 'Reading this photo took too long, so we stopped. Try a smaller photo of just the code.',
  'decoder-failed': 'Something went wrong while reading this photo. Please try again.',
};

export const NOT_FOUND_MESSAGE =
  "We couldn't find a QR code in this image. Try a sharper, closer photo.";

/** With the level, because a screen reader reads this line aloud and not the badge below it. */
export const foundMessage = ({ codes, scan }: ScanReport) =>
  `Found ${String(codes.length)} QR ${codes.length === 1 ? 'code' : 'codes'}. ${severityLevels[scan.level].label}.`;

/** We never see the page behind a link, so "No warning signs" must not sound like "safe". */
export const OFFLINE_NOTE =
  "We checked this link offline. We can't see the page itself, so stay alert.";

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

const noteList = (notes: readonly string[]) =>
  notes.length > 0 ? [el('ul', 'notes', ...notes.map((note) => el('li', '', note)))] : [];

/** In place of a green badge, because the code can be the sticker. */
export const PHOTO_WARNING_NOTE =
  'We found nothing unusual in this code alone. Read the warning about the whole photo first.';

/** The level and why. All of it is our own text from data/rules.json. */
const verdict = (level: SeverityLevel, findings: readonly Finding[], note = '') =>
  el(
    'div',
    'verdict',
    severityBadge(level),
    ...(note === '' ? [] : [el('p', 'note', note)]),
    ...(findings.length === 0
      ? []
      : [
          el(
            'ul',
            'findings',
            ...findings.map(({ title, detail }) =>
              el('li', '', el('p', 'finding-title', title), el('p', '', detail)),
            ),
          ),
        ]),
  );

/**
 * Where one link leads and what is unusual about it. `showLink` is for codes that are not a link
 * themselves, or that have more than one.
 */
function linkItem({ link, visit, notes, nested }: LinkReport, showLink: boolean): HTMLElement {
  return el(
    'div',
    'link-item',
    ...(showLink ? [el('p', 'link-item-address', ...visibleText(link))] : []),
    visit === null
      ? el('p', '', 'This link does not open a website.')
      : el('p', '', 'You would actually visit: ', el('strong', 'visit', ...visibleText(visit))),
    ...noteList(notes),
    ...nested.map((inner) =>
      el(
        'div',
        'link-item-nested',
        el('p', 'link-item-title', 'Link inside this link'),
        linkItem(inner, true),
      ),
    ),
  );
}

/**
 * Shows the raw content of one code and what it means. The content is attacker-controlled:
 * it only ever becomes a text node, never a link or HTML.
 */
function codeItem(
  report: CodeReport,
  index: number,
  total: number,
  photoHasWarning: boolean,
): HTMLLIElement {
  const { code, explanation, links, assessment } = report;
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

  const raw = el('pre', 'code');
  const buttons = el('div', 'code-item-buttons', copyButton);
  if (explanation.rawIsSecret) {
    // The password is in the raw text too.
    buttons.prepend(showButton(raw, content, total > 1 ? `code ${String(index + 1)}` : 'content'));
  } else raw.append(...visibleText(content));

  const { level, findings, positives } = assessment;
  const result =
    level === 'safe' && photoHasWarning
      ? el('p', 'note', PHOTO_WARNING_NOTE)
      : verdict(
          level,
          [...findings, ...positives],
          level === 'safe' && links.length > 0 ? OFFLINE_NOTE : '',
        );

  return el(
    'li',
    'code-item',
    // The answer comes first. With several codes, the name of the code must be above it.
    ...(total > 1 ? [] : [result]),
    el('div', 'code-item-header', el('h3', '', name), buttons),
    ...(total > 1 ? [result] : []),
    ...notes,
    ...(content === '' ? [] : [raw]),
    el('p', 'code-item-type', explanation.typeLabel),
    el('p', '', ...visibleText(explanation.headline)),
    el('p', '', explanation.whatHappens),
    ...links.map((link) => linkItem(link, !report.isLink || links.length > 1)),
    ...noteList(explanation.notes),
    ...(explanation.details.length > 0 ? [keyValueList(explanation.details)] : []),
  );
}

/** All codes of one photo. With several codes, what they mean together comes first. */
export function scanView({ codes, scan }: ScanReport): HTMLElement[] {
  const photoHasWarning = scan.findings.some(({ severity }) => severity !== 'info');
  const list = el(
    'ul',
    'code-list',
    ...codes.map((code, i) => codeItem(code, i, codes.length, photoHasWarning)),
  );
  if (codes.length < 2) return [list];
  return [
    el(
      'section',
      'scan-verdict',
      el('h3', '', 'The whole photo'),
      verdict(scan.level, scan.findings),
    ),
    list,
  ];
}
