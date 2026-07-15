export type Side = 'buy' | 'sell';

export const SIDE_LABELS: Record<Side, string> = {
  buy: 'خرید',
  sell: 'فروش',
};

export type OrderStatus = 'open' | 'partial' | 'filled' | 'canceled';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  open: 'باز',
  partial: 'بخشی',
  filled: 'انجام‌شده',
  canceled: 'لغو',
};

export interface RowBase {
  id: string;
  symbol: string;
  name: string;
  time: number;
}

export interface Trade extends RowBase {
  side: Side;
  price: number;
  quantity: number;
  value: number;
}

export interface Order extends RowBase {
  side: Side;
  price: number;
  quantity: number;
  filled: number;
  status: OrderStatus;
}

export interface PriceQuote extends RowBase {
  last: number;
  close: number;
  open: number;
  change: number;
  changePercent: number;
  bid: number;
  ask: number;
  high: number;
  low: number;
  volume: number;
  count: number;
  value: number;
}

export type Row = Trade | Order | PriceQuote;

export interface ChannelRow {
  trades: Trade;
  orders: Order;
  prices: PriceQuote;
}

export interface SymbolMeta {
  symbol: string;
  name: string;
  base: number;
}
