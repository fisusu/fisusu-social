const rows = [
  { name: 'Ngozi A.', status: 'Waiting', tone: 'amber' },
  { name: 'Tunde B.', status: 'Waiting', tone: 'amber' },
  { name: 'Amaka O.', status: 'Waiting', tone: 'amber' },
  { name: 'Folake S.', status: 'Paid', tone: 'teal' },
  { name: 'Ibrahim M.', status: 'Paid', tone: 'teal' },
] as const;

export function DashboardPreview() {
  return (
    <figure
      className="overflow-hidden rounded-3xl border border-line bg-card shadow-[0_24px_60px_-28px_rgba(20,35,31,0.35)]"
      aria-label="Example of the Fisusu admin dashboard"
    >
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <div>
          <p className="text-sm font-semibold">Ajo Lagos Traders</p>
          <p className="text-xs text-ink-soft">Round 4 of 10 · due Friday</p>
        </div>
        <span className="rounded-full bg-teal-tint px-3 py-1 text-xs font-medium text-teal-deep">
          Receiving this round: Folake S.
        </span>
      </div>
      <div className="px-5 pt-4">
        <div className="mb-1.5 flex justify-between text-xs text-ink-soft">
          <span>Paid this round</span>
          <span className="tabular-nums">7 of 10</span>
        </div>
        <div className="h-2 rounded-full bg-sand" role="presentation">
          <div className="h-2 w-[70%] rounded-full bg-brand" />
        </div>
      </div>
      <ul className="divide-y divide-line px-5 py-2">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center justify-between py-3 text-sm">
            <span>{r.name}</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                r.tone === 'teal' ? 'bg-teal-tint text-teal-deep' : 'bg-amber-tint text-amber-ink'
              }`}
            >
              {r.status}
            </span>
          </li>
        ))}
      </ul>
      <figcaption className="border-t border-line px-5 py-2 text-xs text-ink-soft">
        Example data.
      </figcaption>
    </figure>
  );
}
