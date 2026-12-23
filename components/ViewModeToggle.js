'use client';

import { useState, useEffect } from 'react';
import { Smartphone, Monitor, Layout } from 'lucide-react';

export function useViewMode() {
  const [viewMode, setViewModeState] = useState('auto'); // 'auto' | 'mobile' | 'desktop'
  const [screenIsMobile, setScreenIsMobile] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const checkWidth = () => setScreenIsMobile(window.innerWidth < 1024);
    checkWidth();
    try {
      const saved = localStorage.getItem('ui_view_mode');
      if (saved === 'mobile' || saved === 'desktop' || saved === 'auto') {
        setViewModeState(saved);
      }
    } catch (_) {}
    setMounted(true);
    window.addEventListener('resize', checkWidth);
    return () => window.removeEventListener('resize', checkWidth);
  }, []);

  const setViewMode = (mode) => {
    setViewModeState(mode);
    try {
      localStorage.setItem('ui_view_mode', mode);
    } catch (_) {}
  };

  const isMobileView = viewMode === 'mobile' || (viewMode === 'auto' && screenIsMobile);
  const isDesktopView = !isMobileView;

  return { viewMode, setViewMode, isMobileView, isDesktopView, screenIsMobile, mounted };
}

export default function ViewModeToggle({ viewMode, setViewMode, dark = false, compact = false }) {
  const options = [
    { id: 'auto', label: 'Auto', icon: Layout },
    { id: 'mobile', label: 'Mobile', icon: Smartphone },
    { id: 'desktop', label: 'Desktop', icon: Monitor },
  ];

  const activeIdx = Math.max(
    0,
    options.findIndex((opt) => opt.id === viewMode)
  );

  return (
    <div
      className={`view-toggle-track relative inline-grid grid-cols-3 p-0.5 rounded-xl border shrink-0 select-none ${
        dark
          ? 'bg-white/5 border-white/15'
          : 'bg-surface-muted border-line-subtle'
      }`}
      role="group"
      aria-label="Layout view mode"
    >
      <span
        aria-hidden="true"
        className={`sliding-pill-indicator absolute top-0.5 bottom-0.5 left-0.5 rounded-[10px] pointer-events-none ${
          dark
            ? 'bg-accent shadow-sm'
            : 'bg-surface border border-line-subtle shadow-sm'
        }`}
        style={{
          width: 'calc((100% - 4px) / 3)',
          transform: `translate3d(${activeIdx * 100}%, 0, 0)`,
        }}
      />

      {options.map((opt) => {
        const Icon = opt.icon;
        const active = viewMode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setViewMode(opt.id)}
            title={`${opt.label} view`}
            aria-pressed={active}
            className={`relative z-10 inline-flex items-center justify-center gap-1 rounded-[10px] font-semibold transition-colors duration-150 ${
              compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
            } ${
              active
                ? dark
                  ? 'text-white'
                  : 'text-ink'
                : dark
                  ? 'text-white/65 hover:text-white'
                  : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Icon size={compact ? 11 : 12} className={active && !dark ? 'text-accent' : ''} />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
