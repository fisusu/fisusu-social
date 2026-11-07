'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ApiGate } from '@/components/admin/api-gate';
import { useAuth } from '@/components/admin/auth';
import { Shell } from '@/components/admin/shell';

/** Signed-out visitors go to the sign-in page. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { ready, signedIn } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (ready && !signedIn) router.replace('/admin/sign-in');
  }, [ready, signedIn, router]);
  if (!ready || !signedIn) return <div className="min-h-screen" aria-busy="true" />;
  return (
    <Shell>
      <ApiGate>{children}</ApiGate>
    </Shell>
  );
}
