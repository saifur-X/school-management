'use client';

import { useState, useEffect } from 'react';
import { Sun, Moon } from 'lucide-react';

const THEME_STORAGE_KEY = 'ui_theme';
const THEME_EVENT = 'school-theme-change';

function getResolvedTheme() {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch (_) {}
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function applyThemeToDom(mode) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', mode === 'dark');
}

export function useTheme() {
  const [theme, setThemeState] = useState('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const sync = () => {
      const resolved = getResolvedTheme();
      setThemeState(resolved);
      applyThemeToDom(resolved);
    };

    sync();
    setMounted(true);

    const mediaQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    const handleSystemChange = (e) => {
      try {
        const saved = localStorage.getItem(THEME_STORAGE_KEY);
        if (saved === 'dark' || saved === 'light') return;
      } catch (_) {}
      const next = e.matches ? 'dark' : 'light';
      setThemeState(next);
      applyThemeToDom(next);
    };

    const handleCustomSync = () => sync();

    if (mediaQuery) {
      if (mediaQuery.addEventListener) mediaQuery.addEventListener('change', handleSystemChange);
      else if (mediaQuery.addListener) mediaQuery.addListener(handleSystemChange);
    }
    window.addEventListener(THEME_EVENT, handleCustomSync);
    window.addEventListener('storage', handleCustomSync);

    return () => {
      if (mediaQuery) {
        if (mediaQuery.removeEventListener) mediaQuery.removeEventListener('change', handleSystemChange);
        else if (mediaQuery.removeListener) mediaQuery.removeListener(handleSystemChange);
      }
      window.removeEventListener(THEME_EVENT, handleCustomSync);
      window.removeEventListener('storage', handleCustomSync);
    };
  }, []);

  const setTheme = (mode) => {
    const next = mode === 'dark' ? 'dark' : 'light';
    setThemeState(next);
    applyThemeToDom(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch (_) {}
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(THEME_EVENT));
    }
  };

  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark');

  return { theme, isDark: theme === 'dark', setTheme, toggleTheme, mounted };
}

export default function ThemeToggle({ compact = false }) {
  const { theme, setTheme, mounted } = useTheme();
  const activeTheme = mounted ? theme : 'light';
  const isDark = activeTheme === 'dark';

  return (
    <div
      className="theme-toggle-track relative inline-grid grid-cols-2 p-0.5 rounded-xl border border-line-subtle bg-surface-muted shrink-0 select-none"
      role="group"
      aria-label="Theme switcher"
    >
      <span
        aria-hidden="true"
        className="sliding-pill-indicator absolute top-0.5 bottom-0.5 left-0.5 rounded-[10px] bg-surface border border-line-subtle shadow-sm pointer-events-none"
        style={{
          width: 'calc(50% - 2px)',
          transform: `translate3d(${isDark ? '100%' : '0%'}, 0, 0)`,
        }}
      />

      <button
        type="button"
        onClick={() => setTheme('light')}
        title="Light theme"
        aria-pressed={!isDark}
        className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-[10px] font-semibold transition-colors duration-150 ${
          compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
        } ${!isDark ? 'text-ink' : 'text-ink-muted hover:text-ink'}`}
      >
        <Sun size={compact ? 12 : 13} className={!isDark ? 'text-amber-500' : ''} />
        <span>Light</span>
      </button>
      <button
        type="button"
        onClick={() => setTheme('dark')}
        title="Dark theme"
        aria-pressed={isDark}
        className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-[10px] font-semibold transition-colors duration-150 ${
          compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
        } ${isDark ? 'text-ink' : 'text-ink-muted hover:text-ink'}`}
      >
        <Moon size={compact ? 12 : 13} className={isDark ? 'text-accent-text' : ''} />
        <span>Dark</span>
      </button>
    </div>
  );
}
