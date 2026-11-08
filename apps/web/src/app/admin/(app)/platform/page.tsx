'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAdmin } from '@/components/admin/store';
import { Badge, Button, Callout, Card, EmptyState, NameCell, PageHeader, SearchInput, SegmentedControl, StatGrid, TableCard, TBody, Td, Th, THead, Tr, initials } from '@/components/ui';
import { formatMoney } from '@/lib/circle';
import { op } from '@/lib/api/client';

interface Status {
  reachable: boolean; whatsapp: string; number_hint: string | null; bot: string | null; paused: boolean; restricted_until: string | null;
  queued: number; failed: number; skipped: number; sent_last_hour: number; sent_last_day: number; groups: number; people: number;
  alerts: { at: string; text: string }[];
}

const LABEL: Record<string, string> = {
  WORKING: 'Connected', SCAN_QR_CODE: 'Waiting for a scan', STARTING: 'Starting', STOPPED: 'Stopped', FAILED: 'Failed', NOT_CREATED: 'Not set up', UNREACHABLE: 'Cannot reach WhatsApp',
};

function StateBadge({ status }: { status: string }) {
  const text = LABEL[status] ?? status;
  if (status === 'WORKING') return <Badge variant="on">{text}</Badge>;
  if (status === 'SCAN_QR_CODE' || status === 'STARTING') return <Badge variant="action">{text}</Badge>;
  return <Badge variant="warn">{text}</Badge>;
}

interface CircleRow {
  id: string; name: string; status: string; currency: string; contribution_amount: number; frequency: string; members: number; waiting: number;
  max_members: number; current_cycle: number; total_cycles: number; whatsapp_connected: boolean; admin_name: string | null; created_at: string;
}
interface Circles { total: number; active: number; whatsapp: number; accounts: number; circles: CircleRow[] }

const CIRCLE_STATUS: Record<string, [string, 'on' | 'action' | 'off' | 'warn']> = {
  draft: ['Setting up', 'off'], forming: ['Setting up', 'off'], ready: ['Ready', 'action'], active: ['Running', 'on'], paused: ['Paused', 'warn'], completed: ['Finished', 'off'], cancelled: ['Cancelled', 'warn'],
};
const FREQ: Record<string, string> = { weekly: 'weekly', biweekly: 'every 2 weeks', monthly: 'monthly', custom: 'custom' };

/** Every circle on the platform. Names and counts only: no phone numbers, emails or bank details. */
function CirclesTab() {
  const [data, setData] = useState<Circles | null>(null);
  const [search, setSearch] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let off = false;
    const t = setTimeout(() => {
      op<{ PlatformCircles: Circles }>('PlatformCircles', { search: search.trim() || null })
        .then((r) => { if (!off) { setData(r.PlatformCircles); setFailed(false); } })
        .catch(() => { if (!off) setFailed(true); });
    }, search ? 300 : 0);
    return () => { off = true; clearTimeout(t); };
  }, [search]);

  if (failed) return <Callout title="Could not load the circles">Try again in a moment.</Callout>;
  if (!data) return <p className="type-desc" role="status">Loading circles…</p>;
  return (
    <>
      <StatGrid
        hero={{ label: 'Circles on the platform', value: String(data.total), hint: `${data.active} running` }}
        cells={[
          { label: 'Running', value: String(data.active) },
          { label: 'With WhatsApp connected', value: String(data.whatsapp) },
          { label: 'Accounts', value: String(data.accounts) },
        ]}
      />
      <div className="mt-6">
        <TableCard
          minWidth={900}
          caption="All circles"
          toolbar={<><span className="type-desc">{data.circles.length} shown</span><SearchInput label="Search circles" placeholder="Search by circle name" value={search} onChange={setSearch} /></>}
        >
          <THead>
            <Tr><Th>Circle</Th><Th>Admin</Th><Th>Status</Th><Th>People</Th><Th>Round</Th><Th>Contribution</Th><Th>WhatsApp</Th><Th>Created</Th></Tr>
          </THead>
          <TBody>
            {data.circles.map((c) => {
              const [label, variant] = CIRCLE_STATUS[c.status] ?? [c.status, 'off' as const];
              return (
                <Tr key={c.id}>
                  <Td rowHeader><NameCell tile={initials(c.name)} name={c.name} /></Td>
                  <Td>{c.admin_name ?? '—'}</Td>
                  <Td><Badge variant={variant}>{label}</Badge></Td>
                  <Td className="tabular-nums">{c.members} of {c.max_members}{c.waiting ? <span className="type-small"> · {c.waiting} waiting</span> : null}</Td>
                  <Td className="tabular-nums">{c.status === 'active' ? `${c.current_cycle} of ${c.total_cycles}` : '—'}</Td>
                  <Td className="tabular-nums">{formatMoney(BigInt(Math.round(c.contribution_amount)), c.currency === 'USD' ? 'USD' : 'NGN')} <span className="type-small">{FREQ[c.frequency] ?? c.frequency}</span></Td>
                  <Td>{c.whatsapp_connected ? <Badge variant="on">Connected</Badge> : <span className="text-ink-subtle">–</span>}</Td>
                  <Td className="tabular-nums">{new Date(c.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</Td>
                </Tr>
              );
            })}
          </TBody>
        </TableCard>
        {data.circles.length === 0 ? <div className="mt-4"><EmptyState small title={search ? 'No circle matches that name.' : 'No circles yet.'} /></div> : null}
      </div>
    </>
  );
}

export default function Platform() {
  const { api } = useAdmin();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [confirmRepair, setConfirmRepair] = useState(false);
  const [tab, setTab] = useState<'bot' | 'circles'>('bot');
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const r = await op<{ PlatformBotStatus: Status }>('PlatformBotStatus');
      if (alive.current) setStatus(r.PlatformBotStatus);
      return r.PlatformBotStatus;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    if (!api) return;
    op<{ PlatformAccess: boolean }>('PlatformAccess').then((r) => { if (alive.current) setAllowed(r.PlatformAccess === true); }).catch(() => setAllowed(false));
    return () => { alive.current = false; };
  }, [api]);

  // Look again every 5 seconds, and fetch a fresh QR code every 15 while WhatsApp waits for a scan (they expire quickly).
  useEffect(() => {
    if (!allowed) return;
    void refresh();
    const t = setInterval(() => void refresh(), 5000);
    return () => clearInterval(t);
  }, [allowed, refresh]);
  const scanning = status?.whatsapp === 'SCAN_QR_CODE';
  useEffect(() => {
    if (!allowed || !scanning) { setQr(null); return; }
    let off = false;
    const get = () => op<{ PlatformBotQr: { image: string | null } }>('PlatformBotQr').then((r) => { if (!off) setQr(r.PlatformBotQr.image); }).catch(() => undefined);
    void get();
    const t = setInterval(get, 15000);
    return () => { off = true; clearInterval(t); };
  }, [allowed, scanning]);

  const act = async (action: string, done: string) => {
    setBusy(true); setNote('');
    try {
      const r = await op<{ PlatformBotAction: { ok: boolean; reason: string | null } }>('PlatformBotAction', { action });
      setNote(r.PlatformBotAction.ok ? done : `That did not work: ${r.PlatformBotAction.reason ?? 'no reason given'}`);
      await refresh();
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  };

  if (!api) return <EmptyState title="The platform admin needs your real account." description="You are looking at demo data." />;
  if (allowed === null) return <p className="type-desc" role="status">Loading…</p>;
  if (!allowed) return <EmptyState title="This page is for the platform owner." />;

  const s = status;
  return (
    <>
      <PageHeader title="Platform" subtitle={tab === 'bot' ? 'The WhatsApp bot and the number it runs on' : 'Every circle on Fisusu'}>
        {s && tab === 'bot' ? <StateBadge status={s.whatsapp} /> : null}
      </PageHeader>
      <div className="mb-6">
        <SegmentedControl<'bot' | 'circles'> label="Platform section" value={tab} onChange={setTab} options={[{ value: 'bot', label: 'WhatsApp bot' }, { value: 'circles', label: 'Circles' }]} />
      </div>
      {tab === 'circles' ? <CirclesTab /> : null}
      {tab === 'bot' ? (
        <>

      {s && !s.reachable ? <div className="mb-6"><Callout title="The bot is not answering">The Fisusu API could not reach the bot. Check that the bot container is running on the server.</Callout></div> : null}
      {s?.restricted_until ? <div className="mb-6"><Callout title="WhatsApp is limiting messages to new contacts">Private reminders are paused until {new Date(s.restricted_until).toLocaleString()}. Replies to people who write to the bot still go out.</Callout></div> : null}

      {s ? (
        <StatGrid
          hero={{ label: 'Messages sent, last 24 hours', value: String(s.sent_last_day), hint: `${s.sent_last_hour} in the last hour` }}
          cells={[
            { label: 'Waiting to send', value: String(s.queued), info: 'Queued messages, including ones held back by rate limits' },
            { label: 'Connected groups', value: String(s.groups) },
            { label: 'People the bot knows', value: String(s.people) },
            { label: 'Failed or skipped, 24h', value: `${s.failed} / ${s.skipped}` },
          ]}
        />
      ) : <p className="type-desc" role="status">Loading status…</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-2 lg:items-start">
        <Card>
          <h2 className="type-h3">The number</h2>
          <dl className="mt-3 divide-y divide-line">
            <div className="flex justify-between gap-4 py-3"><dt className="type-desc">WhatsApp</dt><dd className="type-cell font-medium text-ink-strong">{s ? (LABEL[s.whatsapp] ?? s.whatsapp) : '—'}</dd></div>
            <div className="flex justify-between gap-4 py-3"><dt className="type-desc">Paired phone</dt><dd className="type-cell font-medium tabular-nums text-ink-strong">{s?.number_hint ?? 'None'}</dd></div>
            <div className="flex justify-between gap-4 py-3"><dt className="type-desc">Sending</dt><dd className="type-cell font-medium text-ink-strong">{s ? (s.paused ? 'Paused by you' : 'On') : '—'}</dd></div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-3">
            {s?.paused ? <Button disabled={busy} onClick={() => void act('resume', 'Sending is on again.')}>Resume sending</Button> : <Button disabled={busy || !s} onClick={() => void act('pause', 'Sending is paused. Nothing goes out until you resume.')}>Pause sending</Button>}
            <Button disabled={busy || !s} onClick={() => void act('restart', 'Restarting the WhatsApp session.')}>Restart session</Button>
            {s && (s.whatsapp === 'STOPPED' || s.whatsapp === 'NOT_CREATED' || s.whatsapp === 'FAILED') ? <Button variant="primary" disabled={busy} onClick={() => void act('start', 'Starting the WhatsApp session.')}>Start session</Button> : null}
          </div>
          {note ? <p className="type-desc mt-3" role="status">{note}</p> : null}
        </Card>

        <Card>
          <h2 className="type-h3">Pair a phone</h2>
          {scanning ? (
            <>
              <p className="type-desc mt-1">On the phone for this number, open WhatsApp, then Settings, Linked devices, Link a device, and scan this code. It refreshes by itself.</p>
              <div className="mt-4 grid place-items-center rounded-lg border border-line bg-white p-4">
                {qr ? <img alt="WhatsApp pairing code" width={260} height={260} src={`data:image/png;base64,${qr}`} /> : <p className="type-desc !text-black" role="status">Getting a new code…</p>}
              </div>
            </>
          ) : confirmRepair ? (
            <>
              <p className="type-desc mt-1">This signs the bot out of WhatsApp. Until you scan the new code, the bot cannot send or receive anything. Do it when you are holding the phone.</p>
              <div className="mt-4 flex gap-3">
                <Button variant="primary" disabled={busy} onClick={() => { setConfirmRepair(false); void act('logout', 'Signed out. Scan the new code that appears.'); }}>Sign out and show a new code</Button>
                <Button onClick={() => setConfirmRepair(false)}>Cancel</Button>
              </div>
            </>
          ) : (
            <>
              <p className="type-desc mt-1">Use this to move the bot to a different phone number, or if WhatsApp has unlinked it. You will scan a code on the phone.</p>
              <div className="mt-4"><Button disabled={busy || !s} onClick={() => setConfirmRepair(true)}>Re-pair this number…</Button></div>
            </>
          )}
        </Card>
      </div>

      <Card className="mt-6">
        <h2 className="type-h3">Recent alerts</h2>
        {s && s.alerts.length ? (
          <ul className="mt-3 divide-y divide-line">
            {s.alerts.map((a, i) => (
              <li key={i} className="flex flex-wrap gap-x-4 gap-y-1 py-3">
                <span className="type-small tabular-nums">{new Date(a.at).toLocaleString()}</span>
                <span className="type-cell min-w-0 flex-1 break-words">{a.text.replace(/^ALERT\s*/, '')}</span>
              </li>
            ))}
          </ul>
        ) : <p className="type-desc mt-2">No alerts since the bot last started.</p>}
      </Card>
        </>
      ) : null}
    </>
  );
}
