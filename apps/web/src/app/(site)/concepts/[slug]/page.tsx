import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import type { LessonDto } from '@devskill/shared';
import { serverApi } from '@/lib/server-api';
import { LessonView } from '@/components/content/lesson-view';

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
  return <LessonView lesson={lesson} initialLanguage={sp.lang} initialLevel={sp.level} />;
}
