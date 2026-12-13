/**
 * Measures false alarms: rates https://<name>/ for every name in a local list of popular websites.
 * It only looks at the names. Nothing is opened or looked up.
 *
 *   npm run eval -- private/eval/top.txt
 *
 * The list has one name per line, or the Tranco form "rank,name" (https://tranco-list.eu). It stays
 * in private/, which git ignores. Only the first 20,000 names count.
 *
 * Exit code 1 if there are more alarms than the limits allow.
 */
import { readFileSync } from 'node:fs';
import { reportCode } from '../../src/core/report.ts';

const SIZE = 20_000;
/** Percent of all names. */
const LIMITS = { danger: 0.2, caution: 2 };

const [file] = process.argv.slice(2);
if (!file) {
  console.error('Give me the list: npm run eval -- private/eval/top.txt');
  process.exit(2);
}

const names = readFileSync(file, 'utf8')
  .split(/\r?\n/)
  .map((line) => line.trim().split(',').at(-1) ?? '')
  .filter((name) => /^[^\s/]+$/.test(name) && name.includes('.'))
  .slice(0, SIZE);

const position = { topLeft: { x: 0, y: 0 }, topRight: { x: 1, y: 0 } };
Object.assign(position, { bottomRight: { x: 1, y: 1 }, bottomLeft: { x: 0, y: 1 } });

const byLevel = { safe: 0, info: 0, caution: 0, danger: 0 };
const alarms = { caution: new Map(), danger: new Map() };
const byRule = new Map();
for (const name of names) {
  const text = `https://${name}/`;
  const { assessment } = reportCode({ text, bytes: new Uint8Array(), isBinary: false, position });
  byLevel[assessment.level]++;
  for (const { ruleId } of assessment.findings) byRule.set(ruleId, (byRule.get(ruleId) ?? 0) + 1);
  const list = alarms[assessment.level];
  if (list) {
    const rule = assessment.headlineRuleId;
    list.set(rule, [...(list.get(rule) ?? []), name]);
  }
}

const percent = (count) => (100 * count) / names.length;
console.log(`${names.length} names from ${file}\n`);
for (const [level, count] of Object.entries(byLevel)) {
  const limit = LIMITS[level] === undefined ? '' : `  (limit ${LIMITS[level]} %)`;
  console.log(
    `${level.padEnd(8)} ${String(count).padStart(6)}  ${percent(count).toFixed(2)} %${limit}`,
  );
}
for (const level of ['danger', 'caution']) {
  console.log(`\n${level}:`);
  for (const [rule, list] of alarms[level]) {
    console.log(`  ${rule} (${list.length}): ${list.join(' ')}`);
  }
}
console.log('\nHow often each rule was found:');
for (const [rule, count] of [...byRule].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${rule.padEnd(32)} ${count}`);
}

const tooMany = Object.entries(LIMITS).filter(([level, limit]) => percent(byLevel[level]) > limit);
if (tooMany.length > 0) {
  console.error(`\nToo many alarms: ${tooMany.map(([level]) => level).join(', ')}`);
  process.exitCode = 1;
}
