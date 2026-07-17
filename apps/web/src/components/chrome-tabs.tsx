'use client';

import { ArrowLeftRight, LineChart, ListOrdered, type LucideIcon } from 'lucide-react';
import { CHANNELS, CHANNEL_LABELS, type Channel } from '@rt/contract';

const ICONS: Record<Channel, LucideIcon> = {
  trades: ArrowLeftRight,
  orders: ListOrdered,
  prices: LineChart,
};

const DOT: Record<Channel, string> = {
  trades: 'bg-primary',
  orders: 'bg-amber-400',
  prices: 'bg-sky-400',
};

interface ChromeTabsProps {
  active: Channel;
  onChange: (channel: Channel) => void;
}

export function ChromeTabs({ active, onChange }: ChromeTabsProps) {
  return (
    <div className="chrome-tabs" role="tablist" aria-label="کانال‌ها">
      {CHANNELS.map((channel) => {
        const Icon = ICONS[channel];
        const isActive = channel === active;
        return (
          <button
            key={channel}
            role="tab"
            aria-selected={isActive}
            data-active={isActive}
            className="chrome-tab"
            onClick={() => onChange(channel)}
          >
            <span className={`size-2 rounded-full ${DOT[channel]}`} aria-hidden />
            <Icon className="size-4" aria-hidden />
            {CHANNEL_LABELS[channel]}
          </button>
        );
      })}
    </div>
  );
}
