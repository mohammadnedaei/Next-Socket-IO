'use client';

import { useStore } from 'zustand';
import { getFeed, type ConnectionStatus as Status } from '@/socket/feed';
import { cn } from '@/lib/utils';

const MAP: Record<Status, { label: string; dot: string; text: string; pulse: boolean }> = {
  connected: { label: 'متصل', dot: 'bg-up', text: 'text-up', pulse: false },
  connecting: { label: 'در حال اتصال…', dot: 'bg-amber-400', text: 'text-amber-300', pulse: true },
  reconnecting: { label: 'در حال اتصال مجدد…', dot: 'bg-amber-400', text: 'text-amber-300', pulse: true },
  disconnected: { label: 'قطع', dot: 'bg-down', text: 'text-down', pulse: false },
};

export function ConnectionStatus() {
  const feed = getFeed();
  const status = useStore(feed.connection, (s) => s.status);
  const attempts = useStore(feed.connection, (s) => s.attempts);
  const info = MAP[status];

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm">
      <span className="relative flex size-2.5">
        {info.pulse && (
          <span className={cn('absolute inline-flex size-full animate-ping rounded-full opacity-70', info.dot)} />
        )}
        <span className={cn('relative inline-flex size-2.5 rounded-full', info.dot)} />
      </span>
      <span className={cn('font-medium', info.text)}>{info.label}</span>
      {status === 'reconnecting' && attempts > 0 && (
        <span className="tabular text-xs text-muted-foreground">(تلاش {attempts})</span>
      )}
    </div>
  );
}
