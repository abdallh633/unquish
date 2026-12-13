import downloadExtensions from '../../../data/download-extensions.json' with { type: 'json' };
import freeHosting from '../../../data/free-hosting.json' with { type: 'json' };
import govSuffixes from '../../../data/gov-suffixes.json' with { type: 'json' };
import redirectServices from '../../../data/redirect-services.json' with { type: 'json' };
import shorteners from '../../../data/shorteners.json' with { type: 'json' };
import type { LinkModel } from './model.ts';
import type { UrlFact } from './url-facts.ts';

const SHORTENERS = new Set(shorteners);
const DYNAMIC_QR = new Set(redirectServices.map(({ domain }) => domain));
const HOSTING = new Map(freeHosting.map((entry) => [entry.domain, entry]));
const EXECUTABLE = new Set(downloadExtensions.map(({ extension }) => extension));
const ARCHIVE = new Set(['zip', 'rar', '7z', 'gz']);

/** 'a.b.example.com' → itself, 'b.example.com', 'example.com'. The lists contain any of these. */
function withParents(host: string): string[] {
  const labels = host.replace(/\.$/, '').split('.');
  return labels.slice(0, -1).map((_, i) => labels.slice(i).join('.'));
}

/** An IPFS address starts with 'Qm' or 'baf'. It is in the path or it is the first label. */
const isIpfs = (host: string, path: string) =>
  /^\/ip[fn]s\/./.test(path) || /^(?:baf[a-z2-7]{40,}|k51[a-z0-9]{40,})\.ip[fn]s\./.test(host);

export function serviceFacts(link: LinkModel): UrlFact[] {
  const { hostAscii, hostKind, path } = link;
  if (hostAscii === null || hostKind !== 'domain' || link.registrableDomain === null) return [];
  const names = withParents(hostAscii);
  const facts: UrlFact[] = [];
  if (names.some((name) => SHORTENERS.has(name))) facts.push('service.shortener');
  if (names.some((name) => DYNAMIC_QR.has(name))) facts.push('service.dynamic-qr');
  for (const [i, name] of names.entries()) {
    const entry = HOSTING.get(name);
    // For 'subdomains', the main site ('www.weebly.com') belongs to the company itself.
    if (!entry || (entry.match === 'subdomains' && (i === 0 || names[0] === `www.${name}`)))
      continue;
    facts.push(entry.kind === 'ipfs-gateway' ? 'service.ipfs-gateway' : 'service.free-hosting');
  }
  if (isIpfs(hostAscii, path)) facts.push('service.ipfs-gateway');
  return facts;
}

const GOV_LABELS = new Set(govSuffixes.labels);

/** True for 'gov', 'gov.my', 'gob.mx', 'gc.ca' and so on. See data/README.md. */
export function isGovSuffix(suffix: string | null): boolean {
  if (suffix === null || govSuffixes.except.includes(suffix)) return false;
  const labels = suffix.split('.');
  if (govSuffixes.also.includes(suffix)) return true;
  return (
    labels.length <= 2 &&
    (suffix === 'gov' || labels.length === 2) &&
    GOV_LABELS.has(labels[0] ?? '')
  );
}

/** 'menu.apk' and 'invoice.pdf.exe.zip', but not 'photos.zip'. */
export function isDownloadName(name: string): boolean {
  const parts = name.toLowerCase().split('.');
  const last = parts.pop() ?? '';
  if (parts.length === 0 || parts.every((part) => part === '')) return false;
  if (EXECUTABLE.has(last)) return true;
  return ARCHIVE.has(last) && parts.length > 1 && EXECUTABLE.has(parts.at(-1) ?? '');
}
