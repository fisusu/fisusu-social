'use client';

import { ArrowRight, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui';
import { Logo } from '@/components/logo';
import { SITE_URL } from './auth-shell';

interface SurveyProps {
  step: number; total: number; title: string; hint?: React.ReactNode; children: React.ReactNode;
  onBack?: () => void; onNext: () => void; nextLabel?: string; canNext: boolean; busy?: boolean; error?: string;
  /** Full screen: one big question fills the page, with a progress bar on top (sign-up). Otherwise it sits in a card. */
  full?: boolean;
  /** Small print under the button on the full-screen form. */
  footer?: React.ReactNode;
}

/**
 * One question at a time, like a survey. Enter moves on, and the last step's button carries the real action.
 */
export function Survey(props: SurveyProps) {
  const { step, total, title, hint, children, onBack, onNext, nextLabel = 'Continue', canNext, busy, error } = props;
  const submit = (e: React.FormEvent) => { e.preventDefault(); if (canNext && !busy) onNext(); };
  if (props.full) return <FullSurvey {...props} submit={submit} />;
  return (
    <form noValidate onSubmit={submit}>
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

function FullSurvey({ step, total, title, hint, children, onBack, nextLabel, canNext, busy, error, footer, submit }: SurveyProps & { submit: (e: React.FormEvent) => void }) {
  const last = step === total - 1;
  return (
    <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
      <div className="h-1 bg-line" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={step}>
        <div className="h-full bg-brand-700 transition-all duration-500" style={{ width: `${(step / total) * 100}%` }} />
      </div>
      <div className="px-5 pt-5 sm:px-8 lg:hidden"><Logo href={SITE_URL} /></div>

      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-10 sm:px-10">
        {/* Keyed so each question mounts fresh: it rises in and its first field takes the cursor. */}
        <div key={step} className="rise">
          <p className="type-desc flex items-center gap-1.5 !text-brand-ink"><span className="tabular-nums">{step + 1}</span><ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={2} /></p>
          <h1 className="type-h1 sm:type-question mt-2 text-balance">{title}</h1>
          {hint ? <p className="type-body mt-2 text-ink-muted">{hint}</p> : null}
          <div className="mt-8 space-y-6">{children}</div>
          {error ? <p role="alert" className="type-desc mt-5 rounded-md bg-test-bg px-3 py-2 !text-test-fg">{error}</p> : null}
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Button type="submit" variant="primary" disabled={!canNext || busy} icon={last ? undefined : <Check aria-hidden="true" className="size-4" strokeWidth={2} />}>{nextLabel ?? 'OK'}</Button>
            <p className="type-small hidden sm:block">press <span className="font-medium text-ink">Enter ↵</span></p>
          </div>
          {footer ? <div className="mt-6">{footer}</div> : null}
        </div>
      </div>

      <div className="flex items-center justify-between px-5 pb-5 sm:px-8">
        <p className="type-small">Question {step + 1} of {total}</p>
        <div className="flex overflow-hidden rounded-lg border border-line-strong">
          <button type="button" aria-label="Previous question" disabled={!onBack || busy} onClick={onBack} className="grid size-9 place-items-center text-ink hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-40"><ChevronUp aria-hidden="true" className="size-4" strokeWidth={1.5} /></button>
          <button type="submit" aria-label="Next question" disabled={!canNext || busy || last} className="grid size-9 place-items-center border-l border-line-strong text-ink hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-40"><ChevronDown aria-hidden="true" className="size-4" strokeWidth={1.5} /></button>
        </div>
      </div>
    </form>
  );
}

/** The big underlined answer line of a full-screen question. */
export function SurveyInput({ label, id, hint, ...rest }: { label: string; id: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="type-small block">{label}</label>
      <input
        id={id}
        {...rest}
        className="type-answer mt-1 w-full border-0 border-b-2 border-line-strong bg-transparent pb-2 placeholder:text-ink-subtle/60 focus:border-brand-700 focus:outline-none"
      />
      {hint ? <p className="type-small mt-2 !text-test-fg">{hint}</p> : null}
    </div>
  );
}
