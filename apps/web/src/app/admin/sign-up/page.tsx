'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAdmin } from '@/components/admin/store';
import { Logo } from '@/components/logo';
import { Survey, SurveyInput } from '@/components/admin/survey';
import { Card } from '@/components/ui';

/** A new admin creates their own account, then lands on "create your circle". */
export default function SignUp() {
  const { api } = useAdmin();
  const [f, setF] = useState({ first_name: '', last_name: '', email: '', phone: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((v) => ({ ...v, [k]: e.target.value }));
  const phoneOk = /^\+?[1-9][0-9]{7,14}$/.test(f.phone.replace(/[\s\-()]/g, ''));
  const ready = !!(f.first_name.trim() && f.last_name.trim()) && /.+@.+\..+/.test(f.email) && phoneOk && f.password.length >= 8;

  const [step, setStep] = useState(0);
  const ok = [!!(f.first_name.trim() && f.last_name.trim()), phoneOk, /.+@.+\..+/.test(f.email.trim()), f.password.length >= 8];

  async function submit() {
    if (!ready || busy) return;
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/auth/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(f) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) {
        const m = j.error ?? 'Could not create the account.';
        setErr(m); setBusy(false);
        // Take them back to the question the problem is about.
        setStep(/phone/i.test(m) ? 1 : /email/i.test(m) ? 2 : /name/i.test(m) ? 0 : 3);
        return;
      }
      window.location.assign('/admin'); // a full load, so the new session is picked up
    } catch {
      setErr('Could not reach Fisusu. Check your connection and try again.');
      setBusy(false);
    }
  }
  const next = () => { setErr(''); if (step < 3) setStep(step + 1); else void submit(); };

  if (!api) {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas px-4 py-10">
        <div className="w-full max-w-md">
          <div className="flex justify-center"><Logo /></div>
          <Card className="mt-8 !p-8"><p className="type-desc">Creating an account is not available on the demo.</p></Card>
        </div>
      </main>
    );
  }

  return (
    <main>
      <Survey
        full step={step} total={4} canNext={ok[step]!} busy={busy} error={err}
        onBack={step ? () => { setErr(''); setStep(step - 1); } : undefined} onNext={next}
        nextLabel={step < 3 ? 'OK' : busy ? 'Creating your account…' : 'Create account'}
        title={['First, what is your name?', 'What number do you use on WhatsApp or Telegram?', 'What is your email?', 'Last one: choose a password'][step]!}
        hint={[
          'This account is for the person who runs the circle. Four short questions, and it is free during the pilot.',
          'With the country code. The Fisusu bot recognises you by this number.',
          'You sign in with it. We do not send marketing.',
          'At least 8 characters. If you forget it, the Fisusu bot can send you a link to choose a new one.',
        ][step]}
        footer={
          step === 3 ? (
            <p className="type-small">By creating an account you accept our <a className="underline underline-offset-2" href="https://fisusu.social/terms" target="_blank" rel="noopener noreferrer">Terms</a> and <a className="underline underline-offset-2" href="https://fisusu.social/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</p>
          ) : step === 0 ? (
            <p className="type-small">Already have an account? <Link className="font-medium text-brand-ink underline underline-offset-2" href="/admin/sign-in">Sign in</Link>. Joining someone else’s circle? You do not need an account: use the invite link your group admin sent you.</p>
          ) : null
        }
      >
        {step === 0 ? (
          <>
            <SurveyInput label="First name" id="su-first" autoFocus autoComplete="given-name" placeholder="Folake" value={f.first_name} onChange={set('first_name')} />
            <SurveyInput label="Last name" id="su-last" autoComplete="family-name" placeholder="Okoro" value={f.last_name} onChange={set('last_name')} />
          </>
        ) : step === 1 ? (
          <SurveyInput label="Phone number" id="su-phone" autoFocus type="tel" inputMode="tel" autoComplete="tel" placeholder="+234 801 234 5678" value={f.phone} onChange={set('phone')} hint={f.phone && !phoneOk ? 'Include the country code, for example +234 801 234 5678.' : undefined} />
        ) : step === 2 ? (
          <SurveyInput label="Email" id="su-email" autoFocus type="email" autoComplete="email" placeholder="name@example.com" value={f.email} onChange={set('email')} />
        ) : (
          <SurveyInput label="Password" id="su-pw" autoFocus type="password" autoComplete="new-password" value={f.password} onChange={set('password')} hint={f.password && f.password.length < 8 ? `${8 - f.password.length} more ${8 - f.password.length === 1 ? 'character' : 'characters'} to go.` : undefined} />
        )}
      </Survey>
    </main>
  );
}
