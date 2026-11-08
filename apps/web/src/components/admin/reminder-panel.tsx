'use client';

import { useState } from 'react';
import { Button, Callout, SegmentedControl, Tag } from '@/components/ui';
import { formatMoney } from '@/lib/circle';
import { receiverOf, reminderText, roundDate, type MessageLanguage } from '@/lib/admin/model';
import { useAdmin } from './store';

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
    <div role="region" aria-label="Reminder preview">
      <Callout title={`Remind ${reachable.length} ${reachable.length === 1 ? 'member' : 'members'} on WhatsApp`}>
        <div className="mb-3 mt-1">
          <SegmentedControl label="Message language" value={language} onChange={setLanguage} options={[{ value: 'English', label: 'English' }, { value: 'Pidgin', label: 'Pidgin' }]} />
        </div>
        {first ? (
          <div className="max-w-md rounded-lg border border-line bg-surface p-4">
            <p className="type-cell text-ink">{text}</p>
            <p className="type-small mt-2">Example for {first.name}. Each member gets their own message, one to one.</p>
          </div>
        ) : (
          <p>Nobody here has joined on WhatsApp yet.</p>
        )}
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {reachable.map((m) => <li key={m.id}><Tag>{m.name}</Tag></li>)}
        </ul>
        <p className="mt-3">
          {skipped > 0 ? `${skipped} not messaged: they have not replied YES to join yet. ` : ''}
          Reminders are capped at 3 per round, and members can mute them.
        </p>
        <div className="mt-4 flex gap-2">
          <Button variant="primary" disabled={reachable.length === 0} onClick={() => { dispatch({ type: 'remind', memberIds }); onClose(); }}>Send reminder</Button>
          <Button onClick={onClose}>Cancel</Button>
        </div>
      </Callout>
    </div>
  );
}
