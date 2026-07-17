'use client';

import { useEffect, type ReactNode } from 'react';
import { SkeletonTheme } from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import { getFeed } from '@/socket/feed';

export function SocketProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    getFeed().connect();
  }, []);

  return (
    <SkeletonTheme baseColor="#232c3f" highlightColor="#313c54" direction="rtl" borderRadius={6}>
      {children}
    </SkeletonTheme>
  );
}
