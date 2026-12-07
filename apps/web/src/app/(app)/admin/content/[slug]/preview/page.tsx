'use client';
import Link from 'next/link';
import { use } from 'react';
import { Alert, Skeleton } from '@devskill/ui';
import { usePreview } from '@/lib/content';
import { isAdmin, useMe } from '@/lib/queries';
import { LessonView } from '@/components/content/lesson-view';

export default function PreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const preview = usePreview(slug);
  const me = useMe();
  if (preview.isPending) return <Skeleton className="h-64" />;
  if (preview.error) return <Alert tone="danger">{preview.error.message}</Alert>;
  return (
    <div className="space-y-4">
      <Link
        href={isAdmin(me.data) ? `/admin/content/${slug}` : '/admin/content/review'}
        className="text-sm text-accent hover:text-accent-hover"
      >
        ← Back to {isAdmin(me.data) ? 'editor' : 'review queue'}
      </Link>
      <LessonView lesson={preview.data} />
    </div>
  );
}
