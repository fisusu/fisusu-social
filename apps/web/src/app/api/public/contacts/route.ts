import { NextResponse } from 'next/server';
import { backend } from '@/lib/api/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** How to reach the Fisusu bot, for pages shown before sign-in. Not secret: it is the number and username people message. */
export async function GET() {
  const r = await backend(`{ PublicContacts { whatsapp_number telegram_username } }`);
  const c = (r.data as { PublicContacts?: { whatsapp_number: string | null; telegram_username: string | null } } | null)?.PublicContacts;
  return NextResponse.json({ whatsapp: c?.whatsapp_number ?? null, telegram: c?.telegram_username ?? null });
}
