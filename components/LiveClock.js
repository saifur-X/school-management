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
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-line-subtle bg-surface-muted text-[11px] font-medium text-ink-muted shrink-0">
        <Calendar size={13} className="text-accent" />
        <span>Loading...</span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-line-subtle bg-surface text-[11px] font-medium text-ink shadow-sm shrink-0">
      <Calendar size={13} className="text-accent shrink-0" />
      <span className="text-ink-secondary">
        {now.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })}
      </span>
      <span className="text-line-strong">|</span>
      <Clock size={13} className="text-accent shrink-0" />
      <span className="font-mono font-semibold tracking-tight tnum">
        {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </span>
    </div>
  );
}
