import { describe, expect, it } from 'vitest';
import { permissionsPolicy, securityHeaders, serializeCsp } from '../../csp.config.ts';

describe('CSP', () => {
  const csp = serializeCsp();

  // 'wasm-unsafe-eval' is allowed and does not match: the quote comes first.
  it.each(["'unsafe-inline'", "'unsafe-eval'", '*', 'http:', 'https:', 'data:'])(
    'does not contain %s',
    (value) => {
      expect(csp).not.toContain(value);
    },
  );

  it('blocks everything by default and enforces Trusted Types', () => {
    expect(csp).toMatch(/^default-src 'none'; /);
    expect(csp).toContain("require-trusted-types-for 'script'");
    expect(csp).toContain("connect-src 'self';");
  });

  it('allows one Trusted Types policy', () => {
    expect(csp).toContain('; trusted-types unquish-worker;');
    expect(csp).not.toContain("'allow-duplicates'");
  });

  it('serialises directives without a value', () => {
    expect(serializeCsp({ 'img-src': ["'self'", 'blob:'], 'upgrade-insecure-requests': [] })).toBe(
      "img-src 'self' blob:; upgrade-insecure-requests",
    );
  });
});

describe('other headers', () => {
  it('allows the camera for this site only and disables the rest', () => {
    const [camera, ...others] = permissionsPolicy.split(', ');
    expect(camera).toBe('camera=(self)');
    expect(others.length).toBeGreaterThan(0);
    for (const feature of others) expect(feature).toMatch(/^[a-z-]+=\(\)$/);
  });

  it('turns off Network Error Logging', () => {
    expect(JSON.parse(securityHeaders.NEL ?? '')).toEqual({ max_age: 0 });
  });
});
