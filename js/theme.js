// ============================================================
// theme.js: light and dark mode
// ============================================================
// Starts with the phone or computer's own setting. Once you tap the switch,
// your choice is remembered in this browser and wins from then on.

const KEY = 'theme';

export const currentTheme = () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';

function savedTheme() {
  try { return localStorage.getItem(KEY); } catch (e) { return null; }
}

export function setTheme(t, remember) {
  document.documentElement.dataset.theme = t;
  // Colour the phone's status bar to match
  document.querySelector('meta[name="theme-color"]').content = t === 'dark' ? '#0b0d12' : '#f4f6fa';
  if (remember) { try { localStorage.setItem(KEY, t); } catch (e) {} }
}

// onChange runs whenever the theme changes, so the map can be redrawn in the new colours
export function initTheme(onChange) {
  setTheme(savedTheme() || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'), false);

  // If you have not picked one yourself, follow the system when it changes (e.g. at sunset)
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
    if (savedTheme()) return;
    setTheme(e.matches ? 'dark' : 'light', false);
    onChange(currentTheme());
  });

  return () => {                                         // the toggle button calls this
    setTheme(currentTheme() === 'dark' ? 'light' : 'dark', true);
    onChange(currentTheme());
  };
}
