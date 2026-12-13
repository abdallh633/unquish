import { icon } from './icons.ts';

// public/theme-init.js applies the saved theme before the first paint. Keep the storage key
// and the values the same in both files.
const STORAGE_KEY = 'theme';

type Theme = 'light' | 'dark';

/**
 * Wires up the light/dark button. A choice is only stored while it differs from the device
 * setting, so choosing the device's own theme again goes back to following the device.
 */
export function initThemeToggle(button: HTMLButtonElement): void {
  const root = document.documentElement;
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  const systemTheme = (): Theme => (systemDark.matches ? 'dark' : 'light');

  let chosen = readChoice();
  const current = (): Theme => chosen ?? systemTheme();

  const apply = () => {
    const theme = current();
    root.dataset.theme = theme;
    button.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`);
    button.replaceChildren(icon(theme === 'dark' ? 'sun' : 'moon'));
    const background = getComputedStyle(root).getPropertyValue('--bg').trim();
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.setAttribute('content', background);
    }
  };

  button.addEventListener('click', () => {
    const next: Theme = current() === 'dark' ? 'light' : 'dark';
    chosen = next === systemTheme() ? null : next;
    saveChoice(chosen);
    apply();
  });
  systemDark.addEventListener('change', apply);
  apply();
  // Hidden in the HTML, because it does nothing without JavaScript.
  button.hidden = false;
}

// Storage throws when the browser blocks it. The theme then only lasts for this visit.
function readChoice(): Theme | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}

function saveChoice(theme: Theme | null) {
  try {
    if (theme) localStorage.setItem(STORAGE_KEY, theme);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // See readChoice.
  }
}
