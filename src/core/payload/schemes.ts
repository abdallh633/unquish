import schemes from '../../../data/schemes.json' with { type: 'json' };
import { parseQuery, percentDecode } from '../text/percent.ts';
import type { Found } from './found.ts';
import type { SchemeText } from './scheme.ts';
import type {
  AppLinkPayload,
  DangerousSchemePayload,
  DataUriPayload,
  IntentPayload,
  JavascriptPayload,
  UrlPayload,
} from './types.ts';

/** Schemes that open files or browser internals. They have no place in a QR code. */
const DANGEROUS = new Set(['vbscript', 'file', 'blob', 'filesystem', 'view-source', 'about']);
export const isDangerousScheme = (scheme: string) => DANGEROUS.has(scheme);

const APPS = new Map(schemes.map((entry) => [entry.scheme, entry]));
export const isKnownApp = (scheme: string) => APPS.has(scheme);

export function parseUrl(text: SchemeText, raw: string, found: Found): UrlPayload {
  found.link(text.clean);
  // A text after the link: the phone may open the first part only. Step 04 checks both.
  if (/\s/.test(raw.trim())) found.linksInQuietly(raw);
  const url = URL.canParse(text.clean) ? new URL(text.clean) : null;
  found.flag('parse.malformed', !url);
  return {
    type: 'url',
    scheme: text.scheme === 'https' ? 'https' : 'http',
    href: url?.href ?? null,
    host: url?.host ?? null,
  };
}

export function parseJavascript({ rest }: SchemeText, found: Found): JavascriptPayload {
  // A browser decodes %XX before it runs the code.
  const code = percentDecode(rest);
  found.webLinksIn(code);
  return { type: 'javascript', code };
}

function decodeBase64(text: string): string | null {
  try {
    return atob(text);
  } catch {
    return null;
  }
}

/** File types that a browser can run: pages, SVG pictures, XML and scripts. */
const ACTIVE_TYPE =
  /^(?:text\/html|[^/]+\/(?:[^/]+\+)?xml|[^/]+\/[^/]*(?:java|ecma|vb|live)script)$/;

export function parseDataUri({ rest }: SchemeText, found: Found): DataUriPayload {
  const comma = rest.indexOf(',');
  const header = comma < 0 ? rest : rest.slice(0, comma);
  const body = comma < 0 ? '' : rest.slice(comma + 1);
  const parameters = header.split(';').map((part) => part.trim().toLowerCase());
  const base64 = parameters.length > 1 && parameters.at(-1) === 'base64';

  const decoded = percentDecode(body);
  const content = base64 ? decodeBase64(decoded) : decoded;
  found.flag('parse.malformed', comma < 0 || content === null);
  // Only to find links inside. The content itself is never shown.
  found.webLinksIn(content);

  const mediaType = parameters[0] ?? '';
  const isType = /^[^\s/]+\/[^\s/]+$/.test(mediaType);
  found.flag('data.active-content', isType && ACTIVE_TYPE.test(mediaType));
  return {
    type: 'data-uri',
    mediaType: isType ? mediaType : 'text/plain',
    base64,
    bytes: base64
      ? (content?.length ?? 0)
      : new TextEncoder().encode(body.replace(/%[0-9a-f]{2}/gi, '.')).length,
  };
}

export function parseDangerousScheme(
  { scheme, rest }: SchemeText,
  found: Found,
): DangerousSchemePayload {
  found.webLinksIn(percentDecode(rest));
  return { type: 'dangerous-scheme', scheme };
}

/** https://developer.android.com/reference/android/content/Intent#toUri(int) */
export function parseIntent({ rest }: SchemeText, found: Found): IntentPayload {
  const marker = rest.indexOf('#Intent;');
  const target = marker < 0 ? rest : rest.slice(0, marker);
  const parts = marker < 0 ? [] : rest.slice(marker + '#Intent;'.length).split(';');
  found.flag('parse.malformed', !parts.includes('end'));

  const fields = new Map<string, string>();
  const extras: IntentPayload['extras'] = [];
  for (const part of parts) {
    if (part === 'end') break;
    const equals = part.indexOf('=');
    if (equals < 0) continue;
    const name = percentDecode(part.slice(0, equals));
    const value = percentDecode(part.slice(equals + 1));
    // Extra values have their data type in front: 'S.' is a text, 'i.' a number, and so on.
    if (/^[a-z]\./i.test(name)) extras.push({ name: name.slice(2), value });
    else if (!fields.has(name)) fields.set(name, value);
  }

  const scheme = fields.get('scheme')?.toLowerCase() ?? null;
  if (scheme === 'http' || scheme === 'https') found.link(`${scheme}:${target}`);
  const fallbackUrl = extras.find(({ name }) => name === 'browser_fallback_url')?.value ?? null;
  found.link(fallbackUrl);
  found.flag('intent.fallback-url', fallbackUrl !== null);
  for (const extra of extras) {
    if (extra.name !== 'browser_fallback_url') found.webLinksIn(extra.value);
  }
  return {
    type: 'intent',
    scheme,
    target,
    package: fields.get('package') ?? null,
    action: fields.get('action') ?? null,
    component: fields.get('component') ?? null,
    extras,
    fallbackUrl,
  };
}

export function parseAppLink({ scheme, rest }: SchemeText, found: Found): AppLinkPayload {
  const question = rest.indexOf('?');
  const path = question < 0 ? rest : rest.slice(0, question);
  if (/https?:\/\//i.test(path)) {
    found.webLinksIn(percentDecode(rest));
  } else if (question >= 0) {
    const query = rest.slice(question + 1).split('#', 1)[0] ?? '';
    for (const [, value] of parseQuery(query)) found.webLinksIn(value);
  }
  const app = APPS.get(scheme);
  return {
    type: 'app-link',
    scheme,
    app: app?.app ?? null,
    description: app?.description ?? null,
  };
}
