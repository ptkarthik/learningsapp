'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  CardContent,
  ChoiceGroup,
  Field,
  Input,
  Progress,
  Select,
  cn,
} from '@devskill/ui';
import {
  CAREER_GOALS,
  EXPLAIN_DEPTHS,
  PROGRAMMING_LANGUAGES,
  SELF_RATED_TECHNOLOGIES,
  SKILL_LEVELS,
  onboardingSchema,
  type MeDto,
  type OnboardingInput,
  type SkillLevel,
} from '@devskill/shared';
import { api, ApiError } from '@/lib/api';
import { meKey, useMe } from '@/lib/queries';

const STEPS = ['Career goal', 'Background', 'What you know', 'How you learn'] as const;
const EXPERIENCE = [
  { value: 'beginner', label: 'New to programming', description: 'Little or no coding experience' },
  { value: 'intermediate', label: 'Some experience', description: 'Can write small programs or tests' },
  { value: 'advanced', label: 'Working professional', description: 'Write code or automation at work' },
  { value: 'expert', label: 'Senior / lead', description: 'Design systems or frameworks' },
] as const;

type Draft = Omit<OnboardingInput, 'careerGoal' | 'preferredLanguage'> & {
  careerGoal?: OnboardingInput['careerGoal'];
  preferredLanguage?: OnboardingInput['preferredLanguage'];
};

function initialDraft(me?: MeDto): Draft {
  const p = me?.profile;
  return {
    careerGoal: (p?.careerGoal as Draft['careerGoal']) ?? undefined,
    experience: (p?.experience as SkillLevel) ?? 'beginner',
    preferredLanguage: (p?.preferredLanguage as Draft['preferredLanguage']) ?? undefined,
    explainDepth: (p?.explainDepth as Draft['explainDepth']) ?? 'simple',
    weeklyGoalMinutes: p?.weeklyGoalMinutes ?? 180,
    knownSkills: (p?.knownSkills as Draft['knownSkills']) ?? [],
    timezone: p?.onboardingCompletedAt
      ? p.timezone
      : Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  };
}

export default function OnboardingPage() {
  const me = useMe();
  const router = useRouter();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(() => initialDraft(me.data));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const returning = Boolean(me.data?.profile.onboardingCompletedAt);

  useEffect(() => {
    if (me.data) setDraft(initialDraft(me.data));
  }, [me.data]);

  const canContinue = useMemo(
    () => [Boolean(draft.careerGoal), Boolean(draft.preferredLanguage), true, true][step],
    [draft, step],
  );

  const ratingOf = (tech: string) => draft.knownSkills.find((s) => s.technology === tech)?.level ?? '';
  const setRating = (tech: Draft['knownSkills'][number]['technology'], level: string) =>
    setDraft((d) => ({
      ...d,
      knownSkills: level
        ? [
            ...d.knownSkills.filter((s) => s.technology !== tech),
            { technology: tech, level: level as SkillLevel },
          ]
        : d.knownSkills.filter((s) => s.technology !== tech),
    }));

  const submit = async () => {
    const parsed = onboardingSchema.safeParse(draft);
    if (!parsed.success) {
      setError(parsed.error.issues.map((i) => i.message).join('; '));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await api<MeDto>('/me/onboarding', { method: 'POST', json: parsed.data });
      qc.setQueryData(meKey, updated);
      await qc.invalidateQueries({ queryKey: ['dashboard'] });
      router.push('/dashboard');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not save your answers');
      setSaving(false);
    }
  };

  const groups = [...new Set(SELF_RATED_TECHNOLOGIES.map((t) => t.group))];

  return (
    <div className="mx-auto max-w-2xl">
      <p className="text-sm font-medium text-accent">
        Step {step + 1} of {STEPS.length}
      </p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">
        {returning ? 'Update your learning goals' : "Let's personalise your learning"}
      </h1>
      <Progress className="mt-4" value={step + 1} max={STEPS.length} label="Onboarding progress" />
      <ol className="mt-3 hidden gap-4 text-xs text-fg-muted sm:flex">
        {STEPS.map((s, i) => (
          <li
            key={s}
            className={cn(i === step && 'font-medium text-fg')}
            aria-current={i === step ? 'step' : undefined}
          >
            {s}
          </li>
        ))}
      </ol>

      <Card className="mt-6">
        <CardContent className="space-y-6 pt-5">
          {step === 0 && (
            <ChoiceGroup
              name="careerGoal"
              legend="Which role are you working towards?"
              columns={3}
              options={CAREER_GOALS}
              value={draft.careerGoal}
              onChange={(v) => setDraft({ ...draft, careerGoal: v })}
            />
          )}
          {step === 1 && (
            <>
              <ChoiceGroup
                name="experience"
                legend="How would you describe your experience?"
                options={EXPERIENCE}
                value={draft.experience}
                onChange={(v) => setDraft({ ...draft, experience: v })}
              />
              <Field
                label="Preferred programming language"
                hint="Code examples will default to this language where a lesson supports it."
              >
                <Select
                  value={draft.preferredLanguage ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, preferredLanguage: e.target.value as Draft['preferredLanguage'] })
                  }
                >
                  <option value="" disabled>
                    Choose a language
                  </option>
                  {PROGRAMMING_LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </>
          )}
          {step === 2 && (
            <div className="space-y-5">
              <p className="text-sm text-fg-muted">
                Rate what you already know. Leave anything blank that you haven&apos;t used. This seeds your
                skill-gap analysis; assessments will confirm it later.
              </p>
              {groups.map((g) => (
                <fieldset key={g}>
                  <legend className="mb-2 text-xs font-medium uppercase tracking-wide text-fg-subtle">
                    {g}
                  </legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {SELF_RATED_TECHNOLOGIES.filter((t) => t.group === g).map((t) => (
                      <Field key={t.value} label={t.label} className="rounded-md border border-border p-3">
                        <Select
                          value={ratingOf(t.value)}
                          onChange={(e) => setRating(t.value, e.target.value)}
                        >
                          <option value="">Haven&apos;t used it</option>
                          {SKILL_LEVELS.map((l) => (
                            <option key={l} value={l}>
                              {l[0]!.toUpperCase() + l.slice(1)}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          )}
          {step === 3 && (
            <>
              <ChoiceGroup
                name="explainDepth"
                legend="Default explanation style"
                options={EXPLAIN_DEPTHS}
                value={draft.explainDepth}
                onChange={(v) => setDraft({ ...draft, explainDepth: v })}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Weekly learning goal (minutes)" hint="Between 30 and 3000 minutes.">
                  <Input
                    type="number"
                    min={30}
                    max={3000}
                    step={30}
                    value={draft.weeklyGoalMinutes}
                    onChange={(e) => setDraft({ ...draft, weeklyGoalMinutes: Number(e.target.value) })}
                  />
                </Field>
                <Field label="Time zone" hint="Used to decide which day your learning counts towards.">
                  <Input
                    value={draft.timezone}
                    onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}
                  />
                </Field>
              </div>
            </>
          )}
          {error && <Alert tone="danger">{error}</Alert>}
          <div className="flex justify-between border-t border-border pt-4">
            <Button variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0}>
              Back
            </Button>
            {step < STEPS.length - 1 ? (
              <Button onClick={() => setStep((s) => s + 1)} disabled={!canContinue}>
                Continue
              </Button>
            ) : (
              <Button onClick={submit} loading={saving}>
                {returning ? 'Save changes' : 'Finish and go to dashboard'}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
