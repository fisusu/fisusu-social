type Bubble = { from: 'admin' | 'bot'; text: string; action?: string };

const messages: Bubble[] = [
  { from: 'admin', text: 'Who has not paid this round?' },
  {
    from: 'bot',
    text: 'Round 4 of 10 · 7 of 10 paid.\nStill waiting on Ngozi, Tunde and Amaka. Due Friday.',
    action: 'Send them a reminder',
  },
  { from: 'admin', text: 'Yes, send it' },
  { from: 'bot', text: 'Done. I will tell you the moment each one pays.' },
];

export function ChatDemo({ compact = false }: { compact?: boolean }) {
  return (
    <figure
      className="overflow-hidden rounded-3xl border border-line bg-white shadow-[0_24px_60px_-28px_rgba(20,35,31,0.35)]"
      aria-label="Example WhatsApp conversation with Fisusu"
    >
      <div className="flex items-center gap-3 bg-teal px-4 py-3 text-white">
        <span className="grid size-9 place-items-center rounded-full bg-white/15 text-sm font-semibold">
          F
        </span>
        <div className="leading-tight">
          <p className="text-sm font-semibold">Fisusu · Ajo Lagos Traders</p>
          <p className="text-xs text-white/75">Round 4 of 10</p>
        </div>
      </div>
      <div className={`space-y-2.5 bg-[#efeae2] p-4 ${compact ? '' : 'sm:p-5'}`}>
        {(compact ? messages.slice(1, 2) : messages).map((m, i) => (
          <div key={i} className={`flex ${m.from === 'admin' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2 text-[15px] leading-snug shadow-sm ${
                m.from === 'admin' ? 'rounded-br-md bg-[#d9fdd3]' : 'rounded-bl-md bg-white'
              }`}
            >
              {m.text}
              {m.action ? (
                <span className="mt-2 block rounded-lg border border-teal/30 bg-teal-tint px-3 py-1.5 text-center text-sm font-medium text-teal-deep">
                  {m.action}
                </span>
              ) : null}
            </div>
          </div>
        ))}
      </div>
      <figcaption className="border-t border-line bg-white px-4 py-2 text-xs text-ink-soft">
        {compact ? 'Example message.' : 'Example conversation. Names and numbers are illustrative.'}
      </figcaption>
    </figure>
  );
}
