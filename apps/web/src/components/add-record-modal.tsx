'use client';

import { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import {
  type AddRecordInput,
  type Channel,
  type Side,
  type SymbolMeta,
  CHANNEL_LABELS,
  SIDE_LABELS,
} from '@rt/contract';
import { getFeed } from '@/socket/feed';
import { parseNumber } from '@/lib/format';
import { Modal } from './ui/modal';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select } from './ui/select';
import { cn } from '@/lib/utils';

interface AddRecordModalProps {
  open: boolean;
  channel: Channel;
  onClose: () => void;
}

export function AddRecordModal({ open, channel, onClose }: AddRecordModalProps) {
  const [symbols, setSymbols] = useState<SymbolMeta[]>([]);
  const [symbol, setSymbol] = useState('');
  const [side, setSide] = useState<Side>('buy');
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState('');
  const [last, setLast] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    let cancelled = false;
    void getFeed()
      .symbols()
      .then((list) => {
        if (cancelled) return;
        setSymbols(list);
        setSymbol((prev) => prev || list[0]?.symbol || '');
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const isPrices = channel === 'prices';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const input: AddRecordInput = isPrices
        ? { channel: 'prices', draft: { symbol, last: parseNumber(last) } }
        : {
            channel,
            draft: { symbol, side, price: parseNumber(price), quantity: parseNumber(quantity) },
          };
      await getFeed().addRecord(input);
      setPrice('');
      setQuantity('');
      setLast('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطای نامشخص');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`افزودن رکورد به «${CHANNEL_LABELS[channel]}»`}>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="symbol">نماد</Label>
          <Select id="symbol" value={symbol} onChange={(e) => setSymbol(e.target.value)}>
            {symbols.map((s) => (
              <option key={s.symbol} value={s.symbol}>
                {s.symbol} — {s.name}
              </option>
            ))}
          </Select>
        </div>

        {!isPrices && (
          <div className="space-y-1.5">
            <Label>سمت</Label>
            <div className="grid grid-cols-2 gap-2">
              {(['buy', 'sell'] as Side[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSide(s)}
                  className={cn(
                    'h-9 rounded-md border text-sm font-semibold transition-colors',
                    side === s && s === 'buy' && 'border-up/40 bg-up/15 text-up',
                    side === s && s === 'sell' && 'border-down/40 bg-down/15 text-down',
                    side !== s && 'border-input text-muted-foreground hover:bg-accent',
                  )}
                >
                  {SIDE_LABELS[s]}
                </button>
              ))}
            </div>
          </div>
        )}

        {isPrices ? (
          <div className="space-y-1.5">
            <Label htmlFor="last">آخرین قیمت (ریال)</Label>
            <Input
              id="last"
              inputMode="numeric"
              value={last}
              onChange={(e) => setLast(e.target.value)}
              placeholder="مثلاً ۵۲۰۰"
              required
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="price">قیمت (ریال)</Label>
              <Input
                id="price"
                inputMode="numeric"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="مثلاً ۵۲۰۰"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quantity">حجم</Label>
              <Input
                id="quantity"
                inputMode="numeric"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="مثلاً ۱۰۰۰۰"
                required
              />
            </div>
          </div>
        )}

        {error && (
          <p className="flex items-center gap-1.5 text-sm text-down">
            <AlertCircle className="size-4" />
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            انصراف
          </Button>
          <Button type="submit" disabled={submitting || !symbol}>
            {submitting ? 'در حال ارسال…' : 'ارسال از طریق سوکت'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
