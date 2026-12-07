'use client';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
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
} from '@devskill/ui';
import {
  TECH_KINDS,
  categoryInputSchema,
  technologyInputSchema,
  type TechnologyAdminDto,
} from '@devskill/shared';
import { slugify } from '@/lib/slug';
import { api, ApiError } from '@/lib/api';
import { contentKeys, useCategories, useTechnologies } from '@/lib/content';

export default function TechnologiesPage() {
  const techs = useTechnologies();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<string | null>(null);
  const toggle = useMutation({
    mutationFn: (t: TechnologyAdminDto) =>
      api(`/admin/content/technologies/${t.slug}`, {
        method: 'PATCH',
        json: { status: t.status === 'published' ? 'draft' : 'published' },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: contentKeys.technologies }),
  });
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <p className="text-sm text-fg-muted">Published technologies appear in the public catalogue.</p>
        <Button
          variant="secondary"
          className="ml-auto"
          onClick={() => setEditing(editing === ':category' ? null : ':category')}
          aria-expanded={editing === ':category'}
        >
          <Plus aria-hidden="true" /> New category
        </Button>
        <Button
          onClick={() => setEditing(editing === ':new' ? null : ':new')}
          aria-expanded={editing === ':new'}
        >
          <Plus aria-hidden="true" /> New technology
        </Button>
      </div>
      {editing === ':category' && <CategoryForm onDone={() => setEditing(null)} />}
      {editing === ':new' && <TechnologyForm onDone={() => setEditing(null)} />}
      {toggle.error && <Alert tone="danger">{toggle.error.message}</Alert>}
      {techs.isPending && <Skeleton className="h-24" />}
      <ul className="space-y-2">
        {techs.data?.map((t) => (
          <li key={t.id}>
            <Card className="p-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {t.name} <span className="font-mono text-xs text-fg-subtle">{t.slug}</span>
                  </p>
                  <p className="text-xs text-fg-muted">
                    {t.category.name} · {t.kind.replace('_', ' ')} · {t.conceptCount} concept
                    {t.conceptCount === 1 ? '' : 's'}
                  </p>
                </div>
                <Badge tone={t.status === 'published' ? 'success' : 'neutral'}>
                  {t.status === 'published' ? 'Published' : 'Draft'}
                </Badge>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setEditing(editing === t.slug ? null : t.slug)}
                  aria-expanded={editing === t.slug}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant={t.status === 'published' ? 'outline' : 'primary'}
                  loading={toggle.isPending && toggle.variables?.id === t.id}
                  onClick={() => toggle.mutate(t)}
                >
                  {t.status === 'published' ? 'Unpublish' : 'Publish'}
                </Button>
              </div>
              {editing === t.slug && <TechnologyForm existing={t} onDone={() => setEditing(null)} />}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TechnologyForm({ existing, onDone }: { existing?: TechnologyAdminDto; onDone: () => void }) {
  const cats = useCategories();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    slug: existing?.slug ?? '',
    name: existing?.name ?? '',
    categorySlug: existing?.category.slug ?? '',
    kind: existing?.kind ?? 'language',
    summary: existing?.summary ?? '',
    docsUrl: existing?.docsUrl ?? '',
    homepageUrl: existing?.homepageUrl ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: (payload: unknown) =>
      existing
        ? api(`/admin/content/technologies/${existing.slug}`, { method: 'PATCH', json: payload })
        : api('/admin/content/technologies', { method: 'POST', json: payload }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: contentKeys.technologies });
      onDone();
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
      ...form,
      summary: form.summary || undefined,
      docsUrl: form.docsUrl || undefined,
      homepageUrl: form.homepageUrl || undefined,
    };
    const r = technologyInputSchema.safeParse(payload);
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message])));
      return;
    }
    setErrors({});
    save.mutate(r.data);
  };
  const body = (
    <form onSubmit={submit} className="mt-4 grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Name" error={errors.name}>
        <Input value={form.name} onChange={set('name')} />
      </Field>
      <Field label="Slug" error={errors.slug}>
        <Input value={form.slug} onChange={set('slug')} className="font-mono" />
      </Field>
      <Field label="Category" error={errors.categorySlug}>
        <Select value={form.categorySlug} onChange={set('categorySlug')}>
          <option value="">Choose…</option>
          {cats.data?.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Kind" error={errors.kind}>
        <Select value={form.kind} onChange={set('kind')}>
          {TECH_KINDS.map((k) => (
            <option key={k} value={k}>
              {k.replace('_', ' ')}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Official documentation URL" hint="https only" error={errors.docsUrl}>
        <Input type="url" value={form.docsUrl} onChange={set('docsUrl')} />
      </Field>
      <Field label="Website URL" hint="https only" error={errors.homepageUrl}>
        <Input type="url" value={form.homepageUrl} onChange={set('homepageUrl')} />
      </Field>
      <Field label="Summary" className="sm:col-span-2" error={errors.summary}>
        <Textarea value={form.summary} onChange={set('summary')} maxLength={600} />
      </Field>
      {save.error && !(save.error instanceof ApiError && Object.keys(save.error.fieldErrors()).length) && (
        <Alert tone="danger" className="sm:col-span-2">
          {save.error.message}
        </Alert>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" loading={save.isPending}>
          {existing ? 'Save changes' : 'Create technology'}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
  return existing ? (
    body
  ) : (
    <Card>
      <CardHeader>
        <CardTitle>New technology</CardTitle>
      </CardHeader>
      <CardContent>{body}</CardContent>
    </Card>
  );
}

function CategoryForm({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ name: '', slug: '', description: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: (payload: unknown) => api('/admin/content/categories', { method: 'POST', json: payload }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: contentKeys.categories });
      onDone();
    },
    onError: (e) => e instanceof ApiError && setErrors(e.fieldErrors()),
  });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = categoryInputSchema.safeParse({ ...form, description: form.description || undefined });
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message])));
      return;
    }
    setErrors({});
    save.mutate(r.data);
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle>New category</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="Category name" error={errors.name}>
            <Input
              value={form.name}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  name: e.target.value,
                  slug: !f.slug || f.slug === slugify(f.name) ? slugify(e.target.value) : f.slug,
                }))
              }
            />
          </Field>
          <Field label="Category slug" error={errors.slug}>
            <Input
              value={form.slug}
              onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
              className="font-mono"
            />
          </Field>
          <Field label="Description" className="sm:col-span-2" error={errors.description}>
            <Input
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              maxLength={500}
            />
          </Field>
          {save.error &&
            !(save.error instanceof ApiError && Object.keys(save.error.fieldErrors()).length) && (
              <Alert tone="danger" className="sm:col-span-2">
                {save.error.message}
              </Alert>
            )}
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" loading={save.isPending}>
              Create category
            </Button>
            <Button type="button" variant="ghost" onClick={onDone}>
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
