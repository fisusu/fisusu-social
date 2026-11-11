import type { Metadata } from 'next';
import { GuidePage, MoreLink, Steps } from '@/components/guide';
import { MEMBER_SHOTS } from '@/lib/guide';

export const metadata: Metadata = { title: 'Member guide · Fisusu', description: 'How a member joins, pays and receives by chatting with the Fisusu bot.' };

export default function MemberGuide() {
  return (
    <GuidePage kicker="Guide for members" title="Join, pay and receive, all in a chat" intro="You do not sign up or install anything. You send short words to the Fisusu bot in a private chat on WhatsApp or Telegram. Send HELP any time to see the full list.">
      <Steps kind="chat" shots={MEMBER_SHOTS} />
      <MoreLink href="/how-it-works/admin">Running a circle? See the admin guide</MoreLink>
    </GuidePage>
  );
}
