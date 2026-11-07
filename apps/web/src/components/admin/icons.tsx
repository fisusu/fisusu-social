const base = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
type P = { className?: string };
const I = (d: string | string[]) => function Icon({ className = 'size-[1.15rem]' }: P) {
  return <svg {...base} className={className}>{(Array.isArray(d) ? d : [d]).map((x) => <path key={x} d={x} />)}</svg>;
};

export const IconOverview = I(['M4 4h7v7H4z', 'M13 4h7v4h-7z', 'M13 10h7v10h-7z', 'M4 13h7v7H4z']);
export const IconPayments = I(['M3 7h18v12H3z', 'M3 11h18', 'M7 15h3']);
export const IconMembers = I(['M16 20v-1.5A3.5 3.5 0 0 0 12.5 15h-5A3.5 3.5 0 0 0 4 18.5V20', 'M10 11.5a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5Z', 'M20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35', 'M15.5 5.2a3.25 3.25 0 0 1 0 6.1']);
export const IconSchedule = I(['M4 6h16v14H4z', 'M4 10h16', 'M8 3v4', 'M16 3v4']);
export const IconTeam = I(['M12 3 4 6v5c0 5 3.4 8.4 8 10 4.6-1.6 8-5 8-10V6l-8-3Z', 'M9.5 12l1.8 1.8 3.4-3.6']);
export const IconSettings = I(['M4 7h9', 'M17 7h3', 'M4 17h3', 'M11 17h9', 'M15 4.5v5', 'M9 14.5v5']);
export const IconSecurity = I(['M7 11V8a5 5 0 0 1 10 0v3', 'M5 11h14v9H5z', 'M12 15v2']);
export const IconSun = I(['M12 3v2m0 14v2M5.6 5.6 7 7m10 10 1.4 1.4M3 12h2m14 0h2M5.6 18.4 7 17M17 7l1.4-1.4', 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z']);
export const IconMoon = I('M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z');
export const IconMonitor = I(['M3 5h18v11H3z', 'M9 20h6', 'M12 16v4']);
export const IconChevron = I('m6 9 6 6 6-6');
export const IconSignOut = I(['M9 4H5v16h4', 'M16 8l4 4-4 4', 'M20 12H9']);
export const IconMoney = I(['M12 3v18', 'M16 7.5c0-1.4-1.8-2.5-4-2.5s-4 1.1-4 2.5S9.8 10 12 10s4 1.1 4 2.5S14.2 15 12 15s-4-1.1-4-2.5']);
export const IconCheck = I('m5 12.5 4.5 4.5L19 7.5');
export const IconClock = I(['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 7v5l3 2']);
export const IconAlert = I(['M12 4 3 20h18L12 4Z', 'M12 10v4', 'M12 17.2v.1']);
