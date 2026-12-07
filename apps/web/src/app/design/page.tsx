'use client';
import { useState } from 'react';
import { Info } from 'lucide-react';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  ChoiceGroup,
  EmptyState,
  Field,
  Input,
  Kbd,
  Progress,
  Select,
  Skeleton,
  Stat,
} from '@devskill/ui';
import { PublicHeader } from '@/components/public-header';

const SWATCHES = [
  'bg',
  'surface',
  'surface-2',
  'surface-3',
  'border',
  'border-strong',
  'fg',
  'fg-muted',
  'fg-subtle',
  'accent',
  'accent-soft',
  'success',
  'warning',
  'danger',
  'chart-1',
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-fg-subtle">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignSystemPage() {
  const [choice, setChoice] = useState<'a' | 'b'>('a');
  return (
    <>
      <PublicHeader />
      <main id="main" className="mx-auto max-w-5xl space-y-10 px-4 py-10">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Design system</h1>
          <p className="mt-2 text-fg-muted">
            Tokens and components from <code className="font-mono text-sm">@devskill/ui</code>. Toggle the
            theme in the header to check both modes.
          </p>
        </div>
        <Section title="Colour tokens">
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {SWATCHES.map((s) => (
              <div key={s} className="text-xs">
                <div className="h-12 rounded-md border border-border" style={{ background: `var(--${s})` }} />
                <code className="mt-1 block font-mono text-fg-muted">--{s}</code>
              </div>
            ))}
          </div>
        </Section>
        <Section title="Typography">
          <p className="text-4xl font-semibold tracking-tight">Inter, display</p>
          <p className="text-xl font-semibold">Section heading</p>
          <p className="text-fg-muted">Body text in the muted ink for secondary copy.</p>
          <pre className="overflow-x-auto rounded-md border border-border bg-surface-2 p-3 font-mono text-sm">
            {'int mid = lo + (hi - lo) / 2; // JetBrains Mono'}
          </pre>
        </Section>
        <Section title="Buttons">
          <div className="flex flex-wrap gap-2">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button variant="link">Link</Button>
            <Button loading>Saving</Button>
            <Button disabled>Disabled</Button>
          </div>
        </Section>
        <Section title="Status badges">
          <div className="flex flex-wrap gap-2">
            <Badge tone="success">Verified</Badge>
            <Badge tone="info">Reviewed</Badge>
            <Badge tone="warning">AI draft</Badge>
            <Badge tone="danger">Failed</Badge>
            <Badge tone="accent">Accent</Badge>
            <Badge>Neutral</Badge>
          </div>
        </Section>
        <Section title="Forms">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email" hint="We never share it.">
              <Input placeholder="you@example.com" />
            </Field>
            <Field label="Password" error="Use at least 10 characters">
              <Input type="password" defaultValue="short" />
            </Field>
            <Field label="Language">
              <Select defaultValue="ts">
                <option value="ts">TypeScript</option>
                <option value="java">Java</option>
              </Select>
            </Field>
          </div>
          <ChoiceGroup
            name="demo"
            legend="Choice group"
            value={choice}
            onChange={setChoice}
            options={[
              { value: 'a', label: 'Option A', description: 'Native radio underneath' },
              { value: 'b', label: 'Option B', description: 'Keyboard: arrow keys' },
            ]}
          />
        </Section>
        <Section title="Feedback">
          <div className="space-y-2">
            <Alert tone="info" title="Info">
              Neutral notice.
            </Alert>
            <Alert tone="success">Changes saved.</Alert>
            <Alert tone="warning" title="AI-generated">
              This explanation has not been reviewed yet.
            </Alert>
            <Alert tone="danger">Something went wrong.</Alert>
          </div>
          <Progress value={64} label="Example progress" />
          <div className="flex flex-wrap items-center gap-3">
            <Skeleton className="h-8 w-40" />
            <Avatar name="Asha Rao" />
            <span className="text-sm text-fg-muted">
              Press <Kbd>Ctrl</Kbd> <Kbd>K</Kbd>
            </span>
          </div>
        </Section>
        <Section title="Cards & empty states">
          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Card title</CardTitle>
                <CardDescription>Supporting description.</CardDescription>
              </CardHeader>
              <CardContent>
                <Stat label="Streak" value="12 days" hint="Longest: 20" />
              </CardContent>
              <CardFooter>
                <Button size="sm">Action</Button>
              </CardFooter>
            </Card>
            <EmptyState
              icon={<Info />}
              title="Nothing here yet"
              description="Empty states explain what will appear and why."
            />
          </div>
        </Section>
      </main>
    </>
  );
}
