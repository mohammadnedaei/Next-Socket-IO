const integer = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('fa-IR', { notation: 'compact', maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('fa-IR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});
const clock = new Intl.DateTimeFormat('fa-IR', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

export function formatInt(value: number): string {
  return integer.format(Math.round(value));
}

export function formatCompact(value: number): string {
  return compact.format(value);
}

export function formatPercent(value: number): string {
  return `${percent.format(value)}٪`;
}

export function formatTime(ms: number): string {
  return clock.format(ms);
}

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function toEnglishDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
}

export function parseNumber(input: string): number {
  const normalized = toEnglishDigits(input).replace(/[,٬\s]/g, '');
  return normalized === '' ? Number.NaN : Number(normalized);
}
