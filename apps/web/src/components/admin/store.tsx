'use client';

import { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import { reducer, seed, type Action, type AdminState } from '@/lib/admin/model';

interface Store {
  state: AdminState;
  dispatch: (a: Action) => void;
}
const Ctx = createContext<Store | null>(null);

/** Demo store. Swap the reducer for GraphQL calls to fisusu/backend when the live API is connected. */
export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, seed);
  useEffect(() => {
    if (!state.toast) return;
    const t = setTimeout(() => dispatch({ type: 'dismissToast' }), 3600);
    return () => clearTimeout(t);
  }, [state.toast]);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAdmin(): Store {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAdmin must be used inside AdminProvider');
  return v;
}
