'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { md3Light, md3Dark, type Md3Palette, type ThemeMode } from '@/components/ui/MD3Theme';

export type { Md3Palette, ThemeMode };

interface ThemeContextValue {
  theme: ThemeMode;
  md3: Md3Palette;
  setTheme: (nextTheme: ThemeMode, options?: { syncDb?: boolean }) => Promise<void>;
  toggleTheme: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  md3: md3Light,
  setTheme: async () => {},
  toggleTheme: async () => {},
});

function normalizeTheme(value: unknown): ThemeMode {
  return value === 'dark' ? 'dark' : 'light';
}

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('light');

  const applyDomTheme = useCallback((mode: ThemeMode) => {
    if (typeof document === 'undefined') return;
    const palette = mode === 'dark' ? md3Dark : md3Light;
    document.documentElement.dataset.theme = mode;
    document.documentElement.style.colorScheme = mode;
    document.body.style.backgroundColor = palette.bg;
    document.body.style.color = palette.textMain;
  }, []);

  const setTheme = useCallback(
    async (nextTheme: ThemeMode, options?: { syncDb?: boolean }) => {
      const safeMode = normalizeTheme(nextTheme);
      setThemeState(safeMode);
      applyDomTheme(safeMode);

      if (typeof window !== 'undefined') {
        localStorage.setItem('embody_theme', safeMode);
        const uid = localStorage.getItem('embody_user_id');
        if (uid) {
          localStorage.setItem(`embody_theme_${uid}`, safeMode);
        }

        if (options?.syncDb !== false && uid) {
          const { error } = await supabase
            .from('users')
            .update({ theme: safeMode })
            .eq('id', uid);

          if (error) {
            console.warn('Не удалось сохранить тему в БД:', error.message);
          }
        }
      }
    },
    [applyDomTheme]
  );

  const toggleTheme = useCallback(async () => {
    await setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [setTheme, theme]);

  useEffect(() => {
    let active = true;

    const initTheme = async () => {
      const uid = localStorage.getItem('embody_user_id');
      const localSaved =
        (uid ? localStorage.getItem(`embody_theme_${uid}`) : null) ||
        localStorage.getItem('embody_theme');

      const initialMode = normalizeTheme(localSaved);
      if (active) {
        setThemeState(initialMode);
        applyDomTheme(initialMode);
      }

      if (uid) {
        const { data, error } = await supabase
          .from('users')
          .select('theme')
          .eq('id', uid)
          .maybeSingle();

        if (!error && data?.theme && active) {
          const dbMode = normalizeTheme(data.theme);
          setThemeState(dbMode);
          applyDomTheme(dbMode);
          localStorage.setItem('embody_theme', dbMode);
          localStorage.setItem(`embody_theme_${uid}`, dbMode);
        }
      }
    };

    void initTheme();

    return () => {
      active = false;
    };
  }, [applyDomTheme]);

  const palette = theme === 'dark' ? md3Dark : md3Light;

  return (
    <ThemeContext.Provider value={{ theme, md3: palette, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useAppTheme() {
  return useContext(ThemeContext);
}