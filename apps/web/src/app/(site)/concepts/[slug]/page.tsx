import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import type { CategoryDto, LessonDto, TechnologyDto } from '@devskill/shared';
import { serverApi } from '@/lib/server-api';
import { LessonView } from '@/components/content/lesson-view';
import { TopicSidebar } from '@/components/content/topic-sidebar';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ lang?: string; level?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = await serverApi<LessonDto>(`/concepts/${encodeURIComponent((await params).slug)}`);
  return { title: lesson?.title ?? 'Not found', description: lesson?.summary ?? undefined };
}

export default async function ConceptPage({ params, searchParams }: Props) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const lesson = await serverApi<LessonDto>(`/concepts/${encodeURIComponent(slug)}`);
  if (!lesson) notFound();
  const primary = lesson.technologies.find((t) => t.isPrimary) ?? lesson.technologies[0];
  const [tech, catalogue] = primary
    ? await Promise.all([
        serverApi<TechnologyDto>(`/catalogue/technologies/${encodeURIComponent(primary.slug)}`),
        serverApi<CategoryDto[]>('/catalogue'),
      ])
    : [null, null];

  const view = <LessonView lesson={lesson} initialLanguage={sp.lang} initialLevel={sp.level} />;
  if (!tech || !catalogue) return <div className="mx-auto max-w-6xl">{view}</div>;
  return (
    <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
      <aside>
        <TopicSidebar
          tech={{ slug: tech.slug, name: tech.name }}
          concepts={tech.concepts}
          currentSlug={lesson.slug}
          catalogue={catalogue}
        />
      </aside>
      <div className="min-w-0">{view}</div>
    </div>
  );
}
