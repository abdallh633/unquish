import { parseQuery, queryValue } from '../text/percent.ts';
import { readFields } from './fields.ts';
import type { Found } from './found.ts';
import type { SchemeText } from './scheme.ts';
import type { BookmarkPayload, GeoPayload } from './types.ts';

function toNumber(text: string | null | undefined): number | null {
  return text && /^[+-]?\d{1,15}(?:\.\d{1,20})?$/.test(text.trim()) ? Number(text) : null;
}

/** RFC 5870, plus '?q=' and '?z=' from Android. */
export function parseGeo({ rest }: SchemeText, found: Found): GeoPayload {
  const question = rest.indexOf('?');
  const query = parseQuery(question < 0 ? '' : rest.slice(question + 1));
  const [position = '', ...parameters] = (question < 0 ? rest : rest.slice(0, question)).split(';');
  const coordinates = position.split(',');
  const [latitude = null, longitude = null, altitude = null] = coordinates.map(toNumber);
  const options = parseQuery(parameters.join('&'));
  const text = queryValue(query, 'q');
  found.linksIn(text);

  const crs = queryValue(options, 'crs')?.toLowerCase() ?? null;
  // Other coordinate systems have other limits.
  const inRange =
    (crs !== null && crs !== 'wgs84') ||
    (latitude !== null &&
      longitude !== null &&
      Math.abs(latitude) <= 90 &&
      Math.abs(longitude) <= 180);
  found.flag(
    'parse.malformed',
    !inRange || coordinates.length > 3 || coordinates.some((part) => toNumber(part) === null),
  );
  return {
    type: 'geo',
    latitude,
    longitude,
    altitude,
    crs: crs === 'wgs84' ? null : crs,
    uncertaintyMetres: toNumber(queryValue(options, 'u')),
    zoom: toNumber(queryValue(query, 'z')),
    query: text,
  };
}

/** MEBKM:TITLE:My page;URL:https\://example.com;; */
export function parseBookmark(text: string, found: Found): BookmarkPayload {
  const { first, malformed } = readFields(text.slice('MEBKM:'.length));
  const url = first('URL');
  found.link(url);
  found.linksIn(first('TITLE'));
  found.flag('parse.malformed', malformed || url === null);
  return { type: 'bookmark', title: first('TITLE'), url };
}
