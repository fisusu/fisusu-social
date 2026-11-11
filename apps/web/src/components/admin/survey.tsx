'use client';

import { Button } from '@/components/ui';

/**
 * One question at a time, like a survey: a row of dots for progress, one question, Back and Continue.
 * Enter moves on. The last step's button carries the real action.
 */
export function Survey({
  step, total, title, hint, children, onBack, onNext, nextLabel = 'Continue', canNext, busy, error,
}: {
  step: number; total: number; title: string; hint?: React.ReactNode; children: React.ReactNode;
  onBack?: () => void; onNext: () => void; nextLabel?: string; canNext: boolean; busy?: boolean; error?: string;
}) {
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); if (canNext && !busy) onNext(); }}>
      <div className="flex items-center gap-3">
        <ol className="flex gap-1.5" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <li key={i} className={i < step ? 'size-2 rounded-full bg-brand-700' : i === step ? 'size-2 rounded-full bg-brand-700 ring-2 ring-brand-400/40 ring-offset-2 ring-offset-surface' : 'size-2 rounded-full bg-line-strong'} />
          ))}
        </ol>
        <p className="type-small">Question {step + 1} of {total}</p>
      </div>
      {/* Keyed so each question mounts fresh and its first field takes the cursor. */}
      <div key={step} className="mt-6">
        <h1 className="type-h1">{title}</h1>
        {hint ? <p className="type-subtitle mt-1">{hint}</p> : null}
        <div className="mt-6 space-y-4">{children}</div>
      </div>
      {error ? <p role="alert" className="type-desc mt-4 !text-test-fg">{error}</p> : null}
      <div className="mt-8 flex items-center justify-between gap-3">
        {onBack ? <Button type="button" onClick={onBack} disabled={busy}>Back</Button> : <span />}
        <Button type="submit" variant="primary" disabled={!canNext || busy}>{nextLabel}</Button>
      </div>
    </form>
  );
}
