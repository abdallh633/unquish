import { base64Bytes, type ContentLine, parseContentLines, unescapeText } from './content-lines.ts';
import { readFields, splitUnescaped, unescape } from './fields.ts';
import type { Found } from './found.ts';
import type { ContactPayload } from './types.ts';

const MANY_ENTRIES = 5;

const emptyContact = (format: ContactPayload['format']): ContactPayload => ({
  type: 'contact',
  format,
  name: null,
  organisation: null,
  title: null,
  phones: [],
  emails: [],
  addresses: [],
  urls: [],
  note: null,
  photo: null,
});

/** 'Doe;Alex;;Dr.;' as its filled parts. */
const components = (value: string) =>
  splitUnescaped(value, ';').map((part) => unescapeText(part).trim());
const joined = (value: string) => components(value).filter(Boolean).join(', ') || null;

function nameFromParts(value: string): string | null {
  const [family, given, additional, prefix, suffix] = components(value);
  return [prefix, given, additional, family, suffix].filter(Boolean).join(' ') || null;
}

function photoOf({ value, params }: ContentLine): ContactPayload['photo'] {
  const text = value.trim();
  if (/^https?:/i.test(text)) return { kind: 'link', url: text };
  const data = /^data:/i.test(text) ? text.slice(text.indexOf(',') + 1) : text;
  if (params.get('VALUE')?.toUpperCase() === 'URI' && data === text) {
    return { kind: 'link', url: text };
  }
  return { kind: 'embedded', bytes: base64Bytes(data) };
}

function finish(contact: ContactPayload, found: Found): ContactPayload {
  const entries = contact.phones.length + contact.emails.length;
  found.flag('contact.many-entries', entries > MANY_ENTRIES);
  return contact;
}

export function parseVcard(text: string, found: Found): ContactPayload {
  const { lines, malformed } = parseContentLines(text);
  const contact = emptyContact('vcard');
  let structuredName: string | null = null;
  let cards = 0;
  let closed = false;

  for (const line of lines) {
    const { name } = line;
    if (name === 'BEGIN') cards++;
    const plain = unescapeText(line.value).trim();
    if (cards > 1) {
      found.linksInQuietly(plain);
      continue;
    }
    switch (name) {
      case 'BEGIN':
      case 'VERSION':
        break;
      case 'END':
        closed = true;
        break;
      case 'FN':
        contact.name ??= plain || null;
        break;
      case 'N':
        structuredName ??= nameFromParts(line.value);
        break;
      case 'ORG':
        contact.organisation ??= joined(line.value);
        break;
      case 'TITLE':
        contact.title ??= plain || null;
        break;
      case 'TEL':
        if (plain) contact.phones.push(plain.replace(/^tel:/i, ''));
        break;
      case 'EMAIL':
        if (plain) contact.emails.push(plain.replace(/^mailto:/i, ''));
        break;
      case 'ADR': {
        const address = joined(line.value);
        if (address) contact.addresses.push(address);
        break;
      }
      case 'URL':
        if (plain) contact.urls.push(plain);
        found.link(plain);
        break;
      case 'NOTE':
        contact.note ??= plain || null;
        found.linksIn(plain);
        break;
      case 'PHOTO':
      case 'LOGO': {
        const photo = photoOf(line);
        if (name === 'PHOTO') contact.photo ??= photo;
        if (photo?.kind === 'link') {
          found.link(photo.url);
          found.flag('contact.remote-photo');
        }
        break;
      }
      default:
        // Social profiles, calendars, sounds and own fields of an app can hold links too.
        found.linksInQuietly(plain);
    }
  }
  contact.name ??= structuredName;
  found.flag('contact.many-cards', cards > 1);
  found.flag('parse.malformed', malformed || !closed);
  return finish(contact, found);
}

/** MECARD:N:Doe,Alex;TEL:+15550101;; */
export function parseMecard(text: string, found: Found): ContactPayload {
  const { all, first, values, malformed } = readFields(text.slice('MECARD:'.length));
  const name = all.find(({ key }) => key === 'N');
  // Family name first, then the given name.
  const parts = name ? splitUnescaped(name.raw, ',').map((part) => unescape(part).trim()) : [];
  const note = first('NOTE');
  const urls = values('URL');
  for (const url of urls) found.link(url);
  found.linksIn(note);
  found.flag('parse.malformed', malformed);
  return finish(
    {
      ...emptyContact('mecard'),
      name: parts.reverse().filter(Boolean).join(' ') || null,
      organisation: first('ORG'),
      title: first('TITLE'),
      phones: [...values('TEL'), ...values('TEL-AV')],
      emails: values('EMAIL'),
      addresses: values('ADR').map((address) => address.split(',').filter(Boolean).join(', ')),
      urls,
      note,
    },
    found,
  );
}
