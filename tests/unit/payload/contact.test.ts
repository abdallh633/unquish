import { describe, expect, it } from 'vitest';
import { parseAs } from './parse.ts';

const vcard = (...lines: string[]) =>
  parseAs('contact', ['BEGIN:VCARD', ...lines, 'END:VCARD'].join('\r\n'));

describe('vCard', () => {
  it('reads version 3 with folded lines, escapes, groups and parameters', () => {
    expect(
      vcard(
        'VERSION:3.0',
        'N:Doe;Alex;;Dr.;',
        'FN:Dr. Alex Doe',
        String.raw`ORG:Example Bank\, Ltd;Cards`,
        'TITLE:Adviser',
        'TEL;TYPE="work:a;b",cell:+15550101',
        'item1.URL;type=pref:https://bank.example/a',
        'item1.X-ABLabel:_$!<HomePage>!$_',
        'EMAIL:alex@',
        ' example.com',
        'ADR;TYPE=WORK:;;1 Main St;Exampleville;;12345;XX',
        String.raw`NOTE:First\nSee https://bank.example/note`,
        'X-SOCIALPROFILE:https://social.example/alex',
      ),
    ).toMatchObject({
      format: 'vcard',
      name: 'Dr. Alex Doe',
      organisation: 'Example Bank, Ltd, Cards',
      title: 'Adviser',
      phones: ['+15550101'],
      emails: ['alex@example.com'],
      addresses: ['1 Main St, Exampleville, 12345, XX'],
      urls: ['https://bank.example/a'],
      note: 'First\nSee https://bank.example/note',
      photo: null,
      links: ['https://bank.example/a', 'https://bank.example/note', 'https://social.example/alex'],
      flags: ['text.contains-link'],
    });
  });

  it('reads version 2.1 with quoted-printable', () => {
    expect(
      vcard(
        'VERSION:2.1',
        'N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:M=C3=BCller;J=C3=B6rg',
        'TEL;CELL;VOICE:+15550101',
        'NOTE;QUOTED-PRINTABLE;CHARSET=ISO-8859-1:Caf=E9 =',
        'two=0Alines',
      ),
    ).toMatchObject({
      name: 'Jörg Müller',
      phones: ['+15550101'],
      note: 'Café two\nlines',
      flags: [],
    });
  });

  it('reads version 4 links for phone and email', () => {
    expect(
      vcard('VERSION:4.0', 'FN:A', 'TEL;VALUE=uri:tel:+15550101', 'EMAIL:mailto:a@example.com'),
    ).toMatchObject({ phones: ['+15550101'], emails: ['a@example.com'] });
  });

  it('tells a photo on the web from a photo in the code', () => {
    expect(vcard('FN:A', 'PHOTO;VALUE=URI:https://img.test/a.jpg')).toMatchObject({
      photo: { kind: 'link', url: 'https://img.test/a.jpg' },
      links: ['https://img.test/a.jpg'],
      flags: ['contact.remote-photo'],
    });
    for (const line of [
      'PHOTO;ENCODING=b;TYPE=JPEG:AAAA\r\n AAAA',
      'PHOTO:data:image/png;base64,AAAAAAAA',
    ]) {
      expect(vcard('FN:A', line)).toMatchObject({
        photo: { kind: 'embedded', bytes: 6 },
        flags: [],
      });
    }
  });

  it('flags many entries and several cards', () => {
    expect(vcard('FN:A', ...Array.from({ length: 6 }, (_, i) => `TEL:${String(i)}`)).flags).toEqual(
      ['contact.many-entries'],
    );
    expect(vcard('FN:A', 'END:VCARD', 'BEGIN:VCARD', 'FN:B', 'URL:https://b.test/')).toMatchObject({
      name: 'A',
      links: ['https://b.test/'],
      flags: ['contact.many-cards'],
    });
  });

  it('marks a card that is cut off', () => {
    expect(parseAs('contact', 'BEGIN:VCARD\nFN:A\nTEL:1')).toMatchObject({
      name: 'A',
      phones: ['1'],
      flags: ['parse.malformed'],
    });
  });
});

describe('MECARD', () => {
  it('reads the fields', () => {
    expect(
      parseAs(
        'contact',
        String.raw`MECARD:N:Doe,Alex;TEL:+15550101;EMAIL:a@example.com;URL:https\://a.test/;ADR:,,1 Main St,Exampleville;NOTE:Call\; or www.a.test;;`,
      ),
    ).toMatchObject({
      format: 'mecard',
      name: 'Alex Doe',
      phones: ['+15550101'],
      emails: ['a@example.com'],
      addresses: ['1 Main St, Exampleville'],
      urls: ['https://a.test/'],
      note: 'Call; or www.a.test',
      links: ['https://a.test/', 'www.a.test'],
      flags: ['text.schemeless-link'],
    });
  });
});
