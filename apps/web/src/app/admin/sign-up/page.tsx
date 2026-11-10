'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAdmin } from '@/components/admin/store';
import { Logo } from '@/components/logo';
import { Button, Card, Field, Input } from '@/components/ui';

/** A new admin creates their own account, then lands on "create your circle". */
export default function SignUp() {
  const { api } = useAdmin();
  const [f, setF] = useState({ first_name: '', last_name: '', email: '', phone: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((v) => ({ ...v, [k]: e.target.value }));
  const phoneOk = /^\+?[1-9][0-9]{7,14}$/.test(f.phone.replace(/[\s\-()]/g, ''));
  const ready = f.first_name.trim() && f.last_name.trim() && /.+@.+\..+/.test(f.email) && phoneOk && f.password.length >= 8;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/auth/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(f) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) { setErr(j.error ?? 'Could not create the account.'); setBusy(false); return; }
      window.location.assign('/admin'); // a full load, so the new session is picked up
    } catch {
      setErr('Could not reach Fisusu. Check your connection and try again.');
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md">
        <div className="flex justify-center"><Logo /></div>
        <Card className="mt-8 !p-8">
          {api ? (
            <form onSubmit={submit} noValidate>
              <h1 className="type-h1">Create your account</h1>
              <p className="type-subtitle mt-1">For the person who runs the circle. It takes a minute, and it is free during the pilot.</p>
              <div className="mt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="First name" htmlFor="su-first"><Input id="su-first" autoFocus autoComplete="given-name" value={f.first_name} onChange={set('first_name')} /></Field>
                  <Field label="Last name" htmlFor="su-last"><Input id="su-last" autoComplete="family-name" value={f.last_name} onChange={set('last_name')} /></Field>
                </div>
                <Field label="Email" htmlFor="su-email"><Input id="su-email" type="email" autoComplete="email" value={f.email} onChange={set('email')} /></Field>
                <Field label="Phone number" htmlFor="su-phone" hint={f.phone && !phoneOk ? 'Include the country code, for example +234 801 234 5678.' : 'The number you use on WhatsApp or Telegram, with the country code. Fisusu recognises you by it.'}>
                  <Input id="su-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+234 801 234 5678" value={f.phone} onChange={set('phone')} />
                </Field>
                <Field label="Password" htmlFor="su-pw" hint="At least 8 characters."><Input id="su-pw" type="password" autoComplete="new-password" value={f.password} onChange={set('password')} /></Field>
              </div>
              {err ? <p role="alert" className="type-desc mt-4 !text-test-fg">{err}</p> : null}
              <Button type="submit" variant="primary" disabled={!ready || busy} className="mt-6 w-full">{busy ? 'Creating your account…' : 'Create account'}</Button>
              <p className="type-small mt-4 text-center">By creating an account you accept our <a className="underline underline-offset-2" href="https://fisusu.social/terms" target="_blank" rel="noopener noreferrer">Terms</a> and <a className="underline underline-offset-2" href="https://fisusu.social/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</p>
            </form>
          ) : (
            <p className="type-desc">Creating an account is not available on the demo.</p>
          )}
        </Card>
        <p className="type-desc mt-6 text-center">Already have an account? <Link className="font-medium text-brand-ink underline underline-offset-2" href="/admin/sign-in">Sign in</Link></p>
        <p className="type-small mt-2 text-center">Joining someone else’s circle? You do not need an account. Use the invite link your group admin sent you.</p>
      </div>
    </main>
  );
}
