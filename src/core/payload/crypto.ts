import { parseQuery, percentDecode, queryValue } from '../text/percent.ts';
import { decodeBech32, toBytes } from './bech32.ts';
import type { Found } from './found.ts';
import type { SchemeText } from './scheme.ts';
import type { CryptoPayload } from './types.ts';

interface Coin {
  currency: string;
  unit: string;
  address: RegExp;
  /** The start of addresses that use Bech32, and the network they belong to. */
  bech32?: Record<string, string | null>;
}

// Base58 has no 0, O, I and l. Its checksum needs SHA-256, which browsers only offer async, so
// only the form is checked.
const COINS: Record<string, Coin> = {
  bitcoin: {
    currency: 'Bitcoin',
    unit: 'BTC',
    address: /^[123mn][1-9A-HJ-NP-Za-km-z]{25,34}$/,
    bech32: { bc: null, tb: 'test network', bcrt: 'test network' },
  },
  litecoin: {
    currency: 'Litecoin',
    unit: 'LTC',
    address: /^[LM3][1-9A-HJ-NP-Za-km-z]{25,34}$/,
    bech32: { ltc: null, tltc: 'test network' },
  },
  bitcoincash: {
    currency: 'Bitcoin Cash',
    unit: 'BCH',
    address: /^(?:[qp][02-9ac-hj-np-z]{41}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$/,
  },
  dogecoin: { currency: 'Dogecoin', unit: 'DOGE', address: /^[DA9][1-9A-HJ-NP-Za-km-z]{25,34}$/ },
  monero: {
    currency: 'Monero',
    unit: 'XMR',
    address: /^[48][1-9A-HJ-NP-Za-km-z]{94}(?:[1-9A-HJ-NP-Za-km-z]{11})?$/,
  },
  solana: { currency: 'Solana', unit: 'SOL', address: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/ },
};

const CHAINS: Record<string, string> = {
  10: 'Optimism',
  56: 'BNB Smart Chain',
  137: 'Polygon',
  8453: 'Base',
  42161: 'Arbitrum One',
  11155111: 'test network (Sepolia)',
};

const emptyPayment = (currency: string, unit: string): CryptoPayload => ({
  type: 'crypto',
  currency,
  address: '',
  amount: null,
  unit,
  label: null,
  message: null,
  network: null,
  token: null,
  contractFunction: null,
  lightningInvoice: null,
});

/** digits / 10^places as text, without rounding: ('2014', 3) is '2.014'. */
function scaleDown(digits: string, places: number): string {
  const padded = digits.padStart(places + 1, '0');
  const cut = padded.length - places;
  const whole = padded.slice(0, cut).replace(/^0+(?=\d)/, '');
  const fraction = padded.slice(cut).replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole;
}

/** The network part of a Lightning invoice, for example 'lnbc2500u' (BOLT 11). */
const INVOICE_PREFIX = /^ln(bcrt|bc|tbs|tb)(?:(\d{1,18})([munp])?)?$/;
const INVOICE_DECIMALS: Record<string, number> = { m: 3, u: 6, n: 9, p: 12 };

export const isLightning = (text: string) =>
  /^(?:ln(?:bcrt|bc|tbs|tb)\d*[munp]?1|lnurl1)[02-9ac-hj-np-z]{6,}$/i.test(text);

function lightningDetails(invoice: string) {
  const lower = invoice.toLowerCase();
  const prefix = lower.slice(0, Math.max(0, lower.lastIndexOf('1')));
  const [, network, digits, multiplier] = INVOICE_PREFIX.exec(prefix) ?? [];
  return {
    amount: digits ? scaleDown(digits, INVOICE_DECIMALS[multiplier ?? ''] ?? 0) : null,
    network: network === undefined || network === 'bc' ? null : 'test network',
    known: network !== undefined,
  };
}

/** An invoice, or an LNURL: a web address that is packed so that nobody can read it. */
export function parseLightning(text: string, found: Found): CryptoPayload {
  const invoice = text.trim();
  const decoded = decodeBech32(invoice);
  const details = lightningDetails(invoice);
  if (decoded?.prefix === 'lnurl') found.link(new TextDecoder().decode(toBytes(decoded.data)));
  found.flag('crypto.amount-set', details.amount !== null);
  found.flag('crypto.address-invalid', !decoded);
  found.flag('parse.malformed', !details.known && decoded?.prefix !== 'lnurl');
  return {
    ...emptyPayment('Bitcoin Lightning', 'BTC'),
    address: invoice,
    amount: details.amount,
    network: details.network,
  };
}

export function parseLightningLink({ rest }: SchemeText, found: Found): CryptoPayload {
  return parseLightning(rest.replace(/^\/\//, '').split('?', 1)[0] ?? '', found);
}

function checkAddress(address: string, coin: Coin): { valid: boolean; network: string | null } {
  const decoded = coin.bech32 ? decodeBech32(address) : null;
  if (decoded && coin.bech32 && Object.hasOwn(coin.bech32, decoded.prefix)) {
    // Version 0 uses the old checksum, all later versions use the new one (BIP 350).
    const expected = decoded.data[0] === 0 ? 'bech32' : 'bech32m';
    return {
      valid: decoded.variant === expected,
      network: coin.bech32[decoded.prefix] ?? null,
    };
  }
  const valid = coin.address.test(address);
  return { valid, network: valid && /^[2mn]/.test(address) ? 'test network' : null };
}

/** BIP 21 and BIP 321 for Bitcoin. The other coins copied the form. */
export function parseCoin({ scheme, rest }: SchemeText, found: Found): CryptoPayload {
  const coin = COINS[scheme];
  if (!coin) throw new Error(`Unknown coin: ${scheme}`);
  // Solana Pay: the wallet asks this web address what to sign.
  const isRequest = scheme === 'solana' && /^https:/i.test(rest);
  const question = isRequest ? -1 : rest.indexOf('?');
  const address = percentDecode(question < 0 ? rest : rest.slice(0, question)).replace(/^\/\//, '');
  const query = parseQuery(question < 0 ? '' : rest.slice(question + 1));

  const { valid, network } = checkAddress(address, coin);
  const amount = queryValue(query, 'amount') ?? queryValue(query, 'tx_amount');
  const label = queryValue(query, 'label') ?? queryValue(query, 'recipient_name');
  const message = queryValue(query, 'message') ?? queryValue(query, 'tx_description');
  const token = queryValue(query, 'spl-token');
  const lightningInvoice = queryValue(query, 'lightning');

  if (isRequest) found.link(address);
  found.linksIn(label);
  found.linksIn(message);
  for (const [, value] of query) found.webLinksIn(value);
  found.flag('crypto.amount-set', Boolean(amount));
  // A Bitcoin link may leave out the address when it has another way to pay.
  const hasOtherWay =
    address === '' && query.some(([name]) => /^(?:lightning|lno|sp|bc|tb)$/.test(name));
  found.flag('crypto.address-invalid', !valid && !isRequest && !hasOtherWay);
  found.flag('parse.malformed', Boolean(amount) && !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(amount ?? ''));
  return {
    ...emptyPayment(coin.currency, token ? 'tokens' : coin.unit),
    address,
    amount: amount === '' ? null : amount,
    label,
    message,
    network,
    token,
    lightningInvoice,
  };
}

/** A whole number, also as '2.014e18' (EIP-681). null when it is not one. */
function wholeAmount(text: string): string | null {
  const [, whole = '', fraction = '', exponent = '0'] =
    /^\+?(\d{0,80})(?:\.(\d{1,80}))?(?:e(\d{1,2}))?$/i.exec(text) ?? [];
  const missing = Number(exponent) - fraction.length;
  if (whole + fraction === '' || missing < 0) return null;
  return (whole + fraction + '0'.repeat(missing)).replace(/^0+(?=\d)/, '');
}

const ETHEREUM_ADDRESS = /^0x[0-9a-f]{40}$/i;
const ENS_NAME = /^[^\s./]+(?:\.[^\s./]+)+$/;
const isEthereumAddress = (text: string) => ETHEREUM_ADDRESS.test(text) || ENS_NAME.test(text);

/** EIP-681: ethereum:0x…@1/transfer?address=0x…&uint256=1 */
export function parseEthereum({ rest }: SchemeText, found: Found): CryptoPayload {
  const question = rest.indexOf('?');
  const path = percentDecode(question < 0 ? rest : rest.slice(0, question)).replace(/^pay-/i, '');
  const query = parseQuery(question < 0 ? '' : rest.slice(question + 1));
  const slash = path.indexOf('/');
  const contractFunction = slash < 0 ? null : path.slice(slash + 1) || null;
  const [target = '', chain] = (slash < 0 ? path : path.slice(0, slash)).split('@');

  const isTransfer = contractFunction === 'transfer';
  const address = isTransfer ? (queryValue(query, 'address') ?? '') : target;
  const amountText = queryValue(query, isTransfer ? 'uint256' : 'value');
  const amount = amountText ? wholeAmount(amountText) : null;

  for (const [, value] of query) found.webLinksIn(value);
  found.flag('crypto.contract-call', contractFunction !== null && contractFunction !== 'transfer');
  found.flag('crypto.amount-set', Boolean(amountText));
  found.flag('crypto.address-invalid', !isEthereumAddress(target) || !isEthereumAddress(address));
  found.flag(
    'parse.malformed',
    (Boolean(amountText) && amount === null) || (chain !== undefined && !/^\d+$/.test(chain)),
  );
  return {
    ...emptyPayment('Ethereum', isTransfer ? 'of the smallest token unit' : 'ETH'),
    address,
    // Ether has 18 decimals. For a token the number of decimals is not in the code.
    amount: amount === null || isTransfer ? amount : scaleDown(amount, 18),
    label: queryValue(query, 'label'),
    message: queryValue(query, 'message'),
    network:
      chain === undefined || chain === '1' ? null : (CHAINS[chain] ?? `network number ${chain}`),
    token: isTransfer ? target : null,
    contractFunction,
  };
}
