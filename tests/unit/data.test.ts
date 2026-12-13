import { globSync, readFileSync } from 'node:fs';
import { Ajv } from 'ajv';
import { describe, expect, it } from 'vitest';

const read = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'));
const readme = readFileSync('data/README.md', 'utf8');
const tables = globSync('data/*.json')
  .map((file) => file.replaceAll('\\', '/'))
  .filter((file) => !file.endsWith('.schema.json'));

/** The first field of every row is its key. */
const keys = (file: string) =>
  (read(file) as Record<string, string | number>[]).map((row) => Object.values(row)[0]);

describe('data tables', () => {
  it('finds the tables', () => {
    expect(tables.length).toBeGreaterThanOrEqual(4);
  });

  it.each(tables)('%s matches its schema', (file) => {
    const ajv = new Ajv({ allErrors: true });
    const valid = ajv.validate(read(file.replace('.json', '.schema.json')) as object, read(file));
    expect(valid, ajv.errorsText()).toBe(true);
  });

  it.each(tables)('%s is sorted, without doubles', (file) => {
    expect(keys(file)).toEqual([...new Set(keys(file))].sort());
  });

  it.each(tables)('%s has its source in the README', (file) => {
    expect(readme).toContain(`\`${file.replace('data/', '')}\``);
  });
});
