/** Pure maths for a rotating savings circle. Money is whole units in BigInt, never floats. */

export const FREQUENCY_KEYS = ['daily', 'weekly', 'biweekly', 'monthly'] as const;
export type Frequency = (typeof FREQUENCY_KEYS)[number];

export const FREQUENCIES: Record<Frequency, { label: string; days: number }> = {
  daily: { label: 'Daily', days: 1 },
  weekly: { label: 'Weekly', days: 7 },
  biweekly: { label: 'Every 2 weeks', days: 14 },
  monthly: { label: 'Monthly', days: 30 },
};

export const CURRENCIES = ['NGN', 'USD'] as const;
export type Currency = (typeof CURRENCIES)[number];

export const MIN_MEMBERS = 2;
export const MAX_MEMBERS = 30;
export const MAX_AMOUNT = 1_000_000_000n;

/** Digits only (commas and spaces allowed). Returns null when empty, zero or too large. */
export function parseAmount(input: string): bigint | null {
  const digits = input.replace(/[,\s]/g, '');
  if (!/^[0-9]{1,12}$/.test(digits)) return null;
  const v = BigInt(digits);
  return v > 0n && v <= MAX_AMOUNT ? v : null;
}

export function clampMembers(n: number): number {
  if (!Number.isFinite(n)) return MIN_MEMBERS;
  return Math.min(MAX_MEMBERS, Math.max(MIN_MEMBERS, Math.round(n)));
}

export interface CircleSummary {
  /** What the member whose turn it is receives each round. */
  pot: bigint;
  rounds: number;
  totalDays: number;
}

/** Everyone pays the same amount each round, one member receives the pot, until all have received. */
export function circleSummary(amount: bigint, members: number, frequency: Frequency): CircleSummary {
  const n = clampMembers(members);
  return { pot: amount * BigInt(n), rounds: n, totalDays: n * FREQUENCIES[frequency].days };
}

export function durationLabel(days: number): string {
  if (days < 14) return `${days} ${days === 1 ? 'day' : 'days'}`;
  if (days <= 182) return `${Math.round(days / 7)} weeks`;
  return `${Math.round(days / 30)} months`;
}

export function formatMoney(value: bigint, currency: Currency): string {
  const locale = currency === 'NGN' ? 'en-NG' : 'en-US';
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);
}
