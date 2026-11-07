import type { Metadata } from 'next';
import { AdminProvider } from '@/components/admin/store';
import { Shell } from '@/components/admin/shell';

export const metadata: Metadata = {
  title: 'Group admin',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminProvider>
      <Shell>{children}</Shell>
    </AdminProvider>
  );
}
