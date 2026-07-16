import type { Metadata } from 'next';
import { Vazirmatn } from 'next/font/google';
import './globals.css';
import { SocketProvider } from '@/providers/socket-provider';
import { SortProvider } from '@/providers/sort-context';

const vazirmatn = Vazirmatn({
  subsets: ['arabic'],
  variable: '--font-vazirmatn',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'WebSocket',
  description: 'نمایش بلادرنگ معاملات، سفارش‌ها و قیمت‌ها',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl" className={vazirmatn.variable} suppressHydrationWarning>
      <body className="min-h-dvh bg-background text-foreground antialiased">
        <SocketProvider>
          <SortProvider>{children}</SortProvider>
        </SocketProvider>
      </body>
    </html>
  );
}
