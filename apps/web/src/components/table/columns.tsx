import type { ColumnDef, FilterFn } from '@tanstack/react-table';
import {
  type Channel,
  type Order,
  type OrderStatus,
  type PriceQuote,
  type Side,
  type Trade,
  ORDER_STATUS_LABELS,
  SIDE_LABELS,
} from '@rt/contract';
import type { LiveRow } from '@/stores/channel-store';
import { formatTime } from '@/lib/format';
import {
  ChangeText,
  CompactText,
  FillProgress,
  MutedText,
  NumberText,
  PercentText,
  SideBadge,
  StatusBadge,
  SymbolCell,
} from './cells';

const inRange: FilterFn<LiveRow> = (row, columnId, value) => {
  const [min, max] = (value ?? []) as [number | undefined, number | undefined];
  const v = Number(row.getValue(columnId));
  if (min != null && v < min) return false;
  if (max != null && v > max) return false;
  return true;
};

const equalsEnum: FilterFn<LiveRow> = (row, columnId, value) => {
  if (value == null || value === '') return true;
  return String(row.getValue(columnId)) === String(value);
};

export interface TableConfig {
  columns: ColumnDef<LiveRow>[];
  gridTemplateColumns: string;
  minWidth: number;
  searchPlaceholder: string;
}

export type FilterSpec =
  | { columnId: string; kind: 'enum'; label: string; options: { value: string; label: string }[] }
  | { columnId: string; kind: 'range'; label: string };

const symbolCol: ColumnDef<LiveRow> = {
  id: 'symbol',
  header: 'نماد',
  accessorFn: (r) => r.symbol,
  cell: ({ getValue }) => <SymbolCell symbol={getValue() as string} />,
  meta: { align: 'start' },
};

const nameCol: ColumnDef<LiveRow> = {
  id: 'name',
  header: 'نام',
  accessorFn: (r) => r.name,
  cell: ({ getValue }) => <MutedText>{getValue() as string}</MutedText>,
  meta: { align: 'start' },
};

const timeCol: ColumnDef<LiveRow> = {
  id: 'time',
  header: 'زمان',
  accessorFn: (r) => r.time,
  cell: ({ getValue }) => (
    <span className="tabular text-muted-foreground">{formatTime(getValue() as number)}</span>
  ),
  meta: { align: 'start' },
};

const sideCol: ColumnDef<LiveRow> = {
  id: 'side',
  header: 'سمت',
  accessorFn: (r) => (r as Trade | Order).side,
  cell: ({ getValue }) => <SideBadge side={getValue() as Side} />,
  filterFn: equalsEnum,
  meta: { align: 'center' },
};

const num = (id: string, header: string, get: (r: LiveRow) => number): ColumnDef<LiveRow> => ({
  id,
  header,
  accessorFn: get,
  cell: ({ getValue }) => <NumberText value={getValue() as number} />,
  filterFn: inRange,
  meta: { align: 'start' },
});

const compact = (id: string, header: string, get: (r: LiveRow) => number): ColumnDef<LiveRow> => ({
  id,
  header,
  accessorFn: get,
  cell: ({ getValue }) => <CompactText value={getValue() as number} />,
  filterFn: inRange,
  meta: { align: 'start' },
});

const sideOptions = (Object.entries(SIDE_LABELS) as [Side, string][]).map(([value, label]) => ({
  value,
  label,
}));
const statusOptions = (Object.entries(ORDER_STATUS_LABELS) as [OrderStatus, string][]).map(
  ([value, label]) => ({ value, label }),
);

const tradesConfig: TableConfig = {
  columns: [
    symbolCol,
    nameCol,
    sideCol,
    num('price', 'قیمت', (r) => (r as Trade).price),
    num('quantity', 'حجم', (r) => (r as Trade).quantity),
    compact('value', 'ارزش', (r) => (r as Trade).value),
    timeCol,
  ],
  gridTemplateColumns: '90px minmax(130px,1fr) 88px 112px 120px 120px 96px',
  minWidth: 756,
  searchPlaceholder: 'جست‌وجوی نماد یا نام…',
};

const ordersConfig: TableConfig = {
  columns: [
    symbolCol,
    nameCol,
    sideCol,
    num('price', 'قیمت', (r) => (r as Order).price),
    num('quantity', 'حجم', (r) => (r as Order).quantity),
    {
      id: 'filled',
      header: 'انجام‌شده',
      accessorFn: (r) => (r as Order).filled,
      cell: ({ row }) => <FillProgress row={row.original as Order} />,
      filterFn: inRange,
      meta: { align: 'start' },
    },
    {
      id: 'status',
      header: 'وضعیت',
      accessorFn: (r) => (r as Order).status,
      cell: ({ row }) => <StatusBadge status={(row.original as Order).status} />,
      filterFn: equalsEnum,
      meta: { align: 'center' },
    },
    timeCol,
  ],
  gridTemplateColumns: '90px minmax(120px,1fr) 88px 110px 110px 150px 100px 96px',
  minWidth: 864,
  searchPlaceholder: 'جست‌وجوی نماد یا نام…',
};

const pricesConfig: TableConfig = {
  columns: [
    symbolCol,
    nameCol,
    num('last', 'آخرین', (r) => (r as PriceQuote).last),
    num('close', 'پایانی', (r) => (r as PriceQuote).close),
    {
      id: 'change',
      header: 'تغییر',
      accessorFn: (r) => (r as PriceQuote).change,
      cell: ({ getValue }) => <ChangeText value={getValue() as number} />,
      filterFn: inRange,
      meta: { align: 'start' },
    },
    {
      id: 'changePercent',
      header: 'درصد',
      accessorFn: (r) => (r as PriceQuote).changePercent,
      cell: ({ getValue }) => <PercentText value={getValue() as number} />,
      filterFn: inRange,
      meta: { align: 'start' },
    },
    num('bid', 'بهترین خرید', (r) => (r as PriceQuote).bid),
    num('ask', 'بهترین فروش', (r) => (r as PriceQuote).ask),
    num('high', 'بیشترین', (r) => (r as PriceQuote).high),
    num('low', 'کمترین', (r) => (r as PriceQuote).low),
    compact('volume', 'حجم', (r) => (r as PriceQuote).volume),
    compact('value', 'ارزش', (r) => (r as PriceQuote).value),
  ],
  gridTemplateColumns:
    '88px minmax(120px,1fr) 100px 100px 100px 104px 108px 108px 100px 100px 104px 104px',
  minWidth: 1240,
  searchPlaceholder: 'جست‌وجوی نماد یا نام…',
};

export const TABLE_CONFIG: Record<Channel, TableConfig> = {
  trades: tradesConfig,
  orders: ordersConfig,
  prices: pricesConfig,
};

export const CHANNEL_FILTERS: Record<Channel, FilterSpec[]> = {
  trades: [
    { columnId: 'side', kind: 'enum', label: 'سمت', options: sideOptions },
    { columnId: 'price', kind: 'range', label: 'قیمت' },
    { columnId: 'quantity', kind: 'range', label: 'حجم' },
  ],
  orders: [
    { columnId: 'side', kind: 'enum', label: 'سمت', options: sideOptions },
    { columnId: 'status', kind: 'enum', label: 'وضعیت', options: statusOptions },
    { columnId: 'price', kind: 'range', label: 'قیمت' },
  ],
  prices: [
    { columnId: 'changePercent', kind: 'range', label: 'درصد تغییر' },
    { columnId: 'last', kind: 'range', label: 'قیمت' },
    { columnId: 'volume', kind: 'range', label: 'حجم' },
  ],
};
