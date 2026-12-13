import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();

// The code is never written to disk. ESLint only needs the path of a file that exists,
// to pick the right rules.
async function ruleIds(code: string, filePath = 'src/main.ts') {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).filter((m) => m.severity === 2).map((m) => m.ruleId);
}

describe('ESLint blocks unsafe code', () => {
  it.each([
    ["document.body.innerHTML = 'x';", 'no-restricted-properties'],
    ["document.body['innerHTML'] = 'x';", 'no-restricted-properties'],
    ["document.body.outerHTML = 'x';", 'no-restricted-properties'],
    ["document.body.insertAdjacentHTML('beforeend', 'x');", 'no-restricted-properties'],
    ["document.write('x');", 'no-restricted-properties'],
    ["eval('1');", 'no-eval'],
    ["new Function('return 1');", 'no-new-func'],
  ])(
    '%s',
    async (code, rule) => {
      expect(await ruleIds(code)).toContain(rule);
    },
    30_000,
  );

  it('allows textContent', async () => {
    expect(await ruleIds("document.body.textContent = 'x';\n")).toEqual([]);
  }, 30_000);
});
