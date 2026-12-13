import { describe, expect, it } from 'vitest';
import { parseAs } from './parse.ts';

describe('location', () => {
  it('reads position, options and the Android label', () => {
    expect(
      parseAs('geo', 'geo:48.8584,-2.2945,35;crs=wgs84;u=10?z=15&q=Meeting%20point'),
    ).toMatchObject({
      latitude: 48.8584,
      longitude: -2.2945,
      altitude: 35,
      crs: null,
      uncertaintyMetres: 10,
      zoom: 15,
      query: 'Meeting point',
      flags: [],
    });
  });

  it.each(['geo:91,0', 'geo:0,181', 'geo:1', 'geo:a,b', 'geo:1,2,3,4', 'geo:1e9,0'])(
    'marks %s as malformed',
    (text) => {
      expect(parseAs('geo', text).flags).toEqual(['parse.malformed']);
    },
  );

  it('does not check the limits of another coordinate system', () => {
    expect(parseAs('geo', 'geo:323482,4306480;crs=EPSG:32618')).toMatchObject({
      crs: 'epsg:32618',
      flags: [],
    });
  });

  it('finds a link in the label', () => {
    expect(parseAs('geo', 'geo:0,0?q=https%3A%2F%2Fa.test').links).toEqual(['https://a.test']);
  });
});

describe('bookmark', () => {
  it('reads title and link', () => {
    expect(
      parseAs('bookmark', String.raw`MEBKM:TITLE:Menu;URL:https\://shop.example/menu;;`),
    ).toMatchObject({
      title: 'Menu',
      url: 'https://shop.example/menu',
      links: ['https://shop.example/menu'],
      flags: [],
    });
  });

  it('marks a bookmark without link', () => {
    expect(parseAs('bookmark', 'MEBKM:TITLE:Menu;;').flags).toEqual(['parse.malformed']);
  });
});
