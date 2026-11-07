import type { Metadata } from 'next';
import { AuthProvider } from '@/components/admin/auth';
import { AdminProvider } from '@/components/admin/store';

export const metadata: Metadata = {
  title: 'Group admin',
  robots: { index: false, follow: false },
};

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return (
    <AdminProvider>
      <AuthProvider>{children}</AuthProvider>
    </AdminProvider>
  );
}
