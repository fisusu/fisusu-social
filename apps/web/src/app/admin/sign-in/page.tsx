'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/admin/auth';
import { useAdmin } from '@/components/admin/store';
import { Logo } from '@/components/logo';

import { Button, Card, Field, Input } from '@/components/ui';

type Step = 'phone' | 'code' | 'totp';

/** Forgotten password: no email needed. The bot sends a one-time link to the phone on the account. */
function Forgot() {
  const [open, setOpen] = useState(false);
  const [c, setC] = useState<{ whatsapp: string | null; telegram: string | null } | null>(null);
  useEffect(() => {
    if (!open || c) return;
    fetch('/api/public/contacts').then((r) => r.json()).then(setC).catch(() => setC({ whatsapp: null, telegram: null }));
  }, [open, c]);
  return (
    <div className="mt-5 border-t border-line pt-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="type-desc font-medium !text-brand-ink underline underline-offset-2">Forgot your password?</button>
      {open ? (
        <div className="type-desc mt-3" role="status">
          <ol className="list-decimal space-y-1 pl-5">
            <li>From the phone number on your account, send <strong>RESET PASSWORD</strong> to Fisusu{c?.whatsapp ? <> on <a className="text-brand-ink underline underline-offset-2" href={`https://wa.me/${c.whatsapp}?text=RESET%20PASSWORD`} target="_blank" rel="noopener noreferrer">WhatsApp</a></> : ''}{c?.whatsapp && c?.telegram ? ' or' : ''}{c?.telegram ? <> on <a className="text-brand-ink underline underline-offset-2" href={`https://t.me/${c.telegram}`} target="_blank" rel="noopener noreferrer">Telegram</a></> : ''}.</li>
            <li>It replies with a link that works once, for 15 minutes.</li>
            <li>Open the link and choose a new password.</li>
          </ol>
        </div>
      ) : null}
    </div>
  );
}

function ApiSignIn() {
  const { api } = useAdmin();
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (api?.session === 'signedIn') router.replace('/admin');
  }, [api?.session, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!api) return;
    setErr('');
    setBusy(true);
    const problem = await api.signIn(identifier, password);
    setBusy(false);
    if (problem) { setPassword(''); setErr(problem); }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md">
        <div className="flex justify-center"><Logo /></div>
        <Card className="mt-8 !p-8">
          <form onSubmit={submit} noValidate>
            <h1 className="type-h1">Sign in to your group</h1>
            <p className="type-subtitle mt-1">Use the email or phone number and password from your Fisusu account.</p>
            <div className="mt-6 space-y-4">
              <Field label="Email or phone number" htmlFor="si-id"><Input id="si-id" autoFocus autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} /></Field>
              <Field label="Password" htmlFor="si-pw"><Input id="si-pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
            </div>
            {err ? <p role="alert" className="type-desc mt-4 !text-test-fg">{err}</p> : null}
            <Button type="submit" variant="primary" disabled={busy || identifier.trim().length < 3 || password.length < 1} className="mt-6 w-full">{busy ? 'Signing in…' : 'Sign in'}</Button>
          </form>
          <Forgot />
        </Card>
        <p className="type-desc mt-6 text-center">New to Fisusu? <Link className="font-medium text-brand-ink underline underline-offset-2" href="/admin/sign-up">Create your account</Link></p>
      </div>
    </main>
  );
}

export default function SignIn() {
  const { api } = useAdmin();
  return api ? <ApiSignIn /> : <DemoSignIn />;
}

function DemoSignIn() {
  const a = useAuth();
  const router = useRouter();
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [demo, setDemo] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const phoneOk = /^\+?[0-9]{8,15}$/.test(phone.replace(/[\s\-()]/g, ''));

  useEffect(() => {
    if (a.ready && a.signedIn) router.replace('/admin');
  }, [a.ready, a.signedIn, router]);

  function lockMsg(): string | null {
    const m = a.lockedMinutes();
    return m > 0 ? `Too many wrong codes. Try again in ${m} minutes.` : null;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    if (step === 'phone') {
      if (!phoneOk) return setErr('Enter your WhatsApp number with its country code.');
      setDemo(a.requestCode());
      setCode('');
      return setStep('code');
    }
    const locked = lockMsg();
    if (locked) return setErr(locked);
    setBusy(true);
    if (step === 'code') {
      const good = a.verifyFirst(code);
      setBusy(false);
      if (!good) { setCode(''); return setErr(lockMsg() ?? 'That code did not work. Check it and try again.'); }
      if (a.sec.twoFactor.enabled) { setCode(''); return setStep('totp'); }
      a.completeSignIn();
      return router.replace('/admin');
    }
    const good = await a.verifySecond(code);
    setBusy(false);
    if (!good) { setCode(''); return setErr(lockMsg() ?? 'That code did not work. Check it and try again.'); }
    a.completeSignIn();
    router.replace('/admin');
  }

  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md">
        <div className="flex justify-center"><Logo /></div>
        <Card className="mt-8 !p-8">
          <form onSubmit={submit} noValidate>
            <h1 className="type-h1">{step === 'phone' ? 'Sign in to your group' : step === 'code' ? 'Check WhatsApp' : 'Two-step verification'}</h1>
            {a.notice && step === 'phone' ? <p role="status" className="type-desc mt-4 rounded-lg bg-test-bg px-4 py-3 !text-test-fg">{a.notice}</p> : null}

            {step === 'phone' ? (
              <>
                <p className="type-subtitle mt-1">We will send a 6-digit code to your WhatsApp. No password to remember.</p>
                <div className="mt-6">
                  <Field label="WhatsApp number" htmlFor="si-phone"><Input id="si-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+234 801 234 5678" /></Field>
                </div>
              </>
            ) : (
              <>
                <p className="type-subtitle mt-1">
                  {step === 'code' ? `We sent a code to ${phone}.` : 'Enter the 6-digit code from your authenticator app, or one of your backup codes.'}
                </p>
                {step === 'code' ? (
                  <p className="type-desc mt-4 rounded-lg bg-test-bg px-3 py-2 !text-test-fg">
                    Demo: your code is <strong className="tabular-nums">{demo}</strong>. In the real product it arrives on WhatsApp only.
                  </p>
                ) : null}
                <div className="mt-6">
                  <Field label={step === 'code' ? 'WhatsApp code' : 'Authenticator or backup code'} htmlFor="si-code">
                    <Input id="si-code" autoFocus value={code} onChange={(e) => setCode(e.target.value)} inputMode={step === 'code' ? 'numeric' : 'text'} autoComplete="one-time-code" className="text-center text-xl tracking-[0.25em] tabular-nums" />
                  </Field>
                </div>
              </>
            )}

            {err ? <p role="alert" className="type-desc mt-4 !text-test-fg">{err}</p> : null}
            <Button type="submit" variant="primary" disabled={busy || (step !== 'phone' && code.trim().length < 6)} className="mt-6 w-full">
              {step === 'phone' ? 'Send code' : busy ? 'Checking…' : 'Sign in'}
            </Button>
            {step !== 'phone' ? (
              <button type="button" onClick={() => { setStep('phone'); setErr(''); setCode(''); }} className="type-btn mt-4 w-full text-center text-ink-subtle hover:text-ink">Use a different number</button>
            ) : null}
          </form>
        </Card>
        <p className="type-small mt-6 text-center">Demo sign-in. Any valid number works. Real sign-in is checked by the Fisusu server.</p>
      </div>
    </main>
  );
}
