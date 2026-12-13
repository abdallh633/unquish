import { PAYLOAD_FLAGS, type PayloadFlag } from '../payload/flags.ts';
import type { PayloadType } from '../payload/types.ts';
import { URL_FACTS, type UrlFact } from '../url/url-facts.ts';

/** Facts about several codes in one photo. They come from the positions of the codes. */
export const SCAN_FACTS = [
  'scan.multiple-codes', // Two or more codes.
  'scan.overlapping-codes', // Two codes with different content touch, or are closer than any printed pair.
  'scan.different-destinations', // Two or more codes are links to different websites.
  'scan.overlapping-destinations', // Two codes that overlap are links to different websites.
] as const;

export type ScanFact = (typeof SCAN_FACTS)[number];

// An object, because then the compiler complains about a type that is missing here.
const TYPES: Record<PayloadType, true> = {
  url: true,
  wifi: true,
  email: true,
  sms: true,
  tel: true,
  geo: true,
  bookmark: true,
  contact: true,
  calendar: true,
  otpauth: true,
  crypto: true,
  upi: true,
  emvco: true,
  epc: true,
  intent: true,
  'app-link': true,
  javascript: true,
  'data-uri': true,
  'dangerous-scheme': true,
  text: true,
  binary: true,
};

export type Atom =
  `flag:${PayloadFlag}` | `fact:${UrlFact}` | `type:${PayloadType}` | `scan:${ScanFact}`;

/** What a condition in data/rules.json can ask for, for each scope. */
export const ATOMS = {
  payload: [
    ...Object.keys(TYPES).map((type) => `type:${type}`),
    ...PAYLOAD_FLAGS.map((flag) => `flag:${flag}`),
  ],
  link: URL_FACTS.map((fact) => `fact:${fact}`),
  scan: SCAN_FACTS.map((fact) => `scan:${fact}`),
};
