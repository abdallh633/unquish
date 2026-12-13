import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { securityHeaders } from './csp.config.ts';
import { htmlPlugin } from './html.config.ts';

const page = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/**
 * zxing-wasm has a CDN address in its code as the default place for the wasm file. We always set
 * our own address, so this one is never used. Removing it makes sure that it never can be.
 */
function removeDecoderCdn(): Plugin {
  const cdn = /https:\/\/fastly\.jsdelivr\.net\/npm\/zxing-wasm@[\d.]+\/dist\//;
  return {
    name: 'remove-decoder-cdn',
    transform(code, id) {
      if (!id.includes('zxing-wasm/dist/es/share.js')) return null;
      if (!cdn.test(code))
        throw new Error('The CDN address in zxing-wasm changed. Update this plugin.');
      return { code: code.replace(cdn, '/cdn-removed/'), map: null };
    },
  };
}

export default defineConfig({
  // Several real pages: an unknown path is a 404, not the home page.
  appType: 'mpa',
  plugins: [htmlPlugin()],
  build: {
    // The CSP does not allow data: URLs, so small fonts and images must stay files.
    assetsInlineLimit: 0,
    rolldownOptions: {
      input: { index: page('index.html'), styleguide: page('styleguide.html') },
    },
  },
  worker: {
    format: 'es',
    plugins: () => [removeDecoderCdn()],
    // Otherwise the bundler copies the 69 kB of names in the Public Suffix List into three places.
    rolldownOptions: { optimization: { inlineConst: false } },
  },
  preview: { headers: securityHeaders },
  test: { include: ['tests/{unit,fuzz}/**/*.test.ts'] },
});
