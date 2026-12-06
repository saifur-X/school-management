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
          ? 'bg-[#0E241B] border-[#F6EFE2]/15'
          : 'bg-[#EFE6D5] border-[#16382B]/15'
      }`}
      role="group"
      aria-label="Layout view mode"
    >
      {/* GPU-accelerated sliding spring pill */}
      <span
        aria-hidden="true"
        className={`sliding-pill-indicator absolute top-1 bottom-1 left-1 rounded-full pointer-events-none ${
          dark ? 'bg-[#881D3D] shadow-pink-pop' : 'bg-[#16382B] shadow-sm'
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
                  : 'text-[#F6EFE2]'
                : dark
                  ? 'text-[#F6EFE2]/70 hover:text-white'
                  : 'text-[#486357] hover:text-[#16382B]'
            }`}
          >
            <Icon size={compact ? 11 : 12} className={active && !dark ? 'text-[#881D3D]' : ''} />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
