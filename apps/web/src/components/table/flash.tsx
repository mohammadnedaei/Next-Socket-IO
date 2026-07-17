'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import type { FlashDir } from '@/stores/channel-store';
import { cn } from '@/lib/utils';

export function useFlashClass<T extends HTMLElement>(
  rev: number,
  flashClass: string | null,
  flashOnMount = false,
) {
  const ref = useRef<T>(null);
  const prevRev = useRef(rev);
  const mounted = useRef(false);

  useEffect(() => {
    const changed = rev !== prevRev.current;

    const shouldFlash = (changed || (!mounted.current && flashOnMount)) && flashClass;
    if (shouldFlash) {
      const el = ref.current;
      if (el) {
        el.classList.remove(
          'flash-up',
          'flash-down',
          'flash-flat',
          'row-flash-up',
          'row-flash-down',
          'row-flash-new',
        );
        void el.offsetWidth;
        el.classList.add(flashClass);
      }
    }
    prevRev.current = rev;
    mounted.current = true;
  }, [rev, flashClass, flashOnMount]);

  return ref;
}

const ALIGN: Record<'start' | 'center' | 'end', string> = {
  start: 'justify-start text-start',
  center: 'justify-center text-center',
  end: 'justify-end text-end',
};

interface FlashCellProps {
  rev: number;
  dir: FlashDir | undefined;
  align: 'start' | 'center' | 'end';
  children: ReactNode;
}

export function FlashCell({ rev, dir, align, children }: FlashCellProps) {
  const flashClass =
    dir === 1 ? 'flash-up' : dir === -1 ? 'flash-down' : dir === 0 ? 'flash-flat' : null;
  const ref = useFlashClass<HTMLDivElement>(rev, flashClass);
  return (
    <div ref={ref} className={cn('flex min-w-0 items-center overflow-hidden px-3 text-sm', ALIGN[align])}>
      {children}
    </div>
  );
}
