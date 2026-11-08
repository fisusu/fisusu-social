'use client';

import { Bell, Link2, Ticket, Users } from 'lucide-react';
import { useState } from 'react';
import {
  Badge, Button, Callout, Card, CopyField, EmptyState, Field, FilterChips, GradientText, HighlightCard, IconTile, Input, LinkCard, NameCell,
  PageHeader, SearchInput, SegmentedControl, Select, SideNote, StatGrid, StepRow, Switch, Tabs, TableCard, TBody, Td, Th, THead, Tag, TextLink, Tr, initials,
} from '@/components/ui';

const swatches: [string, string][] = [
  ['canvas', 'bg-canvas'], ['surface', 'bg-surface'], ['ink', 'bg-ink'], ['ink-strong', 'bg-ink-strong'], ['ink-label', 'bg-ink-label'], ['ink-body', 'bg-ink-body'],
  ['ink-muted', 'bg-ink-muted'], ['ink-subtle', 'bg-ink-subtle'], ['ink-faint', 'bg-ink-faint'], ['line', 'bg-line'], ['line-strong', 'bg-line-strong'],
  ['brand-25', 'bg-brand-25'], ['brand-50', 'bg-brand-50'], ['brand-100', 'bg-brand-100'], ['brand-400', 'bg-brand-400'], ['brand-700', 'bg-brand-700'],
  ['test-bg', 'bg-test-bg'], ['test-fg', 'bg-test-fg'],
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-12">
      <h2 className="type-h2 mb-4">{title}</h2>
      {children}
    </section>
  );
}

export default function UiKit() {
  const [seg, setSeg] = useState('all');
  const [tab, setTab] = useState('overview');
  const [on, setOn] = useState(true);
  const [q, setQ] = useState('');
  const [chips, setChips] = useState({ a: true, b: false, c: false });

  return (
    <>
      <PageHeader title="UI kit" subtitle="Every component, once, for visual review. Nothing here is real data." />

      <Section title="Colour tokens">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {swatches.map(([n, cls]) => (
            <div key={n} className="rounded-sm border border-line bg-surface p-2">
              <div className={`h-10 rounded-xs border border-line ${cls}`} />
              <p className="type-small mt-1.5">{n}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type scale">
        <Card className="space-y-3">
          <p className="type-h1">Page title 25 / 35 · 500</p>
          <p className="type-h2">Section title 20 / 25 · 500</p>
          <p className="type-h3">Card title 16 / 25 · 500</p>
          <p className="type-subtitle">Page subtitle 14 / 20 · 300</p>
          <p className="type-desc">Card description 14 / 20 · 400</p>
          <p className="type-label">Card label 16 / 24 · 600</p>
          <p className="type-body">Body 16 / 24 · 400</p>
          <p className="type-stat-label">Stat label</p>
          <p className="type-stat-hero">₦1,250,000</p>
          <p className="type-stat">120,000</p>
          <p className="type-desc">Inline code: <span className="type-code">/connect ABCD1234</span></p>
          <p className="type-h1"><GradientText>Gradient text</GradientText> is for the welcome headline only</p>
        </Card>
      </Section>

      <Section title="Buttons and links">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Primary</Button>
          <Button variant="primary" disabled>Disabled</Button>
          <Button icon={<Bell className="size-4" strokeWidth={1.5} />}>Secondary with icon</Button>
          <Button disabled>Disabled</Button>
          <TextLink href="#">Inline link</TextLink>
          <TextLink href="#" cta>Call to action</TextLink>
        </div>
      </Section>

      <Section title="Inputs">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Text input" htmlFor="kit-in" hint="Helper text under the field."><Input id="kit-in" placeholder="Placeholder" /></Field>
          <Field label="Select" htmlFor="kit-sel"><Select id="kit-sel" className="!w-full"><option>Weekly</option><option>Monthly</option></Select></Field>
          <div><p className="type-body mb-1">Search</p><SearchInput label="Search the kit" value={q} onChange={setQ} placeholder="Search members" /></div>
        </div>
      </Section>

      <Section title="Segmented control, filter chips, tabs, switch">
        <div className="flex flex-wrap items-center gap-6">
          <SegmentedControl label="Filter" value={seg} onChange={setSeg} options={[{ value: 'all', label: 'All' }, { value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} />
          <FilterChips label="Filters" chips={(['a', 'b', 'c'] as const).map((k) => ({ id: k, label: ['Confirmed', 'Awaiting', 'To pay'][['a', 'b', 'c'].indexOf(k)]!, on: chips[k], toggle: () => setChips({ ...chips, [k]: !chips[k] }) }))} />
          <Switch checked={on} onChange={setOn} label="Example switch" />
        </div>
        <div className="mt-6">
          <Tabs label="Example tabs" value={tab} onChange={setTab} tabs={[{ value: 'overview', label: 'Overview' }, { value: 'activity', label: 'Activity' }, { value: 'settings', label: 'Settings' }]} />
        </div>
      </Section>

      <Section title="Badges and tags">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="on">On</Badge><Badge variant="off">Off</Badge><Badge variant="action">Needs your approval</Badge><Badge variant="warn">Late</Badge><Tag>Lagos</Tag>
        </div>
      </Section>

      <Section title="Cards">
        <div className="grid gap-4 md:grid-cols-3">
          <Card><IconTile><Users className="size-4" strokeWidth={1.5} /></IconTile><p className="type-label mt-3">Card</p><p className="type-desc mt-1">White, 1px border, shadow-sm at most.</p></Card>
          <LinkCard href="#" icon={<Link2 className="size-5" strokeWidth={1.5} />} title="Link card" description="The whole card is a link." />
          <SideNote icon={<Ticket className="size-4" strokeWidth={1.5} />} label="Side note">A short note for the right rail.</SideNote>
        </div>
        <HighlightCard className="mt-4" title="Highlight card" subtitle="A checklist or onboarding block.">
          <StepRow title="A step to do" description="One line that says what it is and why." href="#" />
          <StepRow title="Another step" href="#" />
        </HighlightCard>
      </Section>

      <Section title="Stat grid">
        <StatGrid hero={{ label: 'Hero stat', value: '₦120,000', hint: 'One line of context' }} cells={[{ label: 'First', value: '5/10', info: 'What this counts' }, { label: 'Second', value: 2 }, { label: 'Third', value: 3 }, { label: 'Fourth', value: 0 }]} />
      </Section>

      <Section title="Table">
        <TableCard caption="Example table" toolbar={<><SegmentedControl label="Show" value={seg} onChange={setSeg} options={[{ value: 'all', label: 'All' }, { value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} /><SearchInput label="Search" value={q} onChange={setQ} /></>}>
          <THead><Tr><Th>Member</Th><Th>Status</Th><Th className="text-right">Enabled</Th></Tr></THead>
          <TBody>
            <Tr><Td rowHeader><NameCell tile={initials('Folake Salami')} name="Folake S." tag="Lagos" /></Td><Td><Badge variant="on">Joined</Badge></Td><Td className="text-right"><Switch checked={on} onChange={setOn} label="Enabled" /></Td></Tr>
            <Tr><Td rowHeader><NameCell tile={initials('Tunde Bello')} name="Tunde B." tag="London" /></Td><Td><Badge variant="off">Invited</Badge></Td><Td className="text-right"><Switch checked={false} onChange={() => undefined} label="Enabled" /></Td></Tr>
          </TBody>
        </TableCard>
      </Section>

      <Section title="Empty state, callout, copy field">
        <Card className="mb-4 !p-0"><EmptyState title="Nothing here yet" description="One line that says what will appear and how to start." action={<Button variant="primary">Do the first thing</Button>} /></Card>
        <Callout title="A tip">
          <ul className="list-disc space-y-1 pl-5"><li>Short bullet one.</li><li>Short bullet two.</li></ul>
        </Callout>
        <div className="mt-4 max-w-xl"><CopyField icon={<Ticket className="size-4" strokeWidth={1.5} />} label="Invite code" value="YHOYH5AI" /></div>
      </Section>
    </>
  );
}
