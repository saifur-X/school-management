'use client';

import { useState, useEffect } from 'react';
import { Calendar, Clock } from 'lucide-react';

export default function LiveClock() {
  const [now, setNow] = useState(null);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!now) {
    return (
      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#16382B]/15 bg-[#EFE6D5]/70 text-xs font-mono text-[#486357]">
        <Calendar size={14} className="text-[#16382B]" />
        <span>Loading time...</span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full border-[1.5px] border-[#16382B]/20 bg-[#FFFDF8] text-xs font-mono font-semibold text-[#16382B] shadow-sm shrink-0">
      <Calendar size={14} className="text-[#16382B] shrink-0" />
      <span>
        {now.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })}
      </span>
      <span className="text-[#16382B]/25">|</span>
      <Clock size={14} className="text-[#881D3D] shrink-0" />
      <span className="text-[#16382B] font-extrabold tracking-wider tabular-nums">
        {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </span>
    </div>
  );
}
