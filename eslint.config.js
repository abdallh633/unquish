import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import * as regexp from 'eslint-plugin-regexp';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Decoded QR text is attacker-controlled: it must never be parsed as HTML or run as code.
const HTML_SINKS = [
  'innerHTML',
  'outerHTML',
  'insertAdjacentHTML',
  'createContextualFragment',
  'setHTMLUnsafe',
  'srcdoc',
];

const htmlSinkRule = [
  'error',
  ...HTML_SINKS.map((property) => ({
    property,
    message: 'Parses a string as HTML. Use textContent or DOM methods.',
  })),
  ...['write', 'writeln'].map((property) => ({
    object: 'document',
    property,
    message: 'Parses a string as HTML. Use textContent or DOM methods.',
  })),
];

// src/core runs in Node tests and in the worker, so it may not touch the page or the network.
const NOT_IN_CORE = [
  'window',
  'document',
  'navigator',
  'location',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
];

// Under Trusted Types only one policy exists, and it only approves our own worker files.
const onlyInTrustedTypes = (selector) => ({
  selector,
  message: 'Only src/ui/trusted-types.ts may create workers and Trusted Types policies.',
});
const WORKER_RULES = [
  onlyInTrustedTypes('NewExpression[callee.name=/^(Shared)?Worker$/]'),
  onlyInTrustedTypes('NewExpression[callee.property.name=/^(Shared)?Worker$/]'),
  onlyInTrustedTypes("CallExpression[callee.property.name='createPolicy']"),
];

export default tseslint.config(
  {
    ignores: [
      'dist/',
      '.venv/',
      'coverage/',
      'playwright-report/',
      'test-results/',
      'private/',
      'notes/',
    ],
  },
  js.configs.recommended,
  // A slow regular expression on attacker-controlled text can freeze the page.
  regexp.configs['flat/recommended'],
  { rules: { 'regexp/no-super-linear-backtracking': 'error' } },
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  {
    rules: {
      'no-restricted-properties': htmlSinkRule,
      'no-restricted-syntax': ['error', ...WORKER_RULES],
      'no-eval': 'error',
      'no-new-func': 'error',
      eqeqeq: 'error',
    },
  },
  {
    files: ['src/ui/trusted-types.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    // Plain script, loaded before the first paint (see the comment in the file).
    files: ['public/**/*.js'],
    languageOptions: { sourceType: 'script', globals: globals.browser },
  },
  { files: ['tools/**/*.mjs'], languageOptions: { globals: globals.node } },
  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...NOT_IN_CORE.map((name) => ({
          name,
          message: 'src/core is pure: no DOM, no storage, no network.',
        })),
      ],
      'no-restricted-syntax': [
        'error',
        ...WORKER_RULES,
        {
          selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
          message: 'src/core is pure: pass the time in as a parameter.',
        },
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: 'src/core is pure: pass the time in as a parameter.',
        },
      ],
    },
  },
  prettier,
);
