'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAdmin } from '@/components/admin/store';
import { Badge, Button, Callout, Card, EmptyState, Field, Input, NameCell, PageHeader, SearchInput, SegmentedControl, StatGrid, Switch, TableCard, TBody, Td, Th, THead, Tr, initials } from '@/components/ui';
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

type Tab = 'health' | 'bot' | 'channels' | 'circles' | 'accounts' | 'activity' | 'switches';
const SUBTITLE: Record<Tab, string> = { health: 'Is everything working?', bot: 'The WhatsApp bot and the number it runs on', circles: 'Every circle on Fisusu', accounts: 'Everyone with a Fisusu account', activity: 'Who did what, and when', switches: 'Turn parts of Fisusu on or off', channels: 'The apps members can reach Fisusu on' };

interface CircleRow {
  id: string; name: string; status: string; currency: string; contribution_amount: number; frequency: string; members: number; waiting: number;
  max_members: number; current_cycle: number; total_cycles: number; whatsapp_connected: boolean; telegram_connected: boolean; admin_name: string | null; created_at: string;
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
            <Tr><Th>Circle</Th><Th>Admin</Th><Th>Status</Th><Th>People</Th><Th>Round</Th><Th>Contribution</Th><Th>Group chats</Th><Th>Created</Th></Tr>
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
                  <Td>{c.whatsapp_connected || c.telegram_connected ? <span className="flex flex-wrap gap-1">{c.whatsapp_connected ? <Badge variant="on">WhatsApp</Badge> : null}{c.telegram_connected ? <Badge variant="on">Telegram</Badge> : null}</span> : <span className="text-ink-subtle">–</span>}</Td>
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

interface Check { name: string; status: 'ok' | 'warn' | 'down'; detail: string; ms: number | null }
interface HealthData { overall: 'ok' | 'warn' | 'down'; checked_at: string; checks: Check[] }

/** Is each part working? Looks again every 10 seconds. */
interface Channels { whatsapp_number_hint: string | null; telegram_configured: boolean; telegram_username: string | null; telegram_set_at: string | null; telegram_enabled: boolean; bank_lookup_configured?: boolean; bank_lookup_set_at?: string | null }

/** WhatsApp and Telegram. The Telegram bot's token is typed here once, checked with Telegram, stored encrypted, and never shown again. */
function ChannelsTab() {
  const [c, setC] = useState<Channels | null>(null);
  const [failed, setFailed] = useState(false);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [replacing, setReplacing] = useState(false);
  useEffect(() => { op<{ PlatformChannels: Channels }>('PlatformChannels').then((r) => setC(r.PlatformChannels)).catch(() => setFailed(true)); }, []);

  const save = async () => {
    setBusy(true); setNote(null);
    try {
      const r = await op<{ SetTelegramToken: Channels }>('SetTelegramToken', { token: token.trim() });
      setC((old) => ({ ...(old as Channels), ...r.SetTelegramToken }));
      setToken(''); setReplacing(false);
      setNote({ ok: true, text: `Connected as @${r.SetTelegramToken.telegram_username}. The bot starts listening within a minute.` });
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : 'That did not work.' });
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!window.confirm('Remove the Telegram bot? It stops answering on Telegram within a minute. Members and their records are not affected.')) return;
    setBusy(true); setNote(null);
    try {
      const r = await op<{ RemoveTelegramToken: Channels }>('RemoveTelegramToken');
      setC((old) => ({ ...(old as Channels), ...r.RemoveTelegramToken }));
      setNote({ ok: true, text: 'Removed.' });
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : 'That did not work.' });
    } finally {
      setBusy(false);
    }
  };

  if (failed) return <Callout title="Could not load the channels">Try again in a moment.</Callout>;
  if (!c) return <p className="type-desc" role="status">Loading…</p>;
  const form = (
    <form className="mt-4 grid gap-3 md:grid-cols-[1fr_auto] md:items-end" onSubmit={(e) => { e.preventDefault(); if (token.trim().length > 20 && !busy) void save(); }}>
      <Field label="Bot token from @BotFather" htmlFor="tg-token" hint="It looks like 123456789:AA… It is checked with Telegram, stored encrypted, and never shown again.">
        <Input id="tg-token" type="password" autoComplete="off" spellCheck={false} value={token} onChange={(e) => setToken(e.target.value)} placeholder="123456789:AA…" />
      </Field>
      <Button type="submit" variant="primary" disabled={busy || token.trim().length <= 20}>{busy ? 'Checking…' : 'Save'}</Button>
    </form>
  );
  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      <Card>
        <div className="flex items-center justify-between gap-3">
          <h2 className="type-h3">Telegram</h2>
          {c.telegram_configured ? (c.telegram_enabled ? <Badge variant="on">On</Badge> : <Badge variant="warn">Switched off</Badge>) : <Badge variant="off">Not set up</Badge>}
        </div>
        {c.telegram_configured ? (
          <>
            <p className="type-desc mt-2">Answering as <a className="font-medium text-brand-ink underline underline-offset-2" href={`https://t.me/${c.telegram_username}`} target="_blank" rel="noopener noreferrer">@{c.telegram_username}</a>{c.telegram_set_at ? `, set up ${new Date(c.telegram_set_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : ''}.{c.telegram_enabled ? '' : ' It is switched off under Switches, so it is not listening.'}</p>
            {replacing ? form : (
              <div className="mt-4 flex flex-wrap gap-3">
                <Button disabled={busy} onClick={() => setReplacing(true)}>Replace the token</Button>
                <Button disabled={busy} onClick={() => void remove()}>Remove</Button>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="type-desc mt-2">Let members use Fisusu on Telegram as well, with buttons to tap. It is free and official.</p>
            <ol className="type-desc mt-3 list-decimal space-y-1 pl-5">
              <li>In Telegram, open a chat with <strong>@BotFather</strong> and send <span className="type-code rounded-xs bg-surface px-1.5 py-0.5">/newbot</span>.</li>
              <li>Give it a name (Fisusu) and a username ending in “bot”.</li>
              <li>Copy the token it gives you and paste it here.</li>
            </ol>
            {form}
          </>
        )}
        {note ? <p role="status" className={note.ok ? 'type-desc mt-3 !text-brand-ink' : 'type-desc mt-3 !text-test-fg'}>{note.text}</p> : null}
      </Card>
      <Card>
        <div className="flex items-center justify-between gap-3">
          <h2 className="type-h3">WhatsApp</h2>
          {c.whatsapp_number_hint ? <Badge variant="on">On</Badge> : <Badge variant="off">No number</Badge>}
        </div>
        <p className="type-desc mt-2">{c.whatsapp_number_hint ? `Running on the number ending ${c.whatsapp_number_hint.replace('…', '')}.` : 'No number is set yet.'} Pairing, pausing and restarting are under the WhatsApp bot tab.</p>
        <p className="type-small mt-3">A member can use either app, or both: Fisusu answers in whichever one they wrote from.</p>
      </Card>
      <BankLookupCard c={c} onChange={(patch) => setC((old) => ({ ...(old as Channels), ...patch }))} />
    </div>
  );
}

/** The Paystack key that lets the bot name the bank and the account holder from an account number. Typed here once, never shown again. */
function BankLookupCard({ c, onChange }: { c: Channels; onChange: (patch: Partial<Channels>) => void }) {
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const run = async (name: 'SetBankLookupKey' | 'RemoveBankLookupKey', vars?: Record<string, unknown>) => {
    setBusy(true); setNote(null);
    try {
      const r = await op<Record<string, Partial<Channels>>>(name, vars);
      onChange(r[name]!);
      setKey(''); setReplacing(false);
      setNote({ ok: true, text: name === 'SetBankLookupKey' ? 'Saved. The bot uses it from the next BANK message.' : 'Removed. The bot goes back to asking for the bank and the name.' });
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : 'That did not work.' });
    } finally {
      setBusy(false);
    }
  };
  const form = (
    <form className="mt-4 grid gap-3 md:grid-cols-[1fr_auto] md:items-end" onSubmit={(e) => { e.preventDefault(); if (key.trim().length > 20 && !busy) void run('SetBankLookupKey', { key: key.trim() }); }}>
      <Field label="Paystack live secret key" htmlFor="ps-key" hint="It starts with sk_live_. It is checked with Paystack, stored encrypted, and never shown again.">
        <Input id="ps-key" type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} placeholder="sk_live_…" />
      </Field>
      <Button type="submit" variant="primary" disabled={busy || key.trim().length <= 20}>{busy ? 'Checking…' : 'Save'}</Button>
    </form>
  );
  return (
    <Card className="lg:col-span-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="type-h3">Bank account lookup</h2>
        {c.bank_lookup_configured ? <Badge variant="on">On</Badge> : <Badge variant="off">Not set up</Badge>}
      </div>
      <p className="type-desc mt-2">
        When a member sends BANK and their account number, the bot asks Paystack whose account it is and replies with the bank and the name on it. The member only answers YES. Without it, the bot asks them to choose the bank and type the name.
        {c.bank_lookup_configured && c.bank_lookup_set_at ? ` Set up ${new Date(c.bank_lookup_set_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}.` : ''}
      </p>
      {c.bank_lookup_configured && !replacing ? (
        <div className="mt-4 flex flex-wrap gap-3">
          <Button disabled={busy} onClick={() => setReplacing(true)}>Replace the key</Button>
          <Button disabled={busy} onClick={() => { if (window.confirm('Remove the Paystack key? The bot goes back to asking members for their bank and account name.')) void run('RemoveBankLookupKey'); }}>Remove</Button>
        </div>
      ) : (
        <>
          {c.bank_lookup_configured ? null : (
            <ol className="type-desc mt-3 list-decimal space-y-1 pl-5">
              <li>Sign in to your Paystack dashboard and open <strong>Settings</strong>, then <strong>API Keys &amp; Webhooks</strong>.</li>
              <li>Make sure the dashboard is in <strong>Live</strong> mode, then copy the <strong>Live Secret Key</strong>.</li>
              <li>Paste it here and press Save. Never send it in a chat or an email.</li>
            </ol>
          )}
          {form}
        </>
      )}
      <p className="type-small mt-3">Fisusu uses this key only to read the name on an account. It never moves money. Only people already in a circle can look an account up, a few times an hour, and each lookup is in Activity with the last four digits only.</p>
      {note ? <p role="status" className={note.ok ? 'type-desc mt-3 !text-brand-ink' : 'type-desc mt-3 !text-test-fg'}>{note.text}</p> : null}
    </Card>
  );
}

interface Sw { key: string; label: string; description: string; enabled: boolean; reason: string | null; changed_at: string | null; changed_by: string | null }

/** The owner's on/off switches. They act on the server, within seconds, and only stop new things starting. */
function SwitchesTab() {
  const [list, setList] = useState<Sw[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const load = useCallback(() => op<{ PlatformSwitches: Sw[] }>('PlatformSwitches').then((r) => { setList(r.PlatformSwitches); setFailed(false); }).catch(() => setFailed(true)), []);
  useEffect(() => { void load(); }, [load]);

  const set = async (key: string, enabled: boolean, why?: string) => {
    setBusy(true); setNote('');
    try {
      await op('SetPlatformSwitch', { key, enabled, reason: why ?? null });
      setAsking(null); setReason('');
      await load();
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  };

  if (failed && !list) return <Callout title="Could not load the switches">Try again in a moment.</Callout>;
  if (!list) return <p className="type-desc" role="status">Loading…</p>;
  const off = list.filter((x) => !x.enabled).length;
  return (
    <>
      <Callout title="How switches work">
        A switch only stops <em>new</em> things from starting. Circles that are running, groups already connected and people already signed up are never cut off. It takes effect for everyone within about 30 seconds, and every change is recorded in Activity. Turning one off asks for a reason, so you remember why later.
      </Callout>
      {off ? <p className="type-desc mt-4" role="status">{off} {off === 1 ? 'switch is' : 'switches are'} off right now.</p> : null}
      <Card className="mt-6 !p-0">
        <ul className="divide-y divide-line">
          {list.map((x) => (
            <li key={x.key} className="px-6 py-5">
              <div className="flex items-start gap-4">
                <div className="min-w-0 flex-1">
                  <p className="type-cell font-medium text-ink-strong">{x.label} {x.enabled ? <Badge variant="on">On</Badge> : <Badge variant="warn">Off</Badge>}</p>
                  <p className="type-desc mt-1">{x.description}</p>
                  {!x.enabled ? <p className="type-small mt-2">Off{x.changed_by ? ` since ${new Date(x.changed_at ?? '').toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} by ${x.changed_by}` : ''}{x.reason ? `: “${x.reason}”` : ''}</p> : null}
                </div>
                <Switch label={x.label} checked={x.enabled} disabled={busy} onChange={(v) => { if (v) void set(x.key, true); else { setAsking(x.key); setReason(''); setNote(''); } }} />
              </div>
              {asking === x.key ? (
                <form className="mt-4 grid gap-3 md:grid-cols-[1fr_auto_auto] md:items-end" onSubmit={(e) => { e.preventDefault(); if (reason.trim().length >= 3) void set(x.key, false, reason.trim()); }}>
                  <Field label="Why are you turning it off?" htmlFor={`sw-${x.key}`}><Input id={`sw-${x.key}`} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} autoFocus placeholder="For example: too many fake sign-ups" /></Field>
                  <Button type="submit" variant="primary" disabled={busy || reason.trim().length < 3}>Turn off</Button>
                  <Button onClick={() => setAsking(null)}>Cancel</Button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      </Card>
      {note ? <p className="type-desc mt-4 !text-test-fg" role="alert">{note}</p> : null}
    </>
  );
}

interface AuditEntry { id: string; at: string; actor: string; action: string; summary: string; ip: string | null }
type Category = 'all' | 'platform' | 'account' | 'member' | 'group';
const CATEGORY_LABEL: Record<string, string> = { platform: 'Platform', account: 'Account', member: 'Member', group: 'Circle' };

/** The audit log: every sensitive action, newest first. It only ever grows: nothing here can be edited or deleted. */
function ActivityTab() {
  const [cat, setCat] = useState<Category>('all');
  const [data, setData] = useState<{ total: number; entries: AuditEntry[] } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let off = false;
    const get = () => op<{ PlatformAudit: { total: number; entries: AuditEntry[] } }>('PlatformAudit', { category: cat === 'all' ? null : cat })
      .then((r) => { if (!off) { setData(r.PlatformAudit); setFailed(false); } }).catch(() => { if (!off) setFailed(true); });
    void get();
    const t = setInterval(get, 15000);
    return () => { off = true; clearInterval(t); };
  }, [cat]);
  if (failed && !data) return <Callout title="Could not load the activity log">Try again in a moment.</Callout>;
  return (
    <>
      <Callout title="About this log">
        Every sign-in to this area, bot action, bank or phone change, circle start or cancellation, member removal and message to a member is recorded here, with who did it and from where. It never holds passwords, bank numbers or message text, and nothing in it can be edited or deleted.
      </Callout>
      <div className="mt-6">
        <TableCard
          minWidth={820}
          caption="Activity log"
          toolbar={
            <>
              <SegmentedControl<Category> label="Show" value={cat} onChange={setCat} options={[{ value: 'all', label: 'All' }, { value: 'platform', label: 'Platform' }, { value: 'account', label: 'Accounts' }, { value: 'member', label: 'Members' }, { value: 'group', label: 'Circles' }]} />
              <span className="type-desc">{data ? `${data.entries.length} of ${data.total}` : ''}</span>
            </>
          }
        >
          <THead>
            <Tr><Th>When</Th><Th>Who</Th><Th>Type</Th><Th>What happened</Th><Th>From</Th></Tr>
          </THead>
          <TBody>
            {(data?.entries ?? []).map((e) => (
              <Tr key={e.id}>
                <Td className="tabular-nums">{new Date(e.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Td>
                <Td>{e.actor}</Td>
                <Td><Badge variant={e.action.startsWith('platform.') ? 'action' : 'off'}>{CATEGORY_LABEL[e.action.split('.')[0] ?? ''] ?? 'Other'}</Badge></Td>
                <Td className="min-w-0">{e.summary}</Td>
                <Td className="type-small tabular-nums">{e.ip ?? '—'}</Td>
              </Tr>
            ))}
          </TBody>
        </TableCard>
        {data && data.entries.length === 0 ? <div className="mt-4"><EmptyState small title="Nothing recorded yet." /></div> : null}
        {!data ? <p className="type-desc mt-4" role="status">Loading…</p> : null}
      </div>
    </>
  );
}

function HealthTab() {
  const [h, setH] = useState<HealthData | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let off = false;
    const get = () => op<{ PlatformHealth: HealthData }>('PlatformHealth').then((r) => { if (!off) { setH(r.PlatformHealth); setFailed(false); } }).catch(() => { if (!off) setFailed(true); });
    void get();
    const t = setInterval(get, 10000);
    return () => { off = true; clearInterval(t); };
  }, []);
  if (failed && !h) return <Callout title="Could not run the checks">The API did not answer. If you can read this page, the website is up but the API may be down.</Callout>;
  if (!h) return <p className="type-desc" role="status">Running checks…</p>;
  const headline = h.overall === 'ok' ? 'Everything is working' : h.overall === 'warn' ? 'Something needs a look' : 'Something is down';
  return (
    <>
      <Card className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="type-stat-label">Overall</p>
            <p className="type-h2 mt-1">{headline}</p>
          </div>
          <Badge variant={h.overall === 'ok' ? 'on' : h.overall === 'warn' ? 'action' : 'warn'}>{h.overall === 'ok' ? 'Healthy' : h.overall === 'warn' ? 'Check' : 'Down'}</Badge>
        </div>
        <p className="type-small mt-2">Checked {new Date(h.checked_at).toLocaleTimeString()}. This page checks again every 10 seconds.</p>
      </Card>
      <Card className="!p-0">
        <ul className="divide-y divide-line">
          {h.checks.map((c) => (
            <li key={c.name} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-6 py-4">
              <span className="type-cell w-44 shrink-0 font-medium text-ink-strong">{c.name}</span>
              <span className="w-24 shrink-0">{c.status === 'ok' ? <Badge variant="on">Working</Badge> : c.status === 'warn' ? <Badge variant="action">Check</Badge> : <Badge variant="warn">Down</Badge>}</span>
              <span className="type-desc min-w-0 flex-1">{c.detail}</span>
              {c.ms !== null ? <span className="type-small tabular-nums">{c.ms} ms</span> : null}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

interface AccountRow { id: string; name: string; email_hint: string; phone_hint: string | null; circles: number; is_circle_admin: boolean; has_bank_account: boolean; is_active: boolean; created_at: string }
interface Accounts { total: number; active: number; admins: number; via_whatsapp: number; accounts: AccountRow[] }

/** People with an account. Email and phone are masked, and nothing about money is shown. */
function AccountsTab() {
  const [data, setData] = useState<Accounts | null>(null);
  const [search, setSearch] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let off = false;
    const t = setTimeout(() => {
      op<{ PlatformAccounts: Accounts }>('PlatformAccounts', { search: search.trim() || null })
        .then((r) => { if (!off) { setData(r.PlatformAccounts); setFailed(false); } })
        .catch(() => { if (!off) setFailed(true); });
    }, search ? 300 : 0);
    return () => { off = true; clearTimeout(t); };
  }, [search]);
  if (failed) return <Callout title="Could not load the accounts">Try again in a moment.</Callout>;
  if (!data) return <p className="type-desc" role="status">Loading accounts…</p>;
  return (
    <>
      <StatGrid
        hero={{ label: 'Accounts', value: String(data.total), hint: `${data.active} active` }}
        cells={[
          { label: 'Circle admins', value: String(data.admins) },
          { label: 'Joined through WhatsApp', value: String(data.via_whatsapp), info: 'Accounts the bot made when someone said YES or sent JOIN' },
          { label: 'Active', value: String(data.active) },
        ]}
      />
      <div className="mt-6">
        <TableCard
          minWidth={900}
          caption="All accounts"
          toolbar={<><span className="type-desc">{data.accounts.length} shown</span><SearchInput label="Search accounts" placeholder="Search by name or email" value={search} onChange={setSearch} /></>}
        >
          <THead>
            <Tr><Th>Person</Th><Th>Email</Th><Th>WhatsApp</Th><Th>Circles</Th><Th>Role</Th><Th>Bank</Th><Th>Joined</Th></Tr>
          </THead>
          <TBody>
            {data.accounts.map((a) => (
              <Tr key={a.id}>
                <Td rowHeader><NameCell tile={initials(a.name)} name={a.name} tag={a.is_active ? undefined : 'Deactivated'} /></Td>
                <Td>{a.email_hint}</Td>
                <Td className="tabular-nums">{a.phone_hint ?? '—'}</Td>
                <Td className="tabular-nums">{a.circles}</Td>
                <Td>{a.is_circle_admin ? <Badge variant="on">Admin</Badge> : <span className="text-ink-subtle">Member</span>}</Td>
                <Td>{a.has_bank_account ? 'Added' : <span className="text-ink-subtle">–</span>}</Td>
                <Td className="tabular-nums">{new Date(a.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</Td>
              </Tr>
            ))}
          </TBody>
        </TableCard>
        {data.accounts.length === 0 ? <div className="mt-4"><EmptyState small title={search ? 'Nobody matches that.' : 'No accounts yet.'} /></div> : null}
      </div>
    </>
  );
}

/** Link a phone with an 8-character code instead of scanning a QR code. */
function CodeLink() {
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState('');
  const valid = /^\+?[1-9][0-9]{7,14}$/.test(phone.replace(/[\s\-()]/g, ''));
  const ask = async () => {
    setBusy(true); setError(''); setCode(null);
    try {
      const r = await op<{ PlatformBotPairingCode: { ok: boolean; code: string | null; reason: string | null } }>('PlatformBotPairingCode', { phone: phone.replace(/[\s\-()]/g, '') });
      if (r.PlatformBotPairingCode.ok && r.PlatformBotPairingCode.code) setCode(r.PlatformBotPairingCode.code);
      else setError(r.PlatformBotPairingCode.reason ?? 'WhatsApp did not give a code. Try again.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not get a code. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-6 border-t border-line pt-5">
      <h3 className="type-cell font-medium text-ink-strong">Or link with a code</h3>
      <p className="type-desc mt-1">No camera needed. Enter the number of the phone you are pairing, get a code, and type it on that phone. This also starts the session if it has stopped.</p>
      {code ? (
        <div className="mt-4 rounded-lg border border-line bg-canvas p-4" role="status">
          <p className="type-code text-3xl tracking-widest text-ink-strong">{code}</p>
          <ol className="type-desc mt-3 list-decimal space-y-1 pl-5">
            <li>On that phone, open WhatsApp, then Settings, then Linked devices.</li>
            <li>Tap Link a device, then <strong>Link with phone number instead</strong>.</li>
            <li>Type the code above. It runs out in a few minutes.</li>
          </ol>
          <div className="mt-3 flex gap-3"><Button onClick={() => void ask()} disabled={busy}>Get a new code</Button><Button onClick={() => setCode(null)}>Done</Button></div>
        </div>
      ) : (
        <form className="mt-4 grid gap-3 md:grid-cols-[1fr_auto] md:items-end" onSubmit={(e) => { e.preventDefault(); if (valid && !busy) void ask(); }}>
          <Field label="Number of the phone to link" htmlFor="pc-phone" hint={error || (phone && !valid ? 'Enter it with the country code, for example +234 801 234 5678.' : undefined)}>
            <Input id="pc-phone" type="tel" inputMode="tel" autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+234 801 234 5678" />
          </Field>
          <Button type="submit" variant="primary" disabled={!valid || busy}>{busy ? 'Getting a code…' : 'Get a code'}</Button>
        </form>
      )}
    </div>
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
  const [tab, setTab] = useState<Tab>('health');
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
      <PageHeader title="Platform" subtitle={SUBTITLE[tab]}>
        {s && tab === 'bot' ? <StateBadge status={s.whatsapp} /> : null}
      </PageHeader>
      <div className="mb-6">
        <SegmentedControl<Tab> label="Platform section" value={tab} onChange={setTab} options={[{ value: 'health', label: 'Health' }, { value: 'bot', label: 'WhatsApp bot' }, { value: 'channels', label: 'Channels' }, { value: 'circles', label: 'Circles' }, { value: 'accounts', label: 'Accounts' }, { value: 'activity', label: 'Activity' }, { value: 'switches', label: 'Switches' }]} />
      </div>
      {tab === 'health' ? <HealthTab /> : null}
      {tab === 'channels' ? <ChannelsTab /> : null}
      {tab === 'circles' ? <CirclesTab /> : null}
      {tab === 'accounts' ? <AccountsTab /> : null}
      {tab === 'activity' ? <ActivityTab /> : null}
      {tab === 'switches' ? <SwitchesTab /> : null}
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
              <CodeLink />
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
              {s && s.whatsapp !== 'WORKING' ? <CodeLink /> : null}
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
