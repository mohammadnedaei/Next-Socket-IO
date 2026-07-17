import type { RowData } from '@tanstack/react-table';
import { ArrowDown, ArrowUp } from 'lucide-react';
import {
  type Order,
  type OrderStatus,
  type Side,
  ORDER_STATUS_LABELS,
  SIDE_LABELS,
} from '@rt/contract';
import { Badge } from '@/components/ui/badge';
import { formatCompact, formatInt, formatPercent } from '@/lib/format';

declare module '@tanstack/react-table' {

  interface ColumnMeta<TData extends RowData, TValue> {
    align?: 'start' | 'center' | 'end';
    header?: string;
  }
}

export function SideBadge({ side }: { side: Side }) {
  return <Badge variant={side === 'buy' ? 'up' : 'down'}>{SIDE_LABELS[side]}</Badge>;
}

const STATUS_VARIANT: Record<OrderStatus, 'up' | 'down' | 'amber' | 'neutral' | 'primary'> = {
  open: 'primary',
  partial: 'amber',
  filled: 'up',
  canceled: 'down',
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <Badge variant={STATUS_VARIANT[status]}>{ORDER_STATUS_LABELS[status]}</Badge>;
}

export function NumberText({ value }: { value: number }) {
  return <span className="tabular">{formatInt(value)}</span>;
}

export function CompactText({ value }: { value: number }) {
  return <span className="tabular text-muted-foreground">{formatCompact(value)}</span>;
}

export function ChangeText({ value }: { value: number }) {
  const tone = value > 0 ? 'text-up' : value < 0 ? 'text-down' : 'text-muted-foreground';
  return <span className={`tabular ${tone}`}>{formatInt(value)}</span>;
}

export function PercentText({ value }: { value: number }) {
  const positive = value > 0;
  const negative = value < 0;
  const tone = positive ? 'text-up' : negative ? 'text-down' : 'text-muted-foreground';
  return (
    <span className={`inline-flex items-center gap-1 tabular ${tone}`}>
      {positive && <ArrowUp className="size-3" />}
      {negative && <ArrowDown className="size-3" />}
      {formatPercent(value)}
    </span>
  );
}

export function FillProgress({ row }: { row: Order }) {
  const ratio = row.quantity > 0 ? Math.min(1, row.filled / row.quantity) : 0;
  return (
    <div className="flex w-full items-center gap-2">
      <span className="tabular tabular-nums">{formatInt(row.filled)}</span>
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <span
          className="block h-full rounded-full bg-primary/80"
          style={{ width: `${ratio * 100}%` }}
        />
      </span>
    </div>
  );
}

export function SymbolCell({ symbol }: { symbol: string }) {
  return <span className="font-semibold">{symbol}</span>;
}

export function MutedText({ children }: { children: React.ReactNode }) {
  return <span className="truncate text-muted-foreground">{children}</span>;
}
