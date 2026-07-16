import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SymbolMeta } from '@rt/contract';

const here = dirname(fileURLToPath(import.meta.url));
const dataFile = join(here, '..', 'data', 'symbols.json');

export const SYMBOLS: SymbolMeta[] = JSON.parse(readFileSync(dataFile, 'utf8')) as SymbolMeta[];

export const SYMBOL_BY_CODE = new Map(SYMBOLS.map((s) => [s.symbol, s]));

export function symbolName(code: string): string {
  return SYMBOL_BY_CODE.get(code)?.name ?? code;
}

export function symbolBase(code: string): number {
  return SYMBOL_BY_CODE.get(code)?.base ?? 1000;
}
