'use client';

import { createContext, useContext, useMemo, useState } from 'react';
import type { Currency, Frequency } from '@/lib/circle';

interface CircleState {
  amountText: string;
  setAmountText: (v: string) => void;
  members: number;
  setMembers: (v: number) => void;
  frequency: Frequency;
  setFrequency: (v: Frequency) => void;
  currency: Currency;
  setCurrency: (v: Currency) => void;
}

const Ctx = createContext<CircleState | null>(null);

/** Shares the calculator's numbers with the onboarding form, so "Start this circle" is pre-filled. */
export function CircleProvider({ children }: { children: React.ReactNode }) {
  const [amountText, setAmountText] = useState('20000');
  const [members, setMembers] = useState(10);
  const [frequency, setFrequency] = useState<Frequency>('weekly');
  const [currency, setCurrency] = useState<Currency>('NGN');
  const value = useMemo(
    () => ({ amountText, setAmountText, members, setMembers, frequency, setFrequency, currency, setCurrency }),
    [amountText, members, frequency, currency],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCircle(): CircleState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCircle must be used inside CircleProvider');
  return v;
}
