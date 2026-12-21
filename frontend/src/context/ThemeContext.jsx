import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'celebra-theme';
const SYSTEM_QUERY = '(prefers-color-scheme: dark)';
export const THEMES = ['light', 'dark', 'system'];

const ThemeContext = createContext(null);

function readStoredTheme() {
  if (typeof window === 'undefined') return 'system';

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return THEMES.includes(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

function readSystemTheme() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia(SYSTEM_QUERY).matches;
}

function resolveDark(theme, systemDark) {
  return theme === 'dark' || (theme === 'system' && systemDark);
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readStoredTheme);
  const [systemDark, setSystemDark] = useState(readSystemTheme);

  const setTheme = useCallback((nextTheme) => {
    const normalized = THEMES.includes(nextTheme) ? nextTheme : 'system';
    setThemeState(normalized);

    try {
      window.localStorage.setItem(STORAGE_KEY, normalized);
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    if (!window.matchMedia) return undefined;

    const media = window.matchMedia(SYSTEM_QUERY);
    const handleChange = (event) => setSystemDark(event.matches);

    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', handleChange);
      return () => media.removeEventListener('change', handleChange);
    }

    media.addListener(handleChange);
    return () => media.removeListener(handleChange);
  }, []);

  const isDark = resolveDark(theme, systemDark);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.dataset.theme = theme;
    root.style.colorScheme = isDark ? 'dark' : 'light';

    const bg = getComputedStyle(root).getPropertyValue('--bg').trim() || (isDark ? '#15120b' : '#f7f1e3');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', bg);

    const statusBar = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (statusBar) statusBar.setAttribute('content', isDark ? 'black-translucent' : 'default');
  }, [isDark, theme]);

  const toggleTheme = useCallback(() => {
    setTheme(isDark ? 'light' : 'dark');
  }, [isDark, setTheme]);

  const value = useMemo(
    () => ({ theme, resolvedTheme: isDark ? 'dark' : 'light', isDark, setTheme, toggleTheme }),
    [isDark, setTheme, theme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error('useTheme doit etre utilise a l\'interieur de ThemeProvider.');
  }

  return context;
}
