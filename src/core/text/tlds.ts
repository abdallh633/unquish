/**
 * A short list of domain endings, only used to find addresses that are written without 'https://'.
 * Step 04 replaces it with the Public Suffix List.
 */
const COMMON = new Set(
  (
    'com net org info biz edu gov mil int app dev page site online shop store xyz top club live ' +
    'link click cloud tech space website vip icu fun world today news blog email support help ' +
    'services pay bank money finance digital media group company agency center menu restaurant cafe ' +
    'bar hotel travel tickets events parking delivery ' +
    // Reserved for examples and tests (RFC 2606).
    'example test'
  ).split(' '),
);

const OTHER = new Set(
  (
    'aero asia cat coop jobs mobi museum name post pro tel xxx arpa onion ' +
    'zip mov foo new gle bio ltd inc art design studio network systems solutions international'
  ).split(' '),
);

export const isCommonTld = (tld: string) => COMMON.has(tld);

/** Every two-letter ending is a country code. 'xn--' is an ending in another alphabet. */
export const isKnownTld = (tld: string) =>
  COMMON.has(tld) || OTHER.has(tld) || /^[a-z]{2}$/.test(tld) || tld.startsWith('xn--');
