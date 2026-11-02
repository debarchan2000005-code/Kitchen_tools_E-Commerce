
import { useEffect, useState } from 'react';

export type Theme = 'light' | 'dark';

export function usePersistentTheme(storageKey: string) {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return localStorage.getItem(storageKey) === 'dark'
        ? 'dark'
        : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, theme);
    } catch {
      // Continue without persistence if storage is unavailable.
    }
  }, [storageKey, theme]);

  const toggleTheme = () => {
    setTheme((current) =>
      current === 'dark' ? 'light' : 'dark'
    );
  };

  return { theme, toggleTheme };
}
