import { site } from './site.config.ts';

/**
 * The only place with the Content Security Policy and the other security headers.
 * `vite preview` sends them, so the e2e tests run with the real policy. Step 07 writes them
 * to Cloudflare's `_headers` file. `vite dev` sends none of them: its hot reload needs
 * inline styles and a WebSocket.
 */

export type CspDirectives = Readonly<Record<string, readonly string[]>>;

export const cspDirectives: CspDirectives = {
  'default-src': ["'none'"],
  // 'wasm-unsafe-eval' only allows WebAssembly (the QR decoder), not eval().
  'script-src': ["'self'", "'wasm-unsafe-eval'"],
  'style-src': ["'self'"],
  'img-src': ["'self'", 'blob:'],
  'font-src': ["'self'"],
  'connect-src': ["'self'"],
  'worker-src': ["'self'"],
  'media-src': ["'self'", 'blob:'],
  'manifest-src': ["'self'"],
  'base-uri': ["'none'"],
  'form-action': ["'none'"],
  'frame-ancestors': ["'none'"],
  'object-src': ["'none'"],
  'require-trusted-types-for': ["'script'"],
  // Only src/ui/trusted-types.ts creates this policy. It can only approve our own worker file.
  'trusted-types': [site.trustedTypesPolicy],
  'upgrade-insecure-requests': [],
};

export function serializeCsp(directives: CspDirectives = cspDirectives): string {
  return Object.entries(directives)
    .map(([name, values]) => [name, ...values].join(' '))
    .join('; ');
}

const DISABLED_FEATURES = [
  'accelerometer',
  'autoplay',
  'bluetooth',
  'display-capture',
  'encrypted-media',
  'fullscreen',
  'geolocation',
  'gyroscope',
  'hid',
  'magnetometer',
  'microphone',
  'midi',
  'payment',
  'publickey-credentials-get',
  'screen-wake-lock',
  'serial',
  'usb',
  'xr-spatial-tracking',
];

export const permissionsPolicy = [
  'camera=(self)',
  ...DISABLED_FEATURES.map((feature) => `${feature}=()`),
].join(', ');

export const securityHeaders: Readonly<Record<string, string>> = {
  'Content-Security-Policy': serializeCsp(),
  'Permissions-Policy': permissionsPolicy,
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
  // Cloudflare turns on Network Error Logging, which makes browsers report to another host.
  // max_age 0 removes it.
  NEL: '{"max_age":0}',
};
