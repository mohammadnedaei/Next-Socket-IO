'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { SortingState, Updater } from '@tanstack/react-table';
import { CHANNELS, type Channel } from '@rt/contract';

const DEFAULT_SORTING: Record<Channel, SortingState> = {
  trades: [{ id: 'time', desc: true }],
  orders: [{ id: 'time', desc: true }],
  prices: [{ id: 'changePercent', desc: true }],
};

function initialState(): Record<Channel, SortingState> {
  return Object.fromEntries(CHANNELS.map((c) => [c, DEFAULT_SORTING[c]])) as Record<
    Channel,
    SortingState
  >;
}

interface SortContextValue {
  getSorting: (channel: Channel) => SortingState;
  setSorting: (channel: Channel, updater: Updater<SortingState>) => void;
  clearSorting: (channel: Channel) => void;
  isCleared: (channel: Channel) => boolean;
}

const SortContext = createContext<SortContextValue | null>(null);

export function SortProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Record<Channel, SortingState>>(initialState);

  const setSorting = useCallback((channel: Channel, updater: Updater<SortingState>) => {
    setState((prev) => {
      const current = prev[channel] ?? [];
      const next = typeof updater === 'function' ? updater(current) : updater;
      return { ...prev, [channel]: next };
    });
  }, []);

  const clearSorting = useCallback((channel: Channel) => {
    setState((prev) => ({ ...prev, [channel]: [] }));
  }, []);

  const value = useMemo<SortContextValue>(
    () => ({
      getSorting: (channel) => state[channel],
      setSorting,
      clearSorting,
      isCleared: (channel) => state[channel].length === 0,
    }),
    [state, setSorting, clearSorting],
  );

  return <SortContext.Provider value={value}>{children}</SortContext.Provider>;
}

export function useSort(): SortContextValue {
  const ctx = useContext(SortContext);
  if (!ctx) throw new Error('useSort باید درون SortProvider استفاده شود');
  return ctx;
}
