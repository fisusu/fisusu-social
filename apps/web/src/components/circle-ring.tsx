/**
 * The Fisusu circle: one dot per member around a ring, like the logo.
 * Amber = receives this round, teal = has paid, outline = still to pay.
 */
export function CircleRing({
  total,
  paid,
  states,
  size = 220,
  children,
  label,
}: {
  total: number;
  /** Members (not counting the one receiving) who have paid. */
  paid: number;
  /** Optional per-member state after the receiver (index 0 here is member 2). Overrides `paid`. */
  states?: Array<'paid' | 'reported' | 'due'>;
  size?: number;
  children?: React.ReactNode;
  label: string;
}) {
  const r = 40;
  const dot = total <= 12 ? 6.2 : total <= 20 ? 4.6 : 3.6;
  const points = Array.from({ length: total }, (_, i) => {
    const a = ((-90 + (i * 360) / total) * Math.PI) / 180;
    return { x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a) };
  });
  return (
    <div className="relative mx-auto" style={{ width: size, height: size, maxWidth: '100%' }}>
      <svg viewBox="0 0 100 100" role="img" aria-label={label} className="size-full overflow-visible">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--color-line-strong)" strokeWidth="0.6" strokeDasharray="1.2 2.2" />
        {points.map((p, i) => {
          if (i === 0) {
            return (
              <g key={i}>
                <circle className="breathe" cx={p.x} cy={p.y} r={dot * 1.5} fill="var(--color-ink)" />
                <circle cx={p.x} cy={p.y} r={dot * 1.25} fill="var(--color-ink)" />
              </g>
            );
          }
          const st = states ? (states[i - 1] ?? 'due') : i <= paid ? 'paid' : 'due';
          return (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={dot}
              fill={st === 'paid' ? 'var(--color-brand-ink)' : st === 'reported' ? 'var(--color-brand-100)' : 'var(--color-surface)'}
              stroke={st === 'reported' ? 'var(--color-brand-400)' : st === 'paid' ? 'var(--color-brand-ink)' : 'var(--color-line-strong)'}
              strokeWidth={st === 'paid' ? 0 : 1.3}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="max-w-[58%] text-center">{children}</div>
      </div>
    </div>
  );
}
