import { splitScheme } from '../payload/scheme.ts';
import { hostToUnicode } from './host.ts';
import { splitDomain } from './psl.ts';

export type HostKind = 'domain' | 'ipv4' | 'ipv6' | 'opaque';

export interface LinkModel {
  /** As written in the code. */
  input: string;
  /** What a browser would open, or null if it cannot open it. */
  href: string | null;
  /** Lower case, without ':'. */
  scheme: string | null;
  /** The part before '@'. Browsers do not use it to choose the site. */
  username: string;
  password: string;
  /** The host as it is written in the code, before the browser cleans it. Only for web links. */
  hostWritten: string | null;
  /** The host that the browser uses: 'xn--…' for other alphabets, and normal IPv4 numbers. */
  hostAscii: string | null;
  /** For display. An 'xn--' label that is broken stays as it is. */
  hostUnicode: string | null;
  hostKind: HostKind | null;
  /** Empty if it is the normal port of the scheme. */
  port: string;
  path: string;
  /** With '?' or '#' at the start, or empty. */
  query: string;
  fragment: string;
  publicSuffix: string | null;
  /** The suffix belongs to a hosting company ('github.io', 'pages.dev'). */
  isPrivateSuffix: boolean;
  registrableDomain: string | null;
  registrableDomainUnicode: string | null;
  subdomain: string | null;
  /** The link had no scheme, so we added 'https://'. */
  schemeAdded: boolean;
}

/** Schemes whose host follows the rules for web addresses ("special" in the URL standard). */
const WEB_SCHEMES = new Set(['http', 'https', 'ws', 'wss', 'ftp']);

/** 'example.com:8080/menu' is an address with a port, not a scheme called 'example.com'. */
const isHostWithPort = (scheme: string, rest: string) =>
  (scheme.includes('.') || scheme === 'localhost') && /^\d{1,5}(?:[/?#]|$)/.test(rest);

/** The text between '//' (and 'user@') and the port or path. */
function writtenHost(afterScheme: string): string {
  const authority = /^[/\\]*([^/\\?#]*)/.exec(afterScheme)?.[1] ?? '';
  const host = authority.slice(authority.lastIndexOf('@') + 1);
  return host.startsWith('[') ? host.replace(/\]:\d*$/, ']') : host.replace(/:\d*$/, '');
}

function kindOfHost(host: string, isWeb: boolean): HostKind | null {
  if (host === '') return null;
  if (host.startsWith('[')) return 'ipv6';
  if (!isWeb) return 'opaque';
  return /^\d+\.\d+\.\d+\.\d+$/.test(host) ? 'ipv4' : 'domain';
}

/** Cuts a text in two. The second part starts with `char`. */
function splitBefore(text: string, char: string): [string, string] {
  const at = text.indexOf(char);
  return at < 0 ? [text, ''] : [text.slice(0, at), text.slice(at)];
}

function parseUrl(text: string): URL | null {
  try {
    return new URL(text);
  } catch {
    return null;
  }
}

/** Reads a link exactly like a browser. Nothing is opened or looked up. Never throws. */
export function parseLink(input: string): LinkModel {
  const split = splitScheme(input);
  const schemeAdded = split === null || isHostWithPort(split.scheme, split.rest);
  const url = parseUrl(schemeAdded ? `https://${input.trim()}` : input);
  const scheme = url?.protocol.slice(0, -1) ?? (schemeAdded ? 'https' : split.scheme);
  const isWeb = WEB_SCHEMES.has(scheme);
  const host = url?.hostname ?? '';
  const hostKind = kindOfHost(host, isWeb);
  const domain = hostKind === 'domain' ? splitDomain(host) : null;
  const registrable = domain?.registrableDomain ?? null;
  // Not url.search and url.hash, because these leave out a single '?' or '#' at the end.
  const [beforeHash, fragment] = splitBefore(url?.href ?? '', '#');
  const [, query] = splitBefore(beforeHash, '?');
  return {
    input,
    href: url?.href ?? null,
    scheme,
    username: url?.username ?? '',
    password: url?.password ?? '',
    hostWritten: isWeb ? writtenHost(schemeAdded ? input.trim() : split.rest) : null,
    hostAscii: host === '' ? null : host,
    hostUnicode: host === '' ? null : hostKind === 'domain' ? hostToUnicode(host) : host,
    hostKind,
    port: url?.port ?? '',
    path: url?.pathname ?? '',
    query,
    fragment,
    publicSuffix: domain?.publicSuffix ?? null,
    isPrivateSuffix: domain?.isPrivateSuffix ?? false,
    registrableDomain: registrable,
    registrableDomainUnicode: registrable === null ? null : hostToUnicode(registrable),
    subdomain: domain?.subdomain ?? null,
    schemeAdded,
  };
}
