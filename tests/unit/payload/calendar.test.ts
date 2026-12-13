import { describe, expect, it } from 'vitest';
import { parseAs } from './parse.ts';

const event = (...lines: string[]) =>
  parseAs('calendar', ['BEGIN:VEVENT', ...lines, 'END:VEVENT'].join('\r\n'));

describe('calendar event', () => {
  it('reads an event inside a calendar, with alarm and attachment', () => {
    const text = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'SUMMARY:Meeting',
      'DTSTART;TZID=Europe/Berlin:20300115T090000',
      'DTEND:20300115T100000Z',
      'LOCATION:Room 4',
      String.raw`DESCRIPTION:Join\, please: https://meet.test/1`,
      'URL:https://bank.example/event',
      'ORGANIZER;CN="Doe, Alex":mailto:alex@example.com',
      'RRULE:FREQ=WEEKLY',
      'ATTACH;FMTTYPE=application/pdf:https://files.test/a.pdf',
      'BEGIN:VALARM',
      'DESCRIPTION:Not the event',
      'ATTACH:https://files.test/sound',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    expect(parseAs('calendar', text)).toMatchObject({
      summary: 'Meeting',
      start: { date: '2030-01-15', time: '09:00:00', zone: 'Europe/Berlin' },
      end: { date: '2030-01-15', time: '10:00:00', zone: 'UTC' },
      location: 'Room 4',
      description: 'Join, please: https://meet.test/1',
      url: 'https://bank.example/event',
      organizer: 'Doe, Alex (alex@example.com)',
      attachments: ['https://files.test/a.pdf'],
      alarms: 1,
      recurrence: 'FREQ=WEEKLY',
      links: [
        'https://meet.test/1',
        'https://bank.example/event',
        'https://files.test/a.pdf',
        'https://files.test/sound',
      ],
      flags: ['text.contains-link', 'calendar.has-alarm', 'calendar.has-attachment'],
    });
  });

  it('reads whole days and local times', () => {
    expect(event('DTSTART;VALUE=DATE:20300115', 'DTEND:20300116T0900')).toMatchObject({
      start: { raw: '20300115', date: '2030-01-15', time: null, zone: null },
      end: { date: '2030-01-16', time: '09:00:00', zone: null },
      flags: [],
    });
  });

  it('keeps a wrong date as written', () => {
    expect(event('DTSTART:20301315T090000Z')).toMatchObject({
      start: { raw: '20301315T090000Z', date: null },
      flags: ['parse.malformed'],
    });
  });

  it('shows the first of several events and collects all links', () => {
    expect(
      event('SUMMARY:A', 'END:VEVENT', 'BEGIN:VEVENT', 'SUMMARY:B', 'URL:https://b.test/'),
    ).toMatchObject({
      summary: 'A',
      links: ['https://b.test/'],
      flags: ['calendar.many-events'],
    });
  });

  it.each([
    'BEGIN:VEVENT\nSUMMARY:A',
    'BEGIN:VCALENDAR\nEND:VCALENDAR',
    'BEGIN:VEVENT\nno colon\nEND:VEVENT',
  ])('marks %j as malformed', (text) => {
    expect(parseAs('calendar', text).flags).toEqual(['parse.malformed']);
  });
});
