import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { securityHeaders } from './csp.config.ts';
import { htmlPlugin } from './html.config.ts';

const page = (path: string) => fileURLToPath(new URL(path, import.meta.url));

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
  preview: { headers: securityHeaders },
  test: { include: ['tests/{unit,fuzz}/**/*.test.ts'] },
});
