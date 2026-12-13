import currencies from '../../../data/iso4217.json' with { type: 'json' };
import categories from '../../../data/mcc.json' with { type: 'json' };
import type { Found } from './found.ts';
import type { EmvcoPayload } from './types.ts';

/**
 * Payment codes of shops. "EMV QR Code Specification for Payment Systems, Merchant-Presented
 * Mode", version 1.1. Every field is a two-digit number, a two-digit length and the value.
 */

const CURRENCIES = new Map(currencies.map((entry) => [entry.numeric, entry]));
const CATEGORIES = new Map(categories.map((entry) => [entry.code, entry.name]));

const ADDITIONAL: Record<string, string> = {
  '01': 'Bill number',
  '02': 'Mobile number',
  '03': 'Store',
  '04': 'Loyalty number',
  '05': 'Reference',
  '06': 'Customer',
  '07': 'Terminal',
  '08': 'Purpose',
  '09': 'Details the shop asks for',
  '10': 'Tax number of the shop',
  '11': 'Channel',
};

interface Tlv {
  tag: string;
  value: string;
}

/** Reads all fields. `complete` is false when the lengths do not fit the text. */
export function readTlv(text: string): { fields: Tlv[]; complete: boolean } {
  // The length counts characters, and one emoji is one character.
  const chars = Array.from(text);
  const fields: Tlv[] = [];
  let at = 0;
  while (at < chars.length) {
    const head = chars.slice(at, at + 4).join('');
    const length = Number(head.slice(2));
    if (!/^\d{4}$/.test(head) || length === 0 || at + 4 + length > chars.length) {
      return { fields, complete: false };
    }
    fields.push({ tag: head.slice(0, 2), value: chars.slice(at + 4, at + 4 + length).join('') });
    at += 4 + length;
  }
  return { fields, complete: true };
}

/** CRC-16/CCITT-FALSE: polynomial 1021, start value FFFF. */
export function crc16(text: string): string {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(text)) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** The checksum covers everything in front of it, with its own tag and length. */
const hasValidCrc = (text: string) =>
  text.slice(-8, -4) === '6304' && crc16(text.slice(0, -4)) === text.slice(-4).toUpperCase();

function accountOf({ tag, value }: Tlv, found: Found): EmvcoPayload['accounts'][number] {
  // 02-25 belong to card networks and hold one number.
  if (tag < '26') return { tag, gui: null, values: [{ tag, value }] };
  const { fields, complete } = readTlv(value);
  found.flag('parse.malformed', !complete);
  if (fields.length === 0) return { tag, gui: null, values: [{ tag, value }] };
  const gui = fields.find((field) => field.tag === '00')?.value ?? null;
  const values = fields.filter((field) => field.tag !== '00');
  // Some national systems put the address of the payment request here, without https://.
  for (const field of values) found.linksIn(field.value);
  return { tag, gui, values };
}

function feeOf(value: (tag: string) => string | null): EmvcoPayload['fee'] {
  switch (value('55')) {
    case '01':
      return { kind: 'customer-decides', value: null };
    case '02':
      return { kind: 'fixed', value: value('56') };
    case '03':
      return { kind: 'percent', value: value('57') };
    default:
      return null;
  }
}

export function parseEmvco(raw: string, found: Found): EmvcoPayload {
  const text = raw.trimEnd();
  const { fields, complete } = readTlv(text);
  const value = (tag: string) => fields.find((field) => field.tag === tag)?.value ?? null;
  const nested = (tag: string) => {
    const inner = readTlv(value(tag) ?? '');
    found.flag('parse.malformed', !inner.complete);
    return inner.fields;
  };

  const accounts = fields
    .filter(({ tag }) => tag >= '02' && tag <= '51')
    .map((field) => accountOf(field, found));
  const additional = nested('62').map((field) => ({
    label: ADDITIONAL[field.tag] ?? `Other (62-${field.tag})`,
    value: field.value,
  }));
  for (const field of nested('64')) {
    if (field.tag === '01') additional.push({ label: 'Name (other language)', value: field.value });
    if (field.tag === '02') additional.push({ label: 'City (other language)', value: field.value });
  }
  for (const entry of additional) found.linksIn(entry.value);
  // 80-99 are free for national systems.
  for (const field of fields) if (field.tag >= '80') found.linksIn(field.value);

  const merchantName = value('59');
  found.linksIn(merchantName);
  const initiation = value('01');
  const category = value('52');
  const currency = value('53');
  const amount = value('54');
  const fee = feeOf(value);
  const crcValid = hasValidCrc(text);

  found.flag('emvco.crc-invalid', !crcValid);
  found.flag('emvco.dynamic', initiation === '12');
  found.flag('emvco.amount-set', amount !== null);
  found.flag('emvco.fee-set', fee !== null);
  found.flag(
    'emvco.unknown-tag',
    fields.some(({ tag }) => tag >= '65' && tag <= '79'),
  );
  // Two apps could read two different values from a field that appears twice.
  const hasDoubles = new Set(fields.map(({ tag }) => tag)).size < fields.length;
  const badAmount = amount !== null && !/^\d+(?:\.\d*)?$/.test(amount);
  found.flag('parse.malformed', !complete || hasDoubles || badAmount);

  const known = CURRENCIES.get(currency ?? '');
  return {
    type: 'emvco',
    initiation: initiation === '11' ? 'static' : initiation === '12' ? 'dynamic' : null,
    accounts,
    category: category === null ? null : { code: category, name: CATEGORIES.get(category) ?? null },
    currency:
      currency === null
        ? null
        : { numeric: currency, code: known?.code ?? null, name: known?.name ?? null },
    amount,
    fee,
    country: value('58'),
    merchantName,
    merchantCity: value('60'),
    postalCode: value('61'),
    additional,
    crcValid,
  };
}
