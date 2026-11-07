import { describe, expect, it } from 'vitest';
import { circleSummary, clampMembers, durationLabel, formatMoney, parseAmount } from './circle';

describe('parseAmount', () => {
  it('accepts digits with separators and rejects junk, zero and huge values', () => {
    expect(parseAmount('20,000')).toBe(20000n);
    expect(parseAmount(' 5 000 ')).toBe(5000n);
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('0')).toBeNull();
    expect(parseAmount('12.5')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('99999999999')).toBeNull();
  });
});

describe('circleSummary', () => {
  it('pays pot = amount x members, one round per member', () => {
    const s = circleSummary(20000n, 10, 'weekly');
    expect(s.pot).toBe(200000n);
    expect(s.rounds).toBe(10);
    expect(s.totalDays).toBe(70);
  });
  it('clamps member counts', () => {
    expect(clampMembers(1)).toBe(2);
    expect(clampMembers(99)).toBe(30);
    expect(clampMembers(NaN)).toBe(2);
  });
});

describe('durationLabel / formatMoney', () => {
  it('labels days, weeks and months', () => {
    expect(durationLabel(5)).toBe('5 days');
    expect(durationLabel(70)).toBe('10 weeks');
    expect(durationLabel(300)).toBe('10 months');
  });
  it('formats naira and dollars without decimals', () => {
    expect(formatMoney(200000n, 'NGN')).toContain('200,000');
    expect(formatMoney(1500n, 'USD')).toBe('$1,500');
  });
});
