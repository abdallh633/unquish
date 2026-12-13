export type TokenMap = Record<string, string>;

/** Reads the custom properties of tokens.css, for the style guide, the HTML pages and the tests. */
export function parseTokens(css: string) {
  const block = (start: string): TokenMap => {
    const from = css.indexOf(start);
    if (from < 0) throw new Error(`tokens.css has no block that starts with: ${start}`);
    const body = css.slice(from + start.length, css.indexOf('}', from));
    return Object.fromEntries(
      [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name = '', value = '']) => [
        name,
        value.trim(),
      ]),
    );
  };
  return {
    light: block(":root,\n[data-theme='light'] {"),
    dark: block("\n[data-theme='dark'] {"),
    systemDark: block(':root:not([data-theme]) {'),
    shared: block('\n:root {'),
  };
}
