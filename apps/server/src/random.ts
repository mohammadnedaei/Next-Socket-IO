export function randInt(min: number, max: number): number {
  return Math.floor(min + Math.random() * (max - min + 1));
}

export function randFloat(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function jitter(magnitude: number): number {
  return (Math.random() * 2 - 1) * magnitude;
}

export function pick<T>(items: readonly T[]): T {
  return items[randInt(0, items.length - 1)] as T;
}

export function sample<T>(items: readonly T[], k: number): T[] {
  if (k >= items.length) return [...items];
  const pool = [...items];
  const out: T[] = [];
  for (let i = 0; i < k; i += 1) {
    const idx = randInt(i, pool.length - 1);
    [pool[i], pool[idx]] = [pool[idx] as T, pool[i] as T];
    out.push(pool[i] as T);
  }
  return out;
}

export function roundTo(value: number, step = 1): number {
  return Math.round(value / step) * step;
}
