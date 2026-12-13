import { type ContentLine, parseContentLines, unescapeText } from './content-lines.ts';
import type { Found } from './found.ts';
import type { CalendarDate, CalendarPayload } from './types.ts';

function parseDate({ value, params }: ContentLine): CalendarDate {
  const raw = value.trim();
  const [, year, month = '', day = '', hour, minute = '', second = '00', utc] =
    /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/i.exec(raw) ?? [];
  const inRange =
    Number(month) >= 1 &&
    Number(month) <= 12 &&
    Number(day) >= 1 &&
    Number(day) <= 31 &&
    Number(hour ?? 0) <= 23 &&
    Number(minute) <= 59 &&
    Number(second) <= 60;
  if (year === undefined || !inRange) return { raw, date: null, time: null, zone: null };
  return {
    raw,
    date: `${year}-${month}-${day}`,
    time: hour === undefined ? null : `${hour}:${minute}:${second}`,
    zone: utc ? 'UTC' : (params.get('TZID') ?? null),
  };
}

function organizerOf({ value, params }: ContentLine): string | null {
  const address = value.trim().replace(/^mailto:/i, '');
  const name = params.get('CN')?.trim();
  return (name && address ? `${name} (${address})` : (name ?? address)) || null;
}

export function parseCalendar(text: string, found: Found): CalendarPayload {
  const { lines, malformed } = parseContentLines(text);
  const event: CalendarPayload = {
    type: 'calendar',
    summary: null,
    start: null,
    end: null,
    location: null,
    description: null,
    url: null,
    organizer: null,
    attachments: [],
    alarms: 0,
    recurrence: null,
  };
  // The open parts, for example VCALENDAR > VEVENT > VALARM.
  const open: string[] = [];
  let events = 0;
  let balanced = true;

  for (const line of lines) {
    const value = unescapeText(line.value).trim();
    if (line.name === 'BEGIN') {
      const part = value.toUpperCase();
      open.push(part);
      if (part === 'VEVENT') events++;
      if (part === 'VALARM' && events === 1) event.alarms++;
      continue;
    }
    if (line.name === 'END') {
      if (open.pop() !== value.toUpperCase()) balanced = false;
      continue;
    }
    if (line.name === 'ATTACH') found.flag('calendar.has-attachment');
    // Only the first event is shown. The links of all other parts are still collected.
    if (open.at(-1) !== 'VEVENT' || events !== 1) {
      found.linksInQuietly(value);
      continue;
    }
    switch (line.name) {
      case 'SUMMARY':
        event.summary ??= value || null;
        found.linksIn(value);
        break;
      case 'DTSTART':
        event.start ??= parseDate(line);
        break;
      case 'DTEND':
        event.end ??= parseDate(line);
        break;
      case 'LOCATION':
        event.location ??= value || null;
        found.linksIn(value);
        break;
      case 'DESCRIPTION':
        event.description ??= value || null;
        found.linksIn(value);
        break;
      case 'URL':
        event.url ??= value || null;
        found.link(value);
        break;
      case 'ORGANIZER':
        event.organizer ??= organizerOf(line);
        found.linksInQuietly(value);
        break;
      case 'RRULE':
        event.recurrence ??= value || null;
        break;
      case 'ATTACH':
        // Without a scheme it is the file itself, as base64.
        if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
          event.attachments.push(value);
          found.link(value);
        }
        break;
      default:
        found.linksInQuietly(value);
    }
  }

  found.flag('calendar.has-alarm', event.alarms > 0);
  found.flag('calendar.many-events', events > 1);
  const badDate = event.start?.date === null || event.end?.date === null;
  found.flag(
    'parse.malformed',
    malformed || badDate || events === 0 || !balanced || open.length > 0,
  );
  return event;
}
