'use client';

import { RefreshCw } from 'lucide-react';
import { useState, useEffect } from 'react';

export function SyncStatusPill({ lastSyncedAt, isLoading, onRefresh }) {
  // Initialize to null so SSR & initial client render match (avoids hydration warning)
  const [now, setNow] = useState(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, [lastSyncedAt]);

  let label = 'Sync';
  if (isLoading) {
    label = 'Syncing...';
  } else if (lastSyncedAt > 0 && now !== null) {
    const secs = Math.max(0, Math.floor((now - lastSyncedAt) / 1000));
    if (secs < 45) label = 'Synced just now';
    else if (secs < 3600) label = `Synced ${Math.floor(secs / 60)}m ago`;
    else label = `Synced ${Math.floor(secs / 3600)}h ago`;
  } else if (lastSyncedAt > 0) {
    label = 'Synced';
  }

  return (
    <button
      type="button"
      onClick={onRefresh}
      title="Click to sync live database records"
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-surface-muted hover:bg-surface-hover border border-line-subtle text-ink-secondary hover:text-ink transition shrink-0"
    >
      {isLoading ? (
        <RefreshCw size={11} className="animate-spin text-accent" />
      ) : (
        <span className={`w-1.5 h-1.5 rounded-full ${lastSyncedAt > 0 ? 'bg-emerald-500' : 'bg-amber-500'}`} />
      )}
      <span>{label}</span>
    </button>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="editorial-panel rounded-2xl p-5 space-y-3">
            <div className="h-3 w-20 rounded-md skeleton-shimmer" />
            <div className="h-7 w-24 rounded-md skeleton-shimmer" />
            <div className="h-2.5 w-16 rounded-md skeleton-shimmer" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 editorial-panel rounded-2xl p-6 space-y-4">
          <div className="h-4 w-40 rounded-md skeleton-shimmer" />
          <div className="h-52 w-full rounded-xl skeleton-shimmer" />
        </div>
        <div className="lg:col-span-4 editorial-panel rounded-2xl p-6 space-y-4">
          <div className="h-4 w-32 rounded-md skeleton-shimmer" />
          <div className="h-32 w-32 mx-auto rounded-full skeleton-shimmer" />
          <div className="h-8 w-full rounded-lg skeleton-shimmer" />
        </div>
      </div>
    </div>
  );
}
