import type { Metadata } from 'next';
import { GuidePage, MoreLink, Steps } from '@/components/guide';
import { ADMIN_SHOTS } from '@/lib/guide';

export const metadata: Metadata = { title: 'Admin guide · Fisusu', description: 'Every dashboard screen a group admin sees, from creating an account to a running circle.' };

export default function AdminGuide() {
  return (
    <GuidePage kicker="Guide for group admins" title="From sign-up to a running circle" intro="Every screen you will see, in order. It takes about ten minutes, and the dashboard shows your next step all the way.">
      <Steps kind="screen" shots={ADMIN_SHOTS} />
      <MoreLink href="/how-it-works/member">See what your members do</MoreLink>
    </GuidePage>
  );
}
