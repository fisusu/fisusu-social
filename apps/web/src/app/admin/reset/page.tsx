'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AuthPanel, AuthShell } from '@/components/admin/auth-shell';
import { SurveyInput } from '@/components/admin/survey';
import { Button } from '@/components/ui';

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
      <h1 className="type-h1 sm:type-question">Choose a new password</h1>
      <p className="type-subtitle mt-1">This link works once and runs out 15 minutes after it was sent.</p>
      <div className="mt-8 space-y-6">
        <SurveyInput label="New password (at least 8 characters)" id="rp-pw" type="password" autoFocus autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <SurveyInput label="Type it again" id="rp-again" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} hint={again && pw !== again ? 'The two do not match yet.' : undefined} />
      </div>
      {err ? <p role="alert" className="type-desc mt-4 !text-test-fg">{err}</p> : null}
      <Button type="submit" variant="primary" disabled={!ready || busy} className="mt-6 w-full">{busy ? 'Saving…' : 'Save new password'}</Button>
    </form>
  );
}

export default function ResetPage() {
  return (
    <AuthShell>
      <AuthPanel footer={<Link className="font-medium text-brand-ink underline underline-offset-2" href="/admin/sign-in">Back to sign in</Link>}>
        <Suspense fallback={<p className="type-desc">Loading…</p>}><Reset /></Suspense>
      </AuthPanel>
    </AuthShell>
  );
}
