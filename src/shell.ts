/** What every page needs: the styles and the theme button. */
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/shell.css';
import { initThemeToggle } from './ui/theme.ts';

const themeToggle = document.querySelector<HTMLButtonElement>('#theme-toggle');
if (themeToggle) initThemeToggle(themeToggle);
