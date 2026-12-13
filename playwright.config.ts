import { defineConfig, devices } from '@playwright/test';

const PORT = 4183;
const baseURL = `http://localhost:${String(PORT)}`;
const ci = Boolean(process.env.CI);

// The tests run against the production build with the real security headers (`vite preview`).
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: ci ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
    // axe would measure contrast halfway through a transition.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [{ name: 'chromium' }],
  webServer: {
    command: `npm run build && npm run preview -- --port ${String(PORT)} --strictPort`,
    url: baseURL,
    // Never test an old build, or another project on the same port.
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
