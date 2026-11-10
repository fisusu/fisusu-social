'use client';

import { Check, Link2, Minus } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/admin/auth';
import { useAdmin } from '@/components/admin/store';
import { Badge, Button, Callout, CopyField, EmptyState, Field, Input, NameCell, PageHeader, SearchInput, SegmentedControl, TableCard, TBody, Td, Th, THead, Tr, Card, initials } from '@/components/ui';
import { op } from '@/lib/api/client';
import { maskPhone } from '@/lib/admin/model';

type Filter = 'all' | 'active' | 'invited';

export default function Members() {
  const { state, dispatch, api } = useAdmin();
  const auth = useAuth();
  const manage = auth.can('members.manage');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [inviting, setInviting] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  // Connected mode: the bot cannot message strangers, so the admin sends the invite from their own WhatsApp.
  const [botNumber, setBotNumber] = useState<string | null>(null);
  const [tgBot, setTgBot] = useState<string | null>(null);
  const [shareFor, setShareFor] = useState<{ name: string; phone: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [disconnecting, setDisconnecting] = useState<'whatsapp' | 'telegram' | null>(null);
  const wa = !!state.group.whatsappConnected;
  const tg = !!state.group.telegramConnected;
  const disconnect = async (channel: 'whatsapp' | 'telegram') => {
    if (!api) return;
    const app = channel === 'telegram' ? 'Telegram' : 'WhatsApp';
    if (!window.confirm(`Disconnect this circle from its ${app} group? The bot stops listening there. You can connect a group again with /connect.`)) return;
    setDisconnecting(channel);
    try { await op('DisconnectWhatsapp', { group: state.group.id, channel }); await api.refresh(); } catch { /* the page keeps showing it as connected */ } finally { setDisconnecting(null); }
  };
  useEffect(() => {
    if (!api) return;
    op<{ WhatsappBotNumber: string | null }>('WhatsappBotNumber').then((r) => setBotNumber(r.WhatsappBotNumber)).catch(() => undefined);
    op<{ TelegramBotUsername: string | null }>('TelegramBotUsername').then((r) => setTgBot(r.TelegramBotUsername)).catch(() => undefined);
  }, [api]);
  const code = state.group.inviteCode;
  const joinLink = botNumber && code ? `https://wa.me/${botNumber}?text=${encodeURIComponent(`JOIN ${code}`)}` : null;
  const tgLink = tgBot && code ? `https://t.me/${tgBot}?start=JOIN_${code}` : null;
  const inviteText = (who?: string) => `${who ? `Hi ${who.split(' ')[0]}, ` : ''}I would like you to join our savings circle “${state.group.name}” on Fisusu. Tap this link and press send, and I will approve you: ${joinLink}${tgLink ? `\n\nPrefer Telegram? Use this one instead: ${tgLink}` : ''}`;
  const phoneOk = /^\+?[0-9]{8,15}$/.test(phone.replace(/[\s\-()]/g, ''));
  const active = state.members.filter((m) => m.status === 'active').length;
  const rows = [...state.members]
    .sort((a, b) => a.order - b.order)
    .filter((m) => (filter === 'all' ? true : filter === 'active' ? m.status === 'active' : m.status === 'invited'))
    .filter((m) => !query || m.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <>
      <PageHeader title="Members" subtitle={`${active} active · ${state.members.length - active} invited`}>
        <Button variant="primary" disabled={!manage} onClick={() => setInviting((v) => !v)}>Invite a member</Button>
      </PageHeader>

      {inviting ? (
        <Card className="mb-6">
          <h2 className="type-h3">Invite a member</h2>
          <form
            className="mt-4 grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim().length < 2 || !phoneOk) return;
              dispatch({ type: 'addMember', name, phone });
              if (api) { setShareFor({ name: name.trim(), phone: phone.replace(/\D/g, '') }); setCopied(false); }
              setName('');
              setPhone('');
              setInviting(false);
            }}
          >
            <Field label="Name" htmlFor="m-name"><Input id="m-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></Field>
            <Field label="WhatsApp number" htmlFor="m-phone" hint={phone && !phoneOk ? 'Enter the number with its country code.' : undefined}>
              <Input id="m-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+234 801 234 5678" autoComplete="off" />
            </Field>
            <Button type="submit" variant="primary" disabled={!manage || name.trim().length < 2 || !phoneOk}>Send invite</Button>
          </form>
          <p className="type-small mt-3">They are only added once they say yes. Nobody is messaged about money before that.</p>
        </Card>
      ) : null}

      {api && shareFor ? (
        <Card className="mb-6">
          <h2 className="type-h3">Now send {shareFor.name.split(' ')[0]} the invite</h2>
          <p className="type-desc mt-1">Fisusu does not message people first, so the invite goes from your own WhatsApp. They tap the link, press send, and appear here for your approval.</p>
          {joinLink ? (
            <>
              <p className="type-cell mt-3 rounded-lg border border-line bg-canvas p-3">{inviteText(shareFor.name)}</p>
              <div className="mt-3 flex flex-wrap gap-3">
                <Button variant="primary" href={`https://wa.me/${shareFor.phone}?text=${encodeURIComponent(inviteText(shareFor.name))}`}>Open WhatsApp to send</Button>
                <Button onClick={() => { void navigator.clipboard?.writeText(inviteText(shareFor.name)).then(() => setCopied(true)).catch(() => undefined); }}>{copied ? 'Copied' : 'Copy message'}</Button>
                <Button onClick={() => setShareFor(null)}>Done</Button>
              </div>
            </>
          ) : <p className="type-desc mt-3">The invite link is not ready yet. Try again in a moment.</p>}
        </Card>
      ) : null}

      {api && joinLink ? (
        <div className="mb-6">
          <CopyField icon={<Link2 className="size-4" strokeWidth={1.5} />} label="Invite link for anyone (WhatsApp)" value={joinLink} />
          {tgLink ? <div className="mt-3"><CopyField icon={<Link2 className="size-4" strokeWidth={1.5} />} label="Invite link for anyone (Telegram)" value={tgLink} /></div> : null}
          <p className="type-small mt-2">Anyone who taps it and sends the message asks to join. You still approve each person.</p>
        </div>
      ) : null}

      <TableCard
        minWidth={820}
        caption="Members of this circle"
        toolbar={
          <>
            <SegmentedControl<Filter> label="Show members" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'invited', label: 'Invited' }]} />
            <SearchInput label="Search members" placeholder="Search members" value={query} onChange={setQuery} />
          </>
        }
      >
        <THead>
          <Tr>
            <Th>Member</Th>
            <Th>WhatsApp</Th>
            <Th>Status</Th>
            <Th>Bank</Th>
            <Th>Turn</Th>
            <Th className="text-right">Actions</Th>
          </Tr>
        </THead>
        <TBody>
          {rows.map((m) => (
            <Tr key={m.id}>
              <Td rowHeader><Link href={`/admin/member?id=${encodeURIComponent(m.id)}`} className="block rounded-md hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400"><NameCell tile={initials(m.name)} name={m.name} tag={m.city !== '—' ? m.city : undefined} /></Link></Td>
              <Td className="tabular-nums">{m.phone ? maskPhone(m.phone) : '—'}</Td>
              <Td>
                {m.status === 'active' ? <Badge variant="on">{api ? 'Joined' : 'On WhatsApp'}</Badge> : api && m.apiStatus === 'pending_approval' ? <Badge variant="action">Needs your approval</Badge> : api && m.apiStatus === 'pending_rules' ? <Badge variant="action">Reading the rules</Badge> : <Badge variant="off">{api ? 'Invited' : 'Waiting for YES'}</Badge>}
              </Td>
              <Td>{m.invitation ? <span className="text-ink-subtle">–</span> : m.bankVerified ? <Check aria-label="Bank added" className="size-4 text-brand-ink" strokeWidth={1.5} /> : <Minus aria-label="Bank not added" className="size-4 text-ink-subtle" strokeWidth={1.5} />}</Td>
              <Td className="tabular-nums">{m.invitation ? '–' : m.order}</Td>
              <Td className="text-right">
                <Button href={`/admin/member?id=${encodeURIComponent(m.id)}`} className="mr-2">View</Button>
                {api && m.apiStatus === 'pending_approval' && manage ? <Button disabled={api.busy} onClick={() => dispatch({ type: 'approveMember', memberId: m.id })}>Approve</Button> : null}
                {!api && m.status === 'invited' ? <Button disabled={!manage} onClick={() => dispatch({ type: 'resendInvite', memberId: m.id })}>Resend invite</Button> : null}
              </Td>
            </Tr>
          ))}
        </TBody>
      </TableCard>
      {rows.length === 0 ? <div className="mt-4"><EmptyState small title="No members match." /></div> : null}

      <Callout className="mt-6" title="Group chats">
        <p>Connect the group your circle already uses, on WhatsApp, Telegram or both. Nothing changes for your members until they choose to join.</p>
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          <div>
            <p className="flex items-center gap-2 font-medium text-ink-strong">WhatsApp {wa ? <Badge variant="on">Connected</Badge> : <Badge variant="off">Not connected</Badge>}</p>
            {wa ? (
              <>
                <p className="mt-2">Members reply <span className="type-code rounded-xs bg-surface px-1.5 py-0.5">YES</span> in the group to ask to join.</p>
                {api && manage ? <div className="mt-3"><Button disabled={!!disconnecting} onClick={() => void disconnect('whatsapp')}>{disconnecting === 'whatsapp' ? 'Disconnecting…' : 'Disconnect'}</Button></div> : null}
              </>
            ) : (
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                <li>Add the Fisusu number{botNumber ? <> (<span className="tabular-nums">+{botNumber}</span>)</> : ''} to your WhatsApp group.</li>
                <li>From the phone number on your Fisusu account, send this in the group:{' '}<span className="type-code rounded-xs bg-surface px-1.5 py-0.5">/connect {code ?? 'YOUR-CODE'}</span></li>
                <li>You must be an admin of the WhatsApp group. The bot replies “Connected”.</li>
              </ol>
            )}
          </div>
          {tgBot || tg ? (
            <div>
              <p className="flex items-center gap-2 font-medium text-ink-strong">Telegram {tg ? <Badge variant="on">Connected</Badge> : <Badge variant="off">Not connected</Badge>}</p>
              {tg ? (
                <>
                  <p className="mt-2">Members tap <strong>Join this circle</strong> in the group, press Start, and share their number once.</p>
                  {api && manage ? <div className="mt-3"><Button disabled={!!disconnecting} onClick={() => void disconnect('telegram')}>{disconnecting === 'telegram' ? 'Disconnecting…' : 'Disconnect'}</Button></div> : null}
                </>
              ) : (
                <ol className="mt-2 list-decimal space-y-1 pl-5">
                  <li>Open <a className="text-brand-ink underline underline-offset-2" href={`https://t.me/${tgBot}`} target="_blank" rel="noopener noreferrer">@{tgBot}</a>, press Start, and share your number (once).</li>
                  <li>Add @{tgBot} to your Telegram group.</li>
                  <li>Send this in the group:{' '}<span className="type-code rounded-xs bg-surface px-1.5 py-0.5">/connect {code ?? 'YOUR-CODE'}</span>. You must be an admin of the group.</li>
                </ol>
              )}
            </div>
          ) : null}
        </div>
        {wa || tg ? (
          <>
            <p className="mt-5 font-medium text-ink-strong">What happens next</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>People who ask to join appear in the list above. Press <strong>Approve</strong> for each person you know.</li>
              <li>Each person then sends the bot <span className="type-code rounded-xs bg-surface px-1.5 py-0.5">RULES</span> and <span className="type-code rounded-xs bg-surface px-1.5 py-0.5">AGREE</span> in a private chat, and <span className="type-code rounded-xs bg-surface px-1.5 py-0.5">BANK</span> to add where they want to be paid.</li>
              <li>When at least {state.group.minMembers ?? 3} people have agreed, start the circle from Overview.</li>
            </ol>
            <p className="type-small mt-3">You only ever see that a bank account was added, never the number.</p>
          </>
        ) : (
          <p className="type-small mt-4">No group? Skip this and share an invite link above instead. People can join one by one.</p>
        )}
      </Callout>
    </>
  );
}
