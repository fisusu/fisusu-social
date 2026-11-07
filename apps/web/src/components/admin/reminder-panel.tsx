'use client';

import { useState } from 'react';
import { formatMoney } from '@/lib/circle';
import { receiverOf, reminderText, roundDate, type MessageLanguage } from '@/lib/admin/model';
import { useAdmin } from './store';
import { btnLine, btnTeal } from './ui';

/** Preview of the WhatsApp reminder and a send button. Only members who have joined are messaged. */
export function ReminderPanel({ memberIds, onClose }: { memberIds: string[]; onClose: () => void }) {
  const { state, dispatch } = useAdmin();
  const [language, setLanguage] = useState<MessageLanguage>('English');
  const targets = state.members.filter((m) => memberIds.includes(m.id));
  const reachable = targets.filter((m) => m.status === 'active');
  const skipped = targets.length - reachable.length;
  const first = reachable[0];
  const text = first
    ? reminderText({
        member: first.name,
        amount: formatMoney(state.group.amount, state.group.currency),
        round: state.group.round,
        group: state.group.name,
        due: roundDate(state.group, state.group.round),
        receiver: receiverOf(state)?.name ?? 'the receiver',
        mode: state.group.receiveMode,
        language,
      })
    : '';

  return (
    <div className="rounded-3xl border border-teal/30 bg-teal-tint p-5 sm:p-6" role="region" aria-label="Reminder preview">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold tracking-tight">
          Remind {reachable.length} {reachable.length === 1 ? 'member' : 'members'} on WhatsApp
        </h2>
        <div className="flex gap-1.5" role="radiogroup" aria-label="Message language">
          {(['English', 'Pidgin'] as const).map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={language === l}
              onClick={() => setLanguage(l)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${language === l ? 'bg-ink text-paper' : 'bg-white text-ink-soft'}`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      {first ? (
        <div className="mt-4 max-w-md rounded-2xl rounded-bl-md bg-white p-4 text-[15px] leading-snug shadow-sm">
          <p>{text}</p>
          <p className="mt-2 text-xs text-ink-soft">Example for {first.name}. Each member gets their own message, one to one.</p>
        </div>
      ) : (
        <p className="mt-4 text-sm text-ink-soft">Nobody here has joined on WhatsApp yet.</p>
      )}
      <ul className="mt-4 flex flex-wrap gap-2 text-sm">
        {reachable.map((m) => (
          <li key={m.id} className="rounded-full bg-white px-3 py-1">{m.name}</li>
        ))}
      </ul>
      {skipped > 0 ? (
        <p className="mt-3 text-sm text-ink-soft">
          {skipped} not messaged: they have not replied YES to join yet. Reminders are capped at 3 per round and members can mute them.
        </p>
      ) : (
        <p className="mt-3 text-sm text-ink-soft">Reminders are capped at 3 per round, and members can mute them.</p>
      )}
      <div className="mt-5 flex gap-3">
        <button
          type="button"
          disabled={reachable.length === 0}
          onClick={() => {
            dispatch({ type: 'remind', memberIds });
            onClose();
          }}
          className={btnTeal}
        >
          Send reminder
        </button>
        <button type="button" onClick={onClose} className={btnLine}>Cancel</button>
      </div>
    </div>
  );
}
