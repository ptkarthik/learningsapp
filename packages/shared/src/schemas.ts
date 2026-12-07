import { z } from 'zod';
import {
  CAREER_GOAL_VALUES,
  EXPLAIN_DEPTH_VALUES,
  PROGRAMMING_LANGUAGE_VALUES,
  ROLES,
  SELF_RATED_TECHNOLOGY_VALUES,
  SKILL_LEVELS,
} from './constants.js';

export const skillLevelSchema = z.enum(SKILL_LEVELS);
export const roleSchema = z.enum(ROLES);

export const knownSkillSchema = z.object({
  technology: z.enum(SELF_RATED_TECHNOLOGY_VALUES),
  level: skillLevelSchema,
});

export const onboardingSchema = z
  .object({
    careerGoal: z.enum(CAREER_GOAL_VALUES),
    experience: skillLevelSchema,
    preferredLanguage: z.enum(PROGRAMMING_LANGUAGE_VALUES),
    explainDepth: z.enum(EXPLAIN_DEPTH_VALUES),
    weeklyGoalMinutes: z.number().int().min(30).max(3000),
    knownSkills: z.array(knownSkillSchema).max(SELF_RATED_TECHNOLOGY_VALUES.length),
    timezone: z.string().min(1).max(64),
  })
  .refine((v) => new Set(v.knownSkills.map((s) => s.technology)).size === v.knownSkills.length, {
    message: 'Each technology can be rated only once',
    path: ['knownSkills'],
  });
export type OnboardingInput = z.infer<typeof onboardingSchema>;

/** Partial profile update from settings; every field optional but validated the same way. */
export const profileUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    careerGoal: z.enum(CAREER_GOAL_VALUES),
    experience: skillLevelSchema,
    preferredLanguage: z.enum(PROGRAMMING_LANGUAGE_VALUES),
    explainDepth: z.enum(EXPLAIN_DEPTH_VALUES),
    weeklyGoalMinutes: z.number().int().min(30).max(3000),
    timezone: z.string().min(1).max(64),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field' });
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

export const heartbeatSchema = z.object({
  /** Seconds of visible, active time since the previous heartbeat (client-measured, server-capped). */
  activeSeconds: z.number().int().min(1).max(120),
});
export type HeartbeatInput = z.infer<typeof heartbeatSchema>;

export const roleChangeSchema = z.object({ role: roleSchema });

export interface LearnerProfileDto {
  careerGoal: string | null;
  experience: string;
  preferredLanguage: string | null;
  explainDepth: string;
  weeklyGoalMinutes: number;
  knownSkills: { technology: string; level: string }[];
  timezone: string;
  onboardingCompletedAt: string | null;
}

export interface MeDto {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  roles: string[];
  profile: LearnerProfileDto;
}

export interface DayActivityDto {
  day: string; // YYYY-MM-DD in learner timezone
  activeMinutes: number;
}

export interface DashboardDto {
  greetingName: string;
  onboardingComplete: boolean;
  careerGoal: string | null;
  preferredLanguage: string | null;
  streak: { current: number; longest: number; activeToday: boolean };
  learning: {
    minutesThisWeek: number;
    weeklyGoalMinutes: number;
    totalMinutes: number;
    last14Days: DayActivityDto[];
  };
  knownSkills: { technology: string; level: string }[];
  /** Modules that are live; the dashboard renders only these sections. */
  availableModules: string[];
}

export interface AdminUserDto {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  roles: string[];
  createdAt: string;
  onboardingComplete: boolean;
}

export interface AuditEntryDto {
  id: number;
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  diff: unknown;
  at: string;
}

export interface Paginated<T> {
  items: T[];
  nextCursor: string | null;
}

/** RFC 9457 problem details as returned by the API. */
export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  code: string;
  detail?: string;
  instance?: string;
  errors?: { path: string; message: string }[];
}
