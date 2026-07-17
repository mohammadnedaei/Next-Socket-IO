'use client';

import { memo, useRef, useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type Row as TableRow,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useStore } from 'zustand';
import { ArrowDown, ArrowUp, ChevronsUpDown, Eraser, Filter, Plus, Search, X } from 'lucide-react';
import type { Channel } from '@rt/contract';
import type { ChannelStoreApi, LiveRow } from '@/stores/channel-store';
import { useSort } from '@/providers/sort-context';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatInt } from '@/lib/format';
import { cn } from '@/lib/utils';
import { CHANNEL_FILTERS, TABLE_CONFIG } from './columns';
import { TableFilters } from './table-filters';
import { FlashCell, useFlashClass } from './flash';

const ROW_HEIGHT = 42;

const ALIGN_HEAD: Record<'start' | 'center' | 'end', string> = {
  start: 'justify-start',
  center: 'justify-center',
  end: 'justify-end',
};

interface RowProps {
  row: TableRow<LiveRow>;
  gridTemplateColumns: string;
  translateY: number;
}

const MemoRow = memo(
  function MemoRow({ row, gridTemplateColumns, translateY }: RowProps) {
    const live = row.original;
    const rev = live.__rev;
    const flash = live.__flash;
    const rowFlash = flash?.isNew
      ? 'row-flash-new'
      : flash?.rowDir === 'up'
        ? 'row-flash-up'
        : flash?.rowDir === 'down'
          ? 'row-flash-down'
          : null;
    const rowRef = useFlashClass<HTMLDivElement>(rev, rowFlash, flash?.isNew ?? false);

    return (
      <div
        ref={rowRef}
        className="absolute top-0 grid w-full items-stretch border-b border-border/50 hover:bg-accent/30"
        style={{ gridTemplateColumns, height: ROW_HEIGHT, transform: `translateY(${translateY}px)` }}
      >
        {row.getVisibleCells().map((cell) => (
          <FlashCell
            key={cell.id}
            rev={rev}
            dir={flash?.changed[cell.column.id]}
            align={cell.column.columnDef.meta?.align ?? 'start'}
          >
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </FlashCell>
        ))}
      </div>
    );
  },
  (prev, next) =>
    prev.row.original === next.row.original &&
    prev.translateY === next.translateY &&
    prev.gridTemplateColumns === next.gridTemplateColumns,
);

interface DataTableProps {
  channel: Channel;
  store: ChannelStoreApi;
  onAdd: () => void;
}

export function DataTable({ channel, store, onAdd }: DataTableProps) {
  const config = TABLE_CONFIG[channel];
  const filters = CHANNEL_FILTERS[channel];
  const rows = useStore(store, (s) => s.rows);
  const { getSorting, setSorting, clearSorting, isCleared } = useSort();
  const sorting = getSorting(channel);

  const [filterInput, setFilterInput] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const globalFilter = useDebouncedValue(filterInput, 250);

  const table = useReactTable({
    data: rows,
    columns: config.columns,
    state: { sorting, globalFilter },
    onSortingChange: (updater) => setSorting(channel, updater),
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    globalFilterFn: (row, _columnId, value) => {
      const query = String(value).trim();
      if (!query) return true;
      const r = row.original;
      return r.symbol.includes(query) || r.name.includes(query);
    },
    enableSortingRemoval: true,
  });

  const parentRef = useRef<HTMLDivElement>(null);
  const modelRows = table.getRowModel().rows;
  const virtualizer = useVirtualizer({
    count: modelRows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12,
  });
  const headers = table.getHeaderGroups()[0]?.headers ?? [];
  const activeFilterCount = table.getState().columnFilters.length;

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <div className="relative">
          <Search className="pointer-events-none absolute inset-y-0 right-2.5 my-auto size-4 text-muted-foreground" />
          <Input
            value={filterInput}
            onChange={(e) => setFilterInput(e.target.value)}
            placeholder={config.searchPlaceholder}
            className="w-64 pr-9"
          />
        </div>
        <Button
          variant={showFilters ? 'secondary' : 'outline'}
          size="sm"
          onClick={() => setShowFilters((v) => !v)}
        >
          <Filter className="size-4" />
          فیلترها
          {activeFilterCount > 0 && (
            <span className="ms-1 rounded bg-primary px-1.5 text-[10px] font-bold text-primary-foreground tabular">
              {formatInt(activeFilterCount)}
            </span>
          )}
        </Button>
        <Button variant="outline" size="sm" onClick={() => clearSorting(channel)} disabled={isCleared(channel)}>
          <Eraser className="size-4" />
          پاک کردن مرتب‌سازی
        </Button>
        {activeFilterCount > 0 && (
          <Button variant="ghost" size="sm" onClick={() => table.resetColumnFilters()}>
            <X className="size-4" />
            پاک کردن فیلترها
          </Button>
        )}
        <div className="ms-auto flex items-center gap-3">
          <span className="tabular text-xs text-muted-foreground">
            {formatInt(modelRows.length)} / {formatInt(rows.length)} ردیف
          </span>
          <Button size="sm" onClick={onAdd}>
            <Plus className="size-4" />
            افزودن رکورد
          </Button>
        </div>
      </div>

      {showFilters && <TableFilters table={table} specs={filters} />}

      <div className="flex-1 overflow-x-auto rounded-xl border border-border bg-card">
        <div style={{ minWidth: config.minWidth }}>
          <div
            className="grid border-b border-border bg-secondary/40 text-xs font-semibold text-muted-foreground"
            style={{ gridTemplateColumns: config.gridTemplateColumns }}
          >
            {headers.map((header) => {
              const sorted = header.column.getIsSorted();
              const align = header.column.columnDef.meta?.align ?? 'start';
              return (
                <button
                  key={header.id}
                  type="button"
                  onClick={header.column.getToggleSortingHandler()}
                  className={cn(
                    'flex select-none items-center gap-1 px-3 py-2.5 transition-colors hover:text-foreground',
                    ALIGN_HEAD[align],
                  )}
                >
                  <span>{flexRender(header.column.columnDef.header, header.getContext())}</span>
                  {sorted === 'asc' ? (
                    <ArrowUp className="size-3.5 text-primary" />
                  ) : sorted === 'desc' ? (
                    <ArrowDown className="size-3.5 text-primary" />
                  ) : (
                    <ChevronsUpDown className="size-3.5 opacity-40" />
                  )}
                </button>
              );
            })}
          </div>

          <div
            ref={parentRef}
            className="thin-scroll overflow-y-auto"
            style={{ height: 'clamp(320px, calc(100dvh - 340px), 900px)' }}
          >
            {modelRows.length === 0 ? (
              <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
                ردیفی برای نمایش نیست
              </div>
            ) : (
              <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
                {virtualizer.getVirtualItems().map((vi) => {
                  const row = modelRows[vi.index];
                  if (!row) return null;
                  return (
                    <MemoRow
                      key={row.id}
                      row={row}
                      gridTemplateColumns={config.gridTemplateColumns}
                      translateY={vi.start}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
