'use client';

import { useState } from 'react';
import { GROUP_SIZES } from '@/lib/waitlist';

type State = { kind: 'idle' } | { kind: 'sending' } | { kind: 'done' } | { kind: 'error'; message: string };

export function WaitlistForm() {
  const [state, setState] = useState<State>({ kind: 'idle' });

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setState({ kind: 'sending' });
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(data),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setState({ kind: 'error', message: json.error ?? 'Something went wrong. Please try again.' });
        return;
      }
      form.reset();
      setState({ kind: 'done' });
    } catch {
      setState({ kind: 'error', message: 'Could not reach us. Check your connection and try again.' });
    }
  }

  if (state.kind === 'done') {
    return (
      <div role="status" className="rounded-2xl bg-white p-8 text-ink">
        <p className="text-xl font-semibold">You are on the list.</p>
        <p className="mt-2 text-ink-soft">
          We will message you on WhatsApp when the pilot opens. No spam, and you can say STOP at any time.
        </p>
      </div>
    );
  }

  const field =
    'mt-1.5 w-full rounded-xl border border-line bg-paper px-4 py-3 text-base text-ink outline-none transition focus:border-teal focus:ring-2 focus:ring-teal/25';

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl bg-white p-6 text-ink sm:p-8" noValidate>
      <div>
        <label htmlFor="name" className="text-sm font-medium">
          Your name
        </label>
        <input id="name" name="name" required autoComplete="name" className={field} />
      </div>
      <div>
        <label htmlFor="whatsapp" className="text-sm font-medium">
          WhatsApp number
        </label>
        <input
          id="whatsapp"
          name="whatsapp"
          type="tel"
          inputMode="tel"
          required
          autoComplete="tel"
          placeholder="+234 801 234 5678"
          className={field}
        />
      </div>
      <div>
        <label htmlFor="groupSize" className="text-sm font-medium">
          How many people are in your group?
        </label>
        <select id="groupSize" name="groupSize" required defaultValue="" className={field}>
          <option value="" disabled>
            Choose one
          </option>
          {GROUP_SIZES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <div className="hidden" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {state.kind === 'error' ? (
        <p role="alert" className="text-sm font-medium text-red-700">
          {state.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={state.kind === 'sending'}
        className="w-full rounded-full bg-teal px-6 py-3.5 text-base font-semibold text-white transition hover:bg-teal-deep disabled:opacity-60"
      >
        {state.kind === 'sending' ? 'Joining…' : 'Join the pilot waitlist'}
      </button>
      <p className="text-xs text-ink-soft">
        We only use your number to tell you about the pilot. Your group chat is never read until you connect it.
      </p>
    </form>
  );
}
