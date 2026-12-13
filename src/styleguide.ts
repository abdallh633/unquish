import './shell.ts';
import './styles/styleguide.css';
import tokensCss from './styles/tokens.css?raw';
import { el } from './ui/dom.ts';
import { icon, iconNodes, isIconName } from './ui/icons.ts';
import type { SeverityLevel } from './core/rules/types.ts';
import { severityBadge, severityLevels } from './ui/severity.ts';
import { parseTokens, type TokenMap } from './ui/tokens.ts';

const tokens = parseTokens(tokensCss);
const { shared } = tokens;

const section = (title: string, ...content: Node[]) =>
  el('section', 'guide-section', el('h3', '', title), ...content);

const row = (...content: Node[]) => el('div', 'guide-row', ...content);

/** One line per token: a live sample (the token applied to `property`), its name and value. */
function tokenList(map: TokenMap, names: string[], sample: string, property = '', text = '') {
  const items = names.map((name) => {
    const example = el('span', sample, text);
    if (property) example.style.setProperty(property, `var(${name})`);
    return el('li', 'token', example, el('code', '', name), el('span', 'note', map[name] ?? ''));
  });
  return el('ul', 'token-list', ...items);
}

const sharedNames = (prefix: string) =>
  Object.keys(shared).filter((name) => name.startsWith(prefix));

function buttons() {
  const variants = ['Primary', 'Secondary', 'Quiet', 'Danger'].map((name) =>
    el('button', `button button-${name.toLowerCase()}`, name),
  );
  const disabled = el('button', 'button', 'Disabled');
  disabled.disabled = true;
  return row(
    ...variants,
    el('button', 'button button-primary', icon('camera'), 'With icon'),
    disabled,
  );
}

function panel(theme: 'light' | 'dark') {
  const root = el(
    'section',
    'guide-panel',
    el('h2', '', theme === 'light' ? 'Light' : 'Dark'),
    section(
      'Colours',
      tokenList(tokens[theme], Object.keys(tokens[theme]), 'swatch', 'background'),
    ),
    section(
      'Severity',
      row(...(Object.keys(severityLevels) as SeverityLevel[]).map(severityBadge)),
    ),
    section('Buttons', buttons()),
    section(
      'Icons',
      row(
        ...Object.keys(iconNodes)
          .filter(isIconName)
          .map((name) => icon(name)),
      ),
    ),
    section(
      'Fonts',
      ...['400', '500', '600'].map((weight) =>
        el('p', `weight-${weight}`, `IBM Plex Sans ${weight}: Where does this code go?`),
      ),
      ...['400', '500'].map((weight) =>
        el(
          'p',
          `code weight-${weight}`,
          `IBM Plex Mono ${weight}: https://login.example.test/verify?id=0O1lI`,
        ),
      ),
      tokenList(shared, sharedNames('--font'), 'type-sample', 'font-family', 'Aa'),
    ),
    section('Type scale', tokenList(shared, sharedNames('--fs'), 'type-sample', 'font-size', 'Aa')),
    section('Spacing', tokenList(shared, sharedNames('--space'), 'bar', 'width')),
    section(
      'Shape',
      tokenList(shared, sharedNames('--radius'), 'shape', 'border-radius'),
      tokenList(shared, sharedNames('--shadow'), 'shape', 'box-shadow'),
    ),
    section(
      'Other',
      tokenList(
        shared,
        Object.keys(shared).filter((name) => !/^--(?:font|fs|space|radius|shadow)/.test(name)),
        '',
      ),
    ),
  );
  root.dataset.theme = theme;
  return root;
}

document.querySelector('#panels')?.append(panel('light'), panel('dark'));
