'use client';

import { useState, useEffect } from 'react';
import { Smartphone, Monitor, Sparkles } from 'lucide-react';

export function useViewMode() {
  const [viewMode, setViewModeState] = useState('auto'); // 'auto' | 'mobile' | 'desktop'
  const [screenIsMobile, setScreenIsMobile] = useState(true);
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
    { id: 'auto', label: 'Auto', icon: Sparkles },
    { id: 'mobile', label: 'Mobile', icon: Smartphone },
    { id: 'desktop', label: 'Desktop', icon: Monitor },
  ];

  const activeIdx = Math.max(
    0,
    options.findIndex((opt) => opt.id === viewMode)
  );

  return (
    <div
      className={`view-toggle-track relative inline-grid grid-cols-3 p-1 rounded-full border shrink-0 select-none ${
        dark
          ? 'bg-[#3B0764] border-[#FAF8FF]/15'
          : 'bg-[#F3E8FF] border-[#4C1D95]/15'
      }`}
      role="group"
      aria-label="Layout view mode"
    >
      {/* GPU-accelerated sliding spring pill */}
      <span
        aria-hidden="true"
        className={`sliding-pill-indicator absolute top-1 bottom-1 left-1 rounded-full pointer-events-none ${
          dark ? 'bg-[#7C3AED] shadow-pink-pop' : 'bg-[#4C1D95] shadow-sm'
        }`}
        style={{
          width: 'calc((100% - 8px) / 3)',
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
            className={`relative z-10 inline-flex items-center justify-center gap-1 rounded-full font-bold transition-colors duration-200 active:scale-[0.96] ${
              compact ? 'px-2.5 py-1 text-[10px]' : 'px-3 py-1.5 text-[11px]'
            } ${
              active
                ? dark
                  ? 'text-white'
                  : 'text-[#FAF8FF]'
                : dark
                  ? 'text-[#FAF8FF]/70 hover:text-white'
                  : 'text-[#5B4B75] hover:text-[#4C1D95]'
            }`}
          >
            <Icon size={compact ? 11 : 12} className={active && !dark ? 'text-[#7C3AED]' : ''} />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
