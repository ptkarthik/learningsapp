'use client';
import { use, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
  Skeleton,
} from '@devskill/ui';
import { ContentBlocks, LessonProvider } from '@devskill/ui/content';
import {
  SECTION_KIND_VALUES,
  SKILL_LEVELS,
  levelLabel,
  sectionBodySchema,
  sectionLabel,
  type Block,
  type RevisionDto,
  type SectionBody,
  type SectionKind,
  type SkillLevel,
} from '@devskill/shared';
import { api, ApiError } from '@/lib/api';
import { contentKeys, useConcept, useLanguages, usePreview } from '@/lib/content';
import { BlockEditor, emptyBlock } from '@/components/content/block-editor';
import { EditorHeader, blockErrors } from '@/components/content/editor-chrome';

type Params = { slug: string; level: string; kind: string };

export default function SectionEditorPage({ params }: { params: Promise<Params> }) {
  const { slug, level, kind } = use(params);
  if (
    !(SKILL_LEVELS as readonly string[]).includes(level) ||
    !(SECTION_KIND_VALUES as readonly string[]).includes(kind)
  )
    return <Alert tone="danger">Unknown section.</Alert>;
  return <SectionEditor slug={slug} level={level as SkillLevel} kind={kind as SectionKind} />;
}

function SectionEditor({ slug, level, kind }: { slug: string; level: SkillLevel; kind: SectionKind }) {
  const qc = useQueryClient();
  const concept = useConcept(slug);
  const languages = useLanguages();
  const preview = usePreview(slug);
  const slot = concept.data?.sections.find((s) => s.level === level && s.kind === kind);
  const sourceId = slot?.open?.revisionId ?? slot?.published?.revisionId;
  const source = useQuery({
    queryKey: contentKeys.revision(sourceId ?? 'none'),
    queryFn: () => api<RevisionDto>(`/admin/content/revisions/${sourceId}`),
    enabled: !!sourceId,
  });

  const [blocks, setBlocks] = useState<Block[] | null>(null);
  const [loadedJson, setLoadedJson] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (concept.isPending || (sourceId && !source.data)) return;
    const initial = source.data ? (source.data.body as SectionBody).blocks : [emptyBlock('paragraph')];
    setBlocks(initial);
    setLoadedJson(JSON.stringify(initial));
    setReason(slot?.notApplicableReason ?? '');
  }, [concept.isPending, source.data?.revisionId, sourceId]);

  const save = useMutation({
    mutationFn: (payload: unknown) =>
      api<{ changed: boolean }>(`/admin/content/concepts/${slug}/sections/${level}/${kind}`, {
        method: 'PUT',
        json: payload,
      }),
    onSuccess: () => {
      setErrors({});
      setLoadedJson(JSON.stringify(blocks));
      qc.invalidateQueries({ queryKey: contentKeys.all });
    },
    onError: (e) => e instanceof ApiError && setErrors(blockErrors(e.problem.errors ?? [], 'body.blocks.')),
  });

  const saveDraft = () => {
    const r = sectionBodySchema.safeParse({ blocks });
    if (!r.success) {
      setErrors(blockErrors(r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))));
      return;
    }
    save.mutate({ body: r.data });
  };

  if (concept.error) return <Alert tone="danger">{concept.error.message}</Alert>;
  if (!concept.data || blocks === null) return <Skeleton className="h-64" />;
  const dirty = JSON.stringify(blocks) !== loadedJson;
  const errorCount = Object.keys(errors).length;

  return (
    <div className="space-y-4">
      <EditorHeader
        slug={slug}
        conceptTitle={concept.data.title}
        title={`${levelLabel(level)} · ${sectionLabel(kind)}`}
        slot={slot}
        dirty={dirty}
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-3">
          <BlockEditor
            blocks={blocks}
            onChange={setBlocks}
            languages={languages.data ?? []}
            errors={errors}
          />
          {errorCount > 0 && (
            <Alert tone="danger">
              Fix the {errorCount} highlighted field{errorCount === 1 ? '' : 's'} before saving.
            </Alert>
          )}
          {save.error && !errorCount && <Alert tone="danger">{save.error.message}</Alert>}
          {save.isSuccess && !dirty && (
            <Alert tone="success">
              {save.data.changed ? 'Draft saved.' : 'No changes since the last saved revision.'}
            </Alert>
          )}
          <div className="flex gap-2">
            <Button onClick={saveDraft} loading={save.isPending} disabled={!dirty && !!sourceId}>
              Save draft
            </Button>
            {dirty && <span className="self-center text-xs text-fg-muted">Unsaved changes</span>}
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Not applicable at this level?</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-end gap-2">
              <Field label="Reason" hint="Recorded so the gap is explicit, not forgotten." className="flex-1">
                <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
              </Field>
              <Button
                variant="secondary"
                disabled={!reason.trim()}
                loading={save.isPending}
                onClick={() => save.mutate({ notApplicableReason: reason.trim() })}
              >
                Mark not applicable
              </Button>
            </CardContent>
          </Card>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold tracking-wide text-fg-muted uppercase">Live preview</p>
          <div className="rounded-lg border border-border bg-bg p-4">
            <h3 className="mb-4 text-xl font-semibold">{sectionLabel(kind)}</h3>
            <LessonProvider
              value={{
                language: preview.data?.languages[0]?.slug ?? languages.data?.[0]?.slug ?? '',
                languages: preview.data?.languages ?? languages.data ?? [],
                implementations: preview.data?.implementations ?? [],
              }}
            >
              <ContentBlocks
                blocks={
                  sectionBodySchema.safeParse({ blocks }).success
                    ? blocks
                    : blocks.filter((b) => blockLooksRenderable(b))
                }
              />
            </LessonProvider>
          </div>
        </div>
      </div>
    </div>
  );
}

/** While editing, skip half-filled blocks in the preview instead of crashing on them. */
function blockLooksRenderable(b: Block) {
  return sectionBodySchema.safeParse({ blocks: [b] }).success;
}
