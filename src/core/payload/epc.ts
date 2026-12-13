import lengths from '../../../data/iban-lengths.json' with { type: 'json' };
import type { Found } from './found.ts';
import type { EpcPayload } from './types.ts';

const IBAN_LENGTHS = new Map(lengths.map((entry) => [entry.country, entry.length]));

/** Checks the length for the country and the checksum (ISO 13616, mod 97). */
export function isValidIban(text: string): boolean {
  const iban = text.replaceAll(' ', '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(iban)) return false;
  if (IBAN_LENGTHS.get(iban.slice(0, 2)) !== iban.length) return false;
  let rest = 0;
  for (const char of iban.slice(4) + iban.slice(0, 4)) {
    // 0-9 stay, A is 10, B is 11 and so on.
    const number = parseInt(char, 36);
    rest = (rest * (number > 9 ? 100 : 10) + number) % 97;
  }
  return rest === 1;
}

/** SEPA bank transfer. European Payments Council, EPC069-12 version 3.1. One field per line. */
export function parseEpc(raw: string, found: Found): EpcPayload {
  const lines = raw.trimEnd().split(/\r?\n/);
  const line = (index: number) => lines[index]?.trim() || null;
  const version = line(1) ?? '';
  const beneficiary = line(5);
  const iban = line(6);
  const amountText = line(7);
  const amount = /^EUR(\d{1,9}(?:\.\d{1,2})?)$/.exec(amountText ?? '')?.[1] ?? null;
  const reference = line(9);
  const text = line(10);
  const information = line(11);
  const ibanValid = iban !== null && isValidIban(iban);

  for (const field of [beneficiary, reference, text, information]) found.linksIn(field);
  found.flag('epc.iban-invalid', !ibanValid);
  found.flag('epc.amount-set', amountText !== null);
  found.flag(
    'parse.malformed',
    !['001', '002'].includes(version) ||
      !/^[1-8]$/.test(line(2) ?? '') ||
      line(3) !== 'SCT' ||
      beneficiary === null ||
      iban === null ||
      (amountText !== null && amount === null) ||
      // Only one of the two may be used.
      (reference !== null && text !== null) ||
      lines.length > 12,
  );
  return {
    type: 'epc',
    version,
    bic: line(4),
    beneficiary,
    iban,
    ibanValid,
    amount,
    purpose: line(8),
    reference,
    text,
    information,
  };
}
