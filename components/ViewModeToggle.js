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

  return (
    <div
      className={`inline-flex items-center p-1 rounded-full border shrink-0 ${
        dark
          ? 'bg-[#0E241B] border-[#F6EFE2]/15'
          : 'bg-[#EFE6D5] border-[#16382B]/15'
      }`}
      role="group"
      aria-label="Layout view mode"
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = viewMode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setViewMode(opt.id)}
            title={`${opt.label} view`}
            className={`inline-flex items-center gap-1 rounded-full font-bold transition-all duration-200 ${
              compact ? 'px-2.5 py-1 text-[10px]' : 'px-3 py-1.5 text-[11px]'
            } ${
              active
                ? dark
                  ? 'bg-[#FF3EA5] text-white shadow-sm'
                  : 'bg-[#16382B] text-[#F6EFE2] shadow-sm'
                : dark
                  ? 'text-[#F6EFE2]/70 hover:text-white'
                  : 'text-[#486357] hover:text-[#16382B]'
            }`}
          >
            <Icon size={compact ? 11 : 12} className={active && !dark ? 'text-[#FF3EA5]' : ''} />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
