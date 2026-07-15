export const CHANNELS = ['trades', 'orders', 'prices'] as const;

export type Channel = (typeof CHANNELS)[number];

export const CHANNEL_LABELS: Record<Channel, string> = {
  trades: 'معاملات',
  orders: 'سفارش‌ها',
  prices: 'قیمت‌ها',
};

export function isChannel(value: unknown): value is Channel {
  return typeof value === 'string' && (CHANNELS as readonly string[]).includes(value);
}
