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
      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#162420]/15 bg-[#E6F3F0]/70 text-xs font-mono text-[#57564F]">
        <Calendar size={14} className="text-[#162420]" />
        <span>Loading time...</span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full border-[1.5px] border-[#162420]/20 bg-[#FFFFFF] text-xs font-mono font-semibold text-[#162420] shadow-sm shrink-0">
      <Calendar size={14} className="text-[#162420] shrink-0" />
      <span>
        {now.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })}
      </span>
      <span className="text-[#162420]/25">|</span>
      <Clock size={14} className="text-[#0F6B5D] shrink-0" />
      <span className="text-[#162420] font-extrabold tracking-wider tabular-nums">
        {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </span>
    </div>
  );
}
