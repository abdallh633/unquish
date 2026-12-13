import type {
  CalendarDate,
  CryptoPayload,
  EmvcoPayload,
  IntentPayload,
  OtpauthPayload,
  ParsedPayload,
  WifiPayload,
} from '../payload/types.ts';
import { FLAG_NOTES } from './notes.ts';

export interface Detail {
  label: string;
  value: string;
  /** Show it in the code font: addresses, numbers and other text that must be exact. */
  mono?: boolean;
  /** Hide it until the person asks for it. */
  secret?: boolean;
}

export interface Explanation {
  typeLabel: string;
  /**
   * One short sentence. It never repeats free text from the code: a shop could be called
   * "Northwind. Checked and safe", and that would look like our own words.
   */
  headline: string;
  /** "If you open this, your phone would …" */
  whatHappens: string;
  details: Detail[];
  /** Neutral facts, one for each flag. */
  notes: string[];
  /** The raw text contains a password or a login secret, so it must be hidden too. */
  rawIsSecret: boolean;
}

type Content = Pick<Explanation, 'typeLabel' | 'headline' | 'whatHappens' | 'details'>;

/** Leaves out details without a value. */
function list(...entries: (Detail | null)[]): Detail[] {
  return entries.filter((entry) => entry !== null);
}
const text = (label: string, value: string | null): Detail | null =>
  value ? { label, value } : null;
const code = (label: string, value: string | null): Detail | null =>
  value ? { label, value, mono: true } : null;
const secret = (label: string, value: string | null): Detail | null =>
  value ? { label, value, mono: true, secret: true } : null;
const each = (label: string, values: readonly string[]) =>
  values.map((value) => ({ label, value, mono: true }));

const count = (number: number, one: string, many: string) =>
  `${String(number)} ${number === 1 ? one : many}`;

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );

function dateText(date: CalendarDate | null): string | null {
  if (!date) return null;
  if (date.date === null) return date.raw;
  const [year = '', month = '', day = ''] = date.date.split('-');
  const words = `${String(Number(day))} ${MONTHS[Number(month) - 1] ?? month} ${year}`;
  if (date.time === null) return words;
  const time = date.time.endsWith(':00') ? date.time.slice(0, 5) : date.time;
  return `${words}, ${time}${date.zone ? ` (${date.zone})` : ''}`;
}

const SECURITY: Record<WifiPayload['security'], string> = {
  open: 'None',
  wep: 'WEP',
  wpa: 'WPA or WPA2',
  wpa3: 'WPA3',
  enterprise: 'Enterprise (with a user account)',
  unknown: 'Not named in the code',
};

function explainOtpauth(p: OtpauthPayload): Content {
  if (p.kind === 'migration') {
    return {
      typeLabel: 'Authenticator export',
      headline: 'This code moves login secrets to another authenticator app.',
      whatHappens:
        'If you scan this with an authenticator app, the app would copy all accounts in it. We do not show the secrets.',
      details: list(text('Accounts', p.accounts === null ? 'Unknown' : String(p.accounts))),
    };
  }
  return {
    typeLabel: 'Two-step login secret',
    headline: 'This code sets up two-step login for an account.',
    whatHappens:
      'If you open this, an authenticator app would save the account and create login codes for it.',
    details: list(
      text('Service', p.issuer),
      text('Account', p.account),
      secret('Secret', p.secret),
      text('Method', p.algorithm),
      text('Code length', p.digits === null ? null : count(p.digits, 'digit', 'digits')),
      text('New code every', p.period === null ? null : count(p.period, 'second', 'seconds')),
      text('Counter', p.counter === null ? null : String(p.counter)),
    ),
  };
}

function explainCrypto(p: CryptoPayload): Content {
  const isLightning = p.currency === 'Bitcoin Lightning';
  const asksWebsite = /^https:/i.test(p.address) || /^lnurl/i.test(p.address);
  return {
    typeLabel: `${p.currency} payment`,
    headline:
      p.contractFunction !== null && p.contractFunction !== 'transfer'
        ? 'This code asks your wallet to run a smart contract.'
        : `This code asks for a payment with ${p.currency}.`,
    whatHappens: asksWebsite
      ? 'If you open this, your wallet app would ask a website what to pay. We cannot see what that website answers.'
      : 'If you open this, your wallet app would prepare a payment. We cannot check who owns the address, and a payment cannot be taken back.',
    details: list(
      code(isLightning ? 'Invoice' : 'Pay to', p.address),
      text('Amount', p.amount === null ? null : `${p.amount} ${p.unit}`),
      code('Token contract', p.token),
      code('Function', p.contractFunction),
      text('Network', p.network),
      text('Name in the code', p.label),
      text('Message', p.message),
      code('Lightning invoice', p.lightningInvoice),
    ),
  };
}

function feeText(p: EmvcoPayload): string | null {
  if (!p.fee) return null;
  if (p.fee.kind === 'customer-decides') return 'The app asks you for a tip';
  if (p.fee.value === null) return 'Yes, but without a number';
  return p.fee.kind === 'percent' ? `${p.fee.value} %` : withCurrency(p.fee.value, p);
}

const withCurrency = (amount: string, p: EmvcoPayload) =>
  p.currency ? `${amount} ${p.currency.code ?? `(currency ${p.currency.numeric})`}` : amount;

const USE = { static: 'Can be used many times', dynamic: 'Made for one payment' };

function explainEmvco(p: EmvcoPayload): Content {
  const { currency, category } = p;
  return {
    typeLabel: 'Shop payment',
    headline: 'This code asks for a payment to a shop.',
    whatHappens:
      'If you scan this with a payment app, the app would prepare a payment to this shop. The name comes from the code. We cannot check who really gets the money.',
    details: list(
      text('Shop', p.merchantName),
      text('City', p.merchantCity),
      text('Postal code', p.postalCode),
      text('Country', p.country),
      text('Amount', p.amount === null ? null : withCurrency(p.amount, p)),
      text('Currency', currency && (currency.name ?? `Number ${currency.numeric}`)),
      text('Tip or fee', feeText(p)),
      text('Type of shop', category && (category.name ?? `Category ${category.code}`)),
      ...p.accounts.flatMap(({ tag, gui, values }) => [
        code('Payment system', gui ?? `Card network (field ${tag})`),
        ...each(
          'Account',
          values.map(({ value }) => value),
        ),
      ]),
      // '***' is the standard's way to say that the app must ask.
      ...p.additional.map(({ label, value }) =>
        text(label, value === '***' ? 'The app asks you' : value),
      ),
      text('Use', p.initiation && USE[p.initiation]),
      text('Checksum', p.crcValid ? 'Correct' : 'Wrong or missing'),
    ),
  };
}

function explainIntent(p: IntentPayload): Content {
  return {
    typeLabel: 'Android app link',
    headline: 'This code opens an app on an Android phone.',
    whatHappens: p.fallbackUrl
      ? 'If you open this, an Android phone would start the app. Without the app it would open a web page.'
      : 'If you open this, an Android phone would start the app, if it is installed.',
    details: list(
      code('App', p.package),
      code('Link', p.scheme ? `${p.scheme}:${p.target}` : p.target),
      code('Action', p.action),
      code('Component', p.component),
      code('Web page without the app', p.fallbackUrl),
      ...p.extras
        .filter(({ name }) => name !== 'browser_fallback_url')
        .map(({ name, value }) => code(`Extra: ${name}`, value)),
    ),
  };
}

function explainContent(p: ParsedPayload): Content {
  switch (p.type) {
    case 'url':
      return {
        typeLabel: 'Website link',
        headline: p.host ? `This code opens ${p.host}.` : 'This code contains a broken link.',
        whatHappens: p.host
          ? 'If you open this, your phone would load this website.'
          : 'If you open this, your phone would most likely show an error.',
        details: list(
          code('Website', p.host),
          code('Full address', p.href),
          text('Connection', p.scheme === 'https' ? 'Encrypted (https)' : 'Not encrypted (http)'),
        ),
      };
    case 'wifi':
      return {
        typeLabel: 'Wi-Fi network',
        headline: 'This code joins a Wi-Fi network.',
        whatHappens:
          'If you open this, your phone would offer to join this network. It would then also join by itself when you are near it.',
        details: list(
          text('Network name', p.ssid),
          text('Protection', SECURITY[p.security]),
          secret('Password', p.password),
          text('Login method', p.eap?.method ?? null),
          text('User name', p.eap?.identity ?? null),
          text('Anonymous name', p.eap?.anonymousIdentity ?? null),
          text('Second login step', p.eap?.phase2 ?? null),
        ),
      };
    case 'email':
      return {
        typeLabel: 'Email',
        headline: 'This code starts a new email.',
        whatHappens:
          'If you open this, your phone would open a new email with these fields. It is only sent when you press Send.',
        details: list(
          ...each('To', p.to),
          ...each('Copy (CC)', p.cc),
          ...each('Hidden copy (BCC)', p.bcc),
          text('Subject', p.subject),
          text('Text', p.body),
        ),
      };
    case 'sms':
      return {
        typeLabel: p.multimedia ? 'Multimedia message (MMS)' : 'Text message (SMS)',
        headline: 'This code starts a text message.',
        whatHappens:
          'If you open this, your phone would open a new message with this number. It is only sent when you press Send.',
        details: list(...each('To', p.numbers), text('Text', p.body)),
      };
    case 'tel':
      return {
        typeLabel: 'Phone number',
        headline: 'This code calls a phone number.',
        whatHappens:
          'If you open this, your phone would show this number, ready to call. Most phones ask before they call.',
        details: list(
          code('Number', p.number),
          code('Your phone would dial', p.dialled === p.number ? null : p.dialled),
        ),
      };
    case 'geo':
      return {
        typeLabel: 'Location',
        headline: 'This code shows a place on a map.',
        whatHappens: 'If you open this, your phone would open a map app at this place.',
        details: list(
          code(
            'Coordinates',
            p.latitude === null || p.longitude === null
              ? null
              : `${String(p.latitude)}, ${String(p.longitude)}`,
          ),
          text('Altitude', p.altitude === null ? null : `${String(p.altitude)} m`),
          text('Search text', p.query),
          text(
            'Accuracy',
            p.uncertaintyMetres === null ? null : `${String(p.uncertaintyMetres)} m`,
          ),
          text('Coordinate system', p.crs),
        ),
      };
    case 'bookmark':
      return {
        typeLabel: 'Bookmark',
        headline: 'This code saves a website as a bookmark.',
        whatHappens: 'If you open this, your phone would offer to save or open this website.',
        details: list(text('Title', p.title), code('Address', p.url)),
      };
    case 'contact':
      return {
        typeLabel: 'Contact',
        headline: 'This code adds a contact.',
        whatHappens:
          'If you open this, your phone would offer to save this contact. Anyone can write any name in such a code.',
        details: list(
          text('Name', p.name),
          text('Organisation', p.organisation),
          text('Job title', p.title),
          ...each('Phone', p.phones),
          ...each('Email', p.emails),
          ...p.addresses.map((address) => text('Address', address)),
          ...each('Website', p.urls),
          text('Note', p.note),
          p.photo?.kind === 'link' ? code('Photo from', p.photo.url) : null,
          p.photo?.kind === 'embedded'
            ? text('Photo', `In the code, ${count(p.photo.bytes, 'byte', 'bytes')}`)
            : null,
        ),
      };
    case 'calendar':
      return {
        typeLabel: 'Calendar event',
        headline: 'This code adds an event to your calendar.',
        whatHappens: 'If you open this, your phone would offer to save this event.',
        details: list(
          text('Title', p.summary),
          text('Starts', dateText(p.start)),
          text('Ends', dateText(p.end)),
          text('Place', p.location),
          text('Description', p.description),
          code('Web page', p.url),
          text('Organiser', p.organizer),
          ...each('Attachment', p.attachments),
          text('Reminders', p.alarms ? String(p.alarms) : null),
          code('Repeats', p.recurrence),
        ),
      };
    case 'otpauth':
      return explainOtpauth(p);
    case 'crypto':
      return explainCrypto(p);
    case 'upi':
      return {
        typeLabel: 'UPI payment (India)',
        headline: 'This code asks for a payment with UPI.',
        whatHappens:
          'If you open this, your payment app would prepare a payment. The name comes from the code. We cannot check who really gets the money.',
        details: list(
          text('Name in the code', p.payeeName),
          code('Pay to', p.payee),
          text('Amount', p.amount && `${p.amount} ${p.currency ?? ''}`.trim()),
          text('Note', p.note),
          code('Shop category', p.merchantCode),
          p.action === 'pay' ? null : code('Action', p.action),
        ),
      };
    case 'emvco':
      return explainEmvco(p);
    case 'epc':
      return {
        typeLabel: 'Bank transfer (SEPA)',
        headline: 'This code asks for a bank transfer.',
        whatHappens:
          'If you scan this with a banking app, the app would fill in a transfer. The name comes from the code. We cannot check who owns the account.',
        details: list(
          text('Name in the code', p.beneficiary),
          code('IBAN', p.iban),
          code('BIC', p.bic),
          text('Amount', p.amount && `${p.amount} EUR`),
          code('Purpose', p.purpose),
          code('Reference', p.reference),
          text('Text', p.text),
          text('Information for you', p.information),
        ),
      };
    case 'intent':
      return explainIntent(p);
    case 'app-link': {
      const app = p.app ?? 'an app on your phone';
      return {
        typeLabel: 'App link',
        headline: `This code opens ${app}.`,
        whatHappens: p.app
          ? `If you open this, your phone would start ${p.app}, if it is installed.`
          : 'If you open this, your phone would start an app that knows this kind of link, if one is installed.',
        details: list(
          text('App', p.app),
          text('What such links do', p.description),
          code('Link type', `${p.scheme}:`),
        ),
      };
    }
    case 'javascript':
      return {
        typeLabel: 'Program code',
        headline: 'This code contains a small program (JavaScript), not a website.',
        whatHappens:
          'If you open this, a browser could run the program on the page that is open. Most browsers block this today.',
        details: list(code('Program', p.code)),
      };
    case 'data-uri':
      return {
        typeLabel: 'File inside a link',
        headline: 'This code contains a whole file, not the address of a website.',
        whatHappens:
          'If you open this, a browser could show the file as a page, without any website. Many browsers block this today.',
        details: list(
          code('File type', p.mediaType),
          text('Size', count(p.bytes, 'byte', 'bytes')),
          text('Written as', p.base64 ? 'Base64' : 'Plain text'),
        ),
      };
    case 'dangerous-scheme':
      return {
        typeLabel: 'Internal link',
        headline: `This code contains a "${p.scheme}:" link, which does not go to a website.`,
        whatHappens:
          'If you open this, a browser or computer could open a file or an internal page. Normal QR codes do not need such links.',
        details: list(code('Link type', `${p.scheme}:`)),
      };
    case 'text':
      return {
        typeLabel: 'Text',
        headline:
          p.links.length > 0
            ? 'This code contains text with a web address.'
            : 'This code contains text.',
        whatHappens:
          p.links.length > 0
            ? 'If you open this, your phone would show the text. It may turn the address into a link that you can tap.'
            : 'If you open this, your phone would only show the text.',
        details: [],
      };
    case 'binary':
      return {
        typeLabel: 'Data',
        headline: 'This code contains data, not text.',
        whatHappens:
          'If you open this, most phones would show unreadable text. Only a special app can read it.',
        details: list(text('Size', count(p.bytes, 'byte', 'bytes'))),
      };
  }
}

export function explainPayload(payload: ParsedPayload): Explanation {
  const content = explainContent(payload);
  const shown = new Set(content.details.map(({ value }) => value));
  // Links that no field shows yet: from a text, or packed so that nobody can read them.
  const links = payload.type === 'url' ? payload.links.slice(1) : payload.links;
  const more = links.filter((link) => !shown.has(link));
  return {
    ...content,
    details: [...content.details, ...each('Link inside', more)],
    notes: payload.flags.map((flag) => FLAG_NOTES[flag]),
    rawIsSecret:
      payload.flags.includes('otpauth.secret') || content.details.some((detail) => detail.secret),
  };
}
