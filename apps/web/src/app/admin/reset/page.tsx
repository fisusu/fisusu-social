'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Logo } from '@/components/logo';
import { Button, Card, Field, Input } from '@/components/ui';

function Reset() {
  const token = useSearchParams().get('code') ?? '';
  const [pw, setPw] = useState('');
  const [again, setAgain] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const ready = pw.length >= 8 && pw === again;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/auth/reset', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, password: pw }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (r.ok) setDone(true); else setErr(j.error ?? 'That link did not work.');
    } catch {
      setErr('Could not reach Fisusu. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!token) return (<><h1 className="type-h1">This link is not complete</h1><p className="type-subtitle mt-1">Open the link exactly as Fisusu sent it, or ask for a new one by sending RESET PASSWORD to the Fisusu number.</p></>);
  if (done) return (<><h1 className="type-h1">Your password is changed</h1><p className="type-subtitle mt-1">You have been signed out everywhere. Sign in with your new password.</p><Button variant="primary" href="/admin/sign-in" className="mt-6 w-full">Sign in</Button></>);
  return (
    <form onSubmit={submit} noValidate>
      <h1 className="type-h1">Choose a new password</h1>
      <p className="type-subtitle mt-1">This link works once and runs out 15 minutes after it was sent.</p>
      <div className="mt-6 space-y-4">
        <Field label="New password" htmlFor="rp-pw" hint="At least 8 characters."><Input id="rp-pw" type="password" autoFocus autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        <Field label="Type it again" htmlFor="rp-again" hint={again && pw !== again ? 'The two do not match yet.' : undefined}><Input id="rp-again" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} /></Field>
      </div>
      {err ? <p role="alert" className="type-desc mt-4 !text-test-fg">{err}</p> : null}
      <Button type="submit" variant="primary" disabled={!ready || busy} className="mt-6 w-full">{busy ? 'Saving…' : 'Save new password'}</Button>
    </form>
  );
}

export default function ResetPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md">
        <div className="flex justify-center"><Logo /></div>
        <Card className="mt-8 !p-8"><Suspense fallback={<p className="type-desc">Loading…</p>}><Reset /></Suspense></Card>
        <p className="type-desc mt-6 text-center"><Link className="font-medium text-brand-ink underline underline-offset-2" href="/admin/sign-in">Back to sign in</Link></p>
      </div>
    </main>
  );
}
