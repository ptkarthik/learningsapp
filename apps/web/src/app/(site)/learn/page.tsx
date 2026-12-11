import Link from 'next/link';
import type { Metadata } from 'next';
import { BookOpen } from 'lucide-react';
import { Card, EmptyState } from '@devskill/ui';
import type { CategoryDto } from '@devskill/shared';
import { serverApi } from '@/lib/server-api';

export const metadata: Metadata = { title: 'Catalogue', description: 'Browse technologies and concepts.' };
export const dynamic = 'force-dynamic';

export default async function CataloguePage() {
  const categories = (await serverApi<CategoryDto[]>('/catalogue')) ?? [];
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Catalogue</h1>
        <p className="mt-1 text-fg-muted">
          Lessons are drafted and checked by AI, and their code examples are run before publication. They
          have not yet been reviewed by a human expert.
        </p>
      </header>
      {categories.length === 0 ? (
        <EmptyState
          icon={<BookOpen />}
          title="Nothing published yet"
          description="Lessons appear here once an editor has reviewed and published them."
        />
      ) : (
        categories.map((c) => (
          <section key={c.slug} aria-labelledby={`cat-${c.slug}`} className="space-y-3">
            <div>
              <h2 id={`cat-${c.slug}`} className="text-lg font-semibold">
                {c.name}
              </h2>
              {c.description && <p className="text-sm text-fg-muted">{c.description}</p>}
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {c.technologies.map((t) => (
                <li key={t.slug}>
                  <Link
                    href={`/learn/${t.slug}`}
                    className="group block h-full rounded-lg focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <Card className="h-full p-4 transition-colors group-hover:border-border-strong">
                      <p className="font-medium group-hover:text-accent">{t.name}</p>
                      {t.summary && <p className="mt-1 line-clamp-3 text-sm text-fg-muted">{t.summary}</p>}
                      <p className="mt-3 text-xs text-fg-subtle">
                        {t.conceptCount === 0
                          ? 'No lessons published yet'
                          : `${t.conceptCount} lesson${t.conceptCount === 1 ? '' : 's'}`}
                      </p>
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
