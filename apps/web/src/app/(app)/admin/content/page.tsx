'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Field,
  Input,
  Select,
  Skeleton,
  Textarea,
} from '@devskill/ui';
import { SKILL_LEVELS, conceptInputSchema, levelLabel } from '@devskill/shared';
import { api, ApiError } from '@/lib/api';
import { contentKeys, useConcepts, useTechnologies } from '@/lib/content';
import { StatusBadge } from '@/components/content/status-badge';
import { slugify } from '@/lib/slug';

export default function ContentListPage() {
  const concepts = useConcepts();
  const [creating, setCreating] = useState(false);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-fg-muted">
          Concepts are lessons. Each has up to 20 sections per level, reviewed one by one.
        </p>
        <Button className="ml-auto" onClick={() => setCreating((c) => !c)} aria-expanded={creating}>
          <Plus aria-hidden="true" /> New concept
        </Button>
      </div>
      {creating && <NewConceptForm onCancel={() => setCreating(false)} />}
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-surface-2 text-left text-xs text-fg-muted">
            <tr>
              <th className="px-4 py-2 font-medium">Concept</th>
              <th className="px-4 py-2 font-medium">Technologies</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2 font-medium">Sections</th>
            </tr>
          </thead>
          <tbody>
            {concepts.isPending && (
              <tr>
                <td colSpan={4} className="px-4 py-3">
                  <Skeleton className="h-5" />
                </td>
              </tr>
            )}
            {concepts.data?.map((c) => (
              <tr key={c.id} className="border-b border-border last:border-0">
                <td className="px-4 py-3">
                  <Link
                    href={`/admin/content/${c.slug}`}
                    className="font-medium text-accent hover:text-accent-hover"
                  >
                    {c.title}
                  </Link>
                  <div className="font-mono text-xs text-fg-subtle">{c.slug}</div>
                </td>
                <td className="px-4 py-3 text-fg-muted">{c.technologies.join(', ')}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={c.status} />
                </td>
                <td className="px-4 py-3 text-fg-muted">
                  {c.sectionCounts.published} published · {c.sectionCounts.pending} awaiting review ·{' '}
                  {c.sectionCounts.draft} draft
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {concepts.data?.length === 0 && (
          <EmptyState
            title="No concepts yet"
            description="Create one here, or import content files with pnpm content:import."
          />
        )}
      </Card>
      {concepts.error && <Alert tone="danger">{concepts.error.message}</Alert>}
    </div>
  );
}

function NewConceptForm({ onCancel }: { onCancel: () => void }) {
  const techs = useTechnologies();
  const router = useRouter();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    slug: '',
    title: '',
    summary: '',
    baseDifficulty: 'beginner',
    estMinutes: '',
    technology: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const create = useMutation({
    mutationFn: (payload: unknown) =>
      api<{ slug: string }>('/admin/content/concepts', { method: 'POST', json: payload }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: contentKeys.concepts });
      router.push(`/admin/content/${r.slug}`);
    },
    onError: (e) => e instanceof ApiError && setErrors(e.fieldErrors()),
  });
  const set =
    (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const v = e.target.value;
      setForm((f) => ({
        ...f,
        [k]: v,
        // suggest a slug from the title until the editor types one
        ...(k === 'title' && (!f.slug || f.slug === slugify(f.title)) ? { slug: slugify(v) } : {}),
      }));
    };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      slug: form.slug,
      title: form.title,
      summary: form.summary || undefined,
      baseDifficulty: form.baseDifficulty,
      estMinutes: form.estMinutes ? Number(form.estMinutes) : undefined,
      technologies: form.technology ? [form.technology] : [],
    };
    const r = conceptInputSchema.safeParse(payload);
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message])));
      return;
    }
    setErrors({});
    create.mutate(r.data);
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle>New concept</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="Title" error={errors.title}>
            <Input value={form.title} onChange={set('title')} required />
          </Field>
          <Field
            label="Slug"
            hint="Used in the URL. Lowercase letters, digits and hyphens."
            error={errors.slug}
          >
            <Input value={form.slug} onChange={set('slug')} required className="font-mono" />
          </Field>
          <Field label="Primary technology" error={errors.technologies ?? errors['technologies.0']}>
            <Select value={form.technology} onChange={set('technology')} required>
              <option value="">Choose…</option>
              {techs.data?.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Base difficulty" error={errors.baseDifficulty}>
              <Select value={form.baseDifficulty} onChange={set('baseDifficulty')}>
                {SKILL_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {levelLabel(l)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Minutes" error={errors.estMinutes}>
              <Input type="number" min={1} max={600} value={form.estMinutes} onChange={set('estMinutes')} />
            </Field>
          </div>
          <Field label="Summary" className="sm:col-span-2" error={errors.summary}>
            <Textarea value={form.summary} onChange={set('summary')} maxLength={600} />
          </Field>
          {create.error &&
            !(create.error instanceof ApiError && Object.keys(create.error.fieldErrors()).length) && (
              <Alert tone="danger" className="sm:col-span-2">
                {create.error.message}
              </Alert>
            )}
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" loading={create.isPending}>
              Create concept
            </Button>
            <Button type="button" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
