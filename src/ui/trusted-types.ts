import { site } from '../../site.config.ts';
import decoderWorkerUrl from '../worker/decoder.worker.ts?worker&url';

/**
 * The only file that creates workers and the Trusted Types policy. The CSP makes the browser
 * refuse plain strings as worker URLs, and this policy only approves the URLs listed here.
 * It has no createHTML or createScript on purpose, so HTML strings stay blocked everywhere.
 */
const WORKER_URLS = [decoderWorkerUrl];

function checkWorkerUrl(url: string): string {
  const resolve = (value: string) => new URL(value, location.href).href;
  const resolved = resolve(url);
  if (!WORKER_URLS.some((allowed) => resolve(allowed) === resolved)) {
    throw new TypeError('This worker URL is not allowed.');
  }
  return resolved;
}

// TypeScript's DOM types do not describe Trusted Types as a value that can be missing.
interface PolicyFactory {
  createPolicy(
    name: string,
    rules: { createScriptURL: (url: string) => string },
  ): { createScriptURL(url: string): unknown };
}

let policy: ReturnType<PolicyFactory['createPolicy']> | undefined;

export function createWorker(url: string, options?: WorkerOptions): Worker {
  const factory = (globalThis as { trustedTypes?: PolicyFactory }).trustedTypes;
  // Browsers without Trusted Types get the plain string, after the same check.
  if (!factory) return new Worker(checkWorkerUrl(url), options);
  policy ??= factory.createPolicy(site.trustedTypesPolicy, { createScriptURL: checkWorkerUrl });
  // The browser accepts a TrustedScriptURL here. The DOM types only know strings.
  return new Worker(policy.createScriptURL(url) as string, options);
}
