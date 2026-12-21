'use client';

import { RefreshCw } from 'lucide-react';
import { useState, useEffect } from 'react';

export function SyncStatusPill({ lastSyncedAt, isLoading, onRefresh }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, [lastSyncedAt]);

  let label = 'Tap to sync';
  if (isLoading) {
    label = 'Syncing...';
  } else if (lastSyncedAt > 0) {
    const secs = Math.max(0, Math.floor((now - lastSyncedAt) / 1000));
    if (secs < 45) label = 'Synced just now';
    else if (secs < 3600) label = `Synced ${Math.floor(secs / 60)}m ago`;
    else label = `Synced ${Math.floor(secs / 3600)}h ago`;
  }

  return (
    <button
      type="button"
      onClick={onRefresh}
      title="Click to sync live database records"
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#F1F1EC] hover:bg-[#EAEAE3] border border-[#162420]/15 text-[#57564F] transition shrink-0"
    >
      {isLoading ? (
        <RefreshCw size={11} className="animate-spin text-[#0F6B5D]" />
      ) : (
        <span className={`w-1.5 h-1.5 rounded-full ${lastSyncedAt > 0 ? 'bg-emerald-600' : 'bg-amber-500'}`} />
      )}
      <span>{label}</span>
    </button>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="editorial-panel rounded-2xl p-5 space-y-3">
            <div className="h-3 w-20 rounded skeleton-shimmer" />
            <div className="h-7 w-24 rounded skeleton-shimmer" />
            <div className="h-2.5 w-16 rounded skeleton-shimmer" />
          </div>
        ))}
      </div>
      <div className="editorial-panel rounded-2xl p-5 space-y-3">
        <div className="h-4 w-40 rounded skeleton-shimmer" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-11 w-full rounded-xl skeleton-shimmer" />
        ))}
      </div>
    </div>
  );
}
