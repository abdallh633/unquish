/** Decodes %XX. Keeps broken sequences as they are, so that nothing disappears. */
export function percentDecode(text: string): string {
  return text.replace(/(?:%[0-9a-f]{2})+/gi, (part) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return part;
    }
  });
}

/**
 * Splits 'a=1&b=2' into decoded pairs, with names in lower case. '+' stays '+', because mail and
 * payment links mean a real plus sign.
 */
export function parseQuery(query: string): [name: string, value: string][] {
  return query
    .split('&')
    .filter((part) => part !== '')
    .map((part) => {
      const equals = part.indexOf('=');
      const name = equals < 0 ? part : part.slice(0, equals);
      const value = equals < 0 ? '' : part.slice(equals + 1);
      return [percentDecode(name).toLowerCase(), percentDecode(value)];
    });
}

/** The first value with this name, or null. */
export const queryValue = (pairs: readonly (readonly [string, string])[], name: string) =>
  pairs.find(([key]) => key === name)?.[1] ?? null;
