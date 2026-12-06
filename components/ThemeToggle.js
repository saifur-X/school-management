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
  const isDark = activeTheme === 'dark';

  return (
    <div
      className="theme-toggle-track relative inline-grid grid-cols-2 p-1 rounded-full border border-[#16382B]/15 bg-[#EFE6D5] shrink-0 select-none"
      role="group"
      aria-label="Theme switcher"
    >
      {/* GPU-accelerated sliding spring pill */}
      <span
        aria-hidden="true"
        className={`sliding-pill-indicator absolute top-1 bottom-1 left-1 rounded-full pointer-events-none ${
          isDark
            ? 'bg-[#881D3D] shadow-pink-pop'
            : 'bg-[#16382B] shadow-sm'
        }`}
        style={{
          width: 'calc(50% - 4px)',
          transform: `translate3d(${isDark ? '100%' : '0%'}, 0, 0)`,
        }}
      />

      <button
        type="button"
        onClick={() => setTheme('light')}
        title="White theme"
        aria-pressed={!isDark}
        className={`relative z-10 inline-flex items-center justify-center gap-1 rounded-full font-bold transition-colors duration-200 active:scale-[0.96] ${
          compact ? 'px-2.5 py-1 text-[10px]' : 'px-3 py-1.5 text-[11px]'
        } ${
          !isDark
            ? 'text-[#F6EFE2]'
            : 'text-[#486357] hover:text-[#16382B]'
        }`}
      >
        <Sun size={compact ? 11 : 12} className={!isDark ? 'text-[#881D3D]' : ''} />
        <span>White</span>
      </button>
      <button
        type="button"
        onClick={() => setTheme('dark')}
        title="Dark theme"
        aria-pressed={isDark}
        className={`relative z-10 inline-flex items-center justify-center gap-1 rounded-full font-bold transition-colors duration-200 active:scale-[0.96] ${
          compact ? 'px-2.5 py-1 text-[10px]' : 'px-3 py-1.5 text-[11px]'
        } ${
          isDark
            ? 'text-white'
            : 'text-[#486357] hover:text-[#16382B]'
        }`}
      >
        <Moon size={compact ? 11 : 12} />
        <span>Dark</span>
      </button>
    </div>
  );
}
