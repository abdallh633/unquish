import type { UnicodeReport } from '../text/unicode.ts';
import type { PayloadFlag } from './flags.ts';

/*
 * One type for each kind of content. `null` means "not in the code". All text comes from the code
 * and is attacker-controlled.
 */

export interface UrlPayload {
  type: 'url';
  scheme: 'http' | 'https';
  /** The address as a browser understands it, or null when no browser can open it. */
  href: string | null;
  host: string | null;
}

export interface WifiPayload {
  type: 'wifi';
  ssid: string;
  /** 'unknown': there is a password, but the code does not say which security it uses. */
  security: 'open' | 'wep' | 'wpa' | 'wpa3' | 'enterprise' | 'unknown';
  /** Secret. */
  password: string | null;
  hidden: boolean;
  transitionDisable: boolean;
  eap: {
    method: string | null;
    identity: string | null;
    anonymousIdentity: string | null;
    phase2: string | null;
  } | null;
}

export interface EmailPayload {
  type: 'email';
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string | null;
  body: string | null;
}

export interface SmsPayload {
  type: 'sms';
  numbers: string[];
  body: string | null;
  multimedia: boolean;
}

export interface TelPayload {
  type: 'tel';
  number: string;
  /** Only digits, +, * and #. */
  dialled: string;
}

export interface GeoPayload {
  type: 'geo';
  latitude: number | null;
  longitude: number | null;
  altitude: number | null;
  /** Coordinate system. null is the normal one (WGS 84). */
  crs: string | null;
  uncertaintyMetres: number | null;
  zoom: number | null;
  query: string | null;
}

export interface BookmarkPayload {
  type: 'bookmark';
  title: string | null;
  url: string | null;
}

export interface ContactPayload {
  type: 'contact';
  format: 'vcard' | 'mecard';
  name: string | null;
  organisation: string | null;
  title: string | null;
  phones: string[];
  emails: string[];
  addresses: string[];
  urls: string[];
  note: string | null;
  photo: { kind: 'link'; url: string } | { kind: 'embedded'; bytes: number } | null;
}

export interface CalendarDate {
  raw: string;
  /** 2030-01-15, or null when the raw value is not a date. */
  date: string | null;
  /** 09:00:00, or null for a whole day. */
  time: string | null;
  /** 'UTC', a zone name from the code, or null for local time. Never converted. */
  zone: string | null;
}

export interface CalendarPayload {
  type: 'calendar';
  summary: string | null;
  start: CalendarDate | null;
  end: CalendarDate | null;
  location: string | null;
  description: string | null;
  url: string | null;
  organizer: string | null;
  attachments: string[];
  alarms: number;
  /** The repeat rule as written, for example FREQ=WEEKLY. */
  recurrence: string | null;
}

export interface OtpauthPayload {
  type: 'otpauth';
  kind: 'totp' | 'hotp' | 'migration' | 'unknown';
  issuer: string | null;
  account: string | null;
  /** Secret. Always null for a migration code. */
  secret: string | null;
  algorithm: string | null;
  digits: number | null;
  period: number | null;
  counter: number | null;
  /** Only for a migration code: how many accounts it contains. */
  accounts: number | null;
}

export interface CryptoPayload {
  type: 'crypto';
  currency: string;
  /** Who gets the money: an address, a name, or a Lightning invoice. */
  address: string;
  /** In `unit`. For Ethereum the value in wei is converted to ETH. */
  amount: string | null;
  unit: string;
  label: string | null;
  message: string | null;
  /** For example 'test network' or a chain id. null is the main network. */
  network: string | null;
  /** The token contract, when a token is sent and not the coin itself. */
  token: string | null;
  contractFunction: string | null;
  lightningInvoice: string | null;
}

export interface UpiPayload {
  type: 'upi';
  /** 'pay' for a normal payment. */
  action: string;
  payee: string | null;
  payeeName: string | null;
  amount: string | null;
  currency: string | null;
  note: string | null;
  merchantCode: string | null;
}

export interface EmvcoPayload {
  type: 'emvco';
  initiation: 'static' | 'dynamic' | null;
  accounts: { tag: string; gui: string | null; values: { tag: string; value: string }[] }[];
  category: { code: string; name: string | null } | null;
  currency: { numeric: string; code: string | null; name: string | null } | null;
  amount: string | null;
  fee: { kind: 'customer-decides' | 'fixed' | 'percent'; value: string | null } | null;
  country: string | null;
  merchantName: string | null;
  merchantCity: string | null;
  postalCode: string | null;
  additional: { label: string; value: string }[];
  crcValid: boolean;
}

export interface EpcPayload {
  type: 'epc';
  version: string;
  bic: string | null;
  beneficiary: string | null;
  iban: string | null;
  ibanValid: boolean;
  /** In euro. */
  amount: string | null;
  purpose: string | null;
  reference: string | null;
  text: string | null;
  information: string | null;
}

export interface IntentPayload {
  type: 'intent';
  scheme: string | null;
  /** What comes between 'intent:' and '#Intent;'. */
  target: string;
  package: string | null;
  action: string | null;
  component: string | null;
  extras: { name: string; value: string }[];
  fallbackUrl: string | null;
}

export interface AppLinkPayload {
  type: 'app-link';
  scheme: string;
  /** null when the scheme is not in data/schemes.json. */
  app: string | null;
  description: string | null;
}

export interface JavascriptPayload {
  type: 'javascript';
  code: string;
}

export interface DataUriPayload {
  type: 'data-uri';
  mediaType: string;
  base64: boolean;
  /** Size of the content after decoding. */
  bytes: number;
}

export interface DangerousSchemePayload {
  type: 'dangerous-scheme';
  scheme: string;
}

export interface TextPayload {
  type: 'text';
}

export interface BinaryPayload {
  type: 'binary';
  bytes: number;
}

/** What a parser returns. parsePayload adds the fields of PayloadBase. */
export type PayloadContent =
  | UrlPayload
  | WifiPayload
  | EmailPayload
  | SmsPayload
  | TelPayload
  | GeoPayload
  | BookmarkPayload
  | ContactPayload
  | CalendarPayload
  | OtpauthPayload
  | CryptoPayload
  | UpiPayload
  | EmvcoPayload
  | EpcPayload
  | IntentPayload
  | AppLinkPayload
  | JavascriptPayload
  | DataUriPayload
  | DangerousSchemePayload
  | TextPayload
  | BinaryPayload;

export type PayloadType = PayloadContent['type'];

export interface PayloadBase {
  /** The text in the code, unchanged. */
  raw: string;
  /** Every web address inside, in order, without doubles. Some have no https:// in front. */
  links: string[];
  flags: PayloadFlag[];
  unicode: UnicodeReport;
}

export type ParsedPayload = PayloadBase & PayloadContent;
