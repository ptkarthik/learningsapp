import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ExternalLink } from 'lucide-react';
import { Badge, Card, EmptyState } from '@devskill/ui';
import { levelLabel, type CategoryDto, type TechnologyDto } from '@devskill/shared';
import { TopicSidebar } from '@/components/content/topic-sidebar';
import { serverApi } from '@/lib/server-api';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ tech: string }> }): Promise<Metadata> {
  const t = await serverApi<TechnologyDto>(
    `/catalogue/technologies/${encodeURIComponent((await params).tech)}`,
  );
  return { title: t?.name ?? 'Not found', description: t?.summary ?? undefined };
}

export default async function TechnologyPage({ params }: { params: Promise<{ tech: string }> }) {
  const t = await serverApi<TechnologyDto>(
    `/catalogue/technologies/${encodeURIComponent((await params).tech)}`,
  );
  if (!t) notFound();
  const catalogue = (await serverApi<CategoryDto[]>('/catalogue')) ?? [];
  return (
    <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
      <aside>
        <TopicSidebar tech={{ slug: t.slug, name: t.name }} concepts={t.concepts} catalogue={catalogue} />
      </aside>
      <div className="min-w-0 space-y-6">
        <nav aria-label="Breadcrumb" className="text-sm text-fg-muted">
          <Link href="/learn" className="hover:text-fg">
            Catalogue
          </Link>{' '}
          / <span>{t.category.name}</span>
        </nav>
        <header className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">{t.name}</h1>
          {t.summary && <p className="max-w-3xl text-fg-muted">{t.summary}</p>}
          <div className="flex flex-wrap gap-3 text-sm">
            {t.docsUrl && (
              <a
                href={t.docsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-accent hover:text-accent-hover"
              >
                Official documentation <ExternalLink aria-hidden="true" className="size-3.5" />
              </a>
            )}
            {t.homepageUrl && t.homepageUrl !== t.docsUrl && (
              <a
                href={t.homepageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-accent hover:text-accent-hover"
              >
                Website <ExternalLink aria-hidden="true" className="size-3.5" />
              </a>
            )}
          </div>
        </header>
        <section aria-labelledby="lessons" className="space-y-3">
          <h2 id="lessons" className="text-lg font-semibold">
            Lessons
          </h2>
          {t.concepts.length === 0 ? (
            <EmptyState
              title="No lessons published yet"
              description="Lessons for this technology are still being written or reviewed."
            />
          ) : (
            <ul className="space-y-2">
              {t.concepts.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`/concepts/${c.slug}`}
                    className="group block rounded-lg focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <Card className="flex flex-wrap items-center gap-3 p-4 group-hover:border-border-strong">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium group-hover:text-accent">{c.title}</p>
                        {c.summary && <p className="text-sm text-fg-muted">{c.summary}</p>}
                      </div>
                      <Badge>{levelLabel(c.baseDifficulty)}</Badge>
                      {c.estMinutes && <span className="text-xs text-fg-subtle">{c.estMinutes} min</span>}
                    </Card>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
