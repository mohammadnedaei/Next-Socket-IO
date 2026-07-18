'use client';

import { Suspense, use, useState } from 'react';
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary';
import { RotateCw, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import type { Channel } from '@rt/contract';
import { getFeed } from '@/socket/feed';
import { SOCKET_URL } from '@/lib/env';
import { ChromeTabs } from './chrome-tabs';
import { ConnectionStatus } from './connection-status';
import { AddRecordModal } from './add-record-modal';
import { DataTable } from './table/data-table';
import { TableSkeleton } from './table-skeleton';
import { Button } from './ui/button';

function ChannelView({ channel, onAdd }: { channel: Channel; onAdd: () => void }) {
  use(getFeed().acquire(channel));
  const store = getFeed().getChannelStore(channel);
  return <DataTable channel={channel} store={store} onAdd={onAdd} />;
}

function ChannelError({ resetErrorBoundary }: FallbackProps) {
  return (
    <div className="flex h-64 flex-col items-center justify-center gap-3 text-center">
      <TriangleAlert className="size-8 text-down" />
      <p className="text-sm text-muted-foreground">در دریافت داده‌ی این کانال خطایی رخ داد.</p>
      <Button variant="outline" size="sm" onClick={resetErrorBoundary}>
        <RotateCw className="size-4" />
        تلاش مجدد
      </Button>
    </div>
  );
}

export function TradingApp() {
  const [active, setActive] = useState<Channel>('trades');
  const [addOpen, setAddOpen] = useState(false);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1440px] flex-col px-4 py-6">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight">تابلوی داده</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            نمایش زنده‌ی معاملات، سفارش‌ها و قیمت‌ها   
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a href={SOCKET_URL} target="_blank" rel="noreferrer">
            <Button variant="outline" size="sm">
              <SlidersHorizontal className="size-4" />
              کنترل شبیه‌ساز
            </Button>
          </a>
          <ConnectionStatus />
        </div>
      </header>

      <div>
        <ChromeTabs active={active} onChange={setActive} />
        <div className="relative z-[1] rounded-2xl rounded-t-none border border-t-0 border-border bg-card p-4 shadow-2xl">
          <ErrorBoundary FallbackComponent={ChannelError} resetKeys={[active]}>
            <Suspense fallback={<TableSkeleton channel={active} />}>
              <ChannelView key={active} channel={active} onAdd={() => setAddOpen(true)} />
            </Suspense>
          </ErrorBoundary>
        </div>
      </div>

      <AddRecordModal open={addOpen} channel={active} onClose={() => setAddOpen(false)} />
    </div>
  );
}
