/**
 * Makes data/confusables.json from the official list of look-alike characters (UTS #39).
 *
 *   npm run confusables            write the file
 *   npm run confusables -- --check compare only (used in CI)
 *
 * New Unicode version: change VERSION and SHA256, run it, and read the diff.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const VERSION = '18.0.0';
const SHA256 = '6ed3ee967c9dfdf6677d563c9985182fbc50a2efb7d6059cd57b2e2ce18f5b92';
const SOURCE = `https://www.unicode.org/Public/${VERSION}/security/confusables.txt`;
const TARGET = new URL('../../data/confusables.json', import.meta.url);

const response = await fetch(SOURCE);
if (!response.ok) throw new Error(`${SOURCE} answered with ${response.status}`);
const bytes = Buffer.from(await response.arrayBuffer());
const hash = createHash('sha256').update(bytes).digest('hex');
if (hash !== SHA256) throw new Error(`Wrong checksum for ${SOURCE}: ${hash}`);

const fromHex = (hex) => String.fromCodePoint(...hex.split(' ').map((h) => parseInt(h, 16)));

/** Look-alike → all characters that look like it. This way round, the file is small. */
const groups = new Map();
for (const line of bytes
  .toString('utf8')
  .replace(/^\uFEFF/, '')
  .split('\n')) {
  const match = /^([\dA-F]+) ;\t([\dA-F ]+) ;/.exec(line);
  if (!match) continue;
  const char = fromHex(match[1]);
  const looksLike = fromHex(match[2]).toLowerCase();
  if (!/^[a-z0-9.-]+$/.test(looksLike)) continue;
  // A browser changes capitals and special forms ('Ａ', '𝐚') to normal letters before we see them.
  if (char.toLowerCase() !== char || char.normalize('NFKC') !== char) continue;
  if (char < '\x80' && !/[a-z0-9]/.test(char)) continue;
  groups.set(looksLike, [...(groups.get(looksLike) ?? []), char]);
}

const map = {};
for (const key of [...groups.keys()].sort()) {
  map[key] = groups
    .get(key)
    .sort((a, b) => a.codePointAt(0) - b.codePointAt(0))
    .join('');
}
const json = `${JSON.stringify({ unicodeVersion: VERSION, map }, null, 2)}\n`;
const count = Object.values(map).reduce((sum, chars) => sum + [...chars].length, 0);

if (process.argv.includes('--check')) {
  const current = readFileSync(TARGET, 'utf8').replaceAll('\r\n', '\n');
  if (current === json) console.log(`data/confusables.json is up to date (${count} characters).`);
  else {
    console.error('data/confusables.json is not up to date. Run: npm run confusables');
    process.exitCode = 1;
  }
} else {
  writeFileSync(TARGET, json);
  console.log(`Wrote data/confusables.json: ${count} characters, Unicode ${VERSION}.`);
}
