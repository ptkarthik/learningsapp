'use client';
import { use, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { Alert, Button, Field, Input, Skeleton, Textarea } from '@devskill/ui';
import { CodeBlock } from '@devskill/ui/content';
import { implementationBodySchema, type ImplementationBody, type RevisionDto } from '@devskill/shared';
import { api, ApiError } from '@/lib/api';
import { contentKeys, useConcept, useLanguages } from '@/lib/content';
import { EditorHeader } from '@/components/content/editor-chrome';

type Params = { slug: string; language: string; role: string };
type Form = {
  code: string;
  timeComplexity: string;
  spaceComplexity: string;
  expectedStdout: string;
  languageNotes: string;
  lineNotes: { from: string; to: string; note: string }[];
};

const toForm = (b?: ImplementationBody): Form => ({
  code: b?.code ?? '',
  timeComplexity: b?.timeComplexity ?? '',
  spaceComplexity: b?.spaceComplexity ?? '',
  expectedStdout: b?.expectedStdout ?? '',
  languageNotes: b?.languageNotes ?? '',
  lineNotes: (b?.lineNotes ?? []).map((n) => ({ from: String(n.from), to: String(n.to), note: n.note })),
});
const toBody = (f: Form) => ({
  code: f.code,
  timeComplexity: f.timeComplexity || undefined,
  spaceComplexity: f.spaceComplexity || undefined,
  expectedStdout: f.expectedStdout || undefined,
  languageNotes: f.languageNotes || undefined,
  lineNotes: f.lineNotes.map((n) => ({ from: Number(n.from), to: Number(n.to), note: n.note })),
});

export default function ImplementationEditorPage({ params }: { params: Promise<Params> }) {
  const { slug, language, role } = use(params);
  const qc = useQueryClient();
  const concept = useConcept(slug);
  const languages = useLanguages();
  const slot = concept.data?.implementations.find((i) => i.language === language && i.role === role);
  const sourceId = slot?.open?.revisionId ?? slot?.published?.revisionId;
  const source = useQuery({
    queryKey: contentKeys.revision(sourceId ?? 'none'),
    queryFn: () => api<RevisionDto>(`/admin/content/revisions/${sourceId}`),
    enabled: !!sourceId,
  });
  const [form, setForm] = useState<Form | null>(null);
  const [loaded, setLoaded] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (concept.isPending || (sourceId && !source.data)) return;
    const f = toForm(source.data?.body as ImplementationBody | undefined);
    setForm(f);
    setLoaded(JSON.stringify(f));
  }, [concept.isPending, source.data?.revisionId, sourceId]);

  const save = useMutation({
    mutationFn: (body: unknown) =>
      api<{ changed: boolean }>(`/admin/content/concepts/${slug}/implementations/${language}/${role}`, {
        method: 'PUT',
        json: { body },
      }),
    onSuccess: () => {
      setErrors({});
      setLoaded(JSON.stringify(form));
      qc.invalidateQueries({ queryKey: contentKeys.all });
    },
    onError: (e) =>
      e instanceof ApiError &&
      setErrors(
        Object.fromEntries((e.problem.errors ?? []).map((i) => [i.path.replace(/^body\./, ''), i.message])),
      ),
  });

  if (concept.error) return <Alert tone="danger">{concept.error.message}</Alert>;
  if (!concept.data || !form) return <Skeleton className="h-64" />;
  const langName = languages.data?.find((l) => l.slug === language)?.name ?? language;
  const dirty = JSON.stringify(form) !== loaded;
  const set =
    (k: keyof Omit<Form, 'lineNotes'>) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm({ ...form, [k]: e.target.value });
  const submit = () => {
    const r = implementationBodySchema.safeParse(toBody(form));
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message])));
      return;
    }
    save.mutate(r.data);
  };

  return (
    <div className="space-y-4">
      <EditorHeader
        slug={slug}
        conceptTitle={concept.data.title}
        title={`${langName} · ${role} implementation`}
        slot={slot}
        dirty={dirty}
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-4">
          <Field
            label="Code"
            hint="A complete program, so the Phase 3 sandbox can run it."
            error={errors.code}
          >
            <Textarea
              value={form.code}
              onChange={set('code')}
              rows={16}
              className="font-mono text-xs"
              spellCheck={false}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Time complexity" error={errors.timeComplexity}>
              <Input value={form.timeComplexity} onChange={set('timeComplexity')} placeholder="O(log n)" />
            </Field>
            <Field label="Space complexity" error={errors.spaceComplexity}>
              <Input value={form.spaceComplexity} onChange={set('spaceComplexity')} placeholder="O(1)" />
            </Field>
          </div>
          <Field
            label="Expected output"
            hint="What the program prints. Checked automatically once execution arrives."
            error={errors.expectedStdout}
          >
            <Textarea
              value={form.expectedStdout}
              onChange={set('expectedStdout')}
              rows={3}
              className="font-mono text-xs"
            />
          </Field>
          <Field label="Language note (optional)" error={errors.languageNotes}>
            <Textarea value={form.languageNotes} onChange={set('languageNotes')} rows={2} />
          </Field>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Line notes</legend>
            {form.lineNotes.map((n, i) => (
              <div key={i} className="grid items-end gap-2 sm:grid-cols-[5rem_5rem_1fr_auto]">
                <Field label="From" error={errors[`lineNotes.${i}.from`]}>
                  <Input
                    type="number"
                    min={1}
                    value={n.from}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        lineNotes: form.lineNotes.map((x, j) =>
                          j === i ? { ...x, from: e.target.value } : x,
                        ),
                      })
                    }
                  />
                </Field>
                <Field label="To" error={errors[`lineNotes.${i}.to`]}>
                  <Input
                    type="number"
                    min={1}
                    value={n.to}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        lineNotes: form.lineNotes.map((x, j) => (j === i ? { ...x, to: e.target.value } : x)),
                      })
                    }
                  />
                </Field>
                <Field label="Note" error={errors[`lineNotes.${i}.note`]}>
                  <Input
                    value={n.note}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        lineNotes: form.lineNotes.map((x, j) =>
                          j === i ? { ...x, note: e.target.value } : x,
                        ),
                      })
                    }
                  />
                </Field>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setForm({ ...form, lineNotes: form.lineNotes.filter((_, j) => j !== i) })}
                >
                  <Trash2 aria-hidden="true" />
                  <span className="sr-only">Remove line note {i + 1}</span>
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                setForm({ ...form, lineNotes: [...form.lineNotes, { from: '1', to: '1', note: '' }] })
              }
            >
              <Plus aria-hidden="true" /> Add line note
            </Button>
          </fieldset>
          {save.error && !Object.keys(errors).length && <Alert tone="danger">{save.error.message}</Alert>}
          {Object.keys(errors).length > 0 && (
            <Alert tone="danger">Fix the highlighted fields before saving.</Alert>
          )}
          {save.isSuccess && !dirty && (
            <Alert tone="success">
              {save.data.changed ? 'Draft saved.' : 'No changes since the last saved revision.'}
            </Alert>
          )}
          <Button onClick={submit} loading={save.isPending} disabled={!dirty}>
            Save draft
          </Button>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold tracking-wide text-fg-muted uppercase">Live preview</p>
          {form.code ? (
            <CodeBlock
              code={form.code}
              language={langName}
              lineNotes={
                implementationBodySchema.safeParse(toBody(form)).success ? toBody(form).lineNotes : []
              }
            />
          ) : (
            <p className="text-sm text-fg-muted">Code appears here as you type.</p>
          )}
        </div>
      </div>
    </div>
  );
}
