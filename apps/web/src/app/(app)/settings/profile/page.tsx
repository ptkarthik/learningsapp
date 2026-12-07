'use client';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  Input,
  Select,
} from '@devskill/ui';
import { EXPLAIN_DEPTHS, PROGRAMMING_LANGUAGES, type MeDto } from '@devskill/shared';
import { api, ApiError } from '@/lib/api';
import { meKey, useMe } from '@/lib/queries';
import { authClient } from '@/lib/auth-client';

export default function ProfileSettingsPage() {
  const me = useMe();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    name: '',
    preferredLanguage: '',
    explainDepth: '',
    weeklyGoalMinutes: 180,
    timezone: '',
  });
  const [state, setState] = useState<{
    kind: 'idle' | 'saving' | 'saved' | 'error';
    msg?: string;
    fields?: Record<string, string>;
  }>({ kind: 'idle' });

  useEffect(() => {
    if (!me.data) return;
    const p = me.data.profile;
    setForm({
      name: me.data.name,
      preferredLanguage: p.preferredLanguage ?? '',
      explainDepth: p.explainDepth,
      weeklyGoalMinutes: p.weeklyGoalMinutes,
      timezone: p.timezone,
    });
  }, [me.data]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setState({ kind: 'saving' });
    try {
      const updated = await api<MeDto>('/me/profile', {
        method: 'PATCH',
        json: { ...form, preferredLanguage: form.preferredLanguage || undefined },
      });
      qc.setQueryData(meKey, updated);
      await qc.invalidateQueries({ queryKey: ['dashboard'] });
      setState({ kind: 'saved' });
    } catch (err) {
      setState(
        err instanceof ApiError
          ? { kind: 'error', msg: err.message, fields: err.fieldErrors() }
          : { kind: 'error', msg: 'Could not save changes' },
      );
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Profile settings</h1>
      <Card>
        <CardHeader>
          <CardTitle>Learning preferences</CardTitle>
          <CardDescription>
            Your career goal and self-rated skills are edited from the dashboard&apos;s “Update goals”.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={save} className="space-y-4" noValidate>
            <Field label="Display name" error={state.fields?.name}>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Email" hint={me.data?.emailVerified ? 'Verified' : 'Not verified'}>
              <Input value={me.data?.email ?? ''} disabled readOnly />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Preferred language" error={state.fields?.preferredLanguage}>
                <Select
                  value={form.preferredLanguage}
                  onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })}
                >
                  {PROGRAMMING_LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Explanation style" error={state.fields?.explainDepth}>
                <Select
                  value={form.explainDepth}
                  onChange={(e) => setForm({ ...form, explainDepth: e.target.value })}
                >
                  {EXPLAIN_DEPTHS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Weekly goal (minutes)" error={state.fields?.weeklyGoalMinutes}>
                <Input
                  type="number"
                  min={30}
                  max={3000}
                  value={form.weeklyGoalMinutes}
                  onChange={(e) => setForm({ ...form, weeklyGoalMinutes: Number(e.target.value) })}
                />
              </Field>
              <Field label="Time zone" error={state.fields?.timezone}>
                <Input
                  value={form.timezone}
                  onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                />
              </Field>
            </div>
            {state.kind === 'saved' && <Alert tone="success">Changes saved.</Alert>}
            {state.kind === 'error' && <Alert tone="danger">{state.msg}</Alert>}
            <Button type="submit" loading={state.kind === 'saving'}>
              Save changes
            </Button>
          </form>
        </CardContent>
      </Card>
      <SessionsCard />
    </div>
  );
}

function SessionsCard() {
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Security</CardTitle>
        <CardDescription>
          Sign out of every other browser or device where your account is signed in.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex items-center gap-3">
        <Button
          variant="secondary"
          loading={pending}
          onClick={async () => {
            setPending(true);
            await authClient.revokeOtherSessions();
            setPending(false);
            setDone(true);
          }}
        >
          Sign out other sessions
        </Button>
        {done && <span className="text-sm text-fg-muted">Other sessions were signed out.</span>}
      </CardContent>
    </Card>
  );
}
