import { parse } from 'tldts';

/**
 * The Public Suffix List, from the 'tldts' package. Both parts of the list are used: the official
 * endings (ICANN) and the private ones. With the private part, 'someone.github.io' is a site of its
 * own. That is the truth for a visitor: GitHub did not make that page.
 */
const OPTIONS = { allowPrivateDomains: true, extractHostname: false, validateHostname: false };

export interface SplitDomain {
  publicSuffix: string | null;
  /** The ending belongs to a hosting company that gives names below it to anyone. */
  isPrivateSuffix: boolean;
  /** False for an ending that is not in the list, such as '.test' or '.local'. */
  isListed: boolean;
  registrableDomain: string | null;
  subdomain: string | null;
}

const NOTHING: SplitDomain = {
  publicSuffix: null,
  isPrivateSuffix: false,
  isListed: false,
  registrableDomain: null,
  subdomain: null,
};

/** The limit of the domain name system, plus a dot at the end. */
const MAX_HOST_LENGTH = 254;

export function splitDomain(host: string): SplitDomain {
  // Browsers accept such names, but they can never exist.
  if (host.length > MAX_HOST_LENGTH || host.includes('..')) return NOTHING;
  const { publicSuffix, isPrivate, isIcann, domain, subdomain } = parse(host, OPTIONS);
  return {
    publicSuffix,
    isPrivateSuffix: isPrivate === true,
    isListed: isPrivate === true || isIcann === true,
    registrableDomain: domain,
    subdomain: subdomain === '' ? null : subdomain,
  };
}
