import { useLayoutEffect, useState } from 'react';

const key = 'sambl-reference-theme';
function themePreference() {
  try {
    return localStorage.getItem(key) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function useReferenceAppearance() {
  const [theme, setTheme] = useState('light');
  useLayoutEffect(() => setTheme(themePreference()), []);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.platform = 'web';
    root.style.colorScheme = theme;
  }, [theme]);
  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      /* Storage can be blocked in private browsing. */
    }
  };
  return { theme, modes: { theme }, toggleTheme };
}
