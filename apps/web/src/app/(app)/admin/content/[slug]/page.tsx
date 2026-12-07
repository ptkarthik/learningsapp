'use client';
import Link from 'next/link';
import { use, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, Plus, Trash2 } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
  Select,
  Skeleton,
  Textarea,
  cn,
} from '@devskill/ui';
import {
  SECTION_KINDS,
  SKILL_LEVELS,
  conceptUpdateSchema,
  levelLabel,
  type ConceptEditorDto,
  type EditorSlotDto,
  type SkillLevel,
} from '@devskill/shared';
import { api, ApiError } from '@/lib/api';
import { contentKeys, useConcept, useConcepts, useLanguages, useTechnologies } from '@/lib/content';
import { StatusBadge } from '@/components/content/status-badge';

export default function ConceptEditorPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const concept = useConcept(slug);
  if (concept.isPending) return <Skeleton className="h-64" />;
  if (concept.error) return <Alert tone="danger">{concept.error.message}</Alert>;
  return <Editor c={concept.data} />;
}

function Editor({ c }: { c: ConceptEditorDto }) {
  const qc = useQueryClient();
  const refresh = () => {
    qc.invalidateQueries({ queryKey: contentKeys.concept(c.slug) });
    qc.invalidateQueries({ queryKey: contentKeys.concepts });
    qc.invalidateQueries({ queryKey: contentKeys.queue });
  };
  const approved = [...c.sections, ...c.implementations].filter((s) => s.open?.status === 'verified').length;
  const publishedSections = c.sections.filter((s) => s.published).length;
  const status = useMutation({
    mutationFn: (action: 'publish' | 'unpublish' | 'publish-approved') =>
      api(`/admin/content/concepts/${c.slug}/${action}`, { method: 'POST', json: {} }),
    onSuccess: refresh,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-fg-muted">
            <Link href="/admin/content" className="hover:text-fg">
              Content
            </Link>{' '}
            / <span className="font-mono">{c.slug}</span>
          </p>
          <h2 className="text-xl font-semibold">{c.title}</h2>
        </div>
        <StatusBadge status={c.status} />
        <Button variant="secondary" asChild>
          <Link href={`/admin/content/${c.slug}/preview`}>
            <Eye aria-hidden="true" /> Preview
          </Link>
        </Button>
        {approved > 0 && (
          <Button
            variant="secondary"
            loading={status.isPending && status.variables === 'publish-approved'}
            onClick={() => status.mutate('publish-approved')}
          >
            Publish {approved} approved
          </Button>
        )}
        {c.status === 'published' ? (
          <Button
            variant="outline"
            loading={status.isPending && status.variables === 'unpublish'}
            onClick={() => status.mutate('unpublish')}
          >
            Unpublish concept
          </Button>
        ) : (
          <Button
            disabled={publishedSections === 0}
            title={publishedSections === 0 ? 'Publish at least one reviewed section first' : undefined}
            loading={status.isPending && status.variables === 'publish'}
            onClick={() => status.mutate('publish')}
          >
            Publish concept
          </Button>
        )}
      </div>
      {c.status !== 'published' && publishedSections === 0 && (
        <Alert tone="info">
          Learners cannot see this concept yet. Get at least one section reviewed and published, then publish
          the concept.
        </Alert>
      )}
      {status.error && <Alert tone="danger">{status.error.message}</Alert>}
      <DetailsForm c={c} onSaved={refresh} />
      <SectionsGrid c={c} />
      <Implementations c={c} />
    </div>
  );
}

function slotState(s: EditorSlotDto | undefined) {
  if (!s) return { label: 'Empty', node: <span className="text-fg-subtle">Empty</span> };
  if (s.notApplicableReason) return { label: 'Not applicable', node: <Badge>Not applicable</Badge> };
  return {
    label: '',
    node: (
      <span className="flex flex-wrap gap-1">
        {s.published && <Badge tone="success">Published v{s.published.version}</Badge>}
        {s.open && <StatusBadge status={s.open.status} />}
      </span>
    ),
  };
}

function SectionsGrid({ c }: { c: ConceptEditorDto }) {
  const [level, setLevel] = useState<SkillLevel>('beginner');
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sections</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div role="tablist" aria-label="Level" className="flex flex-wrap gap-1">
          {SKILL_LEVELS.map((l) => {
            const n = c.sections.filter((s) => s.level === l && !s.notApplicableReason).length;
            return (
              <button
                key={l}
                role="tab"
                type="button"
                aria-selected={l === level}
                onClick={() => setLevel(l)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm font-medium text-fg-muted hover:bg-surface-2',
                  l === level && 'bg-accent-soft text-accent-soft-fg hover:bg-accent-soft',
                )}
              >
                {levelLabel(l)} <span className="text-xs">({n}/20)</span>
              </button>
            );
          })}
        </div>
        <div role="tabpanel" className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">{levelLabel(level)} sections</caption>
            <thead className="text-left text-xs text-fg-muted">
              <tr>
                <th className="py-2 pr-4 font-medium">Section</th>
                <th className="py-2 pr-4 font-medium">State</th>
                <th className="py-2 font-medium">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {SECTION_KINDS.map((k) => {
                const s = c.sections.find((x) => x.level === level && x.kind === k.value);
                return (
                  <tr key={k.value} className="border-t border-border">
                    <td className="py-2 pr-4 font-medium">{k.label}</td>
                    <td className="py-2 pr-4">{slotState(s).node}</td>
                    <td className="py-2 text-right">
                      <Link
                        href={`/admin/content/${c.slug}/section/${level}/${k.value}`}
                        className="font-medium text-accent hover:text-accent-hover"
                        aria-label={`${s ? 'Edit' : 'Write'} ${k.label} (${levelLabel(level)})`}
                      >
                        {s ? 'Edit' : 'Write'}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function Implementations({ c }: { c: ConceptEditorDto }) {
  const langs = useLanguages();
  const [language, setLanguage] = useState('');
  const [role, setRole] = useState('reference');
  const name = (slug: string) => langs.data?.find((l) => l.slug === slug)?.name ?? slug;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Implementations</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-fg-muted">
          Code shown by implementation-embed blocks. The learner&apos;s selected language picks which one is
          displayed.
        </p>
        {c.implementations.length > 0 && (
          <ul className="divide-y divide-border rounded-md border border-border">
            {c.implementations.map((i) => (
              <li
                key={`${i.language}-${i.role}`}
                className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm"
              >
                <span className="font-medium">{name(i.language)}</span>
                <span className="font-mono text-xs text-fg-muted">{i.role}</span>
                <span className="ml-auto">{slotState(i).node}</span>
                <Link
                  href={`/admin/content/${c.slug}/implementation/${i.language}/${i.role}`}
                  className="font-medium text-accent hover:text-accent-hover"
                >
                  Edit <span className="sr-only">{`${name(i.language)} ${i.role}`}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Language">
            <Select value={language} onChange={(e) => setLanguage(e.target.value)} className="w-40">
              <option value="">Choose…</option>
              {langs.data?.map((l) => (
                <option key={l.slug} value={l.slug}>
                  {l.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Role" hint="e.g. reference, recursive">
            <Input value={role} onChange={(e) => setRole(e.target.value)} className="w-40 font-mono" />
          </Field>
          {language && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(role) ? (
            <Button asChild variant="secondary">
              <Link href={`/admin/content/${c.slug}/implementation/${language}/${role}`}>
                <Plus aria-hidden="true" /> Add implementation
              </Link>
            </Button>
          ) : (
            <Button variant="secondary" disabled>
              <Plus aria-hidden="true" /> Add implementation
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

type RefRow = { url: string; title: string; publisher: string; isOfficial: boolean };

function DetailsForm({ c, onSaved }: { c: ConceptEditorDto; onSaved: () => void }) {
  const techs = useTechnologies();
  const concepts = useConcepts();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: c.title,
    summary: c.summary ?? '',
    baseDifficulty: c.baseDifficulty as string,
    estMinutes: c.estMinutes ? String(c.estMinutes) : '',
    techVersionNote: c.techVersionNote ?? '',
  });
  const [technologies, setTechnologies] = useState<string[]>(c.technologies);
  const [prereqs, setPrereqs] = useState(c.prerequisites);
  const [objectives, setObjectives] = useState<Record<string, string>>(
    Object.fromEntries(
      SKILL_LEVELS.map((l) => [
        l,
        c.objectives
          .filter((o) => o.level === l)
          .map((o) => o.text)
          .join('\n'),
      ]),
    ),
  );
  const [refs, setRefs] = useState<RefRow[]>(
    c.references.map((r) => ({
      url: r.url,
      title: r.title,
      publisher: r.publisher ?? '',
      isOfficial: r.isOfficial,
    })),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: (payload: unknown) =>
      api(`/admin/content/concepts/${c.slug}`, { method: 'PATCH', json: payload }),
    onSuccess: () => {
      setErrors({});
      onSaved();
    },
    onError: (e) => e instanceof ApiError && setErrors(e.fieldErrors()),
  });
  const set =
    (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title: form.title,
      summary: form.summary || undefined,
      baseDifficulty: form.baseDifficulty,
      estMinutes: form.estMinutes ? Number(form.estMinutes) : undefined,
      techVersionNote: form.techVersionNote || undefined,
      technologies,
      prerequisites: prereqs,
      objectives: SKILL_LEVELS.flatMap((level) =>
        objectives[level]!.split('\n')
          .map((t) => t.trim())
          .filter(Boolean)
          .map((text) => ({ level, text })),
      ),
      references: refs
        .filter((r) => r.url || r.title)
        .map((r) => ({ ...r, publisher: r.publisher || undefined })),
    };
    const r = conceptUpdateSchema.safeParse(payload);
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message])));
      return;
    }
    save.mutate(r.data);
  };
  const toggleTech = (slug: string) =>
    setTechnologies((t) => (t.includes(slug) ? t.filter((x) => x !== slug) : [...t, slug]));
  const others = concepts.data?.filter((x) => x.slug !== c.slug) ?? [];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Details</CardTitle>
        <Button variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? 'Hide' : 'Edit details'}
        </Button>
      </CardHeader>
      {open && (
        <CardContent>
          <form onSubmit={submit} className="space-y-5" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title" error={errors.title}>
                <Input value={form.title} onChange={set('title')} />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Base difficulty">
                  <Select value={form.baseDifficulty} onChange={set('baseDifficulty')}>
                    {SKILL_LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {levelLabel(l)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Minutes" error={errors.estMinutes}>
                  <Input type="number" value={form.estMinutes} onChange={set('estMinutes')} />
                </Field>
              </div>
              <Field label="Summary" className="sm:col-span-2" error={errors.summary}>
                <Textarea value={form.summary} onChange={set('summary')} />
              </Field>
              <Field
                label="Version note"
                hint="Which versions this lesson applies to, if relevant."
                className="sm:col-span-2"
                error={errors.techVersionNote}
              >
                <Input value={form.techVersionNote} onChange={set('techVersionNote')} />
              </Field>
            </div>
            <fieldset>
              <legend className="text-sm font-medium">Technologies</legend>
              <p className="mb-2 text-xs text-fg-muted">
                The first one you select is the primary technology. {errors.technologies}
              </p>
              <div className="flex flex-wrap gap-2">
                {techs.data?.map((t) => (
                  <label
                    key={t.slug}
                    className="flex items-center gap-2 rounded-md border border-border px-2 py-1 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={technologies.includes(t.slug)}
                      onChange={() => toggleTech(t.slug)}
                    />
                    {t.name}
                    {technologies[0] === t.slug && <Badge tone="accent">primary</Badge>}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-sm font-medium">Prerequisites</legend>
              {others.length === 0 ? (
                <p className="text-xs text-fg-muted">No other concepts yet.</p>
              ) : (
                <ul className="mt-2 space-y-1">
                  {others.map((o) => {
                    const p = prereqs.find((x) => x.slug === o.slug);
                    return (
                      <li key={o.slug} className="flex items-center gap-2 text-sm">
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={!!p}
                            onChange={() =>
                              setPrereqs((ps) =>
                                p
                                  ? ps.filter((x) => x.slug !== o.slug)
                                  : [...ps, { slug: o.slug, strength: 'required' }],
                              )
                            }
                          />
                          {o.title}
                        </label>
                        {p && (
                          <Select
                            aria-label={`Strength for ${o.title}`}
                            value={p.strength}
                            onChange={(e) =>
                              setPrereqs((ps) =>
                                ps.map((x) =>
                                  x.slug === o.slug
                                    ? { ...x, strength: e.target.value as 'required' | 'recommended' }
                                    : x,
                                ),
                              )
                            }
                            className="h-8 w-36"
                          >
                            <option value="required">required</option>
                            <option value="recommended">recommended</option>
                          </Select>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </fieldset>
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="mb-2 text-sm font-medium">Learning objectives (one per line)</legend>
              {SKILL_LEVELS.map((l) => (
                <Field key={l} label={levelLabel(l)}>
                  <Textarea
                    value={objectives[l]}
                    onChange={(e) => setObjectives((o) => ({ ...o, [l]: e.target.value }))}
                    rows={3}
                  />
                </Field>
              ))}
            </fieldset>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">References</legend>
              {refs.map((r, i) => (
                <div key={i} className="grid items-end gap-2 sm:grid-cols-[2fr_2fr_1fr_auto_auto]">
                  <Field label="URL" error={errors[`references.${i}.url`]}>
                    <Input
                      type="url"
                      value={r.url}
                      onChange={(e) =>
                        setRefs((rs) => rs.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))
                      }
                    />
                  </Field>
                  <Field label="Title" error={errors[`references.${i}.title`]}>
                    <Input
                      value={r.title}
                      onChange={(e) =>
                        setRefs((rs) => rs.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))
                      }
                    />
                  </Field>
                  <Field label="Publisher">
                    <Input
                      value={r.publisher}
                      onChange={(e) =>
                        setRefs((rs) => rs.map((x, j) => (j === i ? { ...x, publisher: e.target.value } : x)))
                      }
                    />
                  </Field>
                  <label className="flex h-9 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={r.isOfficial}
                      onChange={(e) =>
                        setRefs((rs) =>
                          rs.map((x, j) => (j === i ? { ...x, isOfficial: e.target.checked } : x)),
                        )
                      }
                    />
                    Official
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setRefs((rs) => rs.filter((_, j) => j !== i))}
                  >
                    <Trash2 aria-hidden="true" />
                    <span className="sr-only">Remove reference {i + 1}</span>
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  setRefs((rs) => [...rs, { url: '', title: '', publisher: '', isOfficial: false }])
                }
              >
                <Plus aria-hidden="true" /> Add reference
              </Button>
            </fieldset>
            {save.error && <Alert tone="danger">{save.error.message}</Alert>}
            {save.isSuccess && <Alert tone="success">Details saved.</Alert>}
            <Button type="submit" loading={save.isPending}>
              Save details
            </Button>
          </form>
        </CardContent>
      )}
    </Card>
  );
}
