import Link from 'next/link';
import { BookOpenCheck, Code2, GitBranch, ShieldCheck, Sparkles, Workflow } from 'lucide-react';
import { Badge, Button } from '@devskill/ui';
import { PublicHeader } from '@/components/public-header';

const PILLARS = [
  {
    icon: BookOpenCheck,
    title: 'Concepts, four levels deep',
    body: 'Every topic follows one structure, from a plain-English explanation and an everyday analogy to internals, common mistakes and interview questions.',
  },
  {
    icon: Code2,
    title: 'Real code, safely executed',
    body: 'Run Java, Python, JavaScript, TypeScript, C, C++ and C# in an isolated sandbox. Your code never runs on our application servers.',
  },
  {
    icon: Workflow,
    title: 'See algorithms move',
    body: 'Step through sorting, searching and graph algorithms with the matching line of code highlighted in your language.',
  },
  {
    icon: GitBranch,
    title: 'Tester to SDET to QA architect',
    body: 'A complete automation-engineering path: Playwright, Selenium, API testing, CI/CD, framework design and AI-assisted testing.',
  },
  {
    icon: Sparkles,
    title: 'An AI tutor that cites its sources',
    body: 'Explanations at your depth, grounded in reviewed lessons, with clear labels for anything that is the model’s general knowledge.',
  },
  {
    icon: ShieldCheck,
    title: 'Credentials you have to earn',
    body: 'Platform-issued certificates require server-graded assessments, coding challenges and projects. Watching videos never counts.',
  },
];

export default function Home() {
  return (
    <>
      <PublicHeader />
      <main id="main">
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-16 sm:pt-24">
          <Badge tone="accent" className="mb-5">
            Early access · being built in public phases
          </Badge>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">
            Learn how technology actually works, then{' '}
            <span className="text-accent">prove you can use it.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-fg-muted">
            DevSkill AI takes students, developers and testers from first principles to production-grade skill
            with structured lessons, runnable code, visual algorithms, adaptive practice and an AI tutor.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" asChild>
              <Link href="/sign-up">Create a free account</Link>
            </Button>
            <Button size="lg" variant="secondary" asChild>
              <Link href="/learn">Browse the catalogue</Link>
            </Button>
          </div>
        </section>
        <section aria-labelledby="pillars" className="border-t border-border bg-surface-2/50">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <h2 id="pillars" className="text-sm font-semibold uppercase tracking-wide text-fg-subtle">
              What DevSkill AI is building
            </h2>
            <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {PILLARS.map((p) => (
                <li key={p.title} className="rounded-lg border border-border bg-surface p-5">
                  <p.icon className="size-5 text-accent" aria-hidden="true" />
                  <h3 className="mt-3 font-semibold">{p.title}</h3>
                  <p className="mt-1 text-sm text-fg-muted">{p.body}</p>
                </li>
              ))}
            </ul>
            <p className="mt-8 text-sm text-fg-muted">
              Available today: accounts, a personalised learner profile and activity tracking. Lessons, the
              playground and the visual lab arrive in the next phases.
            </p>
          </div>
        </section>
      </main>
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-6 text-xs text-fg-subtle">
          <span>© {new Date().getFullYear()} DevSkill AI</span>
          <Link href="/design" className="hover:text-fg">
            Design system
          </Link>
        </div>
      </footer>
    </>
  );
}
