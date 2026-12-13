import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import decoderWorkerUrl from '../../src/worker/decoder.worker.ts?worker&url';

const started: unknown[] = [];

beforeEach(() => {
  vi.resetModules();
  started.length = 0;
  vi.stubGlobal('location', { href: 'https://site.example/page' });
  vi.stubGlobal('Worker', function (url: unknown) {
    started.push(url);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const load = async () => (await import('../../src/ui/trusted-types.ts')).createWorker;
const ownUrl = new URL(decoderWorkerUrl, 'https://site.example/').href;

const otherUrls = [
  '/other.js',
  `${decoderWorkerUrl}#x`,
  `https://evil.example${decoderWorkerUrl}`,
  'blob:https://site.example/1',
  'data:text/javascript,1',
];

describe.each([true, false])('createWorker, Trusted Types supported: %s', (supported) => {
  const createPolicy = vi.fn(
    (_name: string, rules: { createScriptURL: (u: string) => string }) => ({
      createScriptURL: (url: string) => ({ trusted: rules.createScriptURL(url) }),
    }),
  );

  beforeEach(() => {
    createPolicy.mockClear();
    vi.stubGlobal('trustedTypes', supported ? { createPolicy } : undefined);
  });

  it('starts our own worker', async () => {
    const createWorker = await load();
    createWorker(decoderWorkerUrl);
    createWorker(decoderWorkerUrl);
    const expected = supported ? { trusted: ownUrl } : ownUrl;
    expect(started).toEqual([expected, expected]);
  });

  it.each(otherUrls)('refuses %s', async (url) => {
    const createWorker = await load();
    expect(() => createWorker(url)).toThrow(TypeError);
    expect(started).toEqual([]);
  });

  it.runIf(supported)('creates one policy that only handles script URLs', async () => {
    const createWorker = await load();
    createWorker(decoderWorkerUrl);
    createWorker(decoderWorkerUrl);
    expect(createPolicy).toHaveBeenCalledTimes(1);
    expect(Object.keys(createPolicy.mock.calls[0]?.[1] ?? {})).toEqual(['createScriptURL']);
  });
});
