import { defineConfig } from '@playwright/test';
import base from './playwright.config.ts';

// `npm run screenshots`: pictures for the owner's design review. Not part of CI.
export default defineConfig({
  ...base,
  testDir: 'tools',
  testMatch: 'screenshots.spec.ts',
  retries: 0,
  reporter: 'list',
});
