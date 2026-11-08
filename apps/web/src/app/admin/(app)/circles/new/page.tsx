'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { CreateCircle, type CircleDefaults } from '@/components/admin/setup-panel';
import { useAdmin } from '@/components/admin/store';
import { Callout, EmptyState } from '@/components/ui';

function NewCircle() {
  const { state, api } = useAdmin();
  const router = useRouter();
  const like = useSearchParams().get('like') === '1';
  if (!api) return <EmptyState title="Creating circles needs your real account." description="You are looking at demo data." />;
  const g = state.group;
  const defaults: CircleDefaults = like
    ? { name: `${g.name} (next cycle)`.slice(0, 80), currency: g.currency, amount: String(g.amount), frequency: g.frequency === 'daily' ? 'weekly' : g.frequency, mode: g.receiveMode }
    : {};
  return (
    <>
      <CreateCircle
        key={like ? 'like' : 'new'}
        title={like ? 'Start another cycle' : 'Create another circle'}
        subtitle={like ? `Same terms as ${g.name}. It starts empty: invite or connect the people again, and they approve and agree as before.` : 'A separate circle with its own members, schedule and WhatsApp group.'}
        defaults={defaults}
        onCreated={() => router.push('/admin')}
      />
      <div className="mt-6 max-w-2xl">
        <Callout title="Your circles">You can switch between circles from the name at the top of the sidebar. Each one keeps its own members, payments and WhatsApp group.</Callout>
      </div>
    </>
  );
}

export default function NewCirclePage() {
  return (
    <Suspense fallback={<p className="type-desc" role="status">Loading…</p>}>
      <NewCircle />
    </Suspense>
  );
}
