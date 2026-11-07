'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/admin/auth';
import { useAdmin } from '@/components/admin/store';
import { Logo } from '@/components/logo';

const input =
  'mt-1.5 w-full rounded-xl border border-line bg-paper px-4 py-3 text-base text-ink outline-none transition focus:border-teal focus:ring-2 focus:ring-teal/25';
const btn = 'inline-flex w-full items-center justify-center rounded-full bg-brand px-6 py-3.5 text-base font-semibold text-white transition hover:bg-brand-deep disabled:opacity-50';

type Step = 'phone' | 'code' | 'totp';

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
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <Logo />
        <form onSubmit={submit} className="mt-8 rounded-3xl border border-line bg-card p-7 sm:p-9" noValidate>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Sign in to your group</h1>
          <p className="mt-3 text-ink-soft">Use the email or phone number and password from your Fisusu account.</p>
          <label htmlFor="si-id" className="mt-6 block text-sm font-medium">Email or phone number</label>
          <input id="si-id" autoFocus autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} className={input} />
          <label htmlFor="si-pw" className="mt-4 block text-sm font-medium">Password</label>
          <input id="si-pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
          {err ? <p role="alert" className="mt-4 text-sm font-medium text-danger">{err}</p> : null}
          <button type="submit" disabled={busy || identifier.trim().length < 3 || password.length < 1} className={`${btn} mt-6`}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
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
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <Logo />
        <form onSubmit={submit} className="mt-8 rounded-3xl border border-line bg-card p-7 sm:p-9" noValidate>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            {step === 'phone' ? 'Sign in to your group' : step === 'code' ? 'Check WhatsApp' : 'Two-step verification'}
          </h1>
          {a.notice && step === 'phone' ? <p role="status" className="mt-4 rounded-xl bg-amber-tint px-4 py-3 text-sm text-amber-ink">{a.notice}</p> : null}

          {step === 'phone' ? (
            <>
              <p className="mt-3 text-ink-soft">We will send a 6-digit code to your WhatsApp. No password to remember.</p>
              <label htmlFor="si-phone" className="mt-6 block text-sm font-medium">WhatsApp number</label>
              <input id="si-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+234 801 234 5678" className={input} />
            </>
          ) : (
            <>
              <p className="mt-3 text-ink-soft">
                {step === 'code' ? `We sent a code to ${phone}.` : 'Enter the 6-digit code from your authenticator app, or one of your backup codes.'}
              </p>
              {step === 'code' ? (
                <p className="mt-3 rounded-xl bg-amber-tint px-3 py-2 text-sm text-amber-ink">
                  Demo: your code is <strong className="tabular-nums">{demo}</strong>. In the real product it arrives on WhatsApp only.
                </p>
              ) : null}
              <label htmlFor="si-code" className="mt-6 block text-sm font-medium">{step === 'code' ? 'WhatsApp code' : 'Authenticator or backup code'}</label>
              <input id="si-code" autoFocus value={code} onChange={(e) => setCode(e.target.value)} inputMode={step === 'code' ? 'numeric' : 'text'} autoComplete="one-time-code" className={`${input} text-xl tracking-[0.25em] tabular-nums`} />
            </>
          )}

          {err ? <p role="alert" className="mt-4 text-sm font-medium text-danger">{err}</p> : null}
          <button type="submit" disabled={busy || (step !== 'phone' && code.trim().length < 6)} className={`${btn} mt-6`}>
            {step === 'phone' ? 'Send code' : busy ? 'Checking…' : 'Sign in'}
          </button>
          {step !== 'phone' ? (
            <button type="button" onClick={() => { setStep('phone'); setErr(''); setCode(''); }} className="mt-4 w-full text-center text-sm font-medium text-ink-soft hover:text-ink">Use a different number</button>
          ) : null}
        </form>
        <p className="mt-6 text-center text-xs text-ink-soft">Demo sign-in. Any valid number works. Real sign-in is checked by the Fisusu server.</p>
      </div>
    </main>
  );
}
