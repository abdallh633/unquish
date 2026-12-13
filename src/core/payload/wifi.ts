import { readFields } from './fields.ts';
import type { Found } from './found.ts';
import type { WifiPayload } from './types.ts';

/**
 * Quotes mean "this is text, not a hex number". Only a pair counts, and only when it is not
 * escaped: a network can really be called '"Home"'.
 */
function unquote(raw: string, value: string): string {
  const quoted = raw.length >= 2 && raw.startsWith('"') && raw.endsWith('"');
  return quoted && !raw.endsWith('\\"') ? value.slice(1, -1) : value;
}

function securityOf(type: string, hasPassword: boolean): WifiPayload['security'] {
  if (type === 'NOPASS') return 'open';
  if (type === '') return hasPassword ? 'unknown' : 'open';
  if (type === 'WEP') return 'wep';
  if (type === 'SAE' || type === 'WPA3') return 'wpa3';
  if (type.includes('EAP')) return 'enterprise';
  if (type.startsWith('WPA')) return 'wpa';
  return 'unknown';
}

/**
 * WIFI:T:WPA;S:name;P:password;H:true;;
 * The WPA3 specification of the Wi-Fi Alliance describes it, and the ZXing wiki the older form.
 */
export function parseWifi(text: string, found: Found): WifiPayload {
  const { all, first, malformed } = readFields(text.slice('WIFI:'.length));
  const textOf = (key: string) => {
    const field = all.find((entry) => entry.key === key);
    return field ? unquote(field.raw, field.value) : '';
  };

  const ssid = textOf('S');
  const password = textOf('P') || null;
  const type = textOf('T').trim().toUpperCase();
  // 'H' is also the EAP method in an old variant. Then it is not 'true'.
  const hidden = first('H')?.trim().toLowerCase() === 'true';
  const method = first('E');
  const security = method ? 'enterprise' : securityOf(type, password !== null);

  found.flag('parse.malformed', malformed || ssid === '');
  found.flag('wifi.open', security === 'open');
  found.flag('wifi.wep', security === 'wep');
  found.flag('wifi.enterprise', security === 'enterprise');
  found.flag('wifi.hidden', hidden);
  return {
    type: 'wifi',
    ssid,
    security,
    password,
    hidden,
    transitionDisable: first('R') !== null,
    eap:
      security === 'enterprise'
        ? { method, identity: first('I'), anonymousIdentity: first('A'), phase2: first('PH2') }
        : null,
  };
}
