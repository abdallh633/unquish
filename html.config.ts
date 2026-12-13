import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { site } from './site.config.ts';
import { iconAttributes, iconNodes, isIconName } from './src/ui/icons.ts';
import { parseTokens } from './src/ui/tokens.ts';

const tokens = parseTokens(
  readFileSync(new URL('./src/styles/tokens.css', import.meta.url), 'utf8'),
);

const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (char) => `&#${String(char.charCodeAt(0))};`);

const attributes = (attrs: object) =>
  Object.entries(attrs)
    .map(([name, value]) => ` ${name}="${escapeHtml(String(value))}"`)
    .join('');

function iconMarkup(name: string): string {
  if (!isIconName(name)) throw new Error(`Unknown icon in HTML: ${name}`);
  const children = iconNodes[name].map(([tag, attrs]) => `<${tag}${attributes(attrs)}/>`).join('');
  return `<svg${attributes(iconAttributes())}>${children}</svg>`;
}

/**
 * Fills in the placeholders of an HTML page:
 * - `{{site.name}}`: a value from site.config.ts
 * - `{{icon:camera}}`: an inline Lucide icon
 * - `{{token:dark:--bg}}`: a colour from tokens.css
 */
export function fillPlaceholders(html: string): string {
  return html.replace(/\{\{(.+?)\}\}/g, (_, placeholder: string) => {
    const [kind = '', key = '', tokenName = ''] = placeholder.trim().split(/[.:]/);
    if (kind === 'icon') return iconMarkup(key);
    let value: string | undefined;
    if (kind === 'site') value = (site as Record<string, string>)[key];
    if (kind === 'token' && (key === 'light' || key === 'dark')) value = tokens[key][tokenName];
    if (value === undefined) throw new Error(`Unknown placeholder in HTML: ${placeholder}`);
    return escapeHtml(value);
  });
}

export function htmlPlugin(): Plugin {
  return {
    name: 'html-placeholders',
    transformIndexHtml: { order: 'pre', handler: fillPlaceholders },
  };
}
