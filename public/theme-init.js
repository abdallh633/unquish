// Sets the theme before the first paint, so a saved "dark" never flashes white.
// A separate file because the CSP blocks inline scripts. src/ui/theme.ts owns the toggle:
// keep the storage key and the values the same in both files.
(() => {
  let saved = null;
  try {
    saved = localStorage.getItem('theme');
  } catch {
    // Storage is blocked: follow the device.
  }
  const system = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = saved === 'light' || saved === 'dark' ? saved : system;
})();
