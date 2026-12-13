/**
 * Compares our version of tldts (it contains the Public Suffix List) with the newest one on npm.
 * tldts does not say which date its list has, so the release dates are compared.
 */
import { readFileSync } from 'node:fs';

const MAX_DAYS_BEHIND = 60;
const DAY = 24 * 60 * 60 * 1000;

const lock = JSON.parse(readFileSync(new URL('../../package-lock.json', import.meta.url), 'utf8'));
const installed = lock.packages['node_modules/tldts'].version;

const response = await fetch('https://registry.npmjs.org/tldts');
if (!response.ok) throw new Error(`npm answered with ${response.status}`);
const info = await response.json();
const latest = info['dist-tags'].latest;

const released = (version) => new Date(info.time[version]);
const day = (date) => date.toISOString().slice(0, 10);
const behind = Math.max(0, Math.floor((released(latest) - released(installed)) / DAY));
const age = Math.floor((Date.now() - released(installed)) / DAY);

console.log(`Installed: tldts ${installed} (${day(released(installed))}, ${age} days old)`);
console.log(`Newest:    tldts ${latest} (${day(released(latest))})`);
if (behind > MAX_DAYS_BEHIND) {
  console.error(`The list is ${behind} days behind. Run: npm install tldts@latest`);
  process.exitCode = 1;
} else {
  console.log(`OK: ${behind} days behind (limit: ${MAX_DAYS_BEHIND}).`);
}
