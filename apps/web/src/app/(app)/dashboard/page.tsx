'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Flame, Clock, Target, Pencil } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Progress,
  Skeleton,
  Stat,
} from '@devskill/ui';
import {
  CAREER_GOALS,
  PROGRAMMING_LANGUAGES,
  SELF_RATED_TECHNOLOGIES,
  STREAK_MIN_SECONDS,
  labelOf,
  type DashboardDto,
} from '@devskill/shared';
import { api } from '@/lib/api';
import { ActivityChart } from '@/components/activity-chart';

const LEVEL_TONE = {
  beginner: 'neutral',
  intermediate: 'info',
  advanced: 'accent',
  expert: 'success',
} as const;

function formatMinutes(m: number) {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

export default function DashboardPage() {
  const q = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api<DashboardDto>('/me/dashboard'),
    refetchInterval: 120_000,
  });
  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.error)
    return (
      <p role="alert" className="text-sm text-danger">
        Could not load your dashboard: {q.error.message}
      </p>
    );
  const d = q.data;
  const hasActivity = d.learning.totalMinutes > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Welcome back, {d.greetingName}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-fg-muted">
            {d.careerGoal && <Badge tone="accent">Goal: {labelOf(CAREER_GOALS, d.careerGoal)}</Badge>}
            {d.preferredLanguage && (
              <Badge>Preferred language: {labelOf(PROGRAMMING_LANGUAGES, d.preferredLanguage)}</Badge>
            )}
          </div>
        </div>
        <Button variant="secondary" size="sm" asChild>
          <Link href="/onboarding">
            <Pencil aria-hidden="true" /> Update goals
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex-row items-center gap-2">
            <Flame className="size-4 text-fg-subtle" aria-hidden="true" />
            <CardTitle>Learning streak</CardTitle>
          </CardHeader>
          <CardContent>
            <Stat
              label="Current"
              value={`${d.streak.current} ${d.streak.current === 1 ? 'day' : 'days'}`}
              hint={`Longest: ${d.streak.longest} · a day counts after ${STREAK_MIN_SECONDS / 60} active minutes`}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center gap-2">
            <Target className="size-4 text-fg-subtle" aria-hidden="true" />
            <CardTitle>This week</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Stat
              label="Active time"
              value={formatMinutes(d.learning.minutesThisWeek)}
              hint={`Goal: ${formatMinutes(d.learning.weeklyGoalMinutes)}`}
            />
            <Progress
              value={d.learning.minutesThisWeek}
              max={d.learning.weeklyGoalMinutes}
              label="Weekly goal progress"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center gap-2">
            <Clock className="size-4 text-fg-subtle" aria-hidden="true" />
            <CardTitle>Total learning time</CardTitle>
          </CardHeader>
          <CardContent>
            <Stat
              label="All time"
              value={formatMinutes(d.learning.totalMinutes)}
              hint="Counted while you are active in the app"
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Active minutes, last 14 days</CardTitle>
            <CardDescription>
              Time is recorded only while this tab is visible and you are interacting with it.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {hasActivity ? (
              <ActivityChart days={d.learning.last14Days} />
            ) : (
              <EmptyState
                icon={<Clock />}
                title="No learning time recorded yet"
                description="Your first minutes will appear here. Activity is measured in one-minute heartbeats."
              />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Your starting skills</CardTitle>
            <CardDescription>
              Self-rated during onboarding. Assessments will replace these estimates as you practise.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {d.knownSkills.length ? (
              <ul className="space-y-2">
                {d.knownSkills.map((s) => (
                  <li key={s.technology} className="flex items-center justify-between text-sm">
                    <span>{labelOf(SELF_RATED_TECHNOLOGIES, s.technology)}</span>
                    <Badge
                      tone={LEVEL_TONE[s.level as keyof typeof LEVEL_TONE] ?? 'neutral'}
                      className="capitalize"
                    >
                      {s.level}
                    </Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-fg-muted">
                You didn&apos;t rate any technologies. Starting from zero is fine.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Platform status</CardTitle>
          <CardDescription>
            DevSkill AI is being built in phases. Your dashboard shows only modules that are live, so nothing
            here is sample data.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            <li className="flex items-center gap-2">
              <Badge tone="success">Live</Badge> Accounts, learner profile and activity tracking
            </li>
            <li className="flex items-center gap-2">
              <Badge tone="success">Live</Badge> Technology catalogue, reviewed lessons and search
            </li>
            <li className="flex items-center gap-2">
              <Badge>Next</Badge> Code playground with secure execution
            </li>
            <li className="flex items-center gap-2">
              <Badge>Planned</Badge> DSA visual lab, AI tutor, practice and roadmaps
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
