'use client';

import { Button, Card } from '@/components/ui';
import { SetupPanel } from './setup-panel';
import { useAdmin } from './store';

/** Connected mode only: shows loading, error and "no circle yet" states before the screens. */
export function ApiGate({ children }: { children: React.ReactNode }) {
  const { api } = useAdmin();
  if (!api) return <>{children}</>;

  if (api.status === 'idle' || api.status === 'loading') {
    return (
      <div className="space-y-4" aria-busy="true" role="status">
        <span className="sr-only">Loading your circle</span>
        <div className="h-8 w-1/2 animate-pulse rounded-lg bg-line" />
        <div className="h-44 animate-pulse rounded-lg bg-line" />
        <div className="h-72 animate-pulse rounded-lg bg-line" />
      </div>
    );
  }
  if (api.status === 'error') {
    return (
      <Card className="mx-auto max-w-lg text-center !p-8">
        <h1 className="type-h2">We could not load your circle</h1>
        <p className="type-desc mt-2">{api.error}</p>
        <div className="mt-6"><Button variant="primary" onClick={() => void api.refresh()}>Try again</Button></div>
      </Card>
    );
  }
  if (api.status === 'empty') return <SetupPanel />;
  return <>{children}</>;
}
