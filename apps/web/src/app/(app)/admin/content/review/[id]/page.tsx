'use client';
import Link from 'next/link';
import { use, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Skeleton,
  Textarea,
} from '@devskill/ui';
import { CodeBlock, ContentBlocks, Inline, LessonProvider } from '@devskill/ui/content';
import {
  STATUS_LABELS,
  levelLabel,
  sectionLabel,
  type ImplementationBody,
  type ReviewAction,
  type RevisionDto,
  type SectionBody,
} from '@devskill/shared';
import { api } from '@/lib/api';
import { contentKeys, useLanguages, usePreview, useQueue, useRevision } from '@/lib/content';
import { isAdmin, useMe } from '@/lib/queries';
import { StatusBadge } from '@/components/content/status-badge';

const fmt = (iso: string) => new Date(iso).toLocaleString();

function Body({
  rev,
  body,
  language,
}: {
  rev: RevisionDto;
  body: SectionBody | ImplementationBody;
  language: string;
}) {
  const preview = usePreview(rev.concept.slug);
  const languages = useLanguages();
  if (rev.entityType === 'implementation') {
    const b = body as ImplementationBody;
    const name = languages.data?.find((l) => l.slug === rev.slot.language)?.name ?? rev.slot.language!;
    return (
      <div className="space-y-2">
        <CodeBlock code={b.code} language={name} lineNotes={b.lineNotes} />
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {b.timeComplexity && (
            <>
              <dt className="text-fg-muted">Time</dt>
              <dd className="font-mono">{b.timeComplexity}</dd>
            </>
          )}
          {b.spaceComplexity && (
            <>
              <dt className="text-fg-muted">Space</dt>
              <dd className="font-mono">{b.spaceComplexity}</dd>
            </>
          )}
          {b.expectedStdout && (
            <>
              <dt className="text-fg-muted">Expected output</dt>
              <dd>
                <pre className="font-mono text-xs whitespace-pre-wrap">{b.expectedStdout}</pre>
              </dd>
            </>
          )}
          {b.languageNotes && (
            <>
              <dt className="text-fg-muted">Note</dt>
              <dd>
                <Inline text={b.languageNotes} />
              </dd>
            </>
          )}
        </dl>
      </div>
    );
  }
  return (
    <LessonProvider
      value={{
        language,
        languages: preview.data?.languages ?? languages.data ?? [],
        implementations: preview.data?.implementations ?? [],
      }}
    >
      <ContentBlocks blocks={(body as SectionBody).blocks} />
    </LessonProvider>
  );
}

export default function RevisionReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const rev = useRevision(id);
  const me = useMe();
  const queue = useQueue();
  const languages = useLanguages();
  const qc = useQueryClient();
  const [notes, setNotes] = useState('');
  const [language, setLanguage] = useState<string | null>(null);
  const act = useMutation({
    mutationFn: (action: ReviewAction) =>
      api<RevisionDto>(`/admin/content/revisions/${id}/${action.replace('_', '-')}`, {
        method: 'POST',
        json: notes.trim() ? { notes: notes.trim() } : {},
      }),
    onSuccess: () => {
      setNotes('');
      qc.invalidateQueries({ queryKey: contentKeys.all });
    },
  });

  if (rev.isPending) return <Skeleton className="h-64" />;
  if (rev.error) return <Alert tone="danger">{rev.error.message}</Alert>;
  const r = rev.data;
  const admin = isAdmin(me.data);
  const mine = !!me.data && r.authorId === me.data.id;
  const title =
    r.entityType === 'section'
      ? `${levelLabel(r.slot.level!)} · ${sectionLabel(r.slot.kind!)}`
      : `${r.slot.language} · ${r.slot.role} implementation`;
  const lang = language ?? languages.data?.[0]?.slug ?? '';
  const pending = queue.data?.filter((q) => q.revisionId !== r.revisionId) ?? [];
  const next = pending.find((q) => q.concept.slug === r.concept.slug) ?? pending[0];
  const hasCode =
    r.entityType === 'section' &&
    (r.body as SectionBody).blocks.some((b) => b.type === 'code_variants' || b.type === 'code_ref');

  return (
    <div className="space-y-4">
      <p className="text-sm text-fg-muted">
        <Link href="/admin/content/review" className="hover:text-fg">
          Review queue
        </Link>{' '}
        / {r.concept.title}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-xl font-semibold">{title}</h2>
        <StatusBadge status={r.status} />
        <span className="text-xs text-fg-muted">v{r.version}</span>
        <Button variant="secondary" size="sm" asChild>
          <Link href={`/admin/content/${r.concept.slug}/preview`}>Preview lesson</Link>
        </Button>
      </div>
      <p className="text-sm text-fg-muted">
        {r.authorKind === 'ai' ? (
          <>
            Written by AI{r.aiModel ? ` (${r.aiModel})` : ''}. Check facts, code and outputs against the
            references before approving.
          </>
        ) : (
          <>Written by {r.authorName ?? 'a former user'}.</>
        )}{' '}
        Created {fmt(r.createdAt)}.
        {r.reviewedByName && r.reviewedAt && (
          <>
            {' '}
            Last reviewed by {r.reviewedByName} on {fmt(r.reviewedAt)}.
          </>
        )}
      </p>
      {r.reviewNotes && (
        <Alert tone={r.status === 'draft' ? 'warning' : 'info'} title="Review notes">
          {r.reviewNotes}
        </Alert>
      )}
      {hasCode && (languages.data?.length ?? 0) > 0 && (
        <div className="flex flex-wrap items-center gap-1 text-sm" role="group" aria-label="Show code in">
          <span className="mr-1 text-fg-muted">Show code in</span>
          {languages.data!.map((l) => (
            <Button
              key={l.slug}
              size="sm"
              variant={l.slug === lang ? 'secondary' : 'ghost'}
              aria-pressed={l.slug === lang}
              onClick={() => setLanguage(l.slug)}
            >
              {l.name}
            </Button>
          ))}
        </div>
      )}
      <div className={r.publishedBody ? 'grid gap-4 xl:grid-cols-2' : ''}>
        {r.publishedBody && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">
                Currently published <Badge tone="success">live</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Body rev={r} body={r.publishedBody} language={lang} />
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">This revision</CardTitle>
          </CardHeader>
          <CardContent>
            <Body rev={r} body={r.body} language={lang} />
          </CardContent>
        </Card>
      </div>

      {['ai_generated', 'in_review', 'verified', 'draft'].includes(r.status) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Decision</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(r.status === 'ai_generated' || r.status === 'in_review' || r.status === 'verified') && (
              <Field
                label="Notes"
                hint="Required when requesting changes. Saved with the revision and shown to the author."
              >
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  maxLength={2000}
                />
              </Field>
            )}
            <div className="flex flex-wrap gap-2">
              {(r.status === 'ai_generated' || r.status === 'in_review') && (
                <Button
                  loading={act.isPending && act.variables === 'approve'}
                  disabled={mine}
                  title={mine ? 'You wrote this revision' : undefined}
                  onClick={() => act.mutate('approve')}
                >
                  Approve
                </Button>
              )}
              {r.status === 'verified' && admin && (
                <Button
                  loading={act.isPending && act.variables === 'publish'}
                  onClick={() => act.mutate('publish')}
                >
                  Publish
                </Button>
              )}
              {r.status === 'verified' && !admin && (
                <p className="self-center text-sm text-fg-muted">Approved. An admin will publish it.</p>
              )}
              {(r.status === 'ai_generated' || r.status === 'in_review' || r.status === 'verified') && (
                <Button
                  variant="outline"
                  disabled={!notes.trim()}
                  loading={act.isPending && act.variables === 'request_changes'}
                  onClick={() => act.mutate('request_changes')}
                >
                  Request changes
                </Button>
              )}
              {r.status === 'draft' && admin && (
                <Button variant="secondary" asChild>
                  <Link
                    href={
                      r.entityType === 'section'
                        ? `/admin/content/${r.concept.slug}/section/${r.slot.level}/${r.slot.kind}`
                        : `/admin/content/${r.concept.slug}/implementation/${r.slot.language}/${r.slot.role}`
                    }
                  >
                    Edit draft
                  </Link>
                </Button>
              )}
            </div>
            {act.error && <Alert tone="danger">{act.error.message}</Alert>}
            {act.isSuccess && (
              <Alert tone="success">
                Done — {STATUS_LABELS[act.data.status].toLowerCase()}.
                {next && (
                  <>
                    {' '}
                    <Link href={`/admin/content/review/${next.revisionId}`} className="font-medium underline">
                      Next: {next.concept.title} · {next.slotLabel}
                    </Link>
                  </>
                )}
              </Alert>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
