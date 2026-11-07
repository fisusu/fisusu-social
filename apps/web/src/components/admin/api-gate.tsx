'use client';

import { useAdmin } from './store';
import { SetupPanel } from './setup-panel';
import { btnTeal, Card } from './ui';

/** Connected mode only: shows loading, error and "no circle yet" states before the screens. */
export function ApiGate({ children }: { children: React.ReactNode }) {
  const { api } = useAdmin();
  if (!api) return <>{children}</>;

  if (api.status === 'idle' || api.status === 'loading') {
    return (
      <div className="space-y-4" aria-busy="true" role="status">
        <span className="sr-only">Loading your circle</span>
        <div className="h-10 w-2/3 animate-pulse rounded-xl bg-sand" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-32 animate-pulse rounded-3xl bg-sand" />)}
        </div>
        <div className="h-72 animate-pulse rounded-3xl bg-sand" />
      </div>
    );
  }
  if (api.status === 'error') {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <h1 className="font-display text-2xl font-semibold tracking-tight">We could not load your circle</h1>
        <p className="mt-3 text-ink-soft">{api.error}</p>
        <button type="button" className={`${btnTeal} mt-6`} onClick={() => void api.refresh()}>Try again</button>
      </Card>
    );
  }
  if (api.status === 'empty') return <SetupPanel />;
  return <>{children}</>;
}
