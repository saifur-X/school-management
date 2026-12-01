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
      <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border border-white/10 bg-white/[0.03] text-xs font-mono text-slate-400">
        <Calendar size={14} className="text-indigo-400" />
        <span>Loading time...</span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border border-indigo-500/25 bg-indigo-500/[0.08] text-xs font-mono font-semibold text-slate-200 shadow-sm shrink-0">
      <Calendar size={14} className="text-indigo-400 shrink-0" />
      <span>
        {now.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })}
      </span>
      <span className="text-white/20">|</span>
      <Clock size={14} className="text-cyan-400 shrink-0" />
      <span className="text-cyan-300 font-bold tracking-wider tabular-nums">
        {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </span>
    </div>
  );
}
