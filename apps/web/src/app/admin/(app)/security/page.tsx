'use client';

import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/admin/auth';
import { useAdmin } from '@/components/admin/store';
import { btnDark, btnLine, btnTeal, Card, Chip, field, PageTitle } from '@/components/admin/ui';
import { IDLE_OPTIONS } from '@/lib/auth/security';
import { otpauthUri } from '@/lib/auth/totp';

function Qr({ uri }: { uri: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let live = true;
    QRCode.toString(uri, { type: 'svg', margin: 1, color: { dark: '#14231f', light: '#ffffff' } }).then((s) => live && setSvg(s)).catch(() => live && setSvg(''));
    return () => { live = false; };
  }, [uri]);
  // The SVG comes from our own otpauth URI, rendered by the qrcode library.
  return <div className="size-44 shrink-0 overflow-hidden rounded-2xl border border-line bg-card p-1 [&>svg]:size-full" role="img" aria-label="QR code for your authenticator app" dangerouslySetInnerHTML={{ __html: svg }} />;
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
      <PageTitle eyebrow="Account" title="Security" />
      {api ? (
        <p role="status" className="mb-6 rounded-2xl bg-amber-tint px-4 py-3 text-sm text-amber-ink">
          Not connected to the server yet. Nothing you change here is saved or enforced. Sign-in protection and roles are still being built.
        </p>
      ) : null}
      <div className="grid gap-6">
        <Card className="p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-xl font-semibold tracking-tight">Two-step verification</h2>
              <p className="mt-1.5 max-w-xl text-ink-soft">After your WhatsApp code, sign-in asks for a code from an authenticator app. Even someone who gets hold of your phone number cannot sign in.</p>
            </div>
            {tf.enabled ? <Chip tone="teal">On</Chip> : <Chip tone="amber">Off</Chip>}
          </div>

          {!tf.enabled && !setup && !backup ? (
            <button type="button" className={`${btnTeal} mt-5`} disabled={!a.can('security.manage')} onClick={() => a.guard('security.manage', 'Turn on two-step verification', () => setSetup(a.begin2fa()))}>
              Set up two-step verification
            </button>
          ) : null}

          {setup ? (
            <form onSubmit={verify} className="mt-6 grid gap-6 sm:grid-cols-[auto_1fr]">
              <Qr uri={otpauthUri(setup.secret, 'Group admin')} />
              <div className="min-w-0">
                <p className="font-medium">1. Scan with Google Authenticator, Authy or 1Password</p>
                <p className="mt-1 text-sm text-ink-soft">Or type this key in: <span className="break-all rounded bg-sand px-1.5 py-0.5 font-mono text-[13px] text-ink select-all">{setup.secret.match(/.{1,4}/g)?.join(' ')}</span></p>
                <label htmlFor="tf-code" className="mt-5 block font-medium">2. Enter the 6-digit code it shows</label>
                <input id="tf-code" autoFocus value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" className={`${field} mt-1.5 max-w-[12rem] text-xl tracking-[0.25em] tabular-nums`} />
                {err ? <p role="alert" className="mt-3 text-sm font-medium text-danger">{err}</p> : null}
                <div className="mt-4 flex gap-2">
                  <button type="submit" className={btnTeal} disabled={code.replace(/\s/g, '').length < 6}>Turn on</button>
                  <button type="button" className={btnLine} onClick={() => { setSetup(null); setCode(''); setErr(''); }}>Cancel</button>
                </div>
              </div>
            </form>
          ) : null}

          {backup ? (
            <div className="mt-6 rounded-2xl bg-amber-tint p-5" role="region" aria-label="Backup codes">
              <p className="font-semibold">Save your backup codes now</p>
              <p className="mt-1 text-sm text-amber-ink">Each works once if you lose your phone. We keep only a scrambled copy, so we cannot show them again.</p>
              <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1.5 font-mono text-[15px] sm:grid-cols-5">
                {backup.map((c) => <li key={c} className="select-all">{c}</li>)}
              </ul>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button type="button" className={btnLine} onClick={copy}>{copied ? 'Copied' : 'Copy all'}</button>
                <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="size-4 accent-teal" />I have saved them somewhere safe</label>
                <button type="button" className={btnDark} disabled={!saved} onClick={() => setBackup(null)}>Done</button>
              </div>
            </div>
          ) : null}

          {tf.enabled && !backup ? (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span className="text-sm text-ink-soft">{tf.backupHashes.length} backup codes left</span>
              <button type="button" className={btnLine} onClick={() => a.guard('security.manage', 'Turn off two-step verification', () => a.disable2fa())}>Turn off</button>
            </div>
          ) : null}
        </Card>

        <Card className="p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold tracking-tight">Where you are signed in</h2>
              <p className="mt-1.5 text-ink-soft">Sign out any device you do not recognise.</p>
            </div>
            <button type="button" className={btnLine} disabled={a.sec.sessions.length < 2} onClick={() => a.guard('security.manage', 'Sign out other devices', () => a.revokeOthers())}>Sign out everywhere else</button>
          </div>
          <ul className="mt-4 divide-y divide-line">
            {a.sec.sessions.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0">
                  <p className="font-medium">{s.device} {s.current ? <Chip tone="teal">This device</Chip> : null}</p>
                  <p className="text-sm text-ink-soft">{s.place} · {ago(s.lastActive)}</p>
                </div>
                {!s.current ? <button type="button" className={btnLine} onClick={() => a.revokeSession(s.id)}>Sign out</button> : null}
              </li>
            ))}
          </ul>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-6 sm:p-8">
            <h2 className="font-display text-xl font-semibold tracking-tight">Sign out when idle</h2>
            <p className="mt-1.5 text-ink-soft">Protects the book if you leave a phone or laptop unattended.</p>
            <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Idle timeout">
              {IDLE_OPTIONS.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={a.sec.idleMinutes === m} onClick={() => a.setIdle(m)} className={`rounded-full px-4 py-2 text-sm font-medium transition ${a.sec.idleMinutes === m ? 'bg-ink text-paper' : 'bg-sand text-ink-soft hover:text-ink'}`}>
                  {m} min
                </button>
              ))}
            </div>
            <p className="mt-5 text-sm text-ink-soft">Wrong codes: after 5 in a row, sign-in and re-verification pause for 15 minutes.</p>
          </Card>

          <Card className="p-6 sm:p-8">
            <h2 className="font-display text-xl font-semibold tracking-tight">Recent security activity</h2>
            <ul className="mt-3 space-y-3 text-sm">
              {a.sec.events.slice(0, 6).map((e) => (
                <li key={e.id} className="flex justify-between gap-3">
                  <span className="min-w-0">{e.text}</span>
                  <span className="shrink-0 text-ink-soft">{ago(e.at)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
