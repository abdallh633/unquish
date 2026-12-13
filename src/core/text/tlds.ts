import { splitDomain } from '../url/psl.ts';

/**
 * Endings that make a word without 'https://' and without a path look like an address. This list is
 * short on purpose. In normal text, 'read.me', 'main.py' and 'plan.zip' are file names, although all
 * of these endings are real. It is maintained by hand: the oldest general endings, and new ones
 * that shops, venues and city services print on signs.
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

const RESERVED = new Set(['example', 'test']);

export const isCommonTld = (tld: string) => COMMON.has(tld);

/** True for every ending in the Public Suffix List, also for other alphabets. */
export const isKnownTld = (tld: string) => RESERVED.has(tld) || splitDomain(`a.${tld}`).isListed;
