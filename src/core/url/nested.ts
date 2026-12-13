import type { LinkModel } from './model.ts';
import { isKnownTld } from '../text/tlds.ts';

/** Names that websites use for "send the visitor on to this address". */
const REDIRECT_NAMES = new Set(
  (
    'url uri u link to next target dest destination redirect redirect_to redirect_uri redirect_url ' +
    'redir return return_to return_url returnurl returnto continue goto go out forward q r'
  ).split(' '),
);

export interface NestedLink {
  link: string;
  /** The text as it is written, to find its position. */
  written: string;
}

function decodeOnce(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** A web address with scheme, or null. Reads 'https:/a.test' too, because browsers do. */
const webAddress = (text: string) => (/^https?:[/\\]{1,3}[^/\\\s]/i.test(text) ? text : null);

/** '//evil.test' or 'evil.test/login'. Only believed under a name such as 'redirect'. */
function bareAddress(text: string): string | null {
  if (/^[/\\]{2}[^/\\\s]/.test(text)) return `https:${text}`;
  const host = /^[^/\\?#\s:@]+/.exec(text)?.[0] ?? '';
  const ending = host.slice(host.lastIndexOf('.') + 1).toLowerCase();
  return host.includes('.') && ending.length > 1 && isKnownTld(ending) ? `https://${text}` : null;
}

/** Name and raw value of each part of a query or fragment. */
export function rawPairs(query: string): { name: string; value: string }[] {
  return query
    .replace(/^[?#]/, '')
    .split(/[&;]/)
    .filter((part) => part !== '')
    .map((part) => {
      const equals = part.indexOf('=');
      return equals < 0
        ? { name: '', value: part }
        : { name: decodeOnce(part.slice(0, equals)).toLowerCase(), value: part.slice(equals + 1) };
    });
}

/** Web addresses inside the query, the fragment or the path. Values are decoded up to two times. */
export function findNested({ query, fragment, path }: LinkModel): NestedLink[] {
  const found = new Map<string, NestedLink>();
  for (const { name, value } of [...rawPairs(query), ...rawPairs(fragment)]) {
    const once = decodeOnce(value);
    const forms = [value, once, decodeOnce(once)];
    const link =
      forms.map(webAddress).find((address) => address !== null) ??
      (REDIRECT_NAMES.has(name) ? forms.map(bareAddress).findLast((a) => a !== null) : undefined);
    if (link !== undefined && !found.has(link)) found.set(link, { link, written: value });
  }
  const inPath = /\/(https?(?::|%3a)(?:\/|%2f){1,2}[^/].*)$/i.exec(path)?.[1];
  if (inPath !== undefined) found.set(inPath, { link: decodeOnce(inPath), written: inPath });
  return [...found.values()];
}
