/**
 * Makes data/rules.schema.json. The names of all flags and facts come from the code, so a rule
 * with a typing mistake or an old name cannot pass.
 *
 *   npm run rules:schema             write the file
 *   npm run rules:schema -- --check  compare only (used in CI)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { format, resolveConfig } from 'prettier';
import { ATOMS } from '../../src/core/rules/atoms.ts';

const TARGET = new URL('../../data/rules.schema.json', import.meta.url);

const text = (maxLength) => ({ type: 'string', minLength: 10, maxLength });
const id = { type: 'string', pattern: '^(payload|link|scan)\\.[a-z0-9]+(-[a-z0-9]+)*$' };
const object = (required, properties) => ({
  type: 'object',
  required,
  additionalProperties: false,
  properties,
});
const condition = (scope) => {
  const atoms = { type: 'array', minItems: 1, uniqueItems: true, items: { enum: ATOMS[scope] } };
  return {
    ...object([], { all: atoms, any: atoms, none: atoms }),
    anyOf: [{ required: ['all'] }, { required: ['any'] }],
  };
};
const rule = (scope) =>
  object(['id', 'scope', 'when', 'points', 'severity', 'title', 'detail'], {
    id: { type: 'string', pattern: `^${scope}\\.[a-z0-9]+(-[a-z0-9]+)*$` },
    scope: { const: scope },
    when: condition(scope),
    points: { type: 'integer', minimum: 0, maximum: 100 },
    severity: { enum: ['info', 'low', 'medium', 'high'] },
    minLevel: { enum: ['caution', 'danger'] },
    group: { type: 'string', pattern: '^[a-z]+(-[a-z]+)*$' },
    title: text(70),
    detail: text(220),
  });

const schema = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'Risk rules',
  description: 'Made by "npm run rules:schema". Do not edit by hand.',
  ...object(['version', 'levels', 'rules', 'positives', 'ignored'], {
    version: { type: 'integer', minimum: 1 },
    levels: object(['caution', 'danger'], {
      caution: { type: 'integer', minimum: 1, maximum: 100 },
      danger: { type: 'integer', minimum: 1, maximum: 100 },
    }),
    rules: {
      type: 'array',
      minItems: 1,
      items: { oneOf: Object.keys(ATOMS).map(rule) },
    },
    positives: {
      type: 'array',
      items: object(['id', 'when', 'cancels', 'title', 'detail'], {
        id,
        when: condition('link'),
        cancels: { type: 'array', uniqueItems: true, items: id },
        title: text(70),
        detail: text(220),
      }),
    },
    ignored: {
      type: 'array',
      items: object(['id', 'reason'], {
        id: { enum: Object.values(ATOMS).flat() },
        reason: text(220),
      }),
    },
  }),
};

const options = await resolveConfig(TARGET);
const json = await format(JSON.stringify(schema), { ...options, parser: 'json' });

if (process.argv.includes('--check')) {
  if (readFileSync(TARGET, 'utf8').replaceAll('\r\n', '\n') === json) {
    console.log('data/rules.schema.json is up to date.');
  } else {
    console.error('data/rules.schema.json is not up to date. Run: npm run rules:schema');
    process.exitCode = 1;
  }
} else {
  writeFileSync(TARGET, json);
  console.log('Wrote data/rules.schema.json.');
}
