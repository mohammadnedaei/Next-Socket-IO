'use client';

import dynamic from 'next/dynamic';

const TradingApp = dynamic(() => import('@/components/trading-app').then((m) => m.TradingApp), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-dvh items-center justify-center">
      <div className="flex items-center gap-3 text-muted-foreground">
        <span className="size-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        در حال بارگذاری…
      </div>
    </div>
  ),
});

export default function Page() {
  return <TradingApp />;
}
