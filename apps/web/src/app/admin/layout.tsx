import type { Metadata } from 'next';
import { AuthProvider } from '@/components/admin/auth';
import { AdminProvider } from '@/components/admin/store';

export const metadata: Metadata = {
  title: 'Group admin',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  // DATA_SOURCE=api connects the dashboard to the Fisusu backend. Anything else shows demo data.
  const mode = process.env.DATA_SOURCE === 'api' ? 'api' : 'demo';
  return (
    <div className="admin-ui min-h-screen">
      <AdminProvider mode={mode}>
        <AuthProvider>{children}</AuthProvider>
      </AdminProvider>
    </div>
  );
}
