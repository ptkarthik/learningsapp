import { Inject, Injectable } from '@nestjs/common';
import { and, dailyActivity, desc, eq, gte, learnerProfiles, sql, users, type Db } from '@devskill/db';
import {
  STREAK_MIN_SECONDS,
  addDays,
  computeStreak,
  dayInTimezone,
  isValidTimezone,
  startOfWeek,
  type DashboardDto,
  type LearnerProfileDto,
  type MeDto,
  type OnboardingInput,
  type ProfileUpdateInput,
} from '@devskill/shared';
import { DB } from '../database/tokens.js';
import type { RequestUser } from '../common/decorators.js';
import { ProblemException } from '../common/problem.js';
import { AuditService } from '../common/audit.service.js';
import { provisionUser } from '../auth/roles.js';

/** Hard cap on credited learning time per local day (guards against stuck tabs). */
const DAILY_CAP_SECONDS = 16 * 60 * 60;
/** Credit allowed for the first heartbeat of a day (no previous timestamp to measure against). */
const FIRST_BEAT_MAX_SECONDS = 60;

@Injectable()
export class MeService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly audit: AuditService,
  ) {}

  private async profileRow(userId: string) {
    let [row] = await this.db.select().from(learnerProfiles).where(eq(learnerProfiles.userId, userId));
    if (!row) {
      // users created before provisioning existed (or by OAuth edge cases) get a profile lazily
      await provisionUser(this.db, userId);
      [row] = await this.db.select().from(learnerProfiles).where(eq(learnerProfiles.userId, userId));
    }
    return row!;
  }

  private toProfileDto(row: Awaited<ReturnType<MeService['profileRow']>>): LearnerProfileDto {
    return {
      careerGoal: row.careerGoal,
      experience: row.experience,
      preferredLanguage: row.preferredLanguage,
      explainDepth: row.explainDepth,
      weeklyGoalMinutes: row.weeklyGoalMinutes,
      knownSkills: row.knownSkills,
      timezone: row.timezone,
      onboardingCompletedAt: row.onboardingCompletedAt?.toISOString() ?? null,
    };
  }

  async getMe(user: RequestUser): Promise<MeDto> {
    const row = await this.profileRow(user.id);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      image: user.image,
      roles: user.roles,
      profile: this.toProfileDto(row),
    };
  }

  async completeOnboarding(user: RequestUser, input: OnboardingInput, ip?: string): Promise<MeDto> {
    if (!isValidTimezone(input.timezone))
      throw new ProblemException(422, 'invalid_timezone', 'Unknown timezone');
    await this.profileRow(user.id);
    await this.db
      .update(learnerProfiles)
      .set({
        careerGoal: input.careerGoal,
        experience: input.experience,
        preferredLanguage: input.preferredLanguage,
        explainDepth: input.explainDepth,
        weeklyGoalMinutes: input.weeklyGoalMinutes,
        knownSkills: input.knownSkills,
        timezone: input.timezone,
        onboardingCompletedAt: sql`coalesce(${learnerProfiles.onboardingCompletedAt}, now())`,
        updatedAt: new Date(),
      })
      .where(eq(learnerProfiles.userId, user.id));
    await this.audit.record({
      actorId: user.id,
      action: 'profile.onboarding_completed',
      entityType: 'user',
      entityId: user.id,
      diff: input,
      ip,
    });
    return this.getMe(user);
  }

  async updateProfile(user: RequestUser, input: ProfileUpdateInput, ip?: string): Promise<MeDto> {
    if (input.timezone && !isValidTimezone(input.timezone))
      throw new ProblemException(422, 'invalid_timezone', 'Unknown timezone');
    await this.profileRow(user.id);
    const { name, ...profile } = input;
    if (name) {
      await this.db.update(users).set({ name, updatedAt: new Date() }).where(eq(users.id, user.id));
      user = { ...user, name };
    }
    if (Object.keys(profile).length > 0) {
      await this.db
        .update(learnerProfiles)
        .set({ ...profile, updatedAt: new Date() })
        .where(eq(learnerProfiles.userId, user.id));
    }
    await this.audit.record({
      actorId: user.id,
      action: 'profile.updated',
      entityType: 'user',
      entityId: user.id,
      diff: input,
      ip,
    });
    return this.getMe(user);
  }

  /**
   * Record active learning time. Credit is capped by the wall-clock time since the previous heartbeat,
   * so a client cannot inflate learning hours by sending large values or many parallel heartbeats.
   */
  async heartbeat(
    user: RequestUser,
    activeSeconds: number,
    now = new Date(),
  ): Promise<{ day: string; activeSeconds: number }> {
    const profile = await this.profileRow(user.id);
    const day = dayInTimezone(now, profile.timezone);
    const [existing] = await this.db
      .select()
      .from(dailyActivity)
      .where(and(eq(dailyActivity.userId, user.id), eq(dailyActivity.day, day)));
    const elapsed = existing
      ? Math.max(0, Math.floor((now.getTime() - existing.lastHeartbeatAt.getTime()) / 1000))
      : FIRST_BEAT_MAX_SECONDS;
    const already = existing?.activeSeconds ?? 0;
    const credited = Math.max(0, Math.min(activeSeconds, elapsed, DAILY_CAP_SECONDS - already));
    const [row] = await this.db
      .insert(dailyActivity)
      .values({ userId: user.id, day, activeSeconds: credited, heartbeats: 1, lastHeartbeatAt: now })
      .onConflictDoUpdate({
        target: [dailyActivity.userId, dailyActivity.day],
        set: {
          activeSeconds: sql`${dailyActivity.activeSeconds} + ${credited}`,
          heartbeats: sql`${dailyActivity.heartbeats} + 1`,
          lastHeartbeatAt: now,
        },
      })
      .returning();
    return { day, activeSeconds: row!.activeSeconds };
  }

  async dashboard(user: RequestUser, now = new Date()): Promise<DashboardDto> {
    const profile = await this.profileRow(user.id);
    const today = dayInTimezone(now, profile.timezone);
    const since = addDays(today, -400);
    const rows = await this.db
      .select({ day: dailyActivity.day, activeSeconds: dailyActivity.activeSeconds })
      .from(dailyActivity)
      .where(and(eq(dailyActivity.userId, user.id), gte(dailyActivity.day, since)))
      .orderBy(desc(dailyActivity.day));
    const [{ total } = { total: 0 }] = await this.db
      .select({ total: sql<number>`coalesce(sum(${dailyActivity.activeSeconds}), 0)::int` })
      .from(dailyActivity)
      .where(eq(dailyActivity.userId, user.id));

    const byDay = new Map(rows.map((r) => [r.day, r.activeSeconds]));
    const streak = computeStreak(
      rows.filter((r) => r.activeSeconds >= STREAK_MIN_SECONDS).map((r) => r.day),
      today,
    );
    const weekStart = startOfWeek(today);
    const weekSeconds = rows
      .filter((r) => r.day >= weekStart && r.day <= today)
      .reduce((a, r) => a + r.activeSeconds, 0);
    const last14Days = Array.from({ length: 14 }, (_, i) => {
      const d = addDays(today, i - 13);
      return { day: d, activeMinutes: Math.floor((byDay.get(d) ?? 0) / 60) };
    });

    return {
      greetingName: user.name.split(' ')[0] ?? user.name,
      onboardingComplete: profile.onboardingCompletedAt !== null,
      careerGoal: profile.careerGoal,
      preferredLanguage: profile.preferredLanguage,
      streak,
      learning: {
        minutesThisWeek: Math.floor(weekSeconds / 60),
        weeklyGoalMinutes: profile.weeklyGoalMinutes,
        totalMinutes: Math.floor(Number(total) / 60),
        last14Days,
      },
      knownSkills: profile.knownSkills,
      availableModules: ['profile', 'activity'],
    };
  }
}
