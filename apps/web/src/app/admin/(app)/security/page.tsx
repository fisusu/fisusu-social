'use client';

import { KeyRound } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/admin/auth';
import { useAdmin } from '@/components/admin/store';
import { Badge, Button, Callout, Card, Field, Input, PageHeader, SegmentedControl, SideNote, TableCard, TBody, Td, Th, THead, Tr } from '@/components/ui';
import { IDLE_OPTIONS } from '@/lib/auth/security';
import { otpauthUri } from '@/lib/auth/totp';

function Qr({ uri }: { uri: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let live = true;
    QRCode.toString(uri, { type: 'svg', margin: 1, color: { dark: '#101828', light: '#ffffff' } }).then((s) => live && setSvg(s)).catch(() => live && setSvg(''));
    return () => { live = false; };
  }, [uri]);
  // The SVG is produced by the qrcode library from our own otpauth URI.
  return <div className="size-44 shrink-0 overflow-hidden rounded-lg border border-line bg-white p-1 [&>svg]:size-full" role="img" aria-label="QR code for your authenticator app" dangerouslySetInnerHTML={{ __html: svg }} />;
}

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60_000);
  return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};

export default function Security() {
  const a = useAuth();
  const { api } = useAdmin();
  const [setup, setSetup] = useState<{ secret: string } | null>(null);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [backup, setBackup] = useState<string[] | null>(null);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const tf = a.sec.twoFactor;

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!setup) return;
    const codes = await a.confirm2fa(setup.secret, code);
    if (!codes) {
      const m = a.lockedMinutes();
      return setErr(m > 0 ? `Too many wrong codes. Try again in ${m} minutes.` : 'That code did not match. Check the time on your phone and try again.');
    }
    setBackup(codes); setSetup(null); setCode(''); setErr(''); setSaved(false);
  }
  async function copy() {
    try { await navigator.clipboard.writeText(backup?.join('\n') ?? ''); setCopied(true); } catch { setCopied(false); }
  }

  return (
    <>
      <PageHeader title="Security" subtitle="How you sign in, where you are signed in, and what happens when you step away." />
      {api ? <Callout className="mb-6">Not connected to the server yet. Nothing you change here is saved or enforced. Sign-in protection and roles are still being built.</Callout> : null}

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1 space-y-6">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="type-h3">Two-step verification</h2>
                <p className="type-desc mt-1 max-w-xl">After your WhatsApp code, sign-in asks for a code from an authenticator app. Even someone who gets hold of your phone number cannot sign in.</p>
              </div>
              {tf.enabled ? <Badge variant="on">On</Badge> : <Badge variant="off">Off</Badge>}
            </div>

            {!tf.enabled && !setup && !backup ? (
              <div className="mt-5">
                <Button variant="primary" disabled={!a.can('security.manage')} onClick={() => a.guard('security.manage', 'Turn on two-step verification', () => setSetup(a.begin2fa()))}>Set up two-step verification</Button>
              </div>
            ) : null}

            {setup ? (
              <form onSubmit={verify} className="mt-6 grid gap-6 sm:grid-cols-[auto_1fr]">
                <Qr uri={otpauthUri(setup.secret, 'Group admin')} />
                <div className="min-w-0">
                  <p className="type-label">1. Scan with Google Authenticator, Authy or 1Password</p>
                  <p className="type-desc mt-1">Or type this key in: <span className="type-code break-all rounded-xs bg-canvas px-1.5 py-0.5 select-all">{setup.secret.match(/.{1,4}/g)?.join(' ')}</span></p>
                  <div className="mt-5 max-w-[14rem]">
                    <Field label="2. Enter the 6-digit code it shows" htmlFor="tf-code">
                      <Input id="tf-code" autoFocus value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" className="text-center tracking-[0.25em] tabular-nums" />
                    </Field>
                  </div>
                  {err ? <p role="alert" className="type-desc mt-3 !text-test-fg">{err}</p> : null}
                  <div className="mt-4 flex gap-2">
                    <Button type="submit" variant="primary" disabled={code.replace(/\s/g, '').length < 6}>Turn on</Button>
                    <Button onClick={() => { setSetup(null); setCode(''); setErr(''); }}>Cancel</Button>
                  </div>
                </div>
              </form>
            ) : null}

            {backup ? (
              <div className="mt-6" role="region" aria-label="Backup codes">
                <Callout title="Save your backup codes now">
                  <p>Each works once if you lose your phone. We keep only a scrambled copy, so we cannot show them again.</p>
                  <ul className="type-code mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 !text-ink sm:grid-cols-5">
                    {backup.map((c) => <li key={c} className="select-all">{c}</li>)}
                  </ul>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Button onClick={copy}>{copied ? 'Copied' : 'Copy all'}</Button>
                    <label className="type-desc flex cursor-pointer items-center gap-2"><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="size-4 accent-brand-700" />I have saved them somewhere safe</label>
                    <Button variant="primary" disabled={!saved} onClick={() => setBackup(null)}>Done</Button>
                  </div>
                </Callout>
              </div>
            ) : null}

            {tf.enabled && !backup ? (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <span className="type-desc">{tf.backupHashes.length} backup codes left</span>
                <Button onClick={() => a.guard('security.manage', 'Turn off two-step verification', () => a.disable2fa())}>Turn off</Button>
              </div>
            ) : null}
          </Card>

          <h2 className="type-h2 !mt-12">Where you are signed in</h2>
          <TableCard
            caption="Devices signed in to your account"
            toolbar={<><p className="type-desc">Sign out any device you do not recognise.</p><Button disabled={a.sec.sessions.length < 2} onClick={() => a.guard('security.manage', 'Sign out other devices', () => a.revokeOthers())}>Sign out everywhere else</Button></>}
          >
            <THead><Tr><Th>Device</Th><Th>Last active</Th><Th className="text-right">Actions</Th></Tr></THead>
            <TBody>
              {a.sec.sessions.map((s) => (
                <Tr key={s.id}>
                  <Td rowHeader>
                    <p className="font-medium text-ink-strong">{s.device} {s.current ? <Badge variant="on">This browser</Badge> : null}</p>
                    <p className="type-small">{s.place}</p>
                  </Td>
                  <Td>{ago(s.lastActive)}</Td>
                  <Td className="text-right">{!s.current ? <Button onClick={() => a.revokeSession(s.id)}>Sign out</Button> : null}</Td>
                </Tr>
              ))}
            </TBody>
          </TableCard>

          <h2 className="type-h2 !mt-12">Sign out when idle</h2>
          <Card>
            <p className="type-desc">Protects the book if you leave a phone or laptop unattended.</p>
            <div className="mt-4">
              <SegmentedControl<string> label="Idle timeout" value={String(a.sec.idleMinutes)} onChange={(v) => a.setIdle(Number(v))} options={IDLE_OPTIONS.map((m) => ({ value: String(m), label: `${m} min` }))} />
            </div>
            <p className="type-small mt-4">After 5 wrong codes in a row, sign-in and re-verification pause for 15 minutes.</p>
          </Card>

          <h2 className="type-h2 !mt-12">Recent security activity</h2>
          <Card>
            <ul className="divide-y divide-line">
              {a.sec.events.slice(0, 8).map((e) => (
                <li key={e.id} className="flex justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="type-desc !text-ink-body">{e.text}</span>
                  <span className="type-small shrink-0">{ago(e.at)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <SideNote icon={<KeyRound className="size-4" strokeWidth={1.5} />} label="Why two steps?">
          Anyone can learn a phone number. Only you have your authenticator app. Turn this on before you invite a co-admin.
        </SideNote>
      </div>
    </>
  );
}
