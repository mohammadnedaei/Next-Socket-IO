'use client';

import type { Table } from '@tanstack/react-table';
import type { LiveRow } from '@/stores/channel-store';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { parseNumber } from '@/lib/format';
import type { FilterSpec } from './columns';

type Range = [number | undefined, number | undefined];

function toBound(value: string): number | undefined {
  if (value.trim() === '') return undefined;
  const n = parseNumber(value);
  return Number.isNaN(n) ? undefined : n;
}

function RangeFilter({ table, spec }: { table: Table<LiveRow>; spec: Extract<FilterSpec, { kind: 'range' }> }) {
  const column = table.getColumn(spec.columnId);
  const [lo, hi] = ((column?.getFilterValue() as Range | undefined) ?? [undefined, undefined]) as Range;

  const commit = (nextLo: number | undefined, nextHi: number | undefined) => {
    column?.setFilterValue(nextLo == null && nextHi == null ? undefined : [nextLo, nextHi]);
  };

  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{spec.label}</span>
      <div className="flex items-center gap-1">
        <Input
          value={lo ?? ''}
          onChange={(e) => commit(toBound(e.target.value), hi)}
          placeholder="از"
          inputMode="numeric"
          className="h-8 w-24 text-xs"
        />
        <span className="text-muted-foreground">—</span>
        <Input
          value={hi ?? ''}
          onChange={(e) => commit(lo, toBound(e.target.value))}
          placeholder="تا"
          inputMode="numeric"
          className="h-8 w-24 text-xs"
        />
      </div>
    </label>
  );
}

function EnumFilter({ table, spec }: { table: Table<LiveRow>; spec: Extract<FilterSpec, { kind: 'enum' }> }) {
  const column = table.getColumn(spec.columnId);
  const value = (column?.getFilterValue() as string | undefined) ?? '';

  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{spec.label}</span>
      <Select
        value={value}
        onChange={(e) => column?.setFilterValue(e.target.value || undefined)}
        className="h-8 w-32 text-xs"
      >
        <option value="">همه</option>
        {spec.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </label>
  );
}

export function TableFilters({ table, specs }: { table: Table<LiveRow>; specs: FilterSpec[] }) {
  return (
    <div className="mb-3 flex flex-wrap items-end gap-4 rounded-lg border border-border bg-secondary/30 p-3">
      {specs.map((spec) =>
        spec.kind === 'enum' ? (
          <EnumFilter key={spec.columnId} table={table} spec={spec} />
        ) : (
          <RangeFilter key={spec.columnId} table={table} spec={spec} />
        ),
      )}
    </div>
  );
}
