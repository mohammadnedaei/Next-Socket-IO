'use client';

import Skeleton from 'react-loading-skeleton';
import type { Channel } from '@rt/contract';
import { TABLE_CONFIG } from './table/columns';

export function TableSkeleton({ channel }: { channel: Channel }) {
  const config = TABLE_CONFIG[channel];
  const cols = config.columns.length;

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <Skeleton width={256} height={36} borderRadius={8} />
        <Skeleton width={160} height={32} borderRadius={8} />
        <div className="ms-auto flex gap-3">
          <Skeleton width={90} height={32} borderRadius={8} />
          <Skeleton width={120} height={36} borderRadius={8} />
        </div>
      </div>

      <div className="flex-1 overflow-hidden rounded-xl border border-border bg-card">
        <div style={{ minWidth: config.minWidth }}>
          <div
            className="grid border-b border-border bg-secondary/40"
            style={{ gridTemplateColumns: config.gridTemplateColumns }}
          >
            {Array.from({ length: cols }).map((_, i) => (
              <div key={i} className="px-3 py-2.5">
                <Skeleton height={12} containerClassName="flex-1" />
              </div>
            ))}
          </div>

          {Array.from({ length: 14 }).map((_, r) => (
            <div
              key={r}
              className="grid border-b border-border/40"
              style={{ gridTemplateColumns: config.gridTemplateColumns, height: 42 }}
            >
              {Array.from({ length: cols }).map((_, c) => (
                <div key={c} className="flex items-center px-3">
                  <Skeleton height={14} width={`${55 + ((c * 23 + r * 7) % 35)}%`} containerClassName="flex-1" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
