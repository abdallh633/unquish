import { parseQuery, queryValue } from '../text/percent.ts';
import type { Found } from './found.ts';
import type { SchemeText } from './scheme.ts';
import type { UpiPayload } from './types.ts';

/**
 * UPI, the payment system of India. NPCI "UPI Linking Specifications" 1.6 describes only
 * upi://pay. Other actions exist in apps, so they are shown by name and flagged.
 */
export function parseUpi({ rest }: SchemeText, found: Found): UpiPayload {
  const question = rest.indexOf('?');
  const action = (question < 0 ? rest : rest.slice(0, question))
    .split('/')
    .filter(Boolean)
    .join('/')
    .toLowerCase();
  const query = parseQuery(question < 0 ? '' : rest.slice(question + 1));
  const value = (name: string) => queryValue(query, name)?.trim() || null;

  const payee = value('pa');
  const amount = value('am');
  const note = value('tn');
  // 'url' is a page with more about the payment, for example a bill.
  found.link(value('url'));
  found.linksIn(note);
  found.linksIn(value('pn'));
  found.flag('upi.not-payment', action !== 'pay');
  found.flag('upi.amount-set', amount !== null);
  found.flag(
    'parse.malformed',
    !/^[^\s@]+@[^\s@]+$/.test(payee ?? '') || (amount !== null && !/^\d+(?:\.\d+)?$/.test(amount)),
  );
  return {
    type: 'upi',
    action,
    payee,
    payeeName: value('pn'),
    amount,
    currency: value('cu'),
    note,
    merchantCode: value('mc'),
  };
}
