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
        if (saved === 'dark' || saved === 'light') return; // Respect manual user choice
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

  return (
    <div
      className="theme-toggle-track inline-flex items-center p-1 rounded-full border border-[#16382B]/15 bg-[#EFE6D5] shrink-0"
      role="group"
      aria-label="Theme switcher"
    >
      <button
        type="button"
        onClick={() => setTheme('light')}
        title="White theme"
        aria-pressed={activeTheme === 'light'}
        className={`inline-flex items-center gap-1 rounded-full font-bold transition-all duration-200 ${
          compact ? 'px-2.5 py-1 text-[10px]' : 'px-3 py-1.5 text-[11px]'
        } ${
          activeTheme === 'light'
            ? 'bg-[#16382B] text-[#F6EFE2] shadow-sm'
            : 'text-[#486357] hover:text-[#16382B]'
        }`}
      >
        <Sun size={compact ? 11 : 12} className={activeTheme === 'light' ? 'text-[#FF3EA5]' : ''} />
        <span>White</span>
      </button>
      <button
        type="button"
        onClick={() => setTheme('dark')}
        title="Dark theme"
        aria-pressed={activeTheme === 'dark'}
        className={`inline-flex items-center gap-1 rounded-full font-bold transition-all duration-200 ${
          compact ? 'px-2.5 py-1 text-[10px]' : 'px-3 py-1.5 text-[11px]'
        } ${
          activeTheme === 'dark'
            ? 'bg-[#FF3EA5] text-white shadow-sm'
            : 'text-[#486357] hover:text-[#16382B]'
        }`}
      >
        <Moon size={compact ? 11 : 12} />
        <span>Dark</span>
      </button>
    </div>
  );
}
